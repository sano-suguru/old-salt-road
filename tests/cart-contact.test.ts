import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { type Game, pos, distance } from '../src/game/model'
import { stack, swap } from '../src/game/items'
import { start, step } from '../src/game/simulation'
import { drive, transport } from '../src/game/transport'
import { advanceVillage } from '../src/game/village'
import { parse } from '../src/save/check'

function scene(dx: number, dy = 0, name = '車大工') {
  const g = start(valley518(), 518, '修道騎士')
  const b = g.props.find((t) => t.kind === 'cart')!
  Object.assign(b, { hp: 60, stage: 1, items: [stack('cargo', 'grain', 4)] })
  Object.assign(g.player, { x: b.x - 1.25, y: b.y })
  swap(g)
  const a = g.actors.find((t) => t.name === name)!
  const place = { x: b.x + dx, y: b.y + dy, floor: 0 }
  Object.assign(a, place, { work: place, home: place, angle: Math.PI })
  g.actors = [a]
  transport(g, b)
    .find((o) => o.name === '荷車を握る')!
    .start()
  expect(g.player.ride, g.notice).toBe(b.id)
  return { g, b, a }
}
function walk(g: Game, n: number, x = 0, y = 0) {
  const input = { x, y, run: false, push: false, guard: false, attack: false, aim: pos(g.player) }
  for (let i = 0; i < n; i++) step(g, input)
}

test('10B　荷車を車大工へ押す。押し手が届かない位置でも車体を止め、後退する', () => {
  const { g, b, a } = scene(1.65)
  const from = pos(b)
  walk(g, 30, 1)
  console.log('対面', distance(a, b), distance(b, g.player), g.notice)
  expect(distance(a, b)).toBeGreaterThanOrEqual(1)
  expect(distance(a, b)).toBeLessThan(1.055)
  expect(distance(b, g.player)).toBeCloseTo(1.25)
  expect(g.player.moving).toBe(false)
  expect(g.noises.some((n) => n.name === '車輪の軋み')).toBe(false)
  expect(g.notice).toContain('誰か')
  walk(g, 11, -1)
  expect(distance(from, b)).toBeLessThan(1e-8)
  expect(b.items[0]?.count).toBe(4)
})

test('10B　1刻の両端は通れても車輪の移動中に肩をかすめたら止まる', () => {
  const { g, b, a } = scene(0.0275, 0.9999)
  const from = pos(b)
  expect(distance(a, b)).toBeGreaterThan(1)
  walk(g, 1, 1)
  expect(pos(b)).toEqual(from)
  a.y += 0.0002
  Object.assign(a.work!, pos(a))
  walk(g, 1, 1)
  expect(distance(b, from)).toBeCloseTo(0.055)
})

test('10B　倒した相手、別の階の人、上空の翼、鬼火には進路を塞がれない', () => {
  const { g, b, a } = scene(1.05)
  const from = pos(b)
  g.actors = [
    { ...a, hp: 0 },
    { ...a, id: 'below', floor: -1 },
    { ...a, id: 'above', name: 'ワイバーン', z: 6 },
    { ...a, id: 'wisp', name: '鬼火' },
  ]
  drive(g, 1, 0, false)
  expect(distance(from, b)).toBeCloseTo(0.055)
})

test('10B　押しながら軍馬に近づくと体格の分だけ早く止まり、突進は車輪に一度当たる', () => {
  const { g, b, a } = scene(1.6, 0, '首のない軍馬')
  for (let i = 0; i < 12; i++) drive(g, 1, 0, false)
  expect(distance(a, b)).toBeCloseTo(1.325)
  expect(g.notice).toContain('誰か')
  a.combat = { dash: 10 }
  const h = parse(JSON.stringify(g))
  for (const run of [g, h]) {
    walk(run, 4)
    expect(run.props.find((t) => t.id === b.id)!.hp).toBe(40)
    expect(run.actors[0]!.combat?.dash).toBeUndefined()
  }
  expect(h).toEqual(g)
})

