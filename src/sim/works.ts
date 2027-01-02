import { keysOf } from '../core/keys.ts'
import { clamp, dist, toward, wrap } from '../core/math.ts'
import { dry } from '../world/land.ts'
import type { Box, Deck, Pos } from '../world/site.ts'
import { count, drop, give, has, stackOf, take } from './bag.ts'
import type { Game } from './game.ts'
import { ahead } from './game.ts'
import type { Input } from './input.ts'
import type { Offer } from './offers.ts'
import { harmHero } from './hurt.ts'
import { hurtFoe } from './strike.ts'
import { foeOf } from './data/foes.ts'
import { tumble } from './foes/move.ts'
import { rate, type Built, type Hero, type Vehicle } from './state.ts'

// 荷車とボート、罠、建てた物。
export type Plan = {
  name: string
  needs: readonly (readonly [string, number])[]
  time: number
  hp: number
  part: string
  // 上に載せる物は、支えの上にしか置けない。
  up?: boolean
  text: string
}
export const plans: Record<Built['kind'], Plan> = {
  post: {
    name: '柱',
    needs: [['wood', 2]],
    time: 60,
    hp: 80,
    part: 'joist',
    text: '屋根と床を支える。',
  },
  wall: {
    name: '板壁',
    needs: [
      ['plank', 3],
      ['nails', 6],
    ],
    time: 110,
    hp: 120,
    part: 'plank',
    text: '視線と音を遮る。',
  },
  fence: {
    name: '逆茂木',
    needs: [
      ['wood', 2],
      ['rope', 1],
    ],
    time: 90,
    hp: 90,
    part: 'palisadeStakes',
    text: '走ってくる者を止める。',
  },
  door: {
    name: '戸',
    needs: [
      ['plank', 3],
      ['nails', 8],
    ],
    time: 120,
    hp: 70,
    part: 'door',
    text: '開け閉めできる。',
  },
  spikes: {
    name: '杭の罠',
    needs: [['wood', 2]],
    time: 80,
    hp: 40,
    part: 'spearRow',
    text: '踏んだ者の脚を傷つける。',
  },
  roof: {
    name: '屋根',
    needs: [
      ['plank', 2],
      ['wood', 1],
      ['nails', 4],
    ],
    time: 120,
    hp: 60,
    part: 'plank',
    up: true,
    text: '雨を防ぐ。近くに柱か壁が要る。',
  },
  floor: {
    name: '床',
    needs: [
      ['plank', 2],
      ['nails', 4],
    ],
    time: 100,
    hp: 80,
    part: 'plank',
    up: true,
    text: '高い所に立てる。近くに柱か壁が要る。',
  },
  chest: {
    name: '箱',
    needs: [
      ['plank', 2],
      ['nails', 4],
    ],
    time: 90,
    hp: 60,
    part: 'chest',
    text: '物をしまっておける。',
  },
  bed: {
    name: '寝床',
    needs: [
      ['cloth', 3],
      ['wood', 2],
    ],
    time: 90,
    hp: 40,
    part: 'cot',
    text: '横になれる。',
  },
  fire: {
    name: '焚き火',
    needs: [
      ['wood', 2],
      ['stone', 3],
    ],
    time: 60,
    hp: 30,
    part: 'brazier',
    text: '暖まり、煮炊きができる。',
  },
}
export const kinds = keysOf(plans)
export const idOf = (b: Built) => `built/${b.id}`
const roofZ = 2.35
export function raise(g: Game, b: Built) {
  const c = Math.cos(b.turn),
    s = Math.sin(b.turn)
  const box = (hw: number, hd: number, z1: number, o: Partial<Box> = {}): Box => ({
    layer: b.layer,
    x: b.x,
    y: b.y,
    c,
    s,
    hw,
    hd,
    z0: b.z,
    z1: b.z + z1,
    look: z1 > 1.5,
    open: false,
    stuff: 'wood',
    item: -1,
    when: undefined,
    ...o,
  })
  const deck = (z: number): Deck => ({
    layer: b.layer,
    x: b.x,
    y: b.y,
    c,
    s,
    hw: 1,
    hd: 1,
    z: b.z + z,
    rise: 0,
    stuff: 'wood',
    item: -1,
    when: undefined,
  })
  const boxes: Box[] = [],
    decks: Deck[] = []
  if (b.kind === 'wall') boxes.push(box(1, 0.08, 2.3))
  if (b.kind === 'door' && !b.open) boxes.push(box(0.55, 0.06, 2.1))
  if (b.kind === 'post') boxes.push(box(0.1, 0.1, 2.4))
  if (b.kind === 'fence') boxes.push(box(0.9, 0.2, 1, { look: false, open: true }))
  if (b.kind === 'chest') boxes.push(box(0.4, 0.25, 0.55, { look: false }))
  if (b.kind === 'fire') boxes.push(box(0.25, 0.25, 0.4, { look: false }))
  if (b.kind === 'roof' || b.kind === 'floor') decks.push(deck(roofZ))
  g.space.set(idOf(b), { boxes, decks })
  g.space.version++
}
const supports = (g: Game, b: { layer: number; x: number; y: number; z: number }) =>
  g.state.built.filter(
    (o) =>
      (o.kind === 'post' || o.kind === 'wall') &&
      o.layer === b.layer &&
      Math.hypot(o.x - b.x, o.y - b.y) < 1.7 &&
      Math.abs(o.z - b.z) < 0.8,
  )
