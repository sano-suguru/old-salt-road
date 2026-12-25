import { describe, expect, it } from 'vitest'
import { rng } from '../src/core/rng.ts'
import { build } from '../src/world/build.ts'
import { Router } from '../src/world/route.ts'
import { Space } from '../src/world/space.ts'

describe('敵と住民の経路', () => {
  it('薄い柵や壁をすり抜ける経路を選ばない', () => {
    const space = new Space(build(1)),
      router = new Router(space),
      r = rng(5, 'test')
    const want = { r: 0.3, tall: 1.7, drop: 1.2, most: 4000, within: 0.7 }
    const spot = () => {
      for (;;) {
        const x = 385 + r() * 90,
          y = 205 + r() * 70,
          z = space.stand(0, x, y, space.ground(0, x, y))
        if (space.free(0, x, y, z, 0.35)) return { layer: 0, x, y, z }
      }
    }
    const through: string[] = []
    let found = 0
    for (let i = 0; i < 80; i++) {
      const a = spot(),
        path = router.find(a, spot(), want)
      if (!path) continue
      found++
      let from: { x: number; y: number; z: number } = a
      for (const p of path) {
        const n = Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 0.1)
        let { z } = from,
          deep = 0
        for (let k = 1; k < n; k++) {
          const x = from.x + ((p.x - from.x) * k) / n,
            y = from.y + ((p.y - from.y) * k) / n
          z = space.stand(0, x, y, z)
          // 角をかすめるだけなら、体が押し出されて通れる。
          deep = space.free(0, x, y, z, 0.02) ? 0 : deep + 1
          if (deep > 1) through.push(`${x.toFixed(1)}, ${y.toFixed(1)}`)
        }
        from = p
      }
    }
    expect(found).toBeGreaterThan(60)
    expect(through).toEqual([])
  })
})
