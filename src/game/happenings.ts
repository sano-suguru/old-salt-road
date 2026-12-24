import { addProp, barrier, blocked, nearby } from '../world/space'
import { depthOf, lotPoint } from '../world/frontage'
import { changed, inside } from '../world/district'
import { biome } from '../world/biome'
import { footing } from './going'
import { sunkId } from './shore'
import { dark, nightOf } from './hours'
import { worldRoll } from '../world/random'
import {
  distance,
  pos,
  sound,
  uid,
  type Actor,
  type Game,
  type House,
  type Pos,
  type Prop,
} from './model'
import { human } from './strikes'

// 一度だけ起きること。起きたかどうかを保存し、同じ場所では二度と起こさない。
const happened = (g: Game, id: string) => !!g.happened?.includes(id)
function record(g: Game, id: string) {
  ;(g.happened ??= []).push(id)
}
const roll = (g: Game, placeId: string, purpose: string, index = 0) =>
  worldRoll(g.seed, { version: 9, regionId: 'valley', placeId, purpose, index })

type Visit = { house: string; since: number; deep: boolean }
const visits = new WeakMap<Game, Visit>()

function intruder(g: Game, id: string, name: string, at: Pos): Actor {
  const a: Actor = {
    id: 'in-' + id,
    name,
    hp: name === '走る死者' ? 44 : 60,
    ...pos(at),
    home: pos(at),
    angle: Math.atan2(g.player.y - at.y, g.player.x - at.x),
    items: [],
    search: 240,
    target: pos(g.player),
  }
  g.actors.push(a)
  return a
}

// 静かに入れた家を出る時にだけ、奥の窓が破られる。
function windowBreaks(g: Game, h: House) {
  const p = g.player
  const pane = nearby(g, p, 5)
    .filter((b) => b.kind === 'window' && b.house === h.id && b.hp > 0 && !b.reinforced)
    .filter((b) => distance(p, b) > 1.6 && !barrier(g, p, b, 'sight'))
    .toSorted((a, b) => distance(p, a) - distance(p, b))[0]
  if (!pane) return false
  const dx = pane.x - h.x,
    dy = pane.y - h.y
  const sideways = Math.abs(dx) / h.w > Math.abs(dy) / h.h
  const outside = {
    x: pane.x + (sideways ? Math.sign(dx) * 0.9 : 0),
    y: pane.y + (sideways ? 0 : Math.sign(dy) * 0.9),
    floor: h.floor,
  }
  if (blocked(g, outside, 0.35) || g.actors.some((a) => a.hp > 0 && distance(a, outside) < 0.7))
    return false
  pane.hp = 0
  pane.open = true
  changed(g, pane)
  sound(g, pane, '窓が破れる', 16)
  const a = intruder(g, 'window-' + h.id, dark(g) ? '走る死者' : '歩く死者', outside)
  a.angle = Math.atan2(pane.y - outside.y, pane.x - outside.x)
  return true
}

// 地下では、奥の鍵を取って戻る時に、来る時は動かなかった遺体がいなくなっている。
function deadGone(g: Game) {
  const p = g.player
  const key = p.items.find((s) => /^under-[A-F]-k0-key$/.test(s.id))
  if (!key) return
  const area = key.id.split('-')[1]!
  const id = 'under-' + area
  if (happened(g, id)) return
  const body = g.props.find((b) => b.id === `under-${area}-x0` && b.hp > 0)
  if (!body) return
  const d = distance(p, body)
  if (d < 9 || d > 18 || !barrier(g, p, body, 'look')) return
  record(g, id)
  body.hp = 0
  changed(g, body)
  const a = intruder(g, id, '歩く死者', body)
  delete a.search
  delete a.target
  sound(g, a, '骨が鳴る', 14)
}

