import { describe, expect, it } from 'vitest'
import { along } from '../src/world/lay/wayside.ts'
import { arena, run } from './sim-arena.ts'

const at = (u: number, nth = 1) => {
  const g = arena({ time: 17 })
  Object.assign(g.state.hero, along('ferry-village', u), { z: 0, nth })
  run(g, 2)
  return g
}
describe('渡し場から村への道', () => {
  it('葬列が道の向こう側まで横切り、近づかなければ襲わない', () => {
    const g = at(0.3)
    const row = g.state.foes.filter((f) => f.band === 'mourners')
    expect(row).toHaveLength(5)
    const cross = along('ferry-village', 0.345)
    const over = () =>
      row.filter(
        (f) => (f.x - cross.x) * -Math.sin(cross.turn) + (f.y - cross.y) * Math.cos(cross.turn) > 3,
      ).length
    expect(over()).toBe(0)
    run(g, 30 * 45, { crouch: true })
    expect(over()).toBeGreaterThan(2)
    expect(row.every((f) => f.mind === 'work')).toBe(true)
  })
  it('二人目からは、渡し場の側から猟犬が追ってくる', () => {
    expect(at(0.16).state.foes.some((f) => f.kind === 'hound')).toBe(false)
    const g = at(0.16, 2)
    run(g, 120)
    expect(g.state.foes.filter((f) => f.kind === 'hound')).toHaveLength(2)
  })
})
