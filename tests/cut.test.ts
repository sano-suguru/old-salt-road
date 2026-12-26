import { describe, expect, it } from 'vitest'
import { cutaway, severed } from '../src/render/cut.ts'
import { village } from './sim-arena.ts'

const quarter = Math.PI / 6
describe('部屋の手前の壁と上の階を切る面', () => {
  const { site } = village()
  const two = site.houses.find(
    (h) => h.rooms.some((r) => r.z > h.item.z + 2) && h.rooms.some((r) => r.z < h.item.z + 1),
  )!
  const low = two.rooms.find((r) => r.z < two.item.z + 1)!,
    high = two.rooms.find((r) => r.z > two.item.z + 2)!
  it('下の部屋にいる時は、上の階の灯りを切り、同じ部屋の灯りを残す', () => {
    const { cut } = cutaway(low, quarter)
    expect(severed(cut, { x: high.cx, y: high.cy, z: high.z + 0.9 }, quarter)).toBe(true)
    expect(severed(cut, { x: low.cx, y: low.cy, z: low.z + 0.9 }, quarter)).toBe(false)
  })
  it('家を隠さない外の炎は残し、家の前に重なる物は切る', () => {
    const { cut } = cutaway(low, quarter),
      away = (m: number, z: number) => ({
        x: low.cx + Math.sin(quarter) * m,
        y: low.cy + Math.cos(quarter) * m,
        z: low.z + z,
      })
    expect(severed(cut, away(14, 1.3), quarter)).toBe(false)
    expect(severed(cut, away(8, 6), quarter)).toBe(true)
  })
  it('狭くて高い部屋では、上るほど切る高さが上がり、天井は越えない', () => {
    const tower = { ...low, w: 4, d: 4, tall: 8 }
    const ceil = (z: number) => cutaway(tower, quarter, low.z + z).cut.ceil - low.z
    expect(ceil(0)).toBeLessThan(2.2)
    for (const z of [0.5, 2, 4]) {
      expect(ceil(z)).toBeGreaterThan(z + 1.9)
      expect(ceil(z)).toBeLessThan(z + 3)
    }
    expect(ceil(7.5)).toBeCloseTo(7.76)
    expect(cutaway(low, quarter, low.z + 1).cut.ceil).toBeCloseTo(low.z + low.tall - 0.24)
  })
})
