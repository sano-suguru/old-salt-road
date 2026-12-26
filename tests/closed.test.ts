import { expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { Router } from '../src/world/route.ts'
import type { Pos } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'

// 渡し場と村の間は、最初に必ず通る。
const cuts = roads.filter((r) => r.id !== 'ferry-village' && r.to !== 'hill')
it.each(cuts)(
  '$id の道を塞いだ世界でも、残りの道を歩いてすべての地域へ着く',
  (cut) => {
    const site = build(5, [cut.id]),
      space = new Space(site),
      router = new Router(space)
    const spot = (p: { x: number; y: number }): Pos => ({
      layer: 0,
      x: p.x,
      y: p.y,
      z: space.stand(0, p.x, p.y, space.ground(0, p.x, p.y) + 1),
    })
    const walk = (from: Pos, to: Pos) => {
      const o = { r: 0.28, tall: 1.7, climb: true, vault: true, most: 200000, within: 1.5 }
      const end = router.find(from, to, o)?.at(-1)
      return !!end && Math.hypot(end.x - to.x, end.y - to.y) < 2.3
    }
    expect(site.unfit).toEqual([])
    const links = roads.filter((r) => r !== cut && r.to !== 'hill')
    const seen = new Set<string>(['ferry'])
    for (const at of seen)
      for (const r of links) {
        if (r.from !== at && r.to !== at) continue
        if (seen.has(r.from) && seen.has(r.to)) continue
        const line = curved(r.path, 4).map(spot)
        // 沼の側の端は水の中にあるので、岸の道から渡る。
        let p = r.id === 'marsh-mine' ? spot({ x: 737.9, y: 574.6 }) : line[0]!
        for (let i = r.id === 'marsh-mine' ? 10 : 5; i < line.length; i += 5) {
          expect(
            walk(p, line[i]!),
            `${r.id} ${line[i]!.x.toFixed(0)},${line[i]!.y.toFixed(0)}`,
          ).toBe(true)
          p = line[i]!
        }
        seen.add(r.from).add(r.to)
      }
    expect(cuts.flatMap((r) => [r.from, r.to]).filter((p) => !seen.has(p))).toEqual([])
  },
  60_000,
)
