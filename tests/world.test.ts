import { describe, expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { unreached } from './world-walk.ts'

// 岩が握り込む範囲の中か。
const inside = (v: { layer: number; x: number; y: number }) =>
  !v.layer && Math.hypot(v.x - 431, v.y - 235) < 30
describe('世界の配置', () => {
  it.each([1, 7])('種 %i で、置き場と出入口と敵の所へ歩いて行ける', (seed) => {
    // 心臓への口は4本の楔を打つまで閉じ、鐘楼へは座っている昼の間だけ入れる。
    expect(unreached(build(seed), ['heartOpen', 'belfrySits'])).toEqual([])
  })
  it.each([1, 2, 3, 7])('種 %i で、設計した家具がすべて部屋に収まる', (seed) => {
    expect(build(seed).unfit).toEqual([])
  })
  it('岩が寄っている間も、村の中を歩ける', () => {
    expect(unreached(build(1), ['closing', 'gripping'], 'village')).toEqual([])
  })
  it('岩が閉じた後は、村に人も敵も戸も残らず、岩の隙間から地下へ入れる', () => {
    const site = build(1)
    expect(unreached(site, ['closing', 'closed'], 'village')).toEqual([])
    expect(site.seats.filter((s) => inside(s) && site.shown(s))).toEqual([])
    expect(site.doors.filter((d) => inside(d) && site.shown(d))).toEqual([])
  })
  it('同じ種からは同じ世界ができ、id は重ならない', () => {
    const a = build(3),
      b = build(3)
    expect(a.items.map((i) => [i.part, i.x, i.y])).toEqual(b.items.map((i) => [i.part, i.x, i.y]))
    for (const list of [a.stores, a.posts, a.seats, a.passages, a.doors]) {
      const ids = list.map((v) => v.id)
      expect(ids.filter((v, i) => ids.indexOf(v) !== i)).toEqual([])
    }
  })
})
