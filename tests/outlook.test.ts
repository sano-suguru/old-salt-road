import { describe, expect, it } from 'vitest'
import { marksOf, outlookOf, outlooks, pictureSize } from '../src/world/outlooks.ts'
import { villageSite } from './village.ts'

// 高い所からの眺め。
const site = villageSite(),
  posts = site.posts.filter((p) => p.use === 'view')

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
})
