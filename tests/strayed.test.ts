import { expect, it } from 'vitest'
import { convict } from '../src/sim/convict.ts'
import { settleSeat } from '../src/sim/foes/spawn.ts'
import { classes } from '../src/sim/state.ts'
import { roads } from '../src/world/chart.ts'
import { wakes } from '../src/world/regions/wakes.ts'
import { village } from './sim-arena.ts'

const seats = (g: ReturnType<typeof village>) =>
  g.site.seats.filter((s) => s.id.includes('/strayed/') && g.site.shown(s))
it('同じ舟の残り3人が、死者になって別々の土地にいる', () => {
  for (const cls of classes) {
    const g = village(cls),
      own = seats(g)
    expect(new Set(own.map((s) => s.look)), cls).toEqual(new Set(classes.filter((c) => c !== cls)))
    expect(own, cls).toHaveLength(3)
    expect(new Set(own.map((s) => s.id.split('/')[1])).size, cls).toBe(3)
    // 舟にいた時の武器を持ち、姿を見分けられる。
    for (const s of own) expect(convict(settleSeat(g, s))?.right, s.id).toBeDefined()
  }
})
it('街道や広場から見える所に立ち、目を覚ます所の前では待たない', () => {
  const g = village(),
    all = g.site.seats.filter((s) => s.id.includes('/strayed/')),
    path = roads.flatMap((r) => r.path)
  expect(all).toHaveLength(4)
  for (const s of all) {
    expect(g.space.free(s.layer, s.x, s.y, g.space.ground(s.layer, s.x, s.y), 0.3), s.id).toBe(true)
    expect(g.space.water(s.layer, s.x, s.y), s.id).toBeLessThan(s.z)
    const road = Math.min(...path.map((p) => Math.hypot(p.x - s.x, p.y - s.y)))
    expect(road, s.id).toBeLessThan(40)
    for (const w of Object.values(wakes).flat())
      expect(Math.hypot(w.x - s.x, w.y - s.y), s.id).toBeGreaterThan(18)
  }
})
