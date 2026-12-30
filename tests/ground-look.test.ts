import { expect, it } from 'vitest'
import { chance, cloud, grain } from '../src/art/grain.ts'
import { look } from '../src/art/tones.ts'
import { has } from '../src/core/keys.ts'
import { places } from '../src/world/chart.ts'
import { regions } from '../src/world/regions/index.ts'
import { lookAt } from '../src/world/survey.ts'

// x = -2.75 の重みは 1/4 を滑らかにした 5/32、y = 4.5 の重みは 1/2。
const plane = (k: number) => {
  const row = (j: number) => chance(-3, j, k) * (27 / 32) + chance(-2, j, k) * (5 / 32)
  return (row(4) + row(5)) / 2
}

it('地表のむらは、整数の層ではその面の4点、層の間では上下の面で決まる', () => {
  const x = -2.75,
    y = 4.5
  for (const k of [-71, -1, 0, 71]) {
    expect(grain(x, y, k)).toBe(plane(k))
    expect(grain(x, y, k + 0.5)).toBe((plane(k) + plane(k + 1)) / 2)
  }
})

it('地域の中心でも縁でも、全ての地域までの距離と色むらを比べた色になる', () => {
  const seats = regions.flatMap((r) =>
    r.look && has(places, r.id) ? [{ ...places[r.id], colour: look[r.look], reach: r.reach }] : [],
  )
  const expected = (x: number, y: number) => {
    let nearest = 1.12 + (cloud(x * 0.05, y * 0.05, 71) - 0.5) * 0.4,
      colour = 0
    for (const s of seats) {
      const d = Math.hypot(x - s.x, y - s.y) / s.reach
      if (d < nearest) {
        nearest = d
        colour = s.colour
      }
    }
    return colour
  }
  const wrong = []
  for (const s of seats)
    for (const scale of [0, 0.8, 0.92, 1, 1.12, 1.24, 1.32, 1.5])
      for (let i = 0; i < 48; i++) {
        const angle = (i * Math.PI) / 24,
          x = s.x + Math.cos(angle) * s.reach * scale,
          y = s.y + Math.sin(angle) * s.reach * scale
        if (lookAt(x, y) !== expected(x, y)) wrong.push([x, y])
      }
  expect(wrong).toEqual([])
})
