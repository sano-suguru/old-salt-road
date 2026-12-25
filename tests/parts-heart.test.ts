import { describe, expect, it } from 'vitest'
import { heart } from '../src/art/parts/heart.ts'
import { yard } from './footing.ts'

const at = (name: string, x = 0, y = 0, turn = 0) => [heart[name]!, x, y, turn] as const
// 部品の手前から奥まで通れるか。
const through = (name: string) => yard(at(name)).walk([0, 2.6, 0], 5)([0, -2.6, 0])

const cage = (open: boolean) =>
  yard(
    ...Array.from({ length: 8 }, (_, i) =>
      at(open && i === 0 ? 'heartRibsOpen' : 'heartRibs', 0, 0, (i * Math.PI) / 4),
    ),
  ).walk([11.5, 0, 0], 13)

describe('心臓の部品', () => {
  it.each(['veinArch', 'boneDoorOpen', 'membraneTorn', 'valveOpen'])(
    '%s は通り抜けられる',
    (name) => {
      expect(through(name)).toBeLessThan(0.4)
    },
  )
  it.each(['boneDoor', 'membrane', 'valve'])('%s は道を塞ぐ', (name) => {
    // 道の両脇は、連ねた血管の道の壁で塞がる。
    const road = yard(at(name), at('veinArch', 0, 1.8), at('veinArch', 0, -1.8))
    expect(road.walk([0, 2.6, 0], 2.9)([0, -2, 0])).toBeGreaterThan(1.5)
  })
  it('血管の道は連ねても通れる', () => {
    const road = yard(...[-3.6, -1.2, 1.2, 3.6].map((y) => at('veinArch', 0, y)))
    expect(road.walk([0, 5.5, 0], 11.5)([0, -5.5, 0])).toBeLessThan(0.4)
  })
  it('回廊の柱の間を抜けられ、並べても隙間が変わらない', () => {
    const hall = yard(at('boneArcade'), at('boneArcade', 4))
    const reach = hall.walk([0, 1.5, 0], 4)
    for (const x of [0, 2]) expect(reach([x, -1.5, 0])).toBeLessThan(0.4)
  })
  it('橋の端から端まで歩ける', () => {
    expect(yard(at('boneBridge')).walk([0, 2.8, 0.15], 3)([0, -2.8, 0.15])).toBeLessThan(0.4)
  })
  it('階段で 2.4 m 登れる', () => {
    expect(yard(at('boneStairs')).walk([0, 2.2, 0], 5)([0, -1.4, 2.3])).toBeLessThan(0.5)
  })
  it('籠は閉じていれば中へ入れず、開いた所からは入れる', () => {
    expect(cage(false)([6, 0, 0])).toBeGreaterThan(2)
    expect(cage(true)([6, 0, 0])).toBeLessThan(0.4)
  })
  it('心臓は人が通れない', () => {
    const mass = yard(...['A', 'B', 'C', 'D'].map((k) => at(`heartMass${k}`)))
    expect(mass.walk([6, 0, 0], 8)([0, 0, 0])).toBeGreaterThan(2)
  })
})
