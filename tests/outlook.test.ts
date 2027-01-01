import { describe, expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { places } from '../src/world/chart.ts'
import { across, outlookOf, outlooks, pictureSize, targets } from '../src/world/outlooks.ts'
import { gleam } from '../src/view/outlook.ts'
import { stake } from '../src/world/regions/field/land.ts'
import { villageSite } from './village.ts'

// 高い所からの眺め。
const site = villageSite(),
  posts = site.posts.filter((p) => p.use === 'view')
// 都から far m離れた筋が、一番明るくなる時と明るさ。
const peak = (far: number, flash = 1) => {
  let best = 0,
    when = 0
  for (let t = 0; t < 3; t += 0.01)
    if (gleam(far, outlooks.village.blood.speed, t, flash) > best) {
      best = gleam(far, outlooks.village.blood.speed, t, flash)
      when = t
    }
  return { best, when }
}

describe('眺め', () => {
  it('見渡せる場所ごとに、その場所から違う向きを見る絵がある', () => {
    expect(posts.map((p) => outlookOf(p.id)).toSorted()).toEqual(Object.keys(outlooks).toSorted())
    for (const p of posts) {
      const { eye } = outlooks[outlookOf(p.id)]
      expect(Math.hypot(eye.x - p.x, eye.y - p.y), p.id).toBeLessThan(16)
    }
    const turns = Object.values(outlooks).map((v) => v.turn)
    for (const [i, a] of turns.entries())
      for (const b of turns.slice(i + 1)) expect(Math.abs(a - b)).toBeGreaterThan(1)
  })
  it('4本の楔と都が絵に収まる', () => {
    for (const [id, v] of Object.entries(outlooks))
      for (const [mark, spot] of Object.entries(targets)) {
        const { d, x } = across(v, mark === id ? stake : places[spot])
        expect(d, `${id}/${mark}`).toBeGreaterThan(0)
        expect(x, `${id}/${mark}`).toBeGreaterThan(60)
        expect(x, `${id}/${mark}`).toBeLessThan(pictureSize.w - 60)
      }
  })
  it('古戦場の丘では、主人公が楔のすぐ脇の、同じ頂に立つ', () => {
    const { hero } = outlooks.field
    expect(Math.hypot(hero.x - stake.x, hero.y - stake.y)).toBeLessThan(10)
    expect(Math.abs(site.ground(hero.x, hero.y) - site.ground(stake.x, stake.y))).toBeLessThan(0.5)
    expect(across(outlooks.field, hero).x).toBeGreaterThan(across(outlooks.field, stake).x + 60)
  })
  it('坑口を実際の竪穴に置く', () => {
    const { adit } = outlooks.village
    const shaft = site.items.find((i) => !i.layer && i.part === 'headframe')!
    expect(Math.hypot(adit.x - shaft.x, adit.y - shaft.y)).toBeLessThan(2)
  })
  it('種が違っても、絵に写る建物と木は同じ所に見える', () => {
    const other = build(7)
    for (const [id, v] of Object.entries(outlooks)) {
      const inView = (of: typeof site, part: RegExp) =>
        of.items
          .filter((i) => !i.layer && part.test(i.part))
          .map((i) => across(v, i))
          .filter(({ d, x }) => d > 7 && d < v.cuts[1] && x > 0 && x < pictureSize.w)
      // 画面の横のずれと、距離の割合のずれ。
      const kept = (part: RegExp, wide: number, deep: number) => {
        const mine = inView(site, part),
          theirs = inView(other, part)
        expect(mine.length, id).toBeGreaterThan(3)
        return (
          mine.filter((a) =>
            theirs.some((b) => Math.abs(a.x - b.x) < wide && Math.abs(a.d - b.d) < a.d * deep),
          ).length / mine.length
        )
      }
      expect(kept(/^(house|barn|chapel|banner|hermitHut|finger)/, 1, 0.01), id).toBe(1)
      expect(kept(/^(pine|birch|oak|maple|willow|alder)/, 12, 0.1), id).toBeGreaterThan(0.95)
    }
  })
  it('血の筋の光は都から外へ伝わり、画面の点滅を抑えると弱まる', () => {
    const { speed } = outlooks.village.blood
    expect(peak(speed / 2).when - peak(0).when).toBeCloseTo(0.5, 1)
    expect(peak(speed).when - peak(speed / 2).when).toBeCloseTo(0.5, 1)
    expect(peak(100, 0).best).toBeLessThan(peak(100).best)
  })
})
