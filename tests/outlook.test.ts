import { describe, expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { marksOf, outlookOf, outlooks, pictureSize, tower } from '../src/world/outlooks.ts'
import { gleam } from '../src/view/vista.ts'
import { villageSite } from './village.ts'

// 高い所からの眺め。
const site = villageSite(),
  posts = site.posts.filter((p) => p.use === 'view')
// 都から far m離れた筋が、一番明るくなる時と明るさ。
const peak = (far: number, flash = 1) => {
  let best = 0,
    when = 0
  for (let t = 0; t < 3; t += 0.01)
    if (gleam(far, t, flash) > best) {
      best = gleam(far, t, flash)
      when = t
    }
  return { best, when }
}

describe('眺め', () => {
  it('見渡せる場所ごとに、その場所から違う向きを見る絵がある', () => {
    expect(posts.map((p) => outlookOf(p.id)).toSorted()).toEqual(Object.keys(outlooks).toSorted())
    for (const p of posts) {
      const { eye } = outlooks[outlookOf(p.id)]
      expect(Math.hypot(eye.x - p.x, eye.y - p.y), p.id).toBeLessThan(12)
    }
    const turns = Object.values(outlooks).map((v) => v.turn)
    for (const [i, a] of turns.entries())
      for (const b of turns.slice(i + 1)) expect(Math.abs(a - b)).toBeGreaterThan(1)
  })
  it('4本の楔と都が、名札の重ならない間隔で絵に収まる', () => {
    for (const [id, v] of Object.entries(outlooks)) {
      const marks = marksOf(v, (x, y) => site.ground(x, y))
      for (const m of marks) {
        expect(m.k, `${id}/${m.id}`).toBeGreaterThan(0)
        expect(m.x, `${id}/${m.id}`).toBeGreaterThan(60)
        expect(m.x, `${id}/${m.id}`).toBeLessThan(pictureSize.w - 60)
      }
      const stakes = marks.filter((m) => m.id !== 'city')
      for (const [i, a] of stakes.entries())
        for (const b of stakes.slice(i + 1))
          expect(
            Math.abs(a.x - b.x) > 75 || Math.abs(a.y - b.y) > 20,
            `${id}: ${a.id} ${b.id}`,
          ).toBe(true)
    }
  })
  it('古戦場の丘では、足元の楔だけを大きく描く', () => {
    const near = marksOf(outlooks.field, () => 0).filter((m) => m.near)
    expect(near.map((m) => m.id)).toEqual(['field'])
  })
  it('村の夜の絵は、見張り台から昼と同じ向きを見て、坑口を実際の竪穴に置く', () => {
    const post = posts.find((p) => outlookOf(p.id) === 'village')!,
      shaft = site.items.find((i) => !i.layer && i.part === 'headframe')!
    expect(Math.hypot(tower.eye.x - post.x, tower.eye.y - post.y)).toBeLessThan(12)
    expect([tower.turn, tower.focal]).toEqual([outlooks.village.turn, outlooks.village.focal])
    expect(Math.hypot(tower.adit.x - shaft.x, tower.adit.y - shaft.y)).toBeLessThan(2)
  })
  it('種が違っても、村の夜の絵に写る建物と木は同じ所に立つ', () => {
    const { eye, turn, focal, cuts } = tower
    const inView = (of: typeof site, part: RegExp) =>
      of.items.filter((i) => {
        const dx = i.x - eye.x,
          dy = i.y - eye.y,
          d = dx * Math.cos(turn) + dy * Math.sin(turn),
          l = dy * Math.cos(turn) - dx * Math.sin(turn)
        return (
          !i.layer && part.test(i.part) && d > 7 && d < cuts[1] && Math.abs(l / d) < 320 / focal
        )
      })
    const other = build(7)
    const kept = (part: RegExp, gap: number) => {
      const mine = inView(site, part),
        theirs = inView(other, part)
      expect(mine.length).toBeGreaterThan(3)
      return (
        mine.filter((a) => theirs.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < gap)).length /
        mine.length
      )
    }
    expect(kept(/^(house|barn|chapel)/, 0.1)).toBe(1)
    expect(kept(/^(pine|birch|oak|maple|willow|alder)/, 3)).toBeGreaterThan(0.9)
  })
  it('血の筋の光は都から外へ伝わり、画面の点滅を抑えると弱まる', () => {
    expect(peak(420).when - peak(0).when).toBeCloseTo(1, 1)
    expect(peak(840).when - peak(420).when).toBeCloseTo(1, 1)
    expect(peak(100, 0).best).toBeLessThan(peak(100).best)
  })
})
