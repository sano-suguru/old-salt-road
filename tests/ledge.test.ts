import { describe, expect, it } from 'vitest'
import { hourOf } from '../src/sim/state.ts'
import { succeed } from '../src/sim/story.ts'
import { at, run, village } from './sim-arena.ts'

describe('高い所の縁', () => {
  // 都の南の城壁の上。町の側には手すりがない。
  const above = () => {
    const g = village(),
      { hero } = g.state
    Object.assign(hero, { layer: 0, x: 925, y: 417.6 })
    hero.z = g.space.stand(0, hero.x, hero.y, 30)
    return g
  }
  it('歩いている間は、落ちれば傷つく高さの縁で止まる', () => {
    const g = above(),
      { hero } = g.state,
      z = hero.z
    run(g, 90, () => ((hero.hp = 100), { my: -1, mx: 0.1 }))
    expect(hero.z).toBeCloseTo(z, 0)
  })
  it('走って進むと、飛び下りて傷つく', () => {
    const g = above(),
      { hero } = g.state,
      z = hero.z
    run(g, 90, { my: -1, mx: 0.1, run: true })
    expect(hero.z).toBeLessThan(z - 3)
    expect(hero.hp).toBeLessThan(100)
  })
})
describe('次の主人公が着く時刻', () => {
  it.each([
    [21, 30],
    [3, 6],
    [10, 17],
    [18, 30],
  ])('%i時に倒れると、%i時に着く', (died, comes) => {
    const g = village()
    g.state.time = 48 + died
    g.state.hero.dead = g.tick
    succeed(g, 'hunter', { ...at(g), turn: 0 })
    expect(g.state.time).toBe(48 + comes)
    expect([6, 17]).toContain(hourOf(g.state))
  })
})
