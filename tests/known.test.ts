import { describe, expect, it } from 'vitest'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { classes } from '../src/sim/state.ts'
import { arena, calm, dummy, mid, put, use, village } from './sim-arena.ts'
import { fixedSite, unreached } from './world-walk.ts'

// クラスだけが使える近道。
const ways = fixedSite().passages.filter((p) => p.cls)
describe('クラスの近道', () => {
  it('4クラスとも、二つ以上の地域にある', () => {
    for (const cls of classes) {
      const at = new Set(ways.filter((p) => p.cls === cls).map((p) => p.id.split('/')[1]))
      expect(at.size, cls).toBeGreaterThanOrEqual(2)
    }
  })
  it('近道を使わなくても、両端と、ほかのすべての場所へ歩いて行ける', () => {
    const site = fixedSite()
    // 近道を外し、目標を増やすのは今回の探索だけ。
    Object.assign(site, {
      passages: site.passages.filter((p) => !p.cls),
      posts: site.posts.slice(),
    })
    for (const p of ways)
      for (const side of ['a', 'b'] as const)
        site.posts.push({ ...p[side], id: `known/${p.id}/${side}`, use: 'sign', name: '' })
    expect(unreached(site, ['heartOpen', 'knellSits'])).toEqual([])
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
const acts = (g: Game) => offers(g).map((o) => o.act)
describe('選べる行動', () => {
  it('戸口では、そばに眺める物があっても、戸を先に出す', () => {
    const g = village('hunter'),
      h = g.state.hero
    for (const d of g.site.doors.filter((v) => v.kind === 'door').slice(0, 12)) {
      Object.assign(h, { layer: d.layer, x: d.x, y: d.y, z: d.z })
      g.site.posts.push({
        layer: d.layer,
        x: d.x,
        y: d.y,
        z: d.z,
        id: 'near',
        use: 'sign',
        name: '傷',
        text: '傷',
        reach: 2,
      })
      const list = offers(g).filter((o) => o.act === 'door' || o.act === 'look')
      if (list.some((o) => o.act === 'door')) expect(list[0]!.act, d.id).toBe('door')
      g.site.posts.pop()
    }
  })
  it('水辺でも、住民がそばにいる間は水を汲まない', () => {
    const g = arena({ height: () => 0.7, water: () => 1 }),
      { till } = g.state.folk
    till.place = 'away'
    expect(acts(g)).toContain('dip')
    Object.assign(till, { layer: 0, x: mid.x + 3, y: mid.y, z: 0.7, place: 'ferry' })
    expect(acts(g)).not.toContain('dip')
  })
  it('敵に追われている間は、眺める行動を出さない', () => {
    const g = arena({
      lay: (s) =>
        void s.post(
          'mark',
          'sign',
          '傷',
          { layer: 0, x: mid.x + 1, y: mid.y, z: 0 },
          { text: '傷' },
        ),
    })
    expect(acts(g)).toContain('look')
    put(g, 'walker', 5, 0, { ...dummy(), mind: 'chase', target: 'hero' })
    expect(acts(g)).not.toContain('look')
  })
})
