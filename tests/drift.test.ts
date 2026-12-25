import { beforeAll, describe, expect, it } from 'vitest'
import { roads } from '../src/world/chart.ts'
import { build } from '../src/world/build.ts'
import { curved } from '../src/world/land.ts'
import { regions } from '../src/world/regions/index.ts'
import { meets } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'
import type { Game } from '../src/sim/game.ts'
import { drift } from '../src/sim/drift.ts'
import { stakeOrder } from '../src/sim/story.ts'
import { reload, run, village } from './sim-arena.ts'
import { unreached } from './world-walk.ts'

// 日数と楔の本数で、訪れた土地が離れている間に変わる。
const site = build(1),
  all = site.shifts.map((v) => v.id)
const put = (g: Game, x: number, y: number) => {
  const h = g.state.hero
  h.x = x
  h.y = y
  h.layer = 0
  h.z = g.space.ground(0, x, y)
}
const second = (g: Game) => {
  g.state.tick = Math.ceil((g.state.tick + 1) / 30) * 30
  drift(g)
}
const of = (g: Game, id: string) => !!g.flag(`shift/${id}`)
const days = (r: string) => [
  ...new Set(site.shifts.filter((v) => v.region === r && v.days).map((v) => v.days)),
]
const at = (r: string) => site.shifts.filter((v) => v.region === r && v.stakes)
const free = (flags: readonly string[]) => {
  const s = build(1)
  s.on = (w) => meets(w, (k) => flags.includes(k))
  const space = new Space(s)
  return roads.flatMap((r) =>
    curved(r.path).map((p) => {
      const z = space.stand(0, p.x, p.y, space.ground(0, p.x, p.y) + 0.4)
      return space.free(0, p.x, p.y, z, 0.3)
    }),
  )
}
const near = (x: number, y: number, r: number) =>
  site.seats.filter((s) => s.when && !s.layer && Math.hypot(s.x - x, s.y - y) < r)
const inside = (v: { layer: number; x: number; y: number }) =>
  !v.layer && Math.hypot(v.x - 431, v.y - 235) < 30
describe('土地の変化の置き方', () => {
  it('楔を打つ前は起きず、すべて起きた後も、置き場と出入口と敵の所へ歩いて行ける', () => {
    expect(all.filter((id) => site.on(id))).toEqual([])
    const flags = [...all, 'heartOpen', 'belfrySits']
    expect(unreached(build(1), flags)).toEqual([])
    expect(unreached(build(7), flags)).toEqual([])
  })
  it('どの地域にも日数の変化があり、村には複数の段階がある', () => {
    expect(regions.map((r) => r.id).filter((r) => r !== 'road' && !days(r).length)).toEqual([])
    expect(days('village').length).toBeGreaterThanOrEqual(4)
  })
  it('地上のどの地域とどの道にも、楔の本数で荒れる所がある', () => {
    expect(
      regions.map((r) => r.id).filter((r) => !['road', 'heart'].includes(r) && !at(r).length),
    ).toEqual([])
    expect(
      roads.map((r) => r.id).filter((id) => !at('road').some((v) => v.id.includes(`/${id}/`))),
    ).toEqual([])
    // どの楔から打っても、本数が増えるほど敵が増える。
    const foes = [1, 2, 3].map(
      (n) =>
        site.seats.filter((s) =>
          site.shifts.some((v) => v.stakes === n && s.when?.split('&').includes(v.id)),
        ).length,
    )
    expect(Math.min(...foes)).toBeGreaterThan(15)
  })
  it('荒れた後も、どの道の真ん中も塞がらない', () => {
    const before = free([]),
      after = free(all)
    expect(before.filter((v, i) => v && !after[i])).toEqual([])
  })
  it('花の丘と渡し場の着く所には、敵を増やさない', () => {
    expect(near(1131, 813, 46)).toEqual([])
    expect(near(94.9, 318.4, 20)).toEqual([])
  })
  it('村が閉じた後は、日数の変化の跡も残らない', () => {
    const shut = build(1),
      on = new Set([...all, 'closing', 'closed'])
    shut.on = (w) => meets(w, (k) => on.has(k))
    expect(shut.seats.filter((s) => inside(s) && shut.shown(s))).toEqual([])
    expect(shut.items.filter((s) => s.part === 'wallPrint' && inside(s) && shut.shown(s))).toEqual(
      [],
    )
  })
})
describe('離れている間の変化', () => {
  let g: Game
  beforeAll(() => {
    g = village('knight')
  }, 30000)
  it('訪れた所だけが、日が経って離れている時に変わる', () => {
    put(g, 424, 240)
    run(g, 31)
    g.state.time += 48
    second(g)
    // 見ている前では変わらない。まだ行っていない都も変わらない。
    expect(of(g, 'village/farm')).toBe(false)
    expect(of(g, 'city/print1')).toBe(false)
    put(g, 640, 219)
    second(g)
    expect(of(g, 'village/farm')).toBe(true)
    expect(of(g, 'village/weaver')).toBe(true)
    expect(of(g, 'village/barred')).toBe(false)
    expect(of(g, 'city/print1')).toBe(false)
  })
  it('農家の窓は、中に人がいなくても内側から2枚の板で塞がれる', () => {
    const panes = g.site.shifts.find((v) => v.id === 'shift/village/farm')!.boards!
    expect(panes.length).toBeGreaterThan(1)
    for (const id of panes) expect(g.state.doors[id]).toMatchObject({ boards: 2, open: false })
  })
  it('機織りの家の遺体は、数を増やさずに井戸の列へ移る', () => {
    const lying = () => g.state.foes.filter((f) => f.seat?.includes('weaver/lying')),
      queue = () => g.state.foes.filter((f) => f.seat?.endsWith('later/queue'))
    expect(lying()).toHaveLength(0)
    put(g, 424, 243)
    run(g, 3)
    expect([lying().length, queue().length]).toEqual([0, 1])
  })
  it('楔を打つと、その本数までの所だけが荒れ、読み込んでも繰り返さない', () => {
    put(g, 640, 219)
    g.state.stakes.push(stakeOrder[0])
    second(g)
    expect(of(g, 'village/stakes/south')).toBe(true)
    expect(of(g, 'village/stakes/west')).toBe(false)
    const before = { ...g.state.flags },
      again = reload(g)
    second(again)
    expect(again.state.flags).toEqual(before)
  })
})
