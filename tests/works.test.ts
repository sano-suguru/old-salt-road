import { describe, expect, it } from 'vitest'
import { places } from '../src/world/chart.ts'
import { stalk } from '../src/sim/bosses/knight.ts'
import { spawn } from '../src/sim/foes/spawn.ts'
import { plans } from '../src/sim/works.ts'
import { arena, bagAt, carry, mid, order } from './sim-arena.ts'

describe('建築', () => {
  const site = { do: 'build', kind: 'post', x: mid.x + 1.4, y: mid.y, turn: 0 } as const
  it('組み終わるまで建たず、途中でやめれば材料は減らない', () => {
    const g = arena()
    carry(g, 'wood*4')
    order(g, site, plans.post.time - 10)
    expect(g.state.built).toEqual([])
    order(g, { do: 'stop' }, 60)
    expect(g.state.built).toEqual([])
    expect(g.state.hero.bag[bagAt(g, 'wood')]!.n).toBe(4)
    order(g, site, plans.post.time + 5)
    expect(g.state.built.map((b) => b.kind)).toEqual(['post'])
    expect(g.state.hero.bag[bagAt(g, 'wood')]!.n).toBe(2)
  })
})

describe('黒騎士', () => {
  it('遠くにいる間も、主人公のいる地域へ向かって道を進む', () => {
    const g = arena(),
      { hero } = g.state
    Object.assign(hero, { x: places.village.x, y: places.village.y })
    const f = spawn(g, 'blackKnight', { layer: 0, ...places.forest, z: 0 }, { form: { phase: 1 } }),
      far = () => Math.hypot(f.x - hero.x, f.y - hero.y),
      from = far()
    // 遊んでいる時の1 tick と同じ細かさで進める。
    for (let i = 0; i < 2400; i++) stalk(g, 1 / 2400)
    expect(from - far()).toBeGreaterThan(200)
    for (let i = 0; i < 24000; i++) stalk(g, 1 / 2400)
    expect(far()).toBeLessThan(65)
    expect(far()).toBeGreaterThan(45)
  })
})