// 沈んだ家と杭のうち、いくつかのそばには遺体が沈んでいる。位置はシードだけで決まり、動く前から見える。
const mired: Record<string, number> = { 沈んだ家: 0.85, 沈んだ杭: 0.3 }
const waking = 0.6
const graves = new WeakMap<Game, Map<string, Pos | undefined>>()
function resting(g: Game, b: Prop): Pos | undefined {
  if (roll(g, b.id, 'body') >= mired[b.name]!) return undefined
  const from = roll(g, b.id, 'side') * Math.PI * 2
  const r = Math.max(b.w, b.h) / 2 + 0.7
  for (let i = 0; i < 8; i++) {
    const turn = from + (i * Math.PI) / 4
    const spot = { x: b.x + Math.cos(turn) * r, y: b.y + Math.sin(turn) * r, floor: 0 }
    if (biome(spot.x, spot.y) === 'bog' && !blocked(g, spot, 0.35)) return spot
  }
  return undefined
}
// まだ水の中にある遺体。起き上がった後は、同じ場所に残らない。
export function sunken(g: Game, b: Prop): Pos | undefined {
  if (!(b.name in mired)) return undefined
  let known = graves.get(g)
  if (!known) graves.set(g, (known = new Map()))
  if (!known.has(b.id)) known.set(b.id, resting(g, b))
  return happened(g, b.id) && roll(g, b.id, 'mire') < waking ? undefined : known.get(b.id)
}
function grasp(g: Game) {
  const p = g.player
  if (p.floor || p.ride || !p.moving || footing(g) !== 'bog') return
  for (const b of nearby(g, p, 5)) {
    if (!(b.name in mired) || happened(g, b.id)) continue
    const spot = sunken(g, b)
    if (!spot || distance(p, spot) > 3.2 || distance(p, spot) < 1.1) continue
    record(g, b.id)
    if (roll(g, b.id, 'mire') >= waking) continue
    const a = intruder(g, sunkId.slice(3) + b.id, '溺死者', spot)
    a.combat = { quarry: p.id }
    sound(g, a, '水しぶき', 8)
    return
  }
}

export function advanceHappenings(g: Game) {
  const p = g.player
  if (g.tick % 10) return
  grasp(g)
  if (p.floor < 0) {
    if (g.tick % 30 === 0) deadGone(g)
    return
  }
  const h = inside(g, p)
  const visit = visits.get(g)
  if (!h) {
    if (visit) visits.delete(g)
    return
  }
  if (!visit || visit.house !== h.id) {
    visits.set(g, { house: h.id, since: g.tick, deep: false })
    return
  }
  const front = lotPoint(h, 0, 1)
  // 正面から見た奥行き。奥まで行って、向きを変えて戻り始めた所を待つ。
  const back = -((p.x - h.x) * (front.x - h.x) + (p.y - h.y) * (front.y - h.y))
  const depth = depthOf(h)
  if (back > depth * 0.12) visit.deep = true
  if (!visit.deep || back > -depth * 0.02 || g.tick - visit.since < 240) return
  if (happened(g, h.id) || h.tavern || p.rest) return
  record(g, h.id)
  const chased = g.actors.some((a) => a.hp > 0 && a.search && human(a) && distance(a, p) < 12)
  if (chased || roll(g, h.id, 'window') > 0.16 + 0.05 * Math.min(4, nightOf(g.time) + 1)) return
  windowBreaks(g, h)
}

// 朝、見ていなかった家が変わっている。窓が内側から塞がれ、火の付いた蝋燭が残る。
export function overnight(g: Game) {
  // 旅の初日の朝は、まだ一晩も越していない。
  const night = nightOf(g.time) + 1
  if (night < 1) return
  const id = 'night-' + night
  if (happened(g, id)) return
  record(g, id)
  const known = new Set(g.discoveries)
  const homes = g.houses.filter(
    (h) =>
      !h.floor &&
      !h.tavern &&
      distance(h, g.player) > 34 &&
      distance(h, g.player) < 420 &&
      !g.actors.some((a) => a.hp > 0 && !human(a) && distance(a, h) < 9),
  )
  const seen = homes.filter((h) => known.has(h.id))
  const pool = (seen.length > 5 ? seen : homes).toSorted(
    (a, b) => roll(g, a.id, 'night', night) - roll(g, b.id, 'night', night),
  )
  for (const h of pool.slice(0, 2 + Math.min(3, night))) board(g, h)
  const lit = pool.at(-1)
  if (lit) vigil(g, lit)
}
function board(g: Game, h: House) {
  for (const b of nearby(g, h, Math.hypot(h.w, h.h) / 2 + 1)) {
    if (b.house !== h.id || b.kind !== 'window' || b.hp <= 0 || b.barred) continue
    b.barred = true
    changed(g, b)
  }
}
function vigil(g: Game, h: House) {
  const spots = [
    [0, 0],
    [1, 0.6],
    [-1, 0.6],
    [0.8, -1],
    [-0.8, -1],
  ] as const
  for (const [x, y] of spots) {
    const at = { x: h.x + x, y: h.y + y, floor: 0 }
    if (blocked(g, at, 0.4)) continue
    const candle: Prop = {
      ...at,
      id: uid(g),
      kind: 'candle',
      name: '見覚えのない蝋燭',
      w: 0.2,
      h: 0.2,
      hp: 1,
      items: [],
      stage: 0,
      fuel: g.time + 14 * 3600,
    }
    addProp(g, candle)
    return
  }
}
