import { expect, test } from 'vitest'
import { mat } from '../src/view/palette'
import { cosB, sinB } from '../src/view/projection'
import { start } from './journey'
import { Paint } from '../src/view/paint'
import { prop, prune } from '../src/view/props'
import { valley518 } from './valleyFixture'

// 実の色。夏の実とそれ以外。
const red = new Set([0x8d3b21, 0x8a231b])

test('六地域48本。枝を透かしても左右に実が残り、熟す前後で同じ木に戻る', () => {
  const g = start(valley518(), 518, '従士')
  const apples = g.props.filter((b) => b.kind === 'apple')
  expect(apples).toHaveLength(48)
  const p = new Paint()
  for (const b of apples) {
    for (const angle of [30, 120, 210, 300]) {
      const view = { x: b.x, y: b.y, angle, k: 24, alpha: 0, low: false }
      const show = (cut: boolean, low = false, range = 24, k = 24) => {
        p.start({ ...view, x: b.x - range, low, k }, 0)
        prop(p, g, b, undefined, cut)
        return p.data.slice(0, p.count * 28)
      }
      const ripe = show(false)
      expect(p.count).toBeLessThanOrEqual(96)
      const far = show(false, true)
      expect(show(false, true, 3)).toEqual(far)
      expect(show(false, true, 3, 20).length).toBeLessThan(show(false, false, 3, 20).length)
      expect(show(false, true, 3, 32)).toEqual(show(false, false, 3, 32))
      expect(far.length).toBeLessThan(ripe.length)
      expect(far.slice(0, 10 * 28)).toEqual(ripe.slice(0, 10 * 28))
      const near = show(true)
      expect(near.length).toBeLessThan(far.length)
      const sides = new Set<number>()
      for (let i = 0; i < near.length; i += 28) {
        if (!red.has(near[i + 4]!)) continue
        const dx = (near[i]! + near[i + 7]!) / 2 - b.x
        const dy = (near[i + 1]! + near[i + 8]!) / 2 - b.y
        sides.add(Math.sign(dx * p.cos - dy * p.sin))
      }
      expect(sides, b.id).toEqual(new Set([-1, 1]))
      b.ready = g.time + 1
      const empty = show(true)
      expect(empty.some((v) => red.has(v))).toBe(false)
      expect(empty.slice(0, 10 * 28)).toEqual(near.slice(0, 10 * 28))
      expect(show(false).length).toBeLessThan(ripe.length)
      b.ready = g.time
      expect(show(false)).toEqual(ripe)
      delete b.ready
      expect(prune(p, { x: b.x + p.sin * 0.7, y: b.y + p.cos * 0.7 }, b)).toBe(true)
      expect(prune(p, { x: b.x + p.sin * 2, y: b.y + p.cos * 2 }, b)).toBe(false)
    }
  }
})

test('実を採る人と向かいで構える相手に葉をかけず、見えている部分の模様を伸ばさない', () => {
  const g = start(valley518(), 518, '従士')
  const b = g.props.find((tree) => tree.id === 'C-town-24')!
  const p = new Paint()
  let overlap = 0,
    cut = 0,
    split = 0
  for (const angle of [30, 120, 210, 300]) {
    const camera = { x: b.x, y: b.y, angle, k: 24, alpha: 0, low: false }
    p.start(camera, 0)
    const at = (u: number, v: number) => ({
      x: b.x + p.cos * u - p.sin * v,
      y: b.y - p.sin * u - p.cos * v,
      floor: 0,
    })
    expect(prune(p, at(2.93, 3.39), b)).toBe(true)
    expect(prune(p, at(3.85, 3.39), b)).toBe(false)
    const other = at(1.72, 2.14)
    for (const step of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) {
      Object.assign(g.player, at(-1.21 + step / 16, 2.14))
      for (const signal of [false, true]) {
        p.start(camera, 0)
        prop(p, g, b, undefined, true, true, undefined, signal ? [other] : [])
        for (let i = 0; i < p.count * 28; i += 28) {
          const d = p.data
          if ((d[i + 3] !== mat.fringe && d[i + 3] !== mat.leaf) || d[i + 2] === d[i + 16]) continue
          const dx = (d[i]! - other.x) * p.cos - (d[i + 1]! - other.y) * p.sin
          const high =
            d[i + 2]! * cosB - ((d[i]! - other.x) * p.sin + (d[i + 1]! - other.y) * p.cos) * sinB
          const width = (d[i + 7]! - d[i]!) * p.cos - (d[i + 8]! - d[i + 1]!) * p.sin
          const low = high + (d[i + 16]! - d[i + 2]!) * cosB
          if (dx < 0.728 && dx + width > -0.728 && low < 2.05 && high > 0.17) {
            if (signal) cut++
            else overlap++
          }
          if (d[i + 3] === mat.fringe && d[i + 12]! - d[i + 5]! < 0.9999 && width > 0.005) {
            const original = width / (d[i + 12]! - d[i + 5]!)
            expect([5.9, 3.25, 1.4].some((w) => Math.abs(w - original) < 0.08)).toBe(true)
            split++
          }
        }
      }
    }
  }
  expect(overlap).toBeGreaterThan(0)
  expect(cut).toBe(0)
  expect(split).toBeGreaterThan(12)
})
