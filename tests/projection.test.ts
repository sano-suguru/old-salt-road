import { expect, test } from 'vitest'
import { mapHeading } from '../src/view/direction'
import { projection } from '../src/view/projection.ts'

test('基準方位でX軸とY軸を別の向きに投影し、高さは画面上方へ伸ばす', () => {
  const camera = projection(30, 16)
  const x = camera.project(1, 0, 0)
  const y = camera.project(0, 1, 0)
  const z = camera.project(0, 0, 1)
  expect(x.x).toBeCloseTo(13.8564, 4)
  expect(y.x).toBeCloseTo(-8)
  expect(z.x).toBe(0)
  expect(z.y).toBeCloseTo(-13.11)
  expect(Math.hypot(x.x, x.y)).toBeCloseTo(14.6)
  expect(Math.hypot(y.x, y.y)).toBeCloseTo(11.28)
})

test.each([30, 120, 210, 300])('方位 %i° で床の高さを指定して照準を戻す', (angle) => {
  for (const scale of [12, 16, 24]) {
    const camera = projection(angle, scale)
    const pixel = camera.project(-2.5, 1.125, 3)
    const point = camera.unproject(pixel.x, pixel.y, 3)
    expect(point.x).toBeCloseTo(-2.5, 10)
    expect(point.y).toBeCloseTo(1.125, 10)
  }
})

test('4方位で単位軸の長さが異なり、4,356点の往復誤差が1 µm未満', () => {
  let count = 0
  let maxError = 0
  for (const azimuth of [30, 120, 210, 300]) {
    const base = projection(azimuth, 16)
    const axes = [base.project(1, 0, 0), base.project(0, 1, 0), base.project(0, 0, 1)]
    const lengths = axes.map(({ x, y }) => Math.hypot(x, y))
    expect(new Set(lengths.map((length) => length.toFixed(2))).size).toBe(3)

    for (const scale of [12, 16, 24]) {
      const camera = projection(azimuth, scale)
      for (const z of [-3, 0, 3]) {
        for (let x = -5; x <= 5; x++) {
          for (let y = -5; y <= 5; y++) {
            const pixel = camera.project(x, y, z)
            const world = camera.unproject(pixel.x, pixel.y, z)
            maxError = Math.max(maxError, Math.hypot(x - world.x, y - world.y))
            count++
          }
        }
      }
    }
  }
  expect(count).toBe(4356)
  expect(maxError).toBeLessThan(1e-6)
})

test.each([
  [30, '北北西'],
  [120, '西南西'],
  [210, '南南東'],
  [300, '東北東'],
] as const)('06・19A　方位 %i° の地図で %s の矢印は画面奥の移動と重なる', (angle, name) => {
  const guide = mapHeading(angle)
  expect(guide.name).toBe(name)
  for (const scale of [12, 16, 24]) {
    const v = projection(angle, scale).project(Math.cos(guide.turn), Math.sin(guide.turn), 0)
    expect(v.x).toBeCloseTo(0, 10)
    expect(v.y).toBeLessThan(0)
  }
})
