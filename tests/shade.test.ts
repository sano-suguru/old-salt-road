import { describe, expect, it } from 'vitest'
import type { Game } from '../src/sim/game.ts'
import { middle } from '../src/sim/doors.ts'
import { across, crossing, gazes, outcome, shadeDoor, where } from '../src/sim/shade.ts'
import { calm, reload, run, village } from './sim-arena.ts'
import { villageSite } from './village.ts'

// 誰もいない窓の影と、墓地の人影。
const site = villageSite(),
  graves = site.posts.filter((p) => p.use === 'shade'),
  empty = site.houses.filter((h) => !h.item.layer && h.doors.some(gazes))
const quiet = (g: Game) => {
  for (const f of g.state.foes) f.hidden = true
  g.active = []
  g.state.night.waves = []
  calm(g)
}
// 農家の窓の前に立つ。
function before(seed: number) {
  const g = village()
  g.state.time = 24 + 18.4
  quiet(g)
  g.state.seed = seed
  const house = g.site.houses.find((h) => h.name === '農家')!,
    d = house.doors.find(gazes)!,
    m = middle(d)
  const x = m.x - Math.sin(d.turn) * 6.5,
    y = m.y + Math.cos(d.turn) * 6.5
  // ほかの家を先に使わせない。
  for (const h of g.site.houses) if (h !== house) g.state.flags[`shade/h${h.id}`] = 1
  for (const p of graves) g.state.flags[`shade/${p.id}`] = 1
  Object.assign(g.state.hero, {
    layer: 0,
    x,
    y,
    z: g.space.ground(0, x, y),
    facing: Math.atan2(m.y - y, m.x - x),
  })
  return { g, id: `h${house.id}` }
}
const seedOf = (id: string, kind: string | undefined) =>
  Array.from({ length: 200 }, (_, i) => i + 1).find((s) => outcome(s, id, true) === kind)!
describe('窓の影と墓地の人影', () => {
  it('五つ以上の土地の家と墓地にあり、何も起きない所も混ざる', () => {
    expect(new Set(graves.map((p) => p.id.split('/')[1])).size).toBeGreaterThanOrEqual(5)
    expect(new Set(empty.map((h) => h.region)).size).toBeGreaterThanOrEqual(5)
    const all = empty.map((h) => outcome(1, `h${h.id}`, true)),
      none = all.filter((k) => !k).length / all.length
    expect(none).toBeGreaterThan(0.2)
    expect(none).toBeLessThan(0.6)
    expect(new Set(all).size).toBe(3)
  })
  it('影は窓を端から端へ横切って消え、保存しても繰り返さない', () => {
    const { id } = before(1),
      { g } = before(seedOf(id, 'cross'))
    run(g, 12)
    expect(g.state.shade?.kind).toBe('cross')
    expect(shadeDoor(g)?.kind).toBe('window')
    const s = g.state.shade!
    expect(across(s, s.since)).toBeLessThan(-1)
    expect(across(s, s.since + crossing)).toBeGreaterThan(1)
    const mid = reload(g)
    expect(mid.state.shade).toEqual(s)
    run(g, crossing + 10)
    expect(g.state.shade).toBeUndefined()
    const again = reload(g)
    again.state.time += 24
    calm(again)
    run(again, 60)
    expect(again.state.shade).toBeUndefined()
  })
  it('止まる影は、真ん中より先へ進まない', () => {
    const { id } = before(1),
      { g } = before(seedOf(id, 'stop'))
    run(g, 12)
    const s = g.state.shade!
    expect(across(s, s.since + crossing * 2)).toBe(0)
  })
  it('昼の窓では起きず、暗くなるまで取っておく', () => {
    const { id } = before(1),
      { g } = before(seedOf(id, 'cross'))
    g.state.time = 24 + 12
    run(g, 30)
    expect(g.state.shade).toBeUndefined()
    expect(g.flag(`shade/${id}`)).toBe(0)
  })
  it('何も起きない家も、一度きりで使い終える', () => {
    const { id } = before(1),
      { g } = before(seedOf(id, undefined))
    run(g, 12)
    expect(g.state.shade).toBeUndefined()
    expect(g.flag(`shade/${id}`)).toBe(1)
  })
  it('墓地の人影は敵を増やさず、近づくか目を離すと消える', () => {
    for (const how of ['near', 'away'] as const) {
      const g = village(),
        p = graves.find((v) => v.id.includes('/village/'))!
      quiet(g)
      g.state.seed = Array.from({ length: 99 }, (_, i) => i + 1).find(
        (s) => outcome(s, p.id, false) === 'stand',
      )!
      const x = p.x + 12,
        y = p.y + 4
      Object.assign(g.state.hero, {
        layer: 0,
        x,
        y,
        z: g.space.ground(0, x, y),
        facing: Math.atan2(p.y - y, p.x - x),
      })
      run(g, 12)
      expect(g.state.shade?.kind).toBe('stand')
      expect(where(g, g.state.shade!)).toMatchObject({ x: p.x, y: p.y })
      expect(g.state.foes.filter((v) => Math.hypot(v.x - p.x, v.y - p.y) < 1)).toEqual([])
      if (how === 'away') g.state.hero.facing += Math.PI
      else Object.assign(g.state.hero, { x: p.x + 5, y: p.y + 5 })
      run(g, 2)
      expect(g.state.shade).toBeUndefined()
    }
  })
})
