import { addProp, barrier, blocked } from '../world/space'
import { inside, roads } from '../world/district'
import { worldRoll } from '../world/random'
import { dark, dusk, day, nightOf } from './hours'
import { hallowed } from './going'
import { contact } from './contacts'
import { distance, pos, sound, uid, type Actor, type Game, type Pos } from './model'
import { human, living } from './strikes'
import { knows } from './folk'

const vigour: Record<string, number> = { 歩く死者: 60, 這う死者: 32, 走る死者: 44, 元衛兵: 80 }
// 流れ着いた死者が同時に歩ける数。負荷の測定で決めた上限。
export const strangers = 24
const stranger = (a: Actor) => a.id.startsWith('in-')

function chance(g: Game, placeId: string, purpose: string, index = 0) {
  return worldRoll(g.seed, { version: 8, regionId: 'valley', placeId, purpose, index })
}
// 灯を与えられずに死んだ人の体。二度目に倒れた後は、もう起き上がらない。
export const restless = (a: Actor) =>
  a.hp <= 0 && !a.risen && !a.laid && (human(a) || living(a) || a.name === '弔い人')

export function watched(g: Game, p: Pos) {
  return distance(g.player, p) <= 16 && !barrier(g, g.player, p, 'look')
}
// 遺体の持ち物は、起き上がった場所に残る。
export function shed(g: Game, a: Actor) {
  if (!a.items.length) return
  addProp(g, {
    ...pos(a),
    id: uid(g),
    hp: 1,
    kind: 'bag',
    name: '古い包み',
    items: a.items,
    w: 0.4,
    h: 0.4,
  })
  a.items = []
}
function rise(g: Game, a: Actor) {
  const seen = watched(g, a)
  shed(g, a)
  if (!human(a)) {
    a.was = a.was ?? a.name
    a.name = '歩く死者'
  }
  a.risen = true
  a.hp = Math.round((vigour[a.name] ?? 60) * 0.75)
  a.z = 0
  for (const key of ['diedAt', 'vigil', 'pyre', 'hit', 'search', 'target', 'stun'] as const)
    delete a[key]
  a.windup = 0
  a.cooldown = 0
  a.combat = {}
  if (seen) {
    // 目の前では、指先から順に動き出す。
    a.combat = { prone: true, rising: 75 }
    sound(g, a, '骨が鳴る', 8)
    return
  }
  // 誰も見ていなければ歩き去る。朝には、倒れていた場所に跡だけが残る。
  if (!blocked(g, a.home) && !watched(g, a.home) && distance(a, a.home) <= 72)
    Object.assign(a, pos(a.home))
  else if (blocked(g, a)) return
  a.home = pos(a)
}

// 街道のどこかから、別の土地の死者が歩いて来る。
function arrive(g: Game, wave: number) {
  const p = g.player
  const at = p.floor === 0 ? p : { ...p, floor: 0 }
  const count = Math.min(4, 1 + Math.floor(Math.floor(wave / 3) / 2))
  let alive = g.actors.reduce((n, a) => n + Number(stranger(a) && a.hp > 0), 0)
  const points: Pos[] = []
  for (const way of roads(g, at.x, at.y, 72)) {
    const a = way.points[way.i - 1]!,
      b = way.points[way.i]!
    const steps = Math.ceil(distance(a, b) / 4)
    for (let i = 0; i <= steps; i++) {
      const t = i / Math.max(1, steps)
      const point = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, floor: 0 }
      const d = Math.hypot(point.x - at.x, point.y - at.y)
      if (d >= 46 && d <= 70 && !hallowed(point) && !blocked(g, point, 0.5) && !inside(g, point))
        points.push(point)
    }
  }
  if (!points.length) return
  const first = Math.floor(chance(g, 'arrivals', 'road', wave) * points.length)
  for (let i = 0; i < count && alive < strangers; i++) {
    const near = points
      .filter((q) => !g.actors.some((a) => a.hp > 0 && distance(a, q) < 0.9))
      .toSorted((q, r) => distance(q, points[first]!) - distance(r, points[first]!))[0]
    if (!near) return
    const kind = chance(g, 'arrivals', 'kind', wave * 4 + i)
    const name =
      kind < 0.62 ? '歩く死者' : kind < 0.8 ? '這う死者' : kind < 0.94 ? '走る死者' : '元衛兵'
    g.actors.push({
      id: 'in-' + wave + '-' + i,
      name,
      hp: vigour[name]!,
      ...near,
      angle: Math.atan2(at.y - near.y, at.x - near.x),
      home: near,
      items: [],
    })
    alive++
  }
}
// 弔い終わった流れ者は、記録を増やし続けないよう一覧から外す。
function forget(g: Game) {
  const gone = (a: Actor) =>
    stranger(a) &&
    a.hp <= 0 &&
    !a.items.length &&
    a.diedAt !== undefined &&
    g.time > a.diedAt + 48 * 3600
  if (g.actors.some(gone)) g.actors = g.actors.filter((a) => !gone(a))
}

const waves = [3600, 4 * 3600, 7 * 3600]
// 煙が止まると、煙を目印に来る者が減る。
const drawn = (g: Game) => (knows(g, 'end-furnace') ? waves.slice(0, 1) : waves)
export function advanceDead(g: Game) {
  for (const a of g.actors) {
    if (a.hp > 0 || (!a.vigil && !a.pyre)) continue
    if (a.pyre && g.tick % 20 === 0) contact(g, 'smoke', a, 0.4, 0)
    if ((a.vigil ?? a.pyre)! > g.time) {
      // 歩いてきた死者が、体の上の灯を踏み消す。
      if (a.vigil && !a.laid && g.tick % 15 === 0) {
        const wet = g.weather === '雨' && a.floor === 0 && !inside(g, a)
        if (wet || g.actors.some((b) => b.hp > 0 && human(b) && distance(a, b) < 0.8)) {
          delete a.vigil
          sound(g, a, '灯が消える', 4)
        }
      }
      continue
    }
    a.laid = a.vigil ? 'candle' : 'ash'
    if (a.pyre) shed(g, a)
    delete a.vigil
    delete a.pyre
  }
  if (g.tick % 30 !== 0) return
  const night = nightOf(g.time)
  if (!dark(g)) return
  const from = night * day + dusk
  for (const a of g.actors) {
    if (!restless(a) || a.vigil || a.pyre || a.diedAt === undefined || a.diedAt >= from) continue
    if (g.time >= from + 1800 + chance(g, a.id, 'rise') * 8 * 3600) rise(g, a)
  }
  // 最初の晩は流れて来ない。
  const passed = drawn(g).filter((t) => g.time >= from + t).length
  const wave = night * 3 + passed - 1
  if (night < 1 || !passed || (g.arrivals ?? -1) >= wave) return
  g.arrivals = wave
  forget(g)
  arrive(g, wave)
}
// 朝になっても遠くへ出たままの死者は、見えない所で持ち場へ戻っている。
export function daybreak(g: Game) {
  for (const a of g.actors) {
    if (!human(a) || a.hp <= 0) continue
    const c = a.combat
    if (c) {
      delete c.prowl
      delete c.breach
    }
    if (a.search || distance(a, a.home) < 1) continue
    delete a.target
    if (distance(g.player, a) > 40 && distance(g.player, a.home) > 40 && !blocked(g, a.home))
      Object.assign(a, pos(a.home))
  }
}
