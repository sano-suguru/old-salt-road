import { describe, expect, it } from 'vitest'
import { dist } from '../src/core/math.ts'
import { arena, hunting, put, run } from './sim-arena.ts'

describe('鬼火', () => {
  it('物音のした所へ集まり、静かになると持ち場へ戻る', () => {
    const g = arena({ time: 47 }),
      { hero } = g.state,
      list = [0, 1, 2].map((i) => put(g, 'wisp', 8 + i * 0.6, 6 - i))
    const spot = { layer: hero.layer, x: hero.x + 4, y: hero.y - 3, z: hero.z }
    run(g, 60)
    for (const f of list) expect(f.mind).toBe('idle')
    const dim = list[0]!.form['lit']!
    g.sound('pot', spot, 18, { by: '' })
    run(g, 200)
    for (const f of list) expect(dist(f, spot)).toBeLessThan(2)
    expect(list[0]!.form['lit']!).toBeGreaterThan(dim * 2)
    run(g, 30 * 40)
    for (const f of list) expect(dist(f, f.home)).toBeLessThan(3)
  })
  it('そばに来ても、動かずにいる者は焼かれない', () => {
    const g = arena({ time: 47 }),
      f = put(g, 'wisp', 5, 0)
    g.sound('land', { ...g.state.hero }, 6, { by: '' })
    run(g, 600)
    expect(g.state.hero.hp).toBe(100)
    expect(f.form['called']).toBeDefined()
  })
  it('音を立て続ける者は、膨らむ予兆の後に焼かれる', () => {
    const g = arena({ time: 47 })
    put(g, 'wisp', 1.4, 0, hunting(g))
    run(
      g,
      200,
      (t) => ({ mx: t % 80 < 40 ? 1 : -1, my: 0 }),
      () => g.state.hero.hp < 100,
    )
    expect(g.state.hero.hp).toBeLessThan(100)
  })
  it('集まった鬼火の光は、暗がりにいる者を見つかりやすくする', () => {
    const g = arena({ time: 47 })
    run(g, 5)
    const dark = g.shown
    for (const i of [0, 1, 2]) put(g, 'wisp', 1.5, i - 1, { form: { lit: 1 } })
    g.sound('land', { ...g.state.hero }, 6, { by: '' })
    run(g, 60)
    expect(g.shown).toBeGreaterThan(dark * 1.5)
  })
  it('屋外の昼は、音がしても動かず、光らない', () => {
    const g = arena({ time: 36 }),
      f = put(g, 'wisp', 4, 0)
    g.sound('pot', { ...g.state.hero }, 20, { by: '' })
    run(g, 200)
    expect(dist(f, f.home)).toBeLessThan(0.3)
    expect(f.form['lit']!).toBeLessThan(0.05)
  })
})
