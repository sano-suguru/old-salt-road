import { describe, expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { foeOf } from '../src/sim/data/foes.ts'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { Router } from '../src/world/route.ts'
import type { Pos } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'
import { barren, stroll } from './world-walk.ts'

const site = build(5)
const space = new Space(site),
  router = new Router(space)
const walk = (from: Pos, to: Pos) => stroll(router, from, to)
const spot = (p: { x: number; y: number }): Pos => ({
  layer: 0,
  x: p.x,
  y: p.y,
  z: space.stand(0, p.x, p.y, space.ground(0, p.x, p.y) + 1),
})

describe('世界の広がり', () => {
  it('渡し場と村の間を除くどの道が使えなくても、残りの道ですべての地域へ行ける', () => {
    // 楔の丘への道は、古戦場の中の道として数える。
    const links = roads.filter((r) => r.to !== 'hill')
    expect(links).toHaveLength(10)
    const places = new Set(links.flatMap((r) => [r.from, r.to]))
    for (const cut of links) {
      if (cut.id === 'ferry-village') continue
      const seen = new Set(['ferry'])
      for (const at of seen)
        for (const r of links)
          if (r !== cut && (r.from === at || r.to === at)) seen.add(r.from).add(r.to)
      expect(
        [...places].filter((p) => !seen.has(p)),
        cut.id,
      ).toEqual([])
    }
  })
  it('どの道も、端から端まで歩いて通れる', () => {
    for (const r of roads) {
      const line = curved(r.path, 4).map(spot)
      // 沼の側の端は水の中にあるので、岸の道から渡る。
      let at = r.id === 'marsh-mine' ? spot({ x: 737.9, y: 574.6 }) : line[0]!
      for (let i = r.id === 'marsh-mine' ? 10 : 5; i < line.length; i += 5) {
        const to = line[i]!
        expect(walk(at, to), `${r.id} (${to.x.toFixed(0)}, ${to.y.toFixed(0)})`).toBeDefined()
        at = to
      }
    }
  })
  it('地下には、別々の場所へ出る口が二つ以上ある', () => {
    site.survey.caves.forEach(({ plan }, i) => {
      // 弔いの鐘の中は、昼の戸口と、揺れる口からの飛び降りで出入りする。
      if (plan.id === 'city-belfry') return
      const ends = site.passages.flatMap((p) =>
        p.a.layer === i + 1 ? [p.b] : p.b.layer === i + 1 ? [p.a] : [],
      )
      const apart = ends.some((a) => ends.some((b) => Math.hypot(a.x - b.x, a.y - b.y) > 8))
      expect(apart, plan.id).toBe(true)
    })
  })
  it('同じ姿の建物が、一つの画面に並ばない', () => {
    const near: string[] = []
    site.houses.forEach((a, i) => {
      for (const b of site.houses.slice(i + 1))
        if (
          a.item.part === b.item.part &&
          a.item.layer === b.item.layer &&
          Math.hypot(a.item.x - b.item.x, a.item.y - b.item.y) < 26
        )
          near.push(`${a.item.part} ${a.name}と${b.name}`)
    })
    expect(near).toEqual([])
  })
})
describe('着いた場所', () => {
  it('地下のどの出入口も、着いてすぐ大きな敵に襲われない', () => {
    const near = site.passages.flatMap((p) =>
      [p.a, p.b]
        .filter((e) => e.layer)
        .flatMap((e) =>
          site.seats
            .filter(
              (f) =>
                f.layer === e.layer &&
                foeOf(f.kind).size === 'large' &&
                Math.hypot(f.x - e.x, f.y - e.y) < 8,
            )
            .map((f) => `${p.name}: ${f.kind}`),
        ),
    )
    expect(near).toEqual([])
  })
  it('敵から離れていて、何も持っていなくても、歩いて行ける近さに水、食べ物、布、武器、寝床がある', () => {
    expect(barren(site)).toEqual([])
  })
})
