import { describe, expect, test } from 'vitest'
import { marsh } from '../src/art/parts/marsh.ts'
import { across, lost, near, reach, stage, unrouted, type Spot } from './parts-reach.ts'

const ground = (x: number, y: number): Spot => ({ x, y, z: 0 })
// 階段の下り口など、外から歩き始める所。
const homes: Record<string, Spot> = {
  stiltA: ground(-4.5, 2.75),
  stiltB: ground(2.8, 4.3),
  stiltC: ground(3.8, 4.2),
  stiltD: ground(-4.05, 4.3),
  stiltE: ground(-1.1, 6.6),
  ferrymanHut: ground(-6.2, 0.3),
  sluiceHouse: ground(-5.7, -0.9),
  chapelSunken: ground(-2, 5),
}
describe('沼の建物', () => {
  test.each(Object.entries(homes))('%s はどの部屋と戸口へも歩いて届く', (name, from) => {
    expect(lost(name, from)).toEqual([])
    expect(unrouted(name, from)).toEqual([])
  })
  test('沈んだ家へは桟橋の高さから入る', () => {
    const from = { x: -0.6, y: 3.6, z: 0.95 }
    expect(lost('houseSunken', from)).toEqual([])
    expect(near(reach(stage('houseSunken'), from), { x: 0, y: 5, z: 0 }, 1)).toBe(false)
  })
  test('水から出た屋根は、軒の台から棟の両端まで歩ける', () => {
    for (const [name, x, y, long] of [
      ['drownedA', -1.9, 3.5, 3.3],
      ['drownedB', 0.9, 3.4, 2.5],
      ['drownedC', -1.6, -3.4, 3.1],
    ] as const) {
      const floors = marsh[name]!.floors!,
        ledge = floors.find((f) => Math.hypot(f.x - x, f.y - y) < 0.4)!,
        ridge = floors.find((f) => f.w > long * 2)!
      const spots = reach(stage(name, -1), { x, y: ledge.y, z: ledge.z })
      const end = (s: number) => ({ x: s * long, y: 0, z: ridge.z + ((ridge.rise ?? 0) * s) / 2 })
      expect(near(spots, end(1), 0.4), `${name} 右`).toBe(true)
      expect(near(spots, end(-1), 0.4), `${name} 左`).toBe(true)
      expect(ridge.z).toBeGreaterThan(2.5)
    }
  })
  test('沈んだ家は、水が引くと戸口から部屋の中まで歩ける', () => {
    for (const name of ['drownedA', 'drownedB', 'drownedC', 'drownedD', 'drownedE', 'drownedF']) {
      const part = marsh[name]!,
        doors = part.gaps!.filter((g) => g.kind === 'door' && g.fit !== 'inner' && g.z < 1)
      expect(doors.length, name).toBeGreaterThan(0)
      for (const d of doors) {
        const from = { x: d.x + Math.cos(d.turn) * 1.2, y: d.y + Math.sin(d.turn) * 1.2, z: 0 },
          spots = reach(stage(name), from)
        for (const r of part.rooms!)
          expect(near(spots, { x: r.x, y: r.y, z: r.z }, 0.6), `${name} ${r.name}`).toBe(true)
      }
    }
  })
  test('桟橋、土手、水門は端から端まで通れ、壊れた桟橋は通れない', () => {
    expect(across('pier', { x: -1.3, y: 0, z: 0.9 }, { x: 1.3, y: 0, z: 0.9 })).toBe(true)
    expect(across('pierCorner', { x: -1.3, y: 0, z: 0.9 }, { x: 0, y: 1.3, z: 0.9 })).toBe(true)
    expect(across('pierBroken', { x: -1.3, y: 0, z: 0.9 }, { x: 1.3, y: 0, z: 0.9 })).toBe(false)
    expect(across('boardwalk', { x: -1.3, y: 0, z: 0.35 }, { x: 1.3, y: 0, z: 0.35 })).toBe(true)
    for (const name of ['dyke', 'sluice', 'sluiceOpen'])
      expect(across(name, { x: -2.2, y: 0.3, z: 1.2 }, { x: 2.2, y: 0.3, z: 1.2 }), name).toBe(true)
    expect(near(reach(stage('pierStair'), ground(2, 0)), { x: -1.3, y: 0, z: 0.9 }, 0.4)).toBe(true)
    expect(near(reach(stage('dykeStep'), ground(0, 2.6)), { x: 0, y: 0.2, z: 1.1 }, 0.4)).toBe(true)
  })
})
