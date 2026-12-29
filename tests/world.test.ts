import { describe, expect, it } from 'vitest'
import { foeOf } from '../src/sim/data/foes.ts'
import { build, found, proven } from '../src/world/build.ts'
import { toBlood } from '../src/world/land.ts'
import { run, village } from './sim-arena.ts'
import { villageSite } from './village.ts'
import { fixedSite, unreached } from './world-walk.ts'

// 岩が握り込む範囲の中か。
const inside = (v: { layer: number; x: number; y: number }) =>
  !v.layer && Math.hypot(v.x - 431, v.y - 235) < 30

// 世界全体と敵の配置を同じ条件で調べる。旗や地形は残さず、届かなかった場所だけを共有する。
const reports = new Map<number, readonly string[]>()
function walk(seed: number) {
  const saved = reports.get(seed)
  if (saved) return saved
  // 心臓への口は4本の楔を打つまで閉じ、鐘楼へは座っている昼の間だけ入れる。
  const lost = Object.freeze(unreached(fixedSite(seed), ['heartOpen', 'knellSits']))
  reports.set(seed, lost)
  return lost
}

describe('世界の配置', () => {
  it('同じ配置から作っても家と部屋の参照は世界ごとに閉じ、変更はほかの世界に移らない', () => {
    const a = villageSite(),
      b = villageSite(),
      house = b.houses.find((h) => h.rooms.length)!
    a.on = () => true
    a.survey.land.levels['test'] = 1
    a.unfit.push('机')
    expect(b.on('test')).toBe(false)
    expect(b.survey.land.levels['test']).toBeUndefined()
    expect(b.unfit).toEqual([])
    expect(house).not.toBe(a.houses[b.houses.indexOf(house)])
    expect(house.rooms[0]!.house).toBe(house)
    expect(b.items[house.item.id]!.house).toBe(house)
  })

  it.each([1, 7])('種 %i で、置き場と出入口と敵の所へ歩いて行ける', (seed) => {
    expect(walk(seed)).toEqual([])
  })
  it.each([1, 2, 3, 7])('種 %i で、設計した家具がすべて部屋に収まる', (seed) => {
    expect(build(seed).unfit).toEqual([])
  })
  it('作れない種は、確かめてある種に替える', () => {
    const tried: number[] = []
    const site = found(9999, (seed) => {
      tried.push(seed)
      if (seed === 9999) throw new Error('失敗')
      const s = build(seed)
      if (seed === proven[0]) s.unfit.push('机')
      return s
    })
    expect(tried).toEqual([9999, ...proven.slice(0, 2)])
    expect(site.seed).toBe(proven[1])
    expect(() =>
      found(5, () => {
        throw new Error('失敗')
      }),
    ).toThrow('失敗')
  })
  it('どの出入口に着いても、そこから歩き出せる', () => {
    const g = village(),
      { hero } = g.state,
      stuck: string[] = []
    for (const v of g.site.seats) g.state.spent[v.id] = 1
    for (const p of g.site.passages)
      for (const e of [p.a, p.b]) {
        if (!g.site.shown(p)) continue
        let far = 0
        for (let k = 0; k < 8 && far < 1.2; k++) {
          const { x, y, z, layer } = e
          Object.assign(hero, { x, y, z, layer, vx: 0, vy: 0, vz: 0, hp: 100, stagger: 0 })
          delete hero.act
          const a = (k * Math.PI) / 4
          run(g, 45, { mx: Math.cos(a), my: Math.sin(a) })
          far = Math.max(far, Math.hypot(hero.x - x, hero.y - y))
        }
        if (far < 1.2) stuck.push(`${p.id} ${e === p.a ? 'a' : 'b'} ${far.toFixed(2)}`)
      }
    expect(stuck).toEqual([])
  })
  it('岩が寄っている間も、村の中を歩ける', () => {
    expect(unreached(fixedSite(), ['closing', 'gripping'], 'village')).toEqual([])
  })
  it('岩が閉じた後は、村に人も敵も戸も残らず、岩の隙間から地下へ入れる', () => {
    const site = fixedSite()
    expect(unreached(site, ['closing', 'closed'], 'village')).toEqual([])
    expect(site.seats.filter((s) => inside(s) && site.shown(s))).toEqual([])
    expect(site.doors.filter((d) => inside(d) && site.shown(d))).toEqual([])
  })
  it('屋内に入れない大きさの敵を、家の中に置かない', () => {
    const site = fixedSite()
    const huge = site.seats.filter((v) => foeOf(v.kind).r > 0.6 && site.room(v))
    expect(huge.map((v) => v.id)).toEqual([])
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
  it('赤い木は、神の血が流れている所の近くにだけ生える', () => {
    const above = fixedSite().items.filter((i) => !i.layer),
      wet = above.filter((i) => /^(blood|lampBlood|ribVein)/.test(i.part)),
      red = above.filter((i) => ['maple', 'bushRed'].includes(i.part))
    expect(red.length).toBeGreaterThan(100)
    const dry = red.filter(
      (i) => toBlood(i.x, i.y) > 24 && !wet.some((w) => Math.hypot(w.x - i.x, w.y - i.y) < 24),
    )
    expect(dry.map((i) => `${i.part} ${i.x.toFixed(0)},${i.y.toFixed(0)}`)).toEqual([])
  })
})

describe('敵の数', () => {
  it('足した敵の所へも歩いて行ける', () => {
    expect(walk(1)).toEqual([])
  })
})
