import { expect, it } from 'vitest'
import { bake, cell } from '../src/art/bake.ts'
import { common } from '../src/art/parts/common.ts'
import { Space } from '../src/world/space.ts'
import { villageSite } from './village.ts'

it('島の火鉢は焼き出した三つの脚が鉢まで続き、斜面でも脚先が足場に届く', () => {
  const p = common['brazier']!
  const { bricks, origin } = bake(p.lo, p.hi, p.form, p.growth, p.slack)
  const ground = Math.floor(-origin[2] / cell)
  const bowl = Math.floor((0.82 - origin[2]) / cell)
  const legs = Array.from({ length: 3 }, () => ({
    area: new Uint16Array(bowl + 1),
    feet: [] as { x: number; y: number; z: number }[],
  }))
  for (const b of bricks)
    for (let k = 0; k < b.h && b.z + k <= bowl; k++)
      for (let j = 0; j < b.d; j++)
        for (let i = 0; i < b.w; i++) {
          if (!b.data[2 * (i + (j + k * b.d) * b.w)]) continue
          const x = origin[0] + (b.x + i + 0.5) * cell,
            y = origin[1] + (b.y + j + 0.5) * cell,
            z = origin[2] + (b.z + k) * cell
          const sector = Math.round(((Math.atan2(y, x) - 0.4) * 3) / (2 * Math.PI))
          const leg = legs[(sector + 3) % 3]!
          leg.area[b.z + k]!++
          if (z <= 0) leg.feet.push({ x, y, z })
        }
  const site = villageSite(),
    space = new Space(site),
    fires = site.items.filter((item) => item.part === 'brazier')
  expect(fires.length).toBeGreaterThan(0)
  for (const { area, feet } of legs) {
    expect(area[ground]).toBeGreaterThan(area[Math.floor((ground + bowl) / 2)]!)
    expect(Math.min(...area.slice(ground))).toBeGreaterThan(0)
    for (const f of fires) {
      const c = Math.cos(f.turn) * f.size,
        s = Math.sin(f.turn) * f.size
      const touches = feet.some(
        ({ x, y, z }) =>
          f.z + z * f.size <= space.stand(f.layer, f.x + x * c - y * s, f.y + x * s + y * c, f.z),
      )
      expect(touches, `${f.x}, ${f.y}`).toBe(true)
    }
  }
})
