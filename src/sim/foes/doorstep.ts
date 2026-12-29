import { dist, least } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Door, House, Pos } from '../../world/site.ts'
import { isDead, type FoeDef } from '../data/foes.ts'
import { doorState, middle, outward, setDoor, touchDoor } from '../doors.ts'
import type { Game } from '../game.ts'
import { rate, type Foe } from '../state.ts'
import { mood } from './dead.ts'
import { face, go, halt, lurch } from './move.ts'
import type { View } from './sense.ts'
import { vigil } from './vigil.ts'

// 戸口で耳を澄ます長さと、その後に戸板を押し始めてから破りにかかるまで。灯りを消すか、裏口から出る間になる。
export const listen = 5 * rate
export const strain = 4 * rate
// これだけ気配が重なると、中に誰かいると分かる。
export const sure = 60
// 灯りの漏れる戸口に気づく距離。
const glimpse = 15

// 家の外へ通じる戸と、その外側に立つ所。
export function porch(g: Game, d: Door): Pos | undefined {
  if (d.kind !== 'door' || !d.house) return undefined
  const m = middle(d),
    out = outward(d)
  for (const side of [1, -1]) {
    const p = {
      layer: d.layer,
      x: m.x + Math.cos(out) * 0.95 * side,
      y: m.y + Math.sin(out) * 0.95 * side,
      z: d.z,
    }
    if (!g.site.room({ ...p, z: p.z + 0.3 }))
      return { ...p, z: g.space.stand(p.layer, p.x, p.y, p.z) }
  }
  return undefined
}
export const houseAt = (g: Game, p: Pos) => g.site.room({ ...p, z: p.z + 0.2 })?.house
const doorTo = (g: Game, f: Pos, house: House) =>
  least(
    house.doors.filter((d) => porch(g, d)),
    (d) => dist(middle(d), f),
  )
