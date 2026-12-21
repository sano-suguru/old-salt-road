import assert from 'node:assert/strict'
import { projection } from '../../src/view/projection.ts'

let count = 0
let maxError = 0
for (const azimuth of [30, 120, 210, 300]) {
  const base = projection(azimuth, 16)
  const axes = [base.project(1, 0, 0), base.project(0, 1, 0), base.project(0, 0, 1)]
  const lengths = axes.map(({ x, y }) => Math.hypot(x, y))
  console.log(azimuth, lengths)
  assert.equal(new Set(lengths.map((length) => length.toFixed(2))).size, 3)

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
console.log(count, maxError)
assert.equal(count, 4356)
assert.ok(maxError < 1e-6)
