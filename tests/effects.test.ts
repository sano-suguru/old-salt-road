import { describe, expect, it } from 'vitest'
import { Air } from '../src/render/air.ts'
import { Effects } from '../src/view/effects.ts'
import { arena, dummy, put, run } from './sim-arena.ts'

// 斬りつけた一撃から出た粒の数。
const grains = (kind: string, guard: boolean) => {
  const g = arena({ time: 12 }),
    effects = new Effects(),
    air = new Air()
  const f = put(g, kind, 1.3, 0, { ...dummy(), guard, facing: Math.PI })
  let metal = 0
  run(g, 40, (i: number) => {
    f.guard = guard
    metal += g.cues.filter((c) => c.name === 'hit' && c.stuff === 'metal').length
    effects.react(g, g.cues)
    return { attack: i < 2 }
  })
  effects.draw(air, () => true)
  return { metal, grains: air.count }
}
describe('当たりの見え方', () => {
  it('盾で弾かれた一撃は、火花で分かる', () => {
    const { metal, grains: n } = grains('armored', true)
    expect(metal).toBeGreaterThan(0)
    expect(n).toBeGreaterThan(10)
  })
  it('盾で受けた一撃は、木片で分かる', () => {
    const g = arena({ time: 12 }),
      effects = new Effects(),
      air = new Air()
    g.sound('block', g.state.hero, 0, { by: 'hero', stuff: 'wood' })
    effects.react(g, g.cues)
    effects.draw(air, () => true)
    expect(air.count).toBeGreaterThan(8)
  })
  it('通った一撃では、鉄の火花を出さない', () => {
    expect(grains('walker', false).metal).toBe(0)
  })
})