const shutUp = (g: Game, d: Door) => {
  const s = doorState(g, d)
  return s.hp > 0 && !s.open
}
// 浴びた血の匂いが、壁越しに届く距離。汲んだ分だけ長く残り、遠くまで届く。
const whiff = (g: Game) => {
  const left = g.state.hero.soaked - g.state.time
  return left > 0 ? 4 + 5 * Math.min(2, left) : 0
}
// 主人公が灯している火のある家。村に初めから灯っている物は、死者も見慣れている。
export function aglow(g: Game) {
  const out = new Set<House>()
  for (const l of g.lamps) {
    if (!l.by && (g.state.fires[l.item!] ?? 0) <= g.state.time) continue
    const at = l.by === 'hero' ? g.state.hero : l,
      house = houseAt(g, { layer: l.layer, x: at.x, y: at.y, z: at.z })
    if (house) out.add(house)
  }
  return out
}
// 戸の向こうの気配。灯りと匂いは続く間ずっと、物音は聞こえるたびに重なる。
function stir(g: Game, f: Foe, v: View, house: House) {
  const h = g.state.hero,
    inside = houseAt(g, h) === house
  let n = v.heard ? 26 : 0
  if (aglow(g).has(house)) n += 0.7
  if (inside && dist(f, h) < whiff(g)) n += 0.6
  f.form['stir'] = Math.max(0, (f.form['stir'] ?? 0) + (n || -0.8))
  return f.form['stir']
}
// 押された戸が、わずかに揺れる。
export function jolt(g: Game, d: Door, by: string, how = 0.1) {
  const s = touchDoor(g, d)
  if (!s.open && s.hp > 0) s.swing = Math.max(s.swing ?? 0, how)
  g.sound('creak', middle(d), 0, { by, far: 15, stuff: 'wood', vary: 0.2 })
}
function leave(f: Foe) {
  for (const k of ['door', 'wait', 'stir']) delete f.form[k]
}
// 中に誰かいると分かり、戸を破りにかかる。
function force(g: Game, f: Foe) {
  leave(f)
  f.seen = { ...at(g), t: g.tick }
  f.target = 'hero'
  f.aware = 1
  mood(g, f, 'chase')
  g.sound('growl', f, 9, { who: f.kind, by: f.id, vary: trait(f.seed, 3) })
}
export const at = (g: Game) => {
  const { layer, x, y, z } = g.state.hero
  return { layer, x, y, z }
}
// 戸口まで歩き、耳を澄ます。気配が続けば戸板を押し、静かになれば去る。
function attend(g: Game, f: Foe, d: FoeDef, v: View, door: Door) {
  const p = porch(g, door)
  if (!p || !shutUp(g, door)) {
    // 開いていれば、そのまま中へ入って探す。
    leave(f)
    if (p) {
      f.seen = { ...middle(door), t: g.tick }
      mood(g, f, 'wary')
    }
    return
  }
  const wait = f.form['wait'] ?? 0
  if (!wait) {
    if (!go(g, f, d, p, { speed: lurch(g, f, d.walk), stop: 0.35 })) {
      f.form['late'] = (f.form['late'] ?? 0) + 1
      if (f.form['late'] > 30 * rate) leave(f)
      return
    }
    delete f.form['late']
  }
  halt(f)
  face(f, d, middle(door))
  f.form['wait'] = wait + 1
  const near = stir(g, f, v, door.house!)
  if (wait === 10) g.sound('breath', f, 0, { who: f.kind, far: 13, vary: trait(f.seed, 3) })
  if (wait === 70) g.sound('sniff', f, 0, { who: f.kind, far: 14 })
  if (wait === 110) jolt(g, door, f.id, 0.06)
  if (wait < listen) return
  if (near < sure * 0.3) {
    leave(f)
    delete f.seen
    f.aware = 0
    f.cool['door'] = g.tick + 40 * rate
    mood(g, f, 'wander')
    return
  }
  if (near < sure) {
    // 確かでないうちは、もう少し耳を澄ます。
    f.form['wait'] = listen - 1
    return
  }
  const push = (f.form['push'] = (f.form['push'] ?? 0) + 1)
  if (push % 36 === 1) jolt(g, door, f.id, 0.16)
  f.form['stir'] = Math.min(near, sure * 1.6)
  if (push < strain) return
  delete f.form['push']
  force(g, f)
}
// 目の前では消えない。主人公が離れるまで、そこに立っている。
function vanish(g: Game, f: Foe) {
  halt(f)
  if (g.state.hero.layer !== f.layer || dist(f, g.state.hero) > 22) f.hidden = true
}
// 村を抜ける道を歩く。端まで行くと、村の外へ去る。
function stroll(g: Game, f: Foe, d: FoeDef) {
  const p = f.rounds?.[0]
  if (!p) return
  mood(g, f, 'wander')
  const z = g.space.ground(f.layer, p.x, p.y),
    gate = g.site.doors.find(
      (o) =>
        (o.kind === 'gate' || (o.kind === 'door' && !!f.form['shift'])) &&
        !o.layer &&
        dist(middle(o), f) < 1.5 &&
        shutUp(g, o),
    )
  // 村の門と、持ち場の戸は、押し開けて通る。板で塞いであれば引き返す。
  if (gate) {
    if (doorState(g, gate).boards) {
      vanish(g, f)
      return
    }
    setDoor(g, gate, true, 1, f.id)
  }
  if (!go(g, f, d, { layer: f.layer, ...p, z }, { speed: lurch(g, f, d.walk), stop: 1.1 })) return
  if (f.rounds!.length > 1) f.rounds!.shift()
  else vanish(g, f)
}
// この tick の動きを決めたら true。姿を見つけた後は、ふだんの追い方に任せる。
export function call(g: Game, f: Foe, d: FoeDef, v: View): boolean {
  if (!isDead(f.kind) || d.size !== 'human' || f.layer || f.form['fixed']) return false
  if (f.mind === 'chase' || f.mind === 'notice' || (f.aware >= 1 && v.sees)) {
    leave(f)
    delete f.form['sits']
    return false
  }
  if (f.form['own'] && lodge(g, f, d, v)) return true
  if (!f.form['door'] && g.tick >= (f.cool['door'] ?? 0) && g.tick % 10 === f.seed % 10) {
    const sought = f.mind === 'wary' && f.seen ? houseAt(g, f.seen) : undefined,
      lit = least(
        [...aglow(g)].filter((o) => dist(f, { x: o.item.x, y: o.item.y }) < glimpse),
        (o) => dist(f, { x: o.item.x, y: o.item.y }),
      ),
      reeks = dist(f, g.state.hero) < whiff(g) ? houseAt(g, g.state.hero) : undefined,
      house = sought ?? lit ?? reeks
    // 外で匂えば、風上をたどって来る。
    if (!house && !v.sees && f.mind !== 'wary' && dist(f, g.state.hero) < whiff(g)) {
      f.seen = { ...at(g), t: g.tick }
      f.aware = Math.max(f.aware, 0.6)
      mood(g, f, 'wary')
      return false
    }
    if (house && houseAt(g, f) !== house) {
      const door = doorTo(g, f, house)
      if (door && shutUp(g, door)) {
        f.form['door'] = g.site.doors.indexOf(door) + 1
        // 探しに来た者は、物音の残りを覚えている。
        f.form['stir'] = sought ? 20 : 0
        delete f.path
      }
    }
  }
  if (f.form['door']) {
    attend(g, f, d, v, g.site.doors[f.form['door'] - 1]!)
    return true
  }
  if (f.mind === 'wary' || !f.passing || !f.rounds) return false
  stroll(g, f, d)
  return true
}

