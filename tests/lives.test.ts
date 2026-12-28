import { describe, expect, it } from 'vitest'
import type { Game } from '../src/sim/game.ts'
import { residents } from '../src/sim/data/people.ts'
import { rate, type FolkId } from '../src/sim/state.ts'
import { greeting, holds, topicsFor } from '../src/sim/story.ts'
import { calm, run, village } from './sim-arena.ts'

// 日数で変わる、住民の言葉、居場所、仕事の跡。
const names = {
  liese: ['garden', 'cloth'],
  till: ['stones', 'dog'],
} as const
const dwellers = ['liese', 'till'] as const
const far = (g: Game) => {
  Object.assign(g.state.hero, { layer: 0, x: 640, y: 219, z: g.space.ground(0, 640, 219) })
  calm(g)
}
const pass = (g: Game, days: number) => {
  g.state.time += days * 24
  g.state.night.waves = []
  far(g)
  run(g, rate + 1)
}
const done = (g: Game, id: keyof typeof names) =>
  names[id].filter((k) => g.flag(`shift/village/${id}/${k}`)).length
const heard = (id: FolkId, ...flags: string[]) => {
  const g = village(),
    out = new Set<string>()
  for (const f of [...flags, `cls/${id}/${g.state.hero.cls}`]) g.set(f)
  Object.assign(g.state.folk[id], { met: true })
  for (let n = 0; n < 80; n++) {
    g.state.time = 24 * (14 + (n >> 2)) + 10 + (n % 4)
    for (const s of greeting(g, id)) out.add(s)
  }
  return [...out]
}
describe('暮らしの変化', () => {
  it('村に残った二人は、暮らした日数で仕事の跡が二つ増える', () => {
    const g = village()
    pass(g, 0)
    for (const id of dwellers) expect(done(g, id), id).toBe(0)
    pass(g, 3)
    for (const id of dwellers) expect(done(g, id), id).toBe(1)
    pass(g, 4)
    for (const id of dwellers) expect(done(g, id), id).toBe(2)
  })
  it('亡くなった後は増えないが、残した物は消えない', () => {
    const g = village()
    pass(g, 0)
    pass(g, 3)
    g.state.folk.till.alive = false
    pass(g, 5)
    expect(done(g, 'till')).toBe(1)
    expect(done(g, 'liese')).toBe(2)
  })
  it('増えた持ち場にも、昼のどこかの時刻に立つ', () => {
    const g = village()
    g.state.time = 24 + 8
    pass(g, 0)
    pass(g, 7)
    for (const id of dwellers)
      for (const k of names[id]) {
        const p = g.site.posts.find((v) => v.id === `place/village/${id}/${k}`)!
        let stood = false
        for (let h = 6.5; h < 18.3 && !stood; h += 0.5) {
          g.state.time = Math.floor(g.state.time / 24) * 24 + h
          g.state.tick = Math.ceil(g.state.tick / 90) * 90 - 1
          run(g, 2)
          const f = g.state.folk[id]
          stood = Math.hypot(f.x - p.x, f.y - p.y) < 0.5
        }
        expect(stood, `${id}/${k}`).toBe(true)
      }
  })
})
const said = (id: FolkId, from: number) => {
  const g = village()
  Object.assign(g.state.folk[id], { met: true })
  g.state.flags[`cls/${id}/${g.state.hero.cls}`] = 1
  return new Set(
    Array.from({ length: 8 }, (_, i) => {
      g.state.time = (from + i) * 24 + 10
      return greeting(g, id)[0]!
    }),
  ).size
}
describe('日数の会話', () => {
  it('住民は5人とも、日がたつと新しい話ができる', () => {
    const g = village()
    for (const id of residents) {
      Object.assign(g.state.folk[id], { met: true })
      const now = new Set(topicsFor(g, id).map((t) => t.id))
      g.state.time += 24 * 7
      const later = topicsFor(g, id).filter(
        (t) => !now.has(t.id) && t.if?.some((c) => c.startsWith('day>=')),
      )
      // ティルの話は、暮らしの跡と一緒に増える。
      if (id !== 'till') expect(later.length, id).toBeGreaterThan(0)
      g.state.time -= 24 * 7
    }
    pass(g, 0)
    pass(g, 7)
    for (const id of dwellers)
      expect(
        topicsFor(g, id).filter((t) => t.if?.some((c) => c.startsWith('shift/'))).length,
        id,
      ).toBeGreaterThan(0)
  })
  it('何度も会うと、日がたつほど挨拶の種類が増える', () => {
    for (const id of residents) expect(said(id, 12), id).toBeGreaterThan(3)
  })
  it('済んだ事や失った場所を前提にした挨拶は、その後は出ない', () => {
    expect(heard('till')).toContain('父ちゃん、今日は左から耕してた。')
    expect(heard('till', 'closed')).not.toContain('父ちゃん、今日は左から耕してた。')
    expect(heard('mathis', 'marshNine')).not.toContain('今朝は、207だった。')
    expect(heard('berta')).not.toContain('刃を研いで、誰の髭もない事に気づくの。')
    expect(heard('berta', 'husbandRest')).toContain('刃を研いで、誰の髭もない事に気づくの。')
  })
  it('条件の否定は、旗と数の比較のどちらにも効く', () => {
    const g = village()
    expect(holds(g, 'jost', ['!jostFed'])).toBe(true)
    g.set('jostFed')
    expect(holds(g, 'jost', ['!jostFed'])).toBe(false)
    expect(holds(g, 'jost', ['!day>=3'])).toBe(true)
  })
})
