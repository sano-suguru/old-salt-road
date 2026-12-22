import { expect, test } from 'vitest'
import { distance, pos, sound } from '../src/game/model'
import { step } from '../src/game/simulation'
import { blocked } from '../src/world/space'
import { parse } from '../src/save/check'
import { room, foe, line, input, spawn } from './ranks'

test('08A　巡回中も2m横の着弾に向き直り、続く突進距離の音があれば即応する', () => {
  const horse = foe('m2', '首のない軍馬', 6)
  const g = room(horse)
  for (let i = 0; i < 14; i++) step(g, input)
  const at = pos(horse)
  sound(g, { ...at, y: at.y + 2 }, '着弾', 5)
  for (let i = 0; i < 7; i++) step(g, input)
  expect(pos(horse)).toEqual(at)
  expect(horse.angle).toBeCloseTo(Math.PI / 2)
  expect(horse.windup).toBeFalsy()
  const h = parse(JSON.stringify(g))
  for (let i = 0; i < 8; i++) step(h, input)
  expect(h.actors[0]!.x).toBeGreaterThan(at.x)
  sound(g, { ...at, x: at.x - 4 }, '着弾', 5)
  step(g, input)
  expect(horse.windup).toBe(30)
  expect(horse.angle).toBeCloseTo(Math.PI)
  sound(g, { ...at, y: at.y - 2 }, '着弾', 5)
  step(g, input)
  expect(horse.windup).toBe(29)
  expect(horse.angle).toBeCloseTo(Math.PI)
})
for (const gate of [false, true])
  test(
    gate
      ? '08　戸口で先頭だけが振りかぶり、倒すと後列も通る'
      : '08　広場では三人が互いを踏まず両脇から攻撃できる',
    () => {
      const g = line(gate)
      const raised = new Set<string>()
      let closest = Infinity
      for (let i = 0; i < 162; i++) {
        step(g, input)
        for (const a of g.actors) {
          if (a.windup) raised.add(a.id)
          for (const b of g.actors) if (a !== b) closest = Math.min(closest, distance(a, b))
          if (blocked(g, a)) throw Error('戸枠を越えた')
        }
      }
      expect(closest).toBeGreaterThanOrEqual(0.79999)
      if (gate) {
        expect([...raised]).toEqual(['a3'])
        const front = g.actors[2]!
        front.hp = 0
        for (let i = 0; i < 18; i++) step(g, input)
        expect(g.actors[1]!.windup).toBeGreaterThan(0)
      } else {
        expect(raised.size).toBe(3)
        expect(Math.min(...g.actors.map((a) => a.y))).toBeLessThan(spawn.y - 0.5)
        expect(Math.max(...g.actors.map((a) => a.y))).toBeGreaterThan(spawn.y + 0.5)
      }
    },
  )
test('08I　同じtickに確定した左右の打撃を両方受ける。攻撃中の位置は動かない', () => {
  const g = room(foe('a1', '歩く死者', 0.8, 0.5), foe('a2', '元衛兵', 0.8, -0.5))
  g.player.items = []
  for (const a of g.actors) {
    a.windup = 1
    a.combat = { victim: g.player.id }
  }
  step(g, input)
  expect(g.player.hp).toBeCloseTo(60)
  for (const a of g.actors) expect(pos(a)).toEqual(a.home)
})
test('08　4m格子の境で走る死者が列を追い越す場合も一歩の速さと足場を守る', () => {
  const g = line()
  g.actors[0]!.name = '走る死者'
  let closest = Infinity,
    fastest = 0
  for (let i = 0; i < 120; i++) {
    const before = g.actors.map(pos)
    step(g, input)
    for (const [j, a] of g.actors.entries()) {
      fastest = Math.max(fastest, distance(a, before[j]!))
      for (const b of g.actors) if (a !== b) closest = Math.min(closest, distance(a, b))
    }
  }
  expect(fastest).toBeCloseTo(0.12, 8)
  expect(closest).toBeGreaterThanOrEqual(0.79999)
})

test('08　曲がり角を前列が塞いだ後に再開。足踏みせず、空けば列が進む', () => {
  const g = line(true)
  for (let i = 0; i < 139; i++) step(g, input)
  const h = parse(JSON.stringify(g))
  const back = pos(g.actors[0]!)
  for (const state of [g, h]) {
    for (let i = 0; i < 10; i++) step(state, input)
    expect(pos(state.actors[0]!)).toEqual(back)
    state.actors[2]!.hp = 0
    for (let i = 0; i < 22; i++) step(state, input)
    expect(state.actors[1]!.x).toBeLessThan(511.1)
  }
  expect(h.actors).toEqual(g.actors)
})

test('08　進路上の死骸と階違いの人型は足場を塞がない', () => {
  const a = foe('a', '歩く死者', 4)
  const b = foe('b', '元衛兵', 2)
  const c = foe('c', '歩く死者', 2.5)
  b.hp = 0
  c.floor = c.home.floor = -1
  const g = room(a, b, c)
  for (let i = 0; i < 50; i++) step(g, input)
  expect(a.x).toBeLessThan(b.x)
  expect(a.y).toBe(spawn.y)
})

test('08　立ち上がる一人の上を通り抜けず、指の予告から36tick保つ', () => {
  const rising = foe('a', '歩く死者', 2)
  rising.combat = { prone: true }
  const other = foe('b', '歩く死者', 3.1)
  const g = room(rising, other)
  sound(g, g.player, '鐘', 32)
  step(g, input)
  expect(rising.combat.rising).toBe(36)
  for (let i = 0; i < 36; i++) {
    step(g, input)
    expect(distance(other, rising)).toBeGreaterThanOrEqual(0.79999)
  }
  expect(rising.combat.prone).toBeUndefined()
})

test('08　正面から走り込む二人が同じtickで踏み込んでも重ならない', () => {
  const runner = foe('a16', '走る死者', 4)
  const g = room(runner)
  let closest = Infinity
  for (let i = 0; i < 54; i++) {
    step(g, { ...input, x: i >= 16 ? 1 : 0, run: true })
    closest = Math.min(closest, distance(runner, g.player))
  }
  expect(closest).toBeGreaterThanOrEqual(0.55)
  expect(closest).toBeLessThan(1.1)
})

test('21B　異種と居合わせても、人型は手前の怪物を飛ばして住民を狙う', () => {
  const a = foe('a1', '元衛兵', 4)
  const resident = foe('b', '炭焼き', 1)
  const horse = foe('m2', '首のない軍馬', 2.5)
  const g = room(a, resident, horse)
  for (let i = 0; i < 6; i++) step(g, input)
  expect(a.combat?.quarry).toBe(resident.id)
  expect(a.target).toEqual(pos(resident))
})

test('21　主人公の一歩は0.55 mの境で止まり、別階と遠い者は通り道を塞がない', () => {
  for (const delta of [-1e-8, 1e-8]) {
    const near = foe('a', '歩く死者', 2.2 / 30 + 0.55 + delta)
    const above = foe('b', '元衛兵', 0.25)
    above.floor = above.home.floor = -1
    const side = foe('c', '歩く死者', 0.25, 2)
    const g = room(near, above, side)
    for (const a of g.actors) a.stun = 5
    step(g, { ...input, x: 1 })
    expect(g.player.x).toBe(spawn.x + (delta < 0 ? 0 : 2.2 / 30))
  }
})