// 主人公が夜を越す家の、前の持ち主。死んだ後も、毎晩帰って来て戸を叩き、いつもの椅子に座る。
export const step = { come: 0, knock: 1, enter: 2, sit: 3, away: 4 } as const
// 三度叩いては、返事を待つ。体の動きと同じ長さで繰り返す。
const rap = (1 / 0.45) * rate
const spell = 11 * rate
export const calls = 4
export const lodgeOf = (g: Game) => {
  const house = g.site.houses.find((h) => h.name === '向かいの二階家')
  if (!house || !g.site.shown(house.item)) return undefined
  const front = house.doors.find((d) => d.kind === 'door' && porch(g, d))!,
    room = house.rooms.find((r) => r.name === '土間')!,
    chair = least(
      g.site.items.filter((i) => i.part === 'chair' && !i.layer && dist(i, house.item) < 5),
      (i) => dist(i, { x: room.cx, y: room.cy }),
    )
  return chair && { house, front, chair }
}
function lodge(g: Game, f: Foe, d: FoeDef, v: View): boolean {
  const own = lodgeOf(g)
  if (!own || f.mind === 'wary') return false
  const { front, chair } = own,
    p = porch(g, front)!,
    open = !shutUp(g, front),
    to = (k: number) => {
      f.form['step'] = k
      for (const n of ['wait', 'stir', 'push']) delete f.form[n]
      delete f.path
    }
  const wait = f.form['wait'] ?? 0
  switch (f.form['step'] ?? step.come) {
    case step.come:
      mood(g, f, 'wander')
      if (go(g, f, d, p, { speed: lurch(g, f, d.walk), stop: 0.3 })) to(step.knock)
      return true
    case step.knock: {
      halt(f)
      face(f, d, middle(front))
      if (open) {
        to(step.enter)
        return true
      }
      f.routine = 'knock'
      f.form['wait'] = wait + 1
      const t = wait % spell,
        round = Math.floor(wait / spell)
      mood(g, f, t < rap * 2 ? 'work' : 'wander')
      if (t < rap * 2) {
        // 体の動きは時刻で決まるので、音もその拍に合わせる。
        const swing = (n: number) => ((n / rate) * 0.45 + trait(f.seed, 31)) % 1
        for (const beat of [1, 5, 9])
          if (swing(g.tick - 1) < (beat / 12) * 0.42 && swing(g.tick) >= (beat / 12) * 0.42) {
            g.sound('pound', middle(front), 0, { far: 36, stuff: 'wood', vary: 0.05 })
            const s = touchDoor(g, front)
            s.swing = Math.max(s.swing ?? 0, 0.04)
          }
      }
      const near = stir(g, f, v, front.house!)
      if (near >= sure * 1.6 && round >= 1) {
        const push = (f.form['push'] = (f.form['push'] ?? 0) + 1)
        if (push % 36 === 1) jolt(g, front, f.id, 0.16)
        f.form['stir'] = Math.min(near, sure * 2.2)
        if (push >= strain) {
          delete f.form['push']
          force(g, f)
        }
      }
      // 返事がなければ去る。最後の一度は、朝まで立ち続ける。
      else if (round >= calls && !f.form['last']) to(step.away)
      return true
    }
    case step.enter: {
      mood(g, f, 'wander')
      delete f.routine
      const seat = { layer: chair.layer, x: chair.x, y: chair.y, z: chair.z }
      const stuck = (f.form['wait'] = wait + 1) > 25 * rate
      if (!go(g, f, d, seat, { speed: d.walk * 0.7, stop: 0.75 }) && !stuck) return true
      // 帰ると、いつも戸を閉めている。
      if (!g.active.some((o) => o !== f && o.dead === undefined && dist(o, middle(front)) < 1))
        setDoor(g, front, false, 0.5, f.id)
      to(step.sit)
      return true
    }
    case step.sit:
      f.form['sits'] = 1
      f.routine = 'sit'
      f.vx = f.vy = 0
      Object.assign(f, { x: chair.x, y: chair.y, facing: chair.turn })
      f.home = { layer: chair.layer, x: chair.x, y: chair.y, z: f.z, turn: chair.turn }
      delete f.passing
      mood(g, f, 'work')
      // 大きな物音には、椅子を立つ。
      if (v.heard && f.aware > 0.9) {
        delete f.form['sits']
        force(g, f)
      }
      return true
    default:
      delete f.routine
      if (open && vigil(g) && dist(f, p) < 8) {
        to(step.come)
        return true
      }
      stroll(g, f, d)
      return true
  }
}
// 座っている間に、背中側から腰の鍵を取れる。
export const lifts = (g: Game, f: Foe) =>
  f.dead === undefined &&
  f.form['step'] === step.sit &&
  !!f.stock?.length &&
  f.mind === 'work' &&
  dist(f, g.state.hero) < 1.5
