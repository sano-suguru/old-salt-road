import { expect, test } from 'vitest'
import { type Actor, distance, type Game, type Pos, pos } from '../src/game/model'
import {
  concealed,
  drag,
  exposure,
  footing,
  hallowed,
  outlook,
  tread,
  twig,
} from '../src/game/going'
import { type Biome, biome } from '../src/world/biome'
import { blocked, inside } from '../src/world/space'
import { at } from '../src/world/terrain'
import { line } from '../src/world/line'
import { start, step } from './journey'
import { valley518 } from './sharedValley'

const idle = { x: 0, y: 0, run: false, attack: false, guard: false, push: false }
const world = () => start(valley518(), 518, '従士')
const paths = valley518().roads.map((r) => line(r.points))

// 道から離れた、東へ数mまっすぐ歩ける所を探す。
function field(g: Game, kind: Biome, clear = 5): Pos {
  for (const [x0, y0, x1, y1] of [
    [350, 700, 1000, 1660],
    [1000, 300, 2300, 1700],
    [2300, 300, 2650, 1700],
  ] as const)
    for (let y = y0; y < y1; y += 6)
      for (let x = x0; x < x1; x += 6) {
        if (biome(x, y) !== kind || paths.some((way) => way.near(at(x, y), 7))) continue
        let open = true
        for (let d = 0; d <= clear && open; d += 0.4)
          open = !blocked(g, at(x + d, y), 0.5) && biome(x + d, y) === kind
        if (open && !inside(g, at(x, y))) return at(x, y)
      }
  throw Error('広い所がない ' + kind)
}
function stroll(g: Game, from: Pos, ticks = 45, crouch = false) {
  g.actors = []
  Object.assign(g.player, from, { crouch })
  for (let i = 0; i < ticks; i++) step(g, { ...idle, x: 1, aim: at(from.x + 9, from.y) })
  return distance(g.player, from)
}

test('泥炭と麦は足を取り、道の上と荒れ地では普段どおり歩ける', () => {
  const g = world()
  const heath = stroll(g, field(g, 'heath'))
  expect(heath).toBeCloseTo((2.2 * 45) / 30, 1)
  expect(stroll(g, field(g, 'bog')) / heath).toBeCloseTo(0.66, 1)
  expect(stroll(g, field(g, 'wheat')) / heath).toBeCloseTo(0.85, 1)
  // 湿地を横切る道の中心。
  const road = g.roads.find((r) => r.cart && r.points.some((p) => biome(p.x, p.y) === 'bog'))!
  const p = road.points.find((q) => biome(q.x, q.y) === 'bog')!
  Object.assign(g.player, pos(p))
  expect(footing(g)).toBe('path')
  expect(drag(g)).toBe(1)
})

test('麦の中では見つかりにくく見通しも利かない。崖と丘では遠くから見つかる', () => {
  const g = world()
  const read = (kind: Biome, crouch = false) => {
    Object.assign(g.player, field(g, kind), { crouch })
    return [exposure(g), outlook(g)]
  }
  expect(read('heath')).toEqual([1, 1])
  expect(read('wheat')).toEqual([0.5, 0.55])
  expect(read('wheat', true)).toEqual([0.28, 0.55])
  expect(read('crag')[0]).toBeGreaterThan(1)
  expect(read('candles')[0]).toBeGreaterThan(1)
  // 麦に伏せた者は、すぐ前まで寄らないと見えない。
  Object.assign(g.player, field(g, 'wheat', 8))
  const p = g.player
  const hides = (name: string, x: number, floor = 0) =>
    concealed(g, { ...g.actors[0]!, name, ...at(p.x + x, p.y, floor) })
  expect([2, 4, 7].map((x) => hides('這う死者', x))).toEqual([false, true, true])
  expect([2, 4, 7].map((x) => hides('歩く死者', x))).toEqual([false, false, true])
  expect(hides('這う死者', 5, -1)).toBe(false)
  p.floor = -1
  expect(exposure(g)).toBe(1)
})

test('枯死林では見えている枝を踏んだ時だけ鳴り、忍び足なら小さい', () => {
  const g = world()
  const from = field(g, 'deadwood', 8)
  const radius = (crouch: boolean) => {
    const p = g.player
    Object.assign(p, { crouch, running: false })
    g.noises = []
    let quiet = 0
    for (let dy = 0; dy < 12; dy++)
      for (let dx = 0; dx < 12; dx++) {
        Object.assign(p, at(from.x + dx, from.y + dy))
        const before = g.noises.length
        tread(g)
        if (!['deadwood', 'stumps'].includes(footing(g)) || !twig(p.x, p.y)) {
          expect(g.noises.length).toBe(before)
          quiet++
        }
      }
    expect(quiet).toBeGreaterThan(80)
    const crack = g.noises.filter((n) => n.name === '枝が折れる')
    expect(crack.length).toBeGreaterThan(0)
    return crack[0]!.radius
  }
  expect(radius(true)).toBeLessThan(radius(false))
})

test('燭の丘へは夜の死者も踏み込まず、縁で足を止める', () => {
  const g = world()
  g.time = 22 * 3600
  const hill = at(1234, 1452)
  expect(hallowed(hill)).toBe(true)
  // 丘の縁を東へ探し、内と外に立たせる。
  let x = hill.x
  while (hallowed(at(x, hill.y))) x += 0.5
  while (blocked(g, at(x + 4, hill.y), 0.5) || blocked(g, at(x - 5, hill.y), 0.5)) x += 0
  const dead: Actor = {
    ...at(x + 4, hill.y),
    id: 'visitor',
    name: '歩く死者',
    hp: 60,
    home: at(x + 4, hill.y),
    angle: Math.PI,
    items: [],
    search: 300,
    target: at(x - 5, hill.y),
  }
  g.actors = [dead]
  Object.assign(g.player, at(x - 5, hill.y))
  for (let i = 0; i < 300; i++) {
    step(g, { ...idle, aim: pos(dead) })
    expect(hallowed(dead), 'tick ' + i).toBe(false)
  }
  expect(g.player.hp).toBe(100)
  expect(distance(dead, dead.home)).toBeGreaterThan(1)
})
