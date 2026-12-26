import { describe, expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { outside, places, roads } from '../src/world/chart.ts'
import { curved, tract } from '../src/world/land.ts'

const at = (x: number, y: number) => ({ ...tract(x, y) })
describe('野のまとまり', () => {
  it('地域の内側の地形と草木は変えない', () => {
    for (const id of keysOf(places)) {
      const { x, y } = places[id]
      expect(at(x, y), id).toEqual({ heath: 0, crag: 0, hollow: 0, edge: 0 })
    }
  })
  it('地域の外へ出る道では、枯れ野、岩場、窪地のどれかを通る', () => {
    for (const r of roads) {
      const wild = curved(r.path).filter((p) => outside(p.x, p.y) > 22)
      const seen = wild
        .map((p) => at(p.x, p.y))
        .filter((t) => Math.max(t.heath, t.crag, t.hollow) > 0.5)
      if (wild.length) expect(seen.length / wild.length, r.id).toBeGreaterThan(0.3)
    }
  })
})
