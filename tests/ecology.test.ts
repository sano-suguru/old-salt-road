import assert from 'node:assert/strict'
import { expect, test } from 'vitest'
import design from '../data/design.json' with { type: 'json' }
import ecology from '../data/ecology.json' with { type: 'json' }
import { choose, schedule, condition, wisp, gaze } from '../src/game/ecology.ts'

const { species, actors, rules, timing } = ecology
const names = new Set(species.map((monster) => monster.id))

test('怪物12種16体の永続IDと地域別の数を照合する', () => {
  expect(ecology.version).toBe(design.version)
  expect(species).toHaveLength(12)
  expect(names.size).toBe(12)
  expect(actors).toHaveLength(16)
  expect(new Set(actors.map((actor) => actor.id)).size).toBe(16)
  for (const monster of species) {
    expect(actors.filter((actor) => actor.type === monster.id)).toHaveLength(monster.count)
    const home = design.regions.find((area) => area.id === monster.homeArea)
    expect(home?.monsters).toHaveProperty(monster.name, monster.count)
  }
})

test('12件の反応規則は方向と発生条件を持つ', () => {
  const positive = {
    distance: 5,
    night: true,
    visible: true,
    heard: true,
    grounded: true,
    gate: true,
    warning: true,
    hit: true,
    atBank: true,
    surface: true,
    feed: true,
  }
  expect(rules).toHaveLength(12)
  for (const [from, to, key, response] of rules) {
    assert.ok(from && to && key && response)
    expect(names.has(from)).toBe(true)
    expect(names.has(to) || to === 'undead').toBe(true)
    expect(condition(key, positive)).toBe(true)
    expect(condition(key, { distance: 35 })).toBe(false)
  }
  expect(condition('landedInsideGate', { ...positive, grounded: false })).toBe(false)
  expect(condition('insideGate', { ...positive, gate: false })).toBe(false)
  expect(condition('splashWithin8m', { distance: 8, heard: true })).toBe(true)
  expect(condition('splashWithin8m', { distance: 8.01, heard: true })).toBe(false)
})

test('同順位なら現在の相手を優先し、距離とIDで順序を確定する', () => {
  const same = [8, 4, 5].map((id) => ({ id, distance2: 9, eligible: true, priority: 2 }))
  expect(choose(same)).toBe(4)
  expect(choose(same.toReversed())).toBe(4)
  expect(choose(same, 8)).toBe(8)
  expect(choose([...same, { id: 10, distance2: 16, eligible: true, priority: 1 }], 8)).toBe(10)
  expect(choose([{ id: 8, distance2: 9, priority: 2, eligible: false }])).toBeUndefined()
})

const actor = {
  id: 1,
  distance: 24,
  asleep: false,
  outsideTicks: 0,
  committed: false,
  fighting: false,
  heard: false,
}

test.each([
  [24, 10],
  [24.01, 2],
  [64, 2],
])('%f mでの30 tick中の思考回数は%i回', (distance, expected) => {
  const state = { ...actor, distance }
  const updates = Array.from({ length: 30 }, (_, tick) => schedule(timing, state, tick))
  expect(updates.filter((s) => s.think)).toHaveLength(expected)
})

test('72 m超が90 tick続くと休止し、遠方の音や確定済みの攻撃は処理する', () => {
  const far = { ...actor, distance: 73, outsideTicks: 90 }
  expect(schedule(timing, far, 0).asleep).toBe(true)
  expect(schedule(timing, { ...far, distance: 72 }, 0).asleep).toBe(false)
  expect(schedule(timing, { ...far, outsideTicks: 89 }, 0).asleep).toBe(false)
  expect(schedule(timing, { ...far, heard: true }, 0)).toMatchObject({
    think: true,
    newEncounter: false,
  })
  expect(schedule(timing, { ...far, committed: true }, 0)).toMatchObject({
    resolve: true,
    asleep: false,
  })
  expect(schedule(timing, { ...far, distance: 64.01 }, 0).newEncounter).toBe(false)
  expect(schedule(timing, { ...far, distance: 64, asleep: true }, 0).newEncounter).toBe(true)
})

test('視線による減速は18 tickで始まり、遮蔽が30 tick続くと解ける', () => {
  expect(gaze(17, 0, false, true)).toBe(false)
  expect(gaze(18, 0, false, true)).toBe(true)
  expect(gaze(18, 0, false, false)).toBe(false)
  expect(gaze(0, 29, true, true)).toBe(true)
  expect(gaze(0, 30, true, true)).toBe(false)
})

test('発光オブジェクトは霧の夜に指定の3地点でのみ発生する', () => {
  expect(ecology.ambient.find((a) => a.id === 'wisp')?.points).toBe(3)
  expect(wisp(true, true, 2)).toBe(true)
  expect(wisp(true, true, 3)).toBe(false)
  expect(wisp(false, true, 0)).toBe(false)
  expect(wisp(true, false, 0)).toBe(false)
})