export const needsHammer = (p: Plan) => p.needs.some(([id]) => id === 'nails')
export const holdsHammer = (h: Hero) => has(h, 'hammer') || h.right?.id === 'mace'
export function missingForPlan(h: Hero, p: Plan) {
  if (p.needs.some(([id, n]) => count(h.bag, id) < n)) return '材料が足りない'
  if (needsHammer(p) && !holdsHammer(h)) return '金槌がない'
  return undefined
}
export function canBuild(g: Game, kind: Built['kind'], x: number, y: number): string | undefined {
  const h = g.state.hero,
    p = plans[kind],
    z = g.space.stand(h.layer, x, y, h.z)
  if (Math.hypot(x - h.x, y - h.y) > 3.2) return '遠すぎる'
  if (!p.up && !g.space.free(h.layer, x, y, z, kind === 'wall' || kind === 'fence' ? 0.12 : 0.3, 1))
    return '場所が空いていない'
  if (Math.abs(z - h.z) > 1) return '段差がある'
  if (g.space.depth({ layer: h.layer, x, y, z }) > 0.3) return '水の中には建てられない'
  if (p.up && !supports(g, { layer: h.layer, x, y, z }).length) return '近くに柱か壁が要る'
  return missingForPlan(h, p)
}
// 建てるには時間がかかる。終わった時に、もう一度確かめてから材料を使う。
export function startBuild(g: Game, kind: Built['kind'], x: number, y: number, turn: number) {
  if (canBuild(g, kind, x, y)) return
  const h = g.state.hero
  h.facing = Math.atan2(y - h.y, x - h.x)
  h.task = {
    act: 'build',
    target: kind,
    name: `${plans[kind].name}を組んでいる`,
    t: 0,
    need: plans[kind].time,
    data: [x, y, turn].join(' '),
  }
}
export function build(g: Game, kind: Built['kind'], x: number, y: number, turn: number) {
  const h = g.state.hero
  if (canBuild(g, kind, x, y)) return
  for (const [id, n] of plans[kind].needs) take(h.bag, id, n)
  const b: Built = {
    id: g.nextId(),
    kind,
    layer: h.layer,
    x,
    y,
    z: g.space.stand(h.layer, x, y, h.z),
    turn,
    hp: plans[kind].hp,
  }
  g.state.built.push(b)
  // 建てる所に残っていた木切れは、片付けて使う。
  g.state.wrecks = g.state.wrecks.filter((w) => w.layer !== b.layer || dist(w, b) > 1.6)
  raise(g, b)
  g.sound('nail', b, 17, { by: 'hero', stuff: 'wood' })
}
// 壊れた物の跡を残す数。
const mostWrecks = 60
export function harmBuilt(g: Game, b: Built, by: number) {
  b.hp -= by
  g.sound('pound', b, 14, { by: '', stuff: 'wood' })
  if (b.hp > 0) return
  g.state.built.splice(g.state.built.indexOf(b), 1)
  const { id, kind, layer, x, y, z, turn } = b
  g.state.wrecks.push({ id, kind, layer, x, y, z, turn, t: g.tick })
  if (g.state.wrecks.length > mostWrecks) g.state.wrecks.shift()
  g.space.set(idOf(b), undefined)
  g.space.version++
  g.sound('crash', b, 20, { by: '', stuff: 'wood' })
}
export const vehicle = (g: Game, id: string | undefined) =>
  id ? g.state.vehicles.find((v) => v.id === id) : undefined
