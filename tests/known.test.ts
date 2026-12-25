import { describe, expect, it } from 'vitest'
import { offers } from '../src/sim/offers.ts'
import { classes } from '../src/sim/state.ts'
import { build } from '../src/world/build.ts'
import { calm, use, village } from './sim-arena.ts'
import { unreached } from './world-walk.ts'

// クラスだけが使える近道。
const ways = build(1).passages.filter((p) => p.cls)
describe('クラスの近道', () => {
  it('4クラスとも、二つ以上の地域にある', () => {
    for (const cls of classes) {
      const at = new Set(ways.filter((p) => p.cls === cls).map((p) => p.id.split('/')[1]))
      expect(at.size, cls).toBeGreaterThanOrEqual(2)
    }
  })
  it('近道を使わなくても、両端と、ほかのすべての場所へ歩いて行ける', () => {
    const site = build(1)
    site.passages.splice(0, Infinity, ...site.passages.filter((p) => !p.cls))
    for (const p of ways)
      for (const side of ['a', 'b'] as const)
        site.posts.push({ ...p[side], id: `known/${p.id}/${side}`, use: 'sign', name: '' })
    expect(unreached(site, ['heartOpen', 'belfrySits'])).toEqual([])
  })
  it.each(ways.map((p) => [p.id, p] as const))('%s は、合うクラスだけが通れる', (id, p) => {
    for (const cls of classes)
      for (const side of ['a', 'b'] as const) {
        const g = village(cls),
          h = g.state.hero,
          to = side === 'a' ? p.b : p.a
        Object.assign(h, p[side])
        calm(g)
        const o = offers(g).find((v) => v.act === 'pass' && v.target === id)!
        expect(!!o.why, cls).toBe(cls !== p.cls)
        if (o.why) continue
        use(g, 'pass', id, side)
        expect(Math.hypot(h.x - to.x, h.y - to.y)).toBeLessThan(0.5)
        expect(h.layer).toBe(to.layer)
      }
  })
})
