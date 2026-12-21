import { expect, test } from 'vitest'
import { savedVillage } from './saveFixture'
import { pos, type Actor, type Prop } from '../src/game/model'
import { door, stairs } from '../src/game/simulation'
import { breakPart } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { at } from '../src/world/terrain'
import { buildings, district, exitFrom, mapVersion, prepare, roads } from '../src/world/district'
import {
  addProp,
  barrier,
  blocked,
  clearBag,
  inside,
  nearby,
  relocate,
  visibleProps,
} from '../src/world/space'

function site() {
  const g = savedVillage()
  g.generatorVersion = 5
  const a = at(512, 1504),
    b = at(999, 500, -1)
  const stair: Prop = {
    ...a,
    id: 'lower',
    name: '階段',
    kind: 'stairs',
    hp: 1,
    w: 1,
    h: 1,
    items: [],
    to: b,
  }
  const exit: Prop = { ...stair, ...b, id: 'upper', to: a }
  g.props = [stair, exit]
  return { g, stair, exit }
}

test('21A　地上6144区画と地下は別で、視界・活動圏・弾と突進の終端の先を一列用意してから離れた区画を解放する', () => {
  const { g } = site()
  expect(district(at(0, 0))).toBe(0)
  expect(district(at(3071.99, 2047.99))).toBe(6143)
  expect(district(at(3071.99, 2047.99, -1))).toBe(-1)
  const eye = at(944, 1500)
  Object.assign(g.player, at(496, 1500))
  g.shots.push({ ...at(830, 200), dx: 1, dy: 0, item: 'bow', range: 36 })
  const enemy = g.actors[0]!
  Object.assign(enemy, at(735, 499, -1), { combat: { dash: 10 }, angle: 0, hp: 60 })
  const loaded = prepare(g, eye, 50)
  for (const end of [
    at(eye.x + 50 + 32, eye.y),
    at(g.player.x - 64 - 32, g.player.y),
    at(830 + 36 + 32, 200),
    at(735 + 10 + 32, 499, -1),
  ])
    expect(loaded.has(district(end))).toBe(true)
  g.shots = []
  delete enemy.combat
  const next = prepare(g, g.player, 50)
  expect(next.has(district(eye))).toBe(false)
  expect(next.has(district(enemy))).toBe(false)
  expect(next.size).toBe(49)
})
test('21A　対の階段を8 mで先読みし、踊り場が塞がったら現在地を維持する', () => {
  const { g, stair, exit } = site()
  Object.assign(g.player, at(stair.x - 8.01, stair.y))
  expect(prepare(g, g.player, 56).has(district(exit))).toBe(false)
  g.player.x = stair.x - 8
  expect(prepare(g, g.player, 56).has(district(exit))).toBe(true)
  expect(exitFrom(g, stair)).toBe(exit)
  expect(exitFrom(g, exit)).toBe(stair)
  Object.assign(g.player, pos(stair))
  const wall: Prop = {
    ...pos(exit),
    id: 'rock',
    kind: 'stone',
    name: '石壁',
    hp: 1,
    w: 5,
    h: 5,
    items: [],
  }
  addProp(g, wall)
  stairs(g, stair)
  expect(pos(g.player)).toEqual(pos(stair))
  wall.hp = 0
  stairs(g, stair)
  expect(pos(g.player)).toEqual(pos(exit))
})
test('21　境界上の建物・街道は登録順で一度だけ。室内判定は詳細の有無に依存しない', () => {
  const { g } = site()
  const home = { ...at(512, 1504), id: 'home', w: 12, h: 10, name: '民家' }
  g.houses = [home, { ...home, id: 'overlap' }, { ...home, id: 'below', floor: -1 }]
  g.roads = [{ cart: true, points: [at(430, 1504), at(550, 1504), at(511, 1490)] }]
  const points = [at(506, 1504), at(512, 1504), at(517.99, 1508), at(518, 1504), at(512, 1504, -1)]
  const reference = points.map((p) => inside(g, p))
  const frozen = JSON.stringify(g)
  prepare(g, g.player, 56)
  expect(points.map((p) => inside(g, p))).toEqual(reference)
  expect(buildings(g, g.player, 56)).toEqual(g.houses.slice(0, 2))
  expect(roads(g, 512, 1504, 30).map((w) => w.i)).toEqual([1, 2])
  expect(JSON.stringify(g)).toBe(frozen)
})

test('21B　境界上の戸の破壊で通過区画の経路と視線を破棄し、別階・遠方・予告済みの攻撃は保つ', () => {
  const { g } = site()
  const gate: Prop = {
    ...at(512, 1510),
    id: 'gate',
    kind: 'door',
    name: '板戸',
    hp: 40,
    w: 0.3,
    h: 2,
    items: [],
  }
  addProp(g, gate)
  const actor = (x: number, floor = 0): Actor => ({
    ...g.actors[0]!,
    ...at(x, 1510, floor),
    home: at(x, 1510, floor),
    target: at(x + 6, 1510, floor),
    id: 'a' + x + floor,
    hp: 60,
    windup: 12,
    combat: { waypoint: at(x, 1509.5, floor), replan: 10, lookAfter: 2, lookSince: 0 },
  })
  const left = actor(509),
    right = actor(513),
    below = actor(509, -1),
    far = actor(800)
  g.actors = [left, right, below, far]
  expect(blocked(g, gate)).toBe(true)
  breakPart(g, gate, 8)
  expect(mapVersion(g, gate)).toBe(0)
  breakPart(g, gate, 32)
  expect(blocked(g, gate)).toBe(false)
  expect(barrier(g, left, right, 'sight')).toBeUndefined()
  for (const a of [left, right]) {
    expect(mapVersion(g, a)).toBe(1)
    expect(a.combat).toEqual({ lookSince: 0 })
    expect(a.windup).toBe(12)
  }
  for (const a of [below, far]) {
    expect(mapVersion(g, a)).toBe(0)
    expect(a.combat?.waypoint).toBeDefined()
  }
  const restored = parse(JSON.stringify(g))
  expect(restored.actors[0]!.combat).toEqual(left.combat)
  expect(mapVersion(restored, left)).toBe(0)
})
test('静止した視点でも戸の開閉、荷車の移動、荷を拾った直後の対象は格子と一致する', () => {
  const { g } = site()
  const gate: Prop = {
    ...g.spawn,
    id: 'door',
    kind: 'door',
    name: '板戸',
    hp: 40,
    w: 0.3,
    h: 1,
    items: [],
  }
  addProp(g, gate)
  const view = () => visibleProps(g, g.player, 4)
  const first = view()
  door(g, gate)
  expect(first.find((b) => b.id === gate.id)?.open).toBe(true)
  expect(mapVersion(g, gate)).toBe(1)
  const cart: Prop = { ...gate, id: 'cart', kind: 'cart', x: 600 }
  addProp(g, cart)
  expect(view()).not.toContain(cart)
  relocate(g, cart, g.spawn)
  expect(view()).toContain(cart)
  const bag: Prop = { ...gate, id: 'bag', kind: 'bag' }
  addProp(g, bag)
  expect(view()).toContain(bag)
  clearBag(g, bag)
  expect(view()).toEqual(nearby(g, g.player, 4))
  expect(view()).not.toContain(bag)
})