export function park(g: Game, v: Vehicle) {
  if (v.kind === 'cart')
    g.space.set(`v/${v.id}`, {
      boxes: [
        {
          layer: v.layer,
          x: v.x,
          y: v.y,
          c: Math.cos(v.turn),
          s: Math.sin(v.turn),
          hw: 0.75,
          hd: 0.45,
          z0: v.z,
          z1: v.z + 0.9,
          look: false,
          open: true,
          stuff: 'wood',
          item: -1,
          when: undefined,
        },
      ],
    })
  g.space.version++
}
export function worksOffers(g: Game, out: Offer[]) {
  const { state } = g,
    h = state.hero
  const boat = vehicle(g, h.boat),
    cart = vehicle(g, h.cart)
  if (boat) {
    const p = shore(g, boat)
    out.push({
      act: 'land',
      target: boat.id,
      text: '岸へ上がる',
      p: h,
      rank: 2,
      main: true,
      ...(p ? {} : { why: '岸が遠い' }),
    })
    out.push({ act: 'cargo', target: boat.id, text: '舟の荷を見る', p: h })
    return
  }
  if (cart) {
    out.push({ act: 'leave', target: cart.id, text: '荷車を離す', p: h, rank: 2 })
    return
  }
  for (const v of state.vehicles) {
    if (v.layer !== h.layer || dist(v, h) > 2.1 || Math.abs(v.z - h.z) > 1.4) continue
    if (v.kind === 'cart') {
      out.push({ act: 'pull', target: v.id, text: '荷車を引く', p: v, rank: 1 })
      out.push({ act: 'cargo', target: v.id, text: '荷台を見る', p: v, rank: 0.8 })
    } else {
      out.push({ act: 'aboard', target: v.id, text: '舟に乗る', p: v, rank: 1.5 })
      out.push({ act: 'cargo', target: v.id, text: '舟の荷を見る', p: v, rank: 0.4 })
    }
  }
  for (const s of state.snares)
    if (s.layer === h.layer && dist(s, h) < 1.3)
      out.push({
        act: 'snare',
        target: String(s.id),
        text: s.caught ? '罠の獲物を外す' : '罠を回収する',
        p: s,
        rank: s.caught ? 1 : -0.3,
      })
  for (const b of state.built) {
    if (b.layer !== h.layer || dist(b, h) > 1.6 || Math.abs(b.z - h.z) > 1.2) continue
    const id = String(b.id)
    if (b.kind === 'door')
      out.push({
        act: 'gate',
        target: id,
        text: b.open ? '戸を閉める' : '戸を開ける',
        p: b,
        rank: 1,
      })
    if (b.kind === 'chest') out.push({ act: 'box', target: id, text: '箱を開ける', p: b, rank: 1 })
    if (b.kind === 'bed') out.push({ act: 'nap', target: id, text: '眠る', p: b, rank: 1 })
    if (b.kind === 'fire') {
      const lit = (state.fires[`b${b.id}`] ?? 0) > state.time
      out.push(
        lit
          ? { act: 'camp', target: id, text: '火を使って作る', p: b, rank: 1 }
          : {
              act: 'light',
              target: id,
              text: '焚き火をつける',
              p: b,
              time: 40,
              rank: 1,
              ...(has(h, 'flint') || h.left?.id === 'torch'
                ? count(h.bag, 'wood')
                  ? {}
                  : { why: '薪がない' }
                : { why: '火打ち石か松明がない' }),
            },
      )
    }
    out.push({
      act: 'pullDown',
      target: id,
      text: `${plans[b.kind].name}を壊す`,
      p: b,
      time: 60,
      rank: -1.4,
    })
  }
}
export function worksUse(g: Game, act: string, target: string, _data?: string): boolean {
  const { state } = g,
    h = state.hero,
    v = vehicle(g, target),
    b = state.built.find((o) => String(o.id) === target)
  switch (act) {
    case 'pull':
      if (!v) return true
      h.cart = v.id
      g.space.set(`v/${v.id}`, undefined)
      g.sound('cart', h, 9, { by: 'hero' })
      return true
    case 'leave':
      if (!v) return true
      delete h.cart
      park(g, v)
      return true
    case 'cargo':
      if (v) {
        state.stores[`v/${v.id}`] = v.load
        g.news.push({ kind: 'panel', panel: 'store', target: `v/${v.id}` })
      }
      return true
    case 'aboard':
      if (!v) return true
      h.boat = v.id
      h.x = v.x
      h.y = v.y
      h.vx = h.vy = 0
      g.sound('oar', h, 7, { by: 'hero' })
      return true
    case 'land': {
      const p = v && shore(g, v)
      if (!v || !p) return true
      delete h.boat
      h.x = p.x
      h.y = p.y
      h.z = p.z
      g.sound('splash', h, 7, { by: 'hero' })
      return true
    }
    case 'snare': {
      const i = state.snares.findIndex((s) => String(s.id) === target)
      if (i < 0) return true
      const [s] = state.snares.splice(i, 1)
      give(h.bag, stackOf('snare'))
      if (s!.caught) give(h.bag, stackOf('meatRaw', 1, state.time))
      return true
    }
    case 'gate':
      if (!b) return true
      b.open = !b.open
      raise(g, b)
      g.sound(b.open ? 'door' : 'doorShut', b, 6, { by: 'hero', stuff: 'wood' })
      return true
    case 'box':
      state.stores[`built/${target}`] ??= []
      g.news.push({ kind: 'panel', panel: 'store', target: `built/${target}` })
      return true
    case 'nap':
      g.news.push({ kind: 'panel', panel: 'sleep', target: `built/${target}` })
      return true
    case 'camp':
      g.news.push({ kind: 'panel', panel: 'craft', target: 'hearth' })
      return true
    case 'light':
      if (!take(h.bag, 'wood')) return true
      state.fires[`b${target}`] = state.time + 5
      g.sound('ignite', h, 5, { by: '' })
      return true
    case 'pullDown':
      if (!b) return true
      for (const [id, n] of plans[b.kind].needs)
        if (id !== 'nails' && n > 1) give(h.bag, stackOf(id, Math.floor(n / 2)))
      for (const s of state.stores[`built/${target}`] ?? []) give(h.bag, s)
      delete state.stores[`built/${target}`]
      harmBuilt(g, b, 9999)
      return true
  }
  return false
}
function shore(g: Game, v: Vehicle): Pos | undefined {
  for (let i = 0; i < 24; i++) {
    const a = v.turn + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.27
    for (const r of [1.4, 2, 2.7]) {
      const p = ahead(v, a, r),
        z = g.space.stand(v.layer, p.x, p.y, v.z + 0.7, 0.6)
      if (
        g.space.depth({ layer: v.layer, x: p.x, y: p.y, z }) < 0.45 &&
        Math.abs(z - v.z) < 1.4 &&
        g.space.free(v.layer, p.x, p.y, z, 0.28)
      )
        return { layer: v.layer, x: p.x, y: p.y, z }
    }
  }
  return undefined
}
export function setSnare(g: Game) {
  const h = g.state.hero,
    p = ahead(h, h.facing, 0.7)
  if (!take(h.bag, 'snare')) return
  g.state.snares.push({
    id: g.nextId(),
    layer: h.layer,
    x: p.x,
    y: p.y,
    z: g.space.stand(h.layer, p.x, p.y, h.z),
    since: g.state.time,
  })
  g.sound('latch', h, 3, { by: 'hero' })
}
// 舟の上に、桟橋や足場の板がかぶさっている所の数。
function roofed(g: Game, v: Pos & { turn: number }) {
  let n = 0
  for (const [far, side] of [
    [0, 0],
    [1.1, 0],
    [-1.1, 0],
    [0, 0.5],
    [0, -0.5],
  ] as const) {
    const x = v.x + Math.cos(v.turn) * far - Math.sin(v.turn) * side,
      y = v.y + Math.sin(v.turn) * far + Math.cos(v.turn) * side
    if (g.space.stand(v.layer, x, y, v.z + 1.5) > v.z + 0.1) n++
  }
  return n
}
// 車輪、舟、罠、傷んだ建物を進める。
export function runWorks(g: Game, i: Input, hours: number) {
  const { state, space } = g,
    h = state.hero,
    boat = vehicle(g, h.boat),
    cart = vehicle(g, h.cart)
  if (boat) {
    const n = Math.hypot(i.mx, i.my)
    if (n > 0.1) boat.turn += clamp(wrap(Math.atan2(i.my, i.mx) - boat.turn), -0.03, 0.03)
    const push =
      n > 0.1
        ? Math.max(0, Math.cos(wrap(Math.atan2(i.my, i.mx) - boat.turn))) *
          (i.run && h.breath > 4 ? 3.4 : 2.1)
        : 0
    if (i.run && push) h.breath = Math.max(0, h.breath - 0.22)
    else h.breath = Math.min(100, h.breath + 0.3)
    boat.v += (push - boat.v) * 0.03
    // 板や岸に斜めに当たった時は、縁に沿って流れる。
    const moved = [0, 0.5, -0.5, 1, -1].some((off) => {
      const go = (boat.v * Math.cos(off)) / rate,
        x = boat.x + Math.cos(boat.turn + off) * go,
        y = boat.y + Math.sin(boat.turn + off) * go,
        w = space.water(boat.layer, x, y)
      if (
        w === dry ||
        w - space.ground(boat.layer, x, y) <= 0.35 ||
        !space.free(boat.layer, x, y, w, 0.6, 1) ||
        // つないだ舟は、板に触れた所からも離れられる。
        roofed(g, { ...boat, x, y }) > roofed(g, boat)
      )
        return false
      boat.x = x
      boat.y = y
      boat.z = w
      if (off) boat.v *= 0.97
      return true
    })
    if (!moved) boat.v *= -0.25
    if (boat.v > 0.4 && g.tick % 38 === 0) g.sound('oar', h, i.run ? 13 : 7, { by: 'hero' })
    h.x = boat.x
    h.y = boat.y
    h.z = boat.z + 0.1
    h.vx = h.vy = h.vz = 0
    h.speed = 0
    if (!i.aimed) h.facing = boat.turn
  }
  if (cart) {
    // 荷台は、引く人の後ろをついて行く。
    const d = dist(cart, h),
      a = toward(cart, h)
    if (d > 1.5) {
      const k = d - 1.5
      cart.x += Math.cos(a) * k
      cart.y += Math.sin(a) * k
      cart.turn += clamp(wrap(a - cart.turn), -0.12, 0.12)
      cart.z = space.stand(cart.layer, cart.x, cart.y, h.z + 0.4)
      cart.v += k
      if (cart.v > 1.3) {
        cart.v = 0
        g.sound('cart', cart, 11, { by: 'hero' })
      }
    }
    if (d > 3.4 || space.depth(cart) > 0.8) {
      delete h.cart
      park(g, cart)
    }
  }
  if (state.tick % 60 === 0) snares(g, hours * 60)
  trip(g)
  // 壊れた物を途中で除くので、写しを回す。
  for (const b of state.built.slice()) {
    if (b.kind === 'spikes')
      for (const f of g.active)
        if (
          f.dead === undefined &&
          f.layer === b.layer &&
          dist(f, b) < 0.75 + foeOf(f.kind).r * 0.4 &&
          Math.hypot(f.vx, f.vy) > 0.4 &&
          g.tick > (f.cool['spike'] ?? 0)
        ) {
          f.cool['spike'] = g.tick + 40
          hurtFoe(g, f, {
            harm: 16,
            how: 'pierce',
            weight: 24,
            from: f.facing + Math.PI,
            by: '',
            zone: 'legs',
          })
          harmBuilt(g, b, 7)
        }
    if (b.kind !== 'roof' && b.kind !== 'floor') continue
    if (supports(g, b).length) {
      delete b.falling
      continue
    }
    // 支えを失うと、きしんでから落ちる。
    if (b.falling === undefined) {
      b.falling = 55
      g.sound('creak', b, 12, { by: '', stuff: 'wood' })
    } else if (--b.falling <= 0) {
      const near = (p: Pos) => p.layer === b.layer && dist(p, b) < 1.1 && p.z < b.z + 1.8
      if (near(h)) harmHero(g, { harm: 26, how: 'crush', by: 'fall' })
      for (const f of g.active)
        if (f.dead === undefined && near(f))
          hurtFoe(g, f, { harm: 40, how: 'crush', weight: 90, from: 0, by: '' })
      harmBuilt(g, b, 9999)
    }
  }
}
// 輪に足を入れた死者は倒れる。罠は外れて、その場に残る。
function trip(g: Game) {
  const { snares: set } = g.state
  for (let i = set.length - 1; i >= 0; i--) {
    const s = set[i]!
    if (s.caught) continue
    const f = g.active.find(
      (o) =>
        o.dead === undefined &&
        o.layer === s.layer &&
        foeOf(o.kind).size === 'human' &&
        !o.aloft &&
        !o.form['hidden'] &&
        o.stagger <= 0 &&
        Math.abs(o.z - s.z) < 0.8 &&
        Math.hypot(o.vx, o.vy) > 0.3 &&
        dist(o, s) < 0.5,
    )
    if (!f) continue
    set.splice(i, 1)
    drop(g, stackOf('snare'), s)
    f.vx = f.vy = 0
    g.sound('latch', s, 9, { by: '' })
    tumble(g, f, 110)
  }
}
function snares(g: Game, hours: number) {
  const r = g.random('snare')
  for (const s of g.state.snares) {
    if (s.caught) continue
    const wild =
        !s.layer &&
        ['wild', 'grass', 'leaves', 'reeds', 'flower'].includes(g.space.soil(s.layer, s.x, s.y)),
      away = dist(s, g.state.hero) > 12
    if (wild && away && g.state.time - s.since > 1 && r() < hours * 0.14) {
      s.caught = 'hare'
      g.sound('shriek', s, 12, { who: 'hare', by: '' })
    }
  }
}
