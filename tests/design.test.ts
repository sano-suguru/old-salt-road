import { expect, test } from 'vitest'
import design from '../data/design.json'

const { regions, roads, weapons } = design
const byId = new Map(regions.map((area) => [area.id, area]))

test('6地域の面積、建物、地下、初期個体数が仕様と一致する', () => {
  expect(regions).toHaveLength(6)
  expect(byId.size).toBe(6)
  expect(design.widthM * design.heightM).toBe(6_291_456)
  expect(regions.reduce((sum, area) => sum + area.buildings, 0)).toBe(144)
  expect(regions.reduce((sum, area) => sum + area.undead, 0)).toBe(296)
  expect(new Set(regions.map((area) => area.underground)).size).toBe(6)
  const monsters = regions.flatMap((area) => Object.entries(area.monsters))
  expect(new Set(monsters.map(([name]) => name)).size).toBe(12)
  expect(monsters.reduce((sum, [, count]) => sum + count, 0)).toBe(16)
})

test('陸路7本の両端は異なる地域にあり、目標距離は直線距離以上', () => {
  expect(roads).toHaveLength(7)
  expect(new Set(roads.map((road) => road.ends.toSorted().join('/'))).size).toBe(7)
  for (const { ends, targetM } of roads) {
    expect(ends).toHaveLength(2)
    expect(ends[0]).not.toBe(ends[1])
    const [a, b] = ends.map((id) => byId.get(id)!.centerM)
    expect(targetM).toBeGreaterThanOrEqual(Math.hypot(a[0] - b[0], a[1] - b[1]))
  }
})

function reachable(edges: typeof roads) {
  const seen = new Set(['D'])
  for (let pass = 0; pass < regions.length; pass++) {
    for (const {
      ends: [a, b],
    } of edges) {
      if (seen.has(a)) seen.add(b)
      if (seen.has(b)) seen.add(a)
    }
  }
  return seen.size
}

test('陸路をどれか1本除いても徒歩で全域に届き、修復後は荷車も通れる', () => {
  for (const removed of roads) {
    expect(reachable(roads.filter((road) => road !== removed))).toBe(regions.length)
  }
  expect(reachable(roads.filter((road) => road.cart))).toBe(regions.length)
})

test('武器16種のID、入手地域、基本値と攻撃種別を照合する', () => {
  expect(weapons).toHaveLength(16)
  expect(new Set(weapons.map((weapon) => weapon.id)).size).toBe(16)
  expect(weapons.filter((weapon) => weapon.kind === 'melee')).toHaveLength(11)
  expect(weapons.filter((weapon) => weapon.kind === 'ranged')).toHaveLength(5)
  for (const weapon of weapons) {
    expect(byId.has(weapon.source[0])).toBe(true)
    for (const value of [
      weapon.damage,
      weapon.stamina,
      weapon.massG,
      weapon.durability,
      weapon.rangeM,
    ]) {
      expect(Number.isFinite(value) && value > 0).toBe(true)
    }
    if (weapon.kind === 'melee') expect(weapon.phasesS).toHaveLength(3)
    else {
      expect(weapon.noiseM).toHaveLength(2)
      expect(weapon.ammo).toBeTruthy()
    }
  }
})
