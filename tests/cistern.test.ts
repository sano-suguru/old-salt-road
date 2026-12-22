import { expect, test } from 'vitest'
import { Paint } from '../src/view/paint'
import { cistern, cutWell, jet } from '../src/view/cistern'
import { mat } from '../src/view/palette'
import { valley518 } from './valleyFixture'

test('03・09A　六地域の滑車と縁、井戸の手前では屋根を外さない', () => {
  const p = new Paint()
  const wells = valley518().props.filter((b) => b.kind === 'well' && b.name === '井戸')
  expect(wells).toHaveLength(6)
  const finishes = new Set<number>()
  for (const b of wells) {
    for (const angle of [30, 120, 210, 300]) {
      const camera = { x: b.x - 1.5, y: b.y, k: 16, angle, alpha: 0, low: false }
      const tiles = (cut: boolean) => {
        p.start(camera, 0)
        cistern(p, b, cut)
        return p.data.slice(0, p.count * 28)
      }
      const full = tiles(false)
      const end = tiles(true)
      expect(end.length).toBeLessThan(full.length)
      expect(full.length / 28).toBeLessThan(300)
      expect(end).toContain(0x78a9a3)
      expect(cutWell(p, b, { x: b.x - 1.5, y: b.y, floor: 0 })).toBe(angle === 30 || angle === 120)
      expect(cutWell(p, b, { x: b.x - p.sin * 3, y: b.y - p.cos * 3, floor: 0 })).toBe(true)
      expect(cutWell(p, b, { x: b.x - 6 * p.sin, y: b.y - 6 * p.cos, floor: 0 })).toBe(false)
      expect(cutWell(p, b, { x: b.x + 1.5 * p.sin, y: b.y + 1.5 * p.cos, floor: 0 })).toBe(false)
      if (angle === 30) finishes.add(full[4]!)
    }
  }
  expect(finishes.size).toEqual(6)
})

test('20C・D　湧水の反射は8 Hz、四コマで巡り、低画質でも落下点は変わらない', () => {
  const p = new Paint()
  const pools = valley518().props.filter((b) => b.kind === 'well' && b.name === '湧水')
  expect(pools).toHaveLength(6)
  for (const b of pools) {
    const shown = (t: number, low = false) => {
      p.start({ x: b.x - 1.5, y: b.y, k: 16, angle: 30, alpha: 0, low }, t)
      jet(p, b)
      return p.data.slice(0, p.count * 28)
    }
    const poses = new Set<number>()
    for (let i = 0; i < 4; i++) {
      const frame = shown(i / 8)
      expect(p.count).toBe(5)
      expect(frame).toContain(mat.ring)
      expect(shown(i / 8 + 0.124)).toEqual(frame)
      expect(shown(i / 8 + 0.5, true)).toEqual(frame)
      poses.add(frame[2 * 28 + 2]!)
    }
    expect(poses.size).toBe(4)
  }
})
