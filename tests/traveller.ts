import design from '../data/design.json' with { type: 'json' }
import { isBulky } from '../src/game/catalog'
import { tempo } from '../src/game/combat'
import { equip, recipes, transfer, use, work } from '../src/game/items'
import { restNames } from '../src/game/life'
import {
  distance,
  notify,
  pos,
  type Actor,
  type Game,
  type Pos,
  type Prop,
} from '../src/game/model'
import { step, type Controls } from '../src/game/simulation'
import { human } from '../src/game/strikes'
import { isThreat } from '../src/game/village'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { barrier, blocked, inside, nearby } from '../src/world/space'
import { at, centre, water } from '../src/world/terrain'
import { hidden } from './pilgrim'

const cell = 0.25
const body = 0.33
const slim = 0.301
const nudges = [
  [0, 0],
  [0, 0.06],
  [0, -0.06],
  [0.06, 0],
  [-0.06, 0],
] as const
const steps = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const
const ends = (l: Pos[], a: Pos, b: Pos) => distance(l[0]!, a) < 1 && distance(l.at(-1)!, b) < 1
const closed = (b: Prop) => b.kind === 'door' && b.hp > 0 && !b.open && !b.barred && !b.keyId
const beaten = (a: Actor) => human(a) || a.name === '死んだ猟犬' || a.name === '食屍鬼'
const key = (i: number, j: number) => (i + 8192) * 16384 + j + 8192
const idle = { x: 0, y: 0, run: false, attack: false, push: false, guard: false }
function search(from: Pos, to: Pos, near: number, price: (p: Pos) => number) {
  type Node = { i: number; j: number; cost: number; rank: number; back?: Node }
  const point = (i: number, j: number) => at(from.x + i * cell, from.y + j * cell, from.floor)
  const heap: Node[] = []
  const insert = (n: Node) => {
    let k = heap.push(n) - 1
    while (k) {
      const up = (k - 1) >> 1
      if (heap[up]!.rank <= n.rank) break
      heap[k] = heap[up]!
      k = up
    }
    heap[k] = n
  }
  const pop = () => {
    const top = heap[0]!
    const last = heap.pop()!
    if (!heap.length) return top
    let k = 0
    for (;;) {
      let next = 2 * k + 1
      if (next >= heap.length) break
      if (next + 1 < heap.length && heap[next + 1]!.rank < heap[next]!.rank) next++
      if (heap[next]!.rank >= last.rank) break
      heap[k] = heap[next]!
      k = next
    }
    heap[k] = last
    return top
  }
  const best = new Map([[key(0, 0), 0]])
  // 一度広げた所は見直さない。わずかな遠回りと引き換えに、群れの多い所でも早く決まる。
  const done = new Set<number>()
  insert({ i: 0, j: 0, cost: 0, rank: 0 })
  for (let visits = 0; heap.length && visits < 400000; visits++) {
    const n = pop()
    if (done.has(key(n.i, n.j))) continue
    done.add(key(n.i, n.j))
    const here = point(n.i, n.j)
    if (distance(here, to) <= Math.max(near, cell)) {
      const path: Pos[] = near <= cell ? [pos(to)] : []
      for (let v: Node | undefined = n; v?.back; v = v.back) path.push(point(v.i, v.j))
      return path.toReversed()
    }
    for (const [dx, dy] of steps) {
      const i = n.i + dx,
        j = n.j + dy
      if (done.has(key(i, j))) continue
      const p = point(i, j)
      const rate = price(p)
      if (rate === Infinity) continue
      const cost = n.cost + cell * Math.hypot(dx, dy) * rate
      if (cost >= (best.get(key(i, j)) ?? Infinity)) continue
      if (dx && dy && (price(point(i, n.j)) === Infinity || price(point(n.i, j)) === Infinity))
        continue
      best.set(key(i, j), cost)
      insert({ i, j, cost, rank: cost + distance(p, to) * 1.3, back: n })
    }
  }
  return undefined
}
// 画面と同じ入力と選択だけで旅をする。道は毎回この場で探し、座標を試験に書かない。
// peaceful では武器を振らず、避けて歩くだけで切り抜ける。
export function traveller(world: Game, observe?: (g: Game) => void, peaceful = false) {
  let g = world
  let metres = 0
  function fail(reason: string): never {
    const p = g.player
    throw Error(
      reason +
        ' ' +
        JSON.stringify({
          at: pos(p),
          tick: g.tick,
          hour: clock(),
          hp: p.hp,
          stamina: p.stamina,
          notice: g.notice,
          foes: g.actors.filter((a) => a.hp > 0 && distance(a, p) < 5).map((a) => [a.id, a.name]),
          near: nearby(g, p, 1.2).map((b) => b.id + ' ' + b.name),
        }),
    )
  }
  const clock = () => (g.time / 3600) % 24
  function tick(input: Partial<Controls> & { aim: Pos }) {
    const before = pos(g.player)
    step(g, { ...idle, ...input })
    observe?.(g)
    if (g.player.floor === before.floor) metres += distance(before, g.player)
    if (g.player.hp <= 0) fail('旅の途中で倒れた')
  }
  const foes = (r: number) =>
    g.actors.filter(
      (a) => isThreat(a) && a.floor === g.player.floor && !a.z && distance(a, g.player) < r,
    )
  const hunting = (a: Actor) =>
    !!(a.windup || a.combat?.quarry === g.player.id || a.combat?.aggressor)

  // 閉じた戸は開けて通る。まだ気づいていない敵からは離れて歩く。
  // 家具の隙間は体の幅ぎりぎりのことがある。升目を少しずらして、通れる筋を探し直す。
  function route(to: Pos, near: number) {
    const from = pos(g.player)
    const way = trace(from, to, near, body)
    if (way) return way
    for (const [u, v] of nudges) {
      const start = at(from.x + u, from.y + v, from.floor)
      if (blocked(g, start, slim)) continue
      const narrow = trace(start, to, near, slim)
      if (narrow) return [start, ...narrow]
    }
    return undefined
  }
  function trace(from: Pos, to: Pos, near: number, width: number): Pos[] | undefined {
    const wary = foes(60)
      .map((a) => ({ a, r: human(a) ? 5 : 11 }))
      .filter(({ a, r }) => distance(a, to) > r)
    const crowd = g.actors.filter(
      (a) => a.hp > 0 && !a.z && a.floor === g.player.floor && distance(a, g.player) < 9,
    )
    const doors = g.props.filter(
      (b) => closed(b) && b.floor === from.floor && distance(b, from) < 140,
    )
    // 壁際で戦った後は壁に触れた所から歩き出し、狭い目的地へは体の幅いっぱいまで寄る。
    const shut = (p: Pos) =>
      blocked(g, p, distance(p, from) < 0.7 || distance(p, to) < 0.4 ? undefined : width)
    for (const b of doors) b.open = true
    try {
      if (sealed(from, to, near, width, shut)) return undefined
      return search(from, to, near, (p) => {
        if (shut(p)) return Infinity
        let cost = p.floor === 0 && water(p.x, p.y, g.template) === 'ford' ? 3 : 1
        for (const { a, r } of wary) {
          if (Math.abs(a.x - p.x) >= r || Math.abs(a.y - p.y) >= r) continue
          const d = distance(a, p)
          if (d < r) cost += (r - d) * 2
        }
        if (crowd.some((a) => Math.abs(a.x - p.x) < 0.6 && distance(a, p) < 0.6)) cost += 40
        return cost
      })
    } finally {
      for (const b of doors) b.open = false
    }
  }
  // 閂の掛かった家の中などは、目的地の側から調べると早く分かる。
  let closet = { from: '', cells: new Set<number>() }
  function sealed(from: Pos, to: Pos, near: number, width: number, shut: (p: Pos) => boolean) {
    const point = (i: number, j: number) => at(from.x + i * cell, from.y + j * cell, from.floor)
    const place = JSON.stringify([from, g.tick, width])
    if (closet.from !== place) closet = { from: place, cells: new Set() }
    const goal = Math.max(near, cell)
    const ci = Math.round((to.x - from.x) / cell),
      cj = Math.round((to.y - from.y) / cell)
    const span = Math.ceil(goal / cell) + 1
    const queue: [number, number][] = []
    const known = new Set<number>()
    for (let i = ci - span; i <= ci + span; i++)
      for (let j = cj - span; j <= cj + span; j++) {
        if (distance(point(i, j), to) > goal || shut(point(i, j))) continue
        if (!i && !j) return false
        known.add(key(i, j))
        queue.push([i, j])
      }
    if (known.size && [...known].every((k) => closet.cells.has(k))) return true
    for (const [i, j] of queue) {
      if (known.size > 4000) return false
      for (const [dx, dy] of steps) {
        const u = i + dx,
          v = j + dy
        if (!u && !v) return false
        if (known.has(key(u, v)) || shut(point(u, v))) continue
        if (dx && dy && (shut(point(u, j)) || shut(point(i, v)))) continue
        known.add(key(u, v))
        queue.push([u, v])
      }
    }
    for (const k of known) closet.cells.add(k)
    return true
  }

  // 追いつかれずに行ける所のうち、敵から最も離れられる場所へ向かう。
  let escape: { until: number; next: Pos } | undefined
  function retreat(danger: Actor[]) {
    const p = g.player
    const head = (q: Pos) => ({ x: q.x - p.x, y: q.y - p.y })
    if (escape && g.tick < escape.until && distance(p, escape.next) > 0.12) return head(escape.next)
    type Node = { i: number; j: number; far: number; back?: Node }
    const gap = 0.35
    const room = (q: Pos) => Math.min(...danger.map((a) => distance(a, q)))
    const now = room(p)
    const bodies = g.actors.filter(
      (a) => a.hp > 0 && a.floor === p.floor && !a.z && distance(a, p) < 8,
    )
    const queue: Node[] = [{ i: 0, j: 0, far: 0 }]
    const known = new Set([0])
    let best = queue[0]!,
      score = now + 0.4
    for (const n of queue) {
      if (n.far > 7) continue
      for (const [dx, dy] of steps) {
        const i = n.i + dx,
          j = n.j + dy
        const k = i * 1000 + j
        if (known.has(k)) continue
        const q = at(p.x + i * gap, p.y + j * gap, p.floor)
        const far = n.far + gap * Math.hypot(dx, dy)
        if (blocked(g, q) || room(q) < Math.min(now - 0.05, 0.8)) continue
        if (bodies.some((a) => distance(a, q) < 0.62 && distance(a, q) < distance(a, p))) continue
        if (danger.some((a) => distance(a, q) < Math.min(far * 0.75, 3))) continue
        known.add(k)
        const next: Node = { i, j, far, back: n }
        queue.push(next)
        if (room(q) > score) {
          score = room(q)
          best = next
        }
      }
    }
    let n = best
    while (n.back?.back) n = n.back
    if (!n.far) return undefined
    escape = { until: g.tick + 10, next: at(p.x + n.i * gap, p.y + n.j * gap, p.floor) }
    return head(escape.next)
  }
  // 構えた相手からは離れ、振り終えたところを打つ。息が切れたら、歩いて間合いを保ちながら整える。
  let winded = false
  function duel(near: Actor[]) {
    const p = g.player
    const foe = near.reduce((a, b) => (distance(a, p) <= distance(b, p) ? a : b))
    const hand = p.items.find((s) => s.slot === 'hand')?.item ?? ''
    const cost = design.weapons.find((w) => w.id === hand)?.stamina ?? 16
    // 踏み込みのぶれを見込み、届く距離より少し内側で振る。
    const range = (design.weapons.find((w) => w.id === hand)?.rangeM ?? 1) - 0.1
    const d = distance(foe, p)
    const threat = near.filter((a) => a.windup && distance(a, p) < 1.6)
    const shield = p.items.some((s) => s.slot === 'off' && s.wear !== 0 && s.item !== 'torch')
    if (p.stamina < cost + 2) winded = true
    if (p.stamina > 65 || (d > 6 && p.stamina > 50)) winded = false
    // 正面の一人だけなら盾で受け、囲まれたら退く。
    if (threat.length === 1 && shield && p.stamina > 24) {
      tick({ guard: true, aim: pos(threat[0]!) })
      return
    }
    const run = !!threat.length && !p.cooldown && p.stamina > 6
    if (threat.length || (winded && d < 4)) {
      const way = threat.length ? (dodge(near) ?? retreat(near)) : (retreat(near) ?? dodge(near))
      if (way) tick({ ...way, run, aim: pos(foe) })
      // 逃げ場がなければ打つ。打つ力もなければ、押し返して隙間を作る。
      else {
        const attack = !p.cooldown && d < range && p.stamina >= cost
        const shove = !attack && !p.cooldown && p.stamina >= 24 && d < 1.2
        tick({ attack, push: shove, aim: pos(foe) })
      }
      return
    }
    // 振り終えた隙には踏み込む。それ以外は、手の届く距離の外で待って先に打つ。
    const open = (foe.cooldown ?? 0) > 10
    const attack = !winded && d < range && !p.cooldown
    const close = d > (open || range < 1.2 ? range * 0.85 : range)
    const back = !open && p.cooldown && !p.windup && d < 1.3 ? dodge(near) : undefined
    tick({
      ...(back ?? (close && !winded ? { x: foe.x - p.x, y: foe.y - p.y } : {})),
      attack,
      aim: pos(foe),
    })
  }
  // 半歩先の空いた所のうち、どの敵からも離れられる向きへ動く。
  function dodge(near: Actor[]) {
    const p = g.player
    const bodies = g.actors.filter(
      (a) => a.hp > 0 && a.floor === p.floor && !a.z && distance(a, p) < 3,
    )
    const open = (q: Pos) =>
      !blocked(g, q) && !bodies.some((a) => distance(a, q) < 0.6 && distance(a, q) < distance(a, p))
    let best: { x: number; y: number } | undefined
    let score = Math.min(...near.map((a) => distance(a, p))) + 0.1
    for (let i = 0; i < 24; i++) {
      const x = Math.cos((i * Math.PI) / 12),
        y = Math.sin((i * Math.PI) / 12)
      const ahead = (r: number) => at(p.x + x * r, p.y + y * r, p.floor)
      if (!open(ahead(0.15)) || !open(ahead(0.4)) || !open(ahead(0.8))) continue
      // 行き止まりへ下がらないよう、その先が空いている向きを少し優先する。
      const value =
        Math.min(...near.map((a) => distance(a, ahead(0.8)))) +
        (open(ahead(1.4)) ? 0.15 : 0) +
        (open(ahead(2.2)) ? 0.15 : 0)
      if (value > score) {
        score = value
        best = { x, y }
      }
    }
    return best
  }
  // 翼をたたまれたら離れて降下を長くさせ、降り始めたら帯の横へ走り抜ける。
  function evade() {
    const p = g.player
    const flier = g.actors.find(
      (a) =>
        ['warn', 'dive'].includes(a.combat?.flight?.phase ?? '') &&
        a.floor === p.floor &&
        !!a.target &&
        distance(a.target, p) < 2.6,
    )
    // 重い一撃は骨を折る。大きな相手が振り上げたら、届かない所まで走る。
    const brute = foes(4).find(
      (a) => a.windup && !beaten(a) && distance(a, p) < (tempo(a.name)?.reach ?? 0) + 0.7,
    )
    const from = brute ?? (inside(g, p) ? undefined : flier)
    if (!from) return false
    p.crouch = false
    const line = Math.atan2(p.y - from.y, p.x - from.x)
    const turns = from.combat?.flight?.phase === 'dive' ? [2, -2, 1, -1] : [0, 1, -1, 2, -2]
    for (const turn of turns) {
      const x = Math.cos(line + (turn * Math.PI) / 4),
        y = Math.sin(line + (turn * Math.PI) / 4)
      if ([0.3, 0.7, 1.2].some((r) => blocked(g, at(p.x + x * r, p.y + y * r, p.floor)))) continue
      tick({ x, y, run: p.stamina > 2, aim: pos(from) })
      return true
    }
    return false
  }
  // 手の武器が折れたら、持っている中でいちばん重い近接武器に替える。
  const melee = [
    'mace',
    'sword',
    'axe',
    'greatsword',
    'hammer',
    'club',
    'bill',
    'staff',
    'knife',
    'crudeStaff',
  ]
  function arm() {
    const p = g.player
    // 板を抱えたままでは振れないので、足元に置く。
    for (const s of p.items.filter((i) => isBulky([i]))) transfer(g, s.id, null)
    const held = p.items.find((s) => s.slot === 'hand')
    if (held && melee.includes(held.item) && held.wear !== 0) return true
    const next = melee.flatMap((name) => p.items.filter((s) => s.item === name && s.wear !== 0))[0]
    if (next && next !== held) equip(g, next.id)
    return !!next
  }
  const visible = (a: Actor) => !barrier(g, g.player, a, 'sight')
  function pressed(r = 3.2) {
    return foes(r).filter((a) => hunting(a) && visible(a))
  }
  // 追ってくる人型と猟犬は迎え撃つ。大きな怪物からは走って離れる。
  // 歩いている間に三体以上に囲まれそうなら、立ち止まらずに先へ抜ける。
  function defend(passing = false, limit = 1500) {
    if (peaceful) {
      const near = pressed(1.6)
      const way = near.length ? dodge(near) : undefined
      if (way) tick({ ...way, run: g.player.stamina > 6, aim: pos(near[0]!) })
      return false
    }
    if (laid.length) regear()
    if (!arm()) {
      // 振れる武器がなければ、引き離すしかない。
      if (!passing && !shaking && !g.player.floor) shake()
      return false
    }
    const end = g.tick + limit
    while (g.tick < end) {
      const near = pressed(4.5)
      if (!near.length) break
      if (evade()) continue
      const fair = near.filter(beaten)
      if ((fair.length > 2 || fair.length < near.length) && !g.player.floor) {
        if (!passing && !shaking) shake()
        return false
      }
      if (fair.length) duel(fair)
      else return false
    }
    tend()
    return true
  }
  const carried = (item: string) => g.player.items.find((s) => s.item === item)
  // 出血を止め、噛み傷は革袋の水で洗う。
  function tend() {
    for (let i = 0; i < 2; i++) {
      const p = g.player
      if ((!p.bleeding && p.bite === undefined) || work(g) || pressed(6).length) return
      if (!p.bleeding && !carried('flask')?.water) return
      const cloth = carried('clean') ?? carried('bandage')
      if (!cloth) return
      use(g, cloth.id)
      finish()
    }
  }
  function finish() {
    while (work(g)) {
      tick({ aim: pos(g.player) })
      if (pressed().length) defend()
    }
  }
  function wait(n: number) {
    for (let i = 0; i < n; i++) {
      if (pressed().length) defend()
      if (!evade()) tick({ aim: pos(g.player) })
    }
  }
  function openWay() {
    const door = nearby(g, g.player, 1).find((b) => closed(b) && reach(g).includes(b))
    if (door) act(door, '開ける')
  }

  // 気づかれるまでは身を屈めて動く。
  function sneak(move: () => void) {
    g.player.crouch = true
    try {
      move()
    } finally {
      g.player.crouch = false
    }
  }
  // 眠る者のいる家からは、来た時と同じように忍び出る。
  function leave() {
    const p = g.player
    const home = inside(g, p)
    if (!home || p.floor || !foes(12).length) return
    const out = Array.from({ length: 32 }, (_, i) =>
      at(home.x + 12 * Math.cos((i * Math.PI) / 16), home.y + 12 * Math.sin((i * Math.PI) / 16)),
    )
      .filter((q) => !blocked(g, q, 0.6) && !inside(g, q))
      .map((q) => ({
        q,
        rank: distance(q, p) + 15 * foes(40).filter((a) => distance(a, q) < 9).length,
      }))
      .toSorted((a, b) => a.rank - b.rank)
    sneak(() => out.slice(0, 6).some(({ q }) => go(q, 1.5)))
  }
  function rally() {
    while (g.player.stamina < 95 && !pressed(8).length) tick({ aim: pos(g.player) })
  }
  // near まで歩く。止められたら道を引き直す。
  function walk(to: Pos, near = 0.2, hurry = false) {
    if (!go(to, near, hurry)) fail('道がない ' + JSON.stringify(to))
  }
  // 家の中で追い付かれそうなら、表の戸を閉め、裏口の横木を抜いて逃げ道を作る。
  function slip() {
    const p = g.player
    const home = inside(g, p)
    if (!home || p.floor) return
    const doors = g.props.filter((b) => b.kind === 'door' && b.house === home.id && b.hp > 0)
    // 戸の内側、手の届く所。
    const within = (b: Prop) =>
      Math.abs(b.y - home.y) > Math.abs(b.x - home.x)
        ? at(b.x, b.y + Math.sign(home.y - b.y) * 0.8)
        : at(b.x + Math.sign(home.x - b.x) * 0.8, b.y)
    const first = (b: Prop, lead: number) =>
      !foes(24).some((a) => distance(a, b) < distance(p, b) + lead)
    for (const b of doors)
      if (b.open && first(b, 2.5) && go(within(b), 0.3) && b.open && reach(g).includes(b))
        act2(b, '閉める')
    const rear = doors.find((b) => b.name === '裏木戸' && b.barred && !b.reinforced)
    if (rear && first(rear, 0) && go(within(rear), 0.3) && reach(g).includes(rear))
      act2(rear, '横木を抜く')
  }
  const crowd = (q: Pos) =>
    g.actors.filter((a) => a.hp > 0 && isThreat(a) && !a.floor && distance(a, q) < 16).length
  // 群れに追われ続けたら、持ち場から離れた所まで引き離し、諦めるのを待つ。
  let shaking = false
  function shake() {
    const chase = foes(16).filter(hunting)
    if (shaking || !chase.length) return
    shaking = true
    const x = chase.reduce((n, a) => n + a.home.x, 0) / chase.length,
      y = chase.reduce((n, a) => n + a.home.y, 0) / chase.length
    const spots = Array.from({ length: 48 }, (_, i) => {
      const r = i < 24 ? 42 : 52
      return at(x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12))
    })
      .filter((q) => !blocked(g, q, 0.6) && !inside(g, q))
      .map((q) => ({ q, rank: crowd(q) * 12 + distance(q, g.player) }))
      .toSorted((a, b) => a.rank - b.rank)
    slip()
    for (const { q } of spots.slice(0, 6)) if (!g.player.floor && go(q, 2)) break
    for (let i = 0; i < 900 && foes(24).some(hunting) && !pressed().length; i++)
      tick({ aim: pos(g.player) })
    shaking = false
  }
  // 戸口や路地を塞ぐ体は、押しても奥へ戻るだけなので打って退ける。
  function unplug(to: Pos) {
    const p = g.player
    const plug = foes(1.3).find(
      (a) => beaten(a) && (a.x - p.x) * (to.x - p.x) + (a.y - p.y) * (to.y - p.y) > 0 && visible(a),
    )
    if (peaceful || !plug || p.cooldown || !arm()) return
    const hand = p.items.find((s) => s.slot === 'hand')?.item
    if (p.stamina >= (design.weapons.find((w) => w.id === hand)?.stamina ?? 16))
      tick({ attack: true, aim: pos(plug) })
  }
  // 歩く間に戸へ横木を掛けられるなどして道が絶えたら、偽を返す。
  function go(to: Pos, near: number, hurry = false) {
    const p = g.player
    if (to.floor !== p.floor) fail('別の階へは歩けない')
    // 追われて逃げている間は、歩くのに掛かる時間に数えない。
    let left = 1500 + Math.ceil(distance(p, to) * (p.crouch ? 110 : 80))
    const until = g.tick + left + 20000
    const quiet = p.crouch
    let running = false
    let chased = 0
    let cover = 0
    const airborne = () =>
      g.actors.some((a) => a.hp > 0 && a.name === 'ワイバーン' && distance(a, p) < 45 && hunting(a))
    for (let last = -1; distance(p, to) > Math.max(near, 0.12);) {
      if (g.tick === last) {
        left -= 5
        tick({ aim: to })
      }
      last = g.tick
      // 三体以上に囲まれる前に、走れるうちに引き離す。追われたまま行き止まりの家へは入らない。
      const lair = foes(60).some((a) => distance(a, to) < 8 && !hunting(a))
      const trap =
        inside(g, to) && !inside(g, p) && foes(18).filter(hunting).length > (lair ? 0 : 2)
      if ((chased > 45 || trap) && !shaking && !peaceful && !p.floor) {
        shake()
        left += 900
        chased = 0
        p.crouch = quiet
      }
      if (left < 0 || g.tick > until) fail('時間内に着けない ' + JSON.stringify(to))
      // 空から狙われている間は、屋根の下で諦めるのを待つ。
      if (cover < 4500 && inside(g, p) && !inside(g, to) && airborne()) {
        cover++
        tick({ aim: to })
        if (pressed().length) defend()
        continue
      }
      const path = route(to, near)
      if (!path) return false
      // 狭い隙間では、筋から外れないよう身を屈めて少しずつ進む。
      const tight = !!path[0] && distance(p, path[0]) < 0.1
      const low = p.crouch
      if (tight) p.crouch = true
      let stalled = 0
      const replan = g.tick + 75
      for (const q of path) {
        while (distance(p, q) > (tight ? 0.025 : 0.11) && stalled < 12) {
          let dodged = false
          while (evade()) dodged = true
          if (dodged) break
          if (p.crouch && pressed(5).length) p.crouch = false
          // 歩いて引き離せる相手には構わず、手の届く所まで来た者だけを相手にする。
          if (pressed(1.7).length) {
            if (defend(true)) break
          }
          if (p.bleeding || p.bite !== undefined) tend()
          if (p.water < 35 && !work(g) && !foes(8).length) sip()
          if (p.stamina < 25) running = false
          if (p.stamina > 90) running = true
          const before = pos(p)
          tick({
            x: q.x - p.x,
            y: q.y - p.y,
            // 走る足音は10 m先まで届く。眠った群れの近くでは歩く。
            run: !p.crouch && running && (hurry || foes(14).some(hunting) || !foes(18).length),
            aim: q,
          })
          if (pressed(7).length > 2 || pressed(5).some((a) => !beaten(a))) chased++
          if (!foes(16).some(hunting)) left--
          if (distance(p, before) < 0.01) {
            stalled++
            if (stalled > 3) unplug(q)
            // 戸の前で追い付かれたら、開ける前に片を付ける。
            if (pressed().length) defend()
            openWay()
          } else stalled = 0
        }
        if (stalled >= 12 || distance(p, q) > 0.6) break
        if (g.tick > replan && foes(16).some((a) => g.tick > replan + 150 || hunting(a))) break
      }
      if (tight) p.crouch = low
      if (stalled >= 12) tick({ aim: to, push: true })
    }
    return true
  }
  function road(a: string, b: string) {
    const from = centre(a),
      to = centre(b)
    const line = g.roads
      .slice(0, 7)
      .map((r) => r.points)
      .find((l) => ends(l, from, to) || ends(l, to, from))
    if (!line) fail('街道がない ' + a + b)
    return distance(line[0]!, from) < 1 ? line : line.toReversed()
  }
  // 街道の折れ点を順にたどる。
  function travel(a: string, b: string) {
    const points = road(a, b)
    let first = 0
    for (const [i, q] of points.entries())
      if (distance(q, g.player) < distance(points[first]!, g.player)) first = i
    for (const q of points.slice(first)) walk(at(q.x, q.y), 2.5)
  }

  // 気づかれにくい距離から姿を確かめる。
  function glimpse(a: Actor, r = 13) {
    const p = g.player
    const clear = () => distance(p, a) <= r && !hidden(g, p, a)
    for (let ring = r - 1; !clear() && ring > 4; ring -= 2) {
      const spots = Array.from({ length: 24 }, (_, i) =>
        at(
          a.x + ring * Math.cos((i * Math.PI) / 12),
          a.y + ring * Math.sin((i * Math.PI) / 12),
          a.floor,
        ),
      ).filter((q) => !blocked(g, q, body) && !inside(g, q) && !hidden(g, q, a))
      spots.sort((q, b) => distance(q, p) - distance(b, p))
      const spot = spots.find((q) => route(q, 0.5))
      if (spot) walk(spot, 0.5)
    }
    if (!clear()) fail('姿を見られない ' + a.id + a.name)
  }

  // 手の届く所まで行く。家の物なら同じ部屋に入る。
  function approach(b: Prop) {
    if (come(b)) return
    fail('手が届かない ' + b.id + ' ' + b.name)
  }
  function come(b: Prop) {
    const room = inside(g, b)
    for (const extra of [0.55, 0.8, 1.05]) {
      const spots: Pos[] = []
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12
        const q = at(
          b.x + Math.cos(a) * (b.w / 2 + extra),
          b.y + Math.sin(a) * (b.h / 2 + extra),
          b.floor,
        )
        const wall = barrier(g, q, b, 'sight')
        if (blocked(g, q, body) || (wall && wall !== b)) continue
        if (b.kind !== 'door' && room && inside(g, q) !== room) continue
        spots.push(q)
      }
      spots.sort((q, r) => distance(q, g.player) - distance(r, g.player))
      for (const q of spots) {
        if (!go(q, 0.1)) continue
        if (reach(g).includes(b)) return true
      }
    }
    return false
  }
  function offer(b: Prop, verb: string) {
    const open = choices(g, b, () => {}).filter((o) => !o.disabled && o.name.includes(verb))
    return open.find((o) => o.name === verb) ?? open[0]
  }
  function act(b: Prop, verb: string) {
    const option = offer(b, verb)
    if (!option)
      fail(
        '選べない ' +
          b.id +
          ' ' +
          verb +
          choices(g, b, () => {})
            .map((o) => o.name + (o.detail ?? ''))
            .join('、'),
      )
    option.start()
    finish()
    // 戸が開き切るまで待つ。
    if (b.kind === 'door') for (let i = 0; i < 90 && !b.open && b.hp > 0; i++) tick({ aim: pos(b) })
  }
  function visit(b: Prop, verb: string, done?: () => boolean, ready?: () => void) {
    for (let i = 0; i < 6; i++) {
      approach(b)
      if (pressed().length) defend()
      ready?.()
      act(b, verb)
      if (!done || done()) return
    }
    fail('終わらない ' + b.name + ' ' + verb)
  }
  const prop = (id: string) => g.props.find((b) => b.id === id) ?? fail('ない ' + id)
  function find(name: string, area: Pos, ok?: (b: Prop) => boolean) {
    const found = g.props
      .filter((b) => b.name === name && b.hp > 0 && distance(b, area) < 160 && (!ok || ok(b)))
      .toSorted((a, b) => distance(a, area) - distance(b, area))[0]
    return found ?? fail('ない ' + name)
  }
  function take(b: Prop, item: string, count?: number) {
    if (!reach(g).includes(b)) approach(b)
    const s = b.items.find((i) => i.item === item) ?? fail(b.name + 'にない ' + item)
    const held = () => g.player.items.reduce((n, i) => n + (i.item === item ? i.count : 0), 0)
    const had = held()
    transfer(g, s.id, b, count)
    if (held() <= had) fail('取れない ' + item)
    return s.id
  }
  function put(b: Prop, item: string) {
    if (!reach(g).includes(b)) approach(b)
    const s = carried(item) ?? fail('持っていない ' + item)
    transfer(g, s.id, b)
    if (!b.items.some((i) => i.id === s.id)) fail('置けない ' + item)
  }
  // 近い棚や箱から順に、足りない分を集める。
  function gather(item: string, count: number, area: Pos, r = 60) {
    const have = () => g.player.items.reduce((n, s) => (s.item === item ? n + s.count : n), 0)
    const boxes = g.props
      .filter(
        (b) =>
          b.floor === 0 &&
          distance(b, area) < r &&
          ['shelf', 'crate', 'bag', 'cart', 'hearth'].includes(b.kind) &&
          b.items.some((s) => s.item === item),
      )
      .toSorted((a, b) => distance(a, g.player) - distance(b, g.player))
    for (const b of boxes) {
      if (have() >= count) return
      if (!reachable(b)) continue
      for (const s of b.items.filter((i) => i.item === item)) {
        if (have() < count) transfer(g, s.id, b, Math.min(s.count, count - have()))
        wait(1)
      }
    }
    if (have() < count) fail('集まらない ' + item + ' ' + have() + '/' + count)
  }
  function reachable(b: Prop) {
    try {
      approach(b)
      return true
    } catch (e) {
      if (g.player.hp <= 0) throw e
      return false
    }
  }
  function drop(item: string, id = carried(item)?.id) {
    const s = g.player.items.find((i) => i.id === id)
    if (s) transfer(g, s.id, null)
  }
  // 両手で運ぶ材料を足りるまで集め、作業する物の前に下ろす。
  function haul(to: Prop, item: string, count: number, from: () => Prop | undefined) {
    const near = () =>
      g.props
        .filter((b) => b.kind === 'bag' && b.floor === to.floor && distance(b, to) < 2.4)
        .reduce((n, b) => n + b.items.reduce((m, s) => m + (s.item === item ? s.count : 0), 0), 0)
    for (let i = 0; i < 12 && near() < count; i++) {
      const b = from() ?? fail('材料がない ' + item)
      // 外した壁の板が、作業する物の前に落ちることもある。
      if (near() >= count) break
      approach(b)
      free()
      take(b, item, Math.min(count - near(), b.items.find((s) => s.item === item)!.count))
      approach(to)
      if (carried(item)) drop(item)
    }
    approach(to)
  }
  // 背にも袋にも入らない物は足元に置き、作業の後で拾い直す。
  let laid: string[] = []
  function free() {
    for (const slot of ['hand', 'off'] as const) {
      const s = g.player.items.find((i) => i.slot === slot)
      if (!s) continue
      equip(g, s.id)
      if (!g.player.items.some((i) => i.slot === slot)) continue
      transfer(g, s.id, null)
      laid.push(s.id)
    }
  }
  function regear() {
    // 拾いに戻る途中で襲われても、もう一度拾いに戻ろうとしない。
    const left = laid
    laid = []
    for (const id of left) {
      const b = g.props.find((q) => q.items.some((s) => s.id === id))
      if (!b) fail('置いた物がない ' + id)
      if (!reach(g).includes(b)) approach(b)
      transfer(g, id, b)
    }
    arm()
    const shield = carried('shield')
    if (shield && shield.slot !== 'off') equip(g, shield.id)
  }
  // 近くの木壁を外し、落ちた板を使う。
  function timber(to: Prop) {
    const loose = () =>
      g.props.find(
        (b) =>
          b.kind === 'bag' &&
          b.floor === to.floor &&
          distance(b, to) < 62 &&
          distance(b, to) >= 2.4 &&
          b.items.some((s) => s.item === 'plank'),
      )
    if (loose()) return loose()
    // 金槌の音は群れを呼ぶ。敵のいない家の壁を選ぶ。
    const rank = (b: Prop) =>
      distance(b, to) +
      20 * g.actors.filter((a) => isThreat(a) && !a.floor && a.hp > 0 && distance(a, b) < 14).length
    const walls = g.props
      .filter((b) => b.kind === 'wall' && b.name === '木壁' && b.hp > 0 && distance(b, to) < 60)
      .map((b) => ({ b, rank: rank(b) }))
      .toSorted((a, b) => a.rank - b.rank)
      .map((w) => w.b)
    for (const b of walls) {
      if (!reachable(b)) continue
      // 壁を外す間だけ金槌に持ち替える。
      const ready = () => {
        if (carried('mallet')?.slot === 'hand') return
        free()
        wield('mallet')
      }
      ready()
      if (!choices(g, b, () => {}).some((o) => !o.disabled && o.name.startsWith('木壁を外す')))
        continue
      visit(b, '木壁を外す', () => b.hp <= 0, ready)
      if (loose()) return loose()
    }
    return undefined
  }
  function pick(b: Prop, id: string) {
    const s = b.items.find((i) => i.id === id)
    if (s) transfer(g, id, b)
    wait(1)
  }
  function pickUp(b: Prop, items: string[]) {
    approach(b)
    for (const item of items) take(b, item)
  }
  // 袋を背負い替える。前の袋は箱に残す。
  function swap(b: Prop, item: string) {
    approach(b)
    const s = b.items.find((i) => i.item === item) ?? fail('ない ' + item)
    transfer(g, s.id, b)
    if (carried(item)?.slot !== 'bag') fail('背負えない ' + item)
  }
  // 刃が半分まで減ったら、持っている砥石で研ぐ。
  function sharpen() {
    const blade = g.player.items.find((s) => s.slot === 'hand')
    if (!blade) return
    const wear = () => carried(blade.item)?.wear ?? 99
    for (let last = 0; wear() < 45 && wear() !== last && carried('whetstone');) {
      last = wear()
      craft('を直す')
    }
  }
  function ferry(b: Prop, to: Pos, steer: (q: Pos) => void) {
    const until = g.tick + 600 + distance(b, to) * 20
    while (distance(b, to) > 0.3) {
      if (g.tick > until || g.player.ride !== b.id) fail('運べない ' + b.name)
      steer(b)
    }
  }
  function push(b: Prop, to: Pos) {
    ferry(b, to, () => tick({ x: to.x - b.x, y: to.y - b.y, aim: to }))
  }
  // 水路の岸と流木を避けて漕ぐ。
  function row(b: Prop, to: Pos) {
    const logs = g.props.filter((p) => p.name === '流木' && Math.abs(p.y - to.y) < 40)
    const canal = (x: number, y: number) => water(x, y, g.template) === 'canal'
    const path = search(pos(b), to, 0.6, (p) =>
      canal(p.x - b.w / 2 - 0.1, p.y - b.h / 2 - 0.1) &&
      canal(p.x + b.w / 2 + 0.1, p.y + b.h / 2 + 0.1) &&
      !logs.some(
        (l) =>
          Math.abs(l.x - p.x) < (b.w + l.w) / 2 + 0.25 &&
          Math.abs(l.y - p.y) < (b.h + l.h) / 2 + 0.25,
      )
        ? 1
        : Infinity,
    )
    if (!path) fail('水路が通れない')
    // 岸に沿う停泊位置には舟の余白がないので、最後だけまっすぐ寄せる。
    for (const q of [...path, to]) ferry(b, q, () => tick({ x: q.x - b.x, y: q.y - b.y, aim: q }))
  }
  function craft(name: string) {
    const r = recipes(g).find((i) => i.name.includes(name)) ?? fail('作れない ' + name)
    r.start()
    finish()
  }
  function wield(item: string) {
    const s = carried(item) ?? fail('持っていない ' + item)
    if (s.slot !== 'hand') equip(g, s.id)
    if (carried(item)?.slot !== 'hand') fail('持てない ' + item)
  }
  function stairs(b: Prop) {
    const floor = g.player.floor
    for (let i = 0; i < 5 && g.player.floor === floor; i++) {
      approach(b)
      act(b, '通り抜ける')
      if (g.player.floor === floor) wait(20)
    }
    if (g.player.floor === floor) fail('階を移れない ' + b.id)
    wait(1)
  }
  function drink(well: Prop) {
    approach(well)
    for (let i = 0; i < 4 && g.player.water < 95; i++) {
      act(well, 'その場で水を飲む')
      wait(2)
    }
    const flask = carried('flask')
    if (flask && (flask.water ?? 0) < 4) act(well, '革袋に水をくむ')
  }
  function sip() {
    const flask = carried('flask')
    if (!flask?.water || flask.dirty) return
    use(g, flask.id)
    finish()
  }
  function eat() {
    for (const item of ['bread', 'cooked', 'roast', 'meat', 'apple'])
      while (g.player.food < 75 && carried(item)) {
        const before = g.player.food
        use(g, carried(item)!.id)
        finish()
        wait(1)
        if (g.player.food <= before) break
      }
  }
  // 戸を閉め、寝台で朝まで休む。起こされたら迎え撃ってから眠り直す。
  function sleep(bed: Prop, hour: number) {
    const door = () =>
      g.props.filter((b) => b.kind === 'door' && b.house === bed.house && b.open && b.hp > 0)
    const until = g.time + ((hour * 3600 - (g.time % 86400) + 86400) % 86400)
    const limit = g.tick + 120000
    while (g.time < until - 60) {
      if (g.tick > limit) fail('眠れない ' + bed.id)
      for (const b of door()) {
        approach(b)
        act2(b, '閉める')
      }
      approach(bed)
      if (g.player.water < 30 && carried('flask')?.water) {
        use(g, carried('flask')!.id)
        finish()
      }
      const left = (until - g.time) / 3600
      const hours = left >= 6 ? 6 : left >= 3 ? 3 : 1
      act2(bed, restNames[hours]!)
      if (!g.player.rest) {
        wait(150)
        continue
      }
      while (g.player.rest > 0 && g.time < until && !pressed().length) tick({ aim: pos(bed) })
      if (pressed().length) defend()
    }
    while (g.time < until) wait(1)
  }
  function act2(b: Prop, verb: string) {
    const option = offer(b, verb)
    if (!option) return false
    option.start()
    wait(1)
    return true
  }
  function reload() {
    const text = JSON.stringify(g)
    g = parse(text)
    if (JSON.stringify(g) !== text) fail('再読込で状態が変わった')
    return text
  }
  return {
    get g() {
      return g
    },
    get metres() {
      return metres
    },
    clock,
    road,
    melee,
    act,
    arm,
    act2,
    approach,
    carried,
    craft,
    free,
    regear,
    haul,
    timber,
    defend,
    drink,
    drop,
    eat,
    fail,
    find,
    finish,
    foes,
    gather,
    glimpse,
    pick,
    pickUp,
    prop,
    push,
    put,
    reachable,
    row,
    rally,
    sharpen,
    sneak,
    leave,
    swap,
    reload,
    route,
    sleep,
    stairs,
    take,
    tick,
    travel,
    visit,
    wait,

    walk,
    wield,
    recipes: () => recipes(g),
    notify: (s: string) => notify(g, s),
  }
}
export type Traveller = ReturnType<typeof traveller>