test('10B　すでに荷台と重なる保存でも、離れる方向だけ退ける', () => {
  const game = scene(0.2)
  const g = parse(JSON.stringify(game.g))
  const b = g.props.find((t) => t.id === g.player.ride)!
  const a = g.actors[0]!
  const from = pos(b)
  walk(g, 2, 1)
  expect(pos(b)).toEqual(from)
  walk(g, 20, -1)
  expect(distance(a, b)).toBeCloseTo(1.3)
  expect(b.items).toEqual(game.b.items)
})

test('10B　正面から襲う死者は動かない荷車の脇を回って押し手に届く', () => {
  const { g, b, a } = scene(2.6, 0, '歩く死者')
  Object.assign(a, { combat: { quarry: g.player.id }, target: pos(g.player), search: 180 })
  let closest = Infinity
  const hp = g.player.hp
  for (let i = 0; i < 240 && hp === g.player.hp; i++) {
    walk(g, 1)
    closest = Math.min(closest, distance(a, b))
  }
  console.log('襲撃', closest, g.player.hp, g.tick, a.x - b.x, a.y - b.y)
  expect(closest).toBeGreaterThanOrEqual(1)
  expect(g.player.hp).toBeLessThan(hp)
})

test('10B　車と死者が正面から近づく。同じ速さで追われてもその一歩から後退できる', () => {
  const { g, b, a } = scene(2.6, 0, '歩く死者')
  Object.assign(a, { combat: { quarry: g.player.id }, target: pos(g.player), search: 180 })
  const from = pos(b)
  let closest = Infinity
  for (let n = 0; n < 30; n++) {
    walk(g, 1, 1)
    closest = Math.min(closest, distance(a, b))
    if (!g.player.moving) break
  }
  expect(distance(b, from)).toBeGreaterThan(0.7)
  expect(g.player.moving).toBe(false)
  expect(g.notice).toContain('誰か')
  const stopped = pos(b)
  const at = pos(a)
  for (let n = 0; n < 12; n++) {
    walk(g, 1, -1)
    closest = Math.min(closest, distance(a, b))
  }
  console.log('追跡', closest, distance(b, from), distance(at, a), g.tick)
  expect(closest).toBeGreaterThanOrEqual(1)
  expect(stopped.x - b.x).toBeCloseTo(0.66)
  expect(distance(b, g.player)).toBeCloseTo(1.25)
  expect(a.x).toBeLessThan(at.x - 0.5)
  expect(g.player.ride).toBe(b.id)
  const here = pos(b)
  step(g, { x: -1, y: 0, push: true, run: false, attack: false, guard: false, aim: pos(a) })
  expect(g.player.ride).toBeUndefined()
  expect(pos(b)).toEqual(here)
  expect(b.items[0]?.count).toBe(4)
})

test('10B　朝の通い道に荷車がある間は車大工が立ち止まり、空けば仕事場に戻る', () => {
  const g = start(valley518(), 518, '修道騎士')
  const b = g.props.find((t) => t.kind === 'cart' && t.x > 1000)!
  const a = g.actors.find((t) => t.name === '車大工')!
  g.actors = [a]
  g.time = 4 * 3600
  advanceVillage(g)
  expect(distance(a, a.home)).toBeLessThan(0.1)
  Object.assign(b, { hp: 60, stage: 1 })
  Object.assign(g.player, { x: b.x - 1.25, y: b.y })
  swap(g)
  transport(g, b)
    .find((o) => o.name === '荷車を握る')!
    .start()
  expect(g.player.ride).toBe(b.id)
  walk(g, 85, 0, -1)
  expect(distance(a.work!, b)).toBeCloseTo(0.325)
  g.time = 6 * 3600
  walk(g, 160)
  console.log('朝', distance(a, b), distance(a, a.work!))
  expect(distance(a, b)).toBeGreaterThanOrEqual(1)
  expect(distance(a, b)).toBeLessThan(1.06)
  expect(a.moving).toBe(false)
  walk(g, 27, 0, 1)
  expect(distance(a, a.work!)).toBeLessThan(0.1)
})
