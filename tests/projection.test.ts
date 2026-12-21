import { expect, test } from 'vitest'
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
