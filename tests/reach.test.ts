import { expect, it } from 'vitest'
import { offers } from '../src/sim/offers.ts'
import { deckHeight, inBox } from '../src/world/site.ts'
import { village } from './sim-arena.ts'

// 水面へ手を伸ばす行動は、足場の高さに関わらない。
const free = new Set(['dip'])
it('島のどの床下からも、その床の上にある物には手が届かない', () => {
  const g = village(),
    h = g.state.hero,
    { site, space } = g
  const spots = [
    ...site.doors,
    ...site.stores,
    ...site.posts,
    ...site.passages.flatMap((p) => [p.a, p.b]),
  ]
  const found = new Set<string>()
  let tried = 0
  for (const s of spots)
    for (let dx = -1.6; dx < 1.7; dx += 0.4)
      for (let dy = -1.6; dy < 1.7; dy += 0.4) {
        const x = s.x + dx,
          y = s.y + dy,
          z = space.ground(s.layer, x, y)
        const floors = site
          .decksAt(s.layer, x, y)
          .filter((d) => !d.rise && inBox(d, x, y) && space.alive(d))
          .map((d) => deckHeight(d, x, y))
          .filter((v) => v > z + 0.6)
        if (!floors.length || !space.free(s.layer, x, y, z, 0.25, 1.1)) continue
        tried++
        Object.assign(h, { layer: s.layer, x, y, z })
        const low = Math.min(...floors)
        for (const o of offers(g))
          if (o.p.z > low - 0.2 && !free.has(o.act)) found.add(`${o.text} ${o.target}`)
      }
  expect(tried).toBeGreaterThan(500)
  expect([...found]).toEqual([])
}, 60_000)
