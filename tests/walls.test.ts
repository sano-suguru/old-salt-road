import { describe, expect, it } from 'vitest'
import { offers } from '../src/sim/offers.ts'
import type { Pos } from '../src/world/site.ts'
import { calm, village } from './sim-arena.ts'

const g = village(),
  { space, site } = g
// p の周りで、立てて、手が届く所と、壁越しになる所。
function spots(p: Pos, r: number) {
  const near: Pos[] = [],
    behind: Pos[] = []
  for (let dx = -r; dx <= r; dx += 0.15)
    for (let dy = -r; dy <= r; dy += 0.15) {
      const x = p.x + dx,
        y = p.y + dy,
        z = space.stand(p.layer, x, y, p.z + 0.3)
      if (Math.hypot(dx, dy) > r || Math.abs(z - p.z) > 1.2) continue
      if (!space.free(p.layer, x, y, z, 0.28)) continue
      const at = { layer: p.layer, x, y, z }
      ;(space.touch(at, p) ? near : behind).push(at)
    }
  return { near, behind }
}
const passing = (at: Pos, id: string) => {
  Object.assign(g.state.hero, at)
  calm(g)
  g.active = []
  return offers(g).some((o) => o.act === 'pass' && o.target === id)
}
describe('壁と出入口', () => {
  it('どの出入口と梯子にも、手の届く立ち位置がある', () => {
    const short = site.passages.flatMap((p) =>
      (['a', 'b'] as const)
        .filter((s) => spots(p[s], p.reach ?? 2.3).near.length < 20)
        .map((s) => `${p.id} ${s}`),
    )
    expect(short).toEqual([])
  })
  it('地面に埋まった梯子はなく、下から登れるか、出入口の飾りである', () => {
    expect(site.climbs.length).toBeGreaterThan(40)
    expect(
      site.climbs.flatMap((c, i) =>
        site.ground(c.x, c.y, c.layer) - c.z0 > 0.01 || c.z1 - c.z0 < 0.5 ? [i] : [],
      ),
    ).toEqual([])
  })
  it('沼の杭の家の梯子は、岸から登れて、上から下りられる', () => {
    const c = site.climbs.find((v) => !v.layer && Math.hypot(v.x - 737.4, v.y - 533) < 1)!
    const way = (z: number) => {
      Object.assign(g.state.hero, { layer: 0, x: c.x + 0.4, y: c.y, z })
      calm(g)
      g.active = []
      return offers(g).find((o) => o.act === 'climb')?.data
    }
    expect(way(c.z0)).toBe('up')
    expect(way(c.z1)).toBe('down')
  })
  it.each(['pass/village/farm', 'pass/city/cell'])(
    '%s は、部屋の中からは使え、壁の外からは使えない',
    (id) => {
      const p = site.passages.find((v) => v.id === id)!
      const { near, behind } = spots(p.a, 2)
      expect(near.length).toBeGreaterThan(20)
      expect(behind.length).toBeGreaterThan(20)
      expect(near.some((at) => passing(at, id))).toBe(true)
      expect(behind.filter((at) => passing(at, id))).toEqual([])
    },
  )
})
