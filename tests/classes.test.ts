import { describe, expect, it } from 'vitest'
import { stackOf } from '../src/sim/bag.ts'
import { doorState } from '../src/sim/doors.ts'
import { harmHero } from '../src/sim/hurt.ts'
import { offers } from '../src/sim/offers.ts'
import { classes, type ClassId } from '../src/sim/state.ts'
import { search } from '../src/sim/stores.ts'
import { arena, dummy, mid, order, put, run } from './sim-arena.ts'

// 同じ場面を4クラスで試し、得意なクラスだけに差が出ることを確かめる。
const each = <T>(f: (cls: ClassId) => T): Record<ClassId, T> => ({
  knight: f('knight'),
  headsman: f('headsman'),
  hunter: f('hunter'),
  robber: f('robber'),
})
const steps = (cls: ClassId) => {
  const g = arena({ cls })
  g.state.hero.wear = {}
  const { cues } = run(g, 90, { mx: 1 })
  return Math.max(...cues.filter((c) => c.name === 'step').map((c) => c.loud))
}
const creep = (cls: ClassId) => {
  const g = arena({ cls })
  run(g, 90, { mx: 1, crouch: true })
  return g.state.hero.x - mid.x
}
const pry = (cls: ClassId) => {
  const g = arena({
    cls,
    lay: (s) => {
      s.door('a', mid.x + 0.9, mid.y, 0, { lock: 'nokey' })
    },
  })
  g.state.hero.bag = [stackOf('hatchet', 1)]
  run(g, 1)
  const o = offers(g).find((v) => v.act === 'pry')!
  const from = g.tick
  order(g, { do: 'use', act: o.act, target: o.target })
  const { cues } = run(g, 400, {}, () => !g.state.hero.task)
  expect(doorState(g, g.site.doors[0]!).locked).toBe(false)
  return { time: g.tick - from, loud: cues.find((c) => c.name === 'splinter')!.loud }
}
const loot = (cls: ClassId) => {
  let n = 0
  for (let i = 0; i < 60; i++) {
    const g = arena({ cls })
    g.state.seed = i
    const f = put(g, 'walker', 2, 0, { dead: 1, hp: 0, seat: `foe/${i}` })
    n += search(g, f).reduce((a, s) => a + s.n, 0)
  }
  return n
}
const blocked = (cls: ClassId) => {
  const g = arena({ cls }),
    { hero } = g.state
  hero.right = { id: 'mace', n: 1, wear: 1 }
  hero.left = { id: 'shield', n: 1, wear: 1 }
  hero.guard = true
  hero.facing = 0
  harmHero(g, { harm: 20, how: 'blunt', by: 'walker', from: Math.PI })
  return 100 - hero.breath
}
const chop = (cls: ClassId) => {
  const g = arena({ cls }),
    { hero } = g.state
  hero.right = { id: 'greataxe', n: 1, wear: 1 }
  delete hero.left
  hero.facing = 0
  const f = put(g, 'troll', 1.7, 0, { ...dummy(), hp: 1e6, aware: 0.9 })
  run(g, 1, { heavy: true, aimed: true })
  const least = hero.breath
  run(g, 60, { aimed: true })
  return { harm: 1e6 - f.hp, spent: 100 - least }
}
const pull = (kind: string) => {
  const g = arena({ cls: 'robber' })
  g.state.hero.facing = 0
  const f = put(g, kind, 5, 0, dummy()),
    from = f.x
  order(g, { do: 'cast' }, 20)
  return from - f.x
}
const others = (cls: ClassId) => classes.filter((c) => c !== cls)

describe('クラスの特性', () => {
  it('狩人は足音が小さく、しゃがんでも速い。騎士の足音は大きい', () => {
    const loud = each(steps),
      far = each(creep)
    for (const c of others('hunter')) {
      expect(loud.hunter, c).toBeLessThan(loud[c] * 0.8)
      expect(far.hunter, c).toBeGreaterThan(far[c] * 1.1)
    }
    for (const c of others('knight')) expect(loud.knight, c).toBeGreaterThan(loud[c])
  })
  it('墓荒らしは、早く静かに錠をこじ開け、死体から多く見つける', () => {
    const lock = each(pry),
      got = each(loot)
    for (const c of others('robber')) {
      expect(lock.robber.time, c).toBeLessThan(lock[c].time * 0.6)
      expect(lock.robber.loud, c).toBeLessThan(lock[c].loud)
      expect(got.robber, c).toBeGreaterThan(got[c] * 1.2)
    }
  })
  it('騎士は、盾で受けた時に息を失いにくい', () => {
    const cost = each(blocked)
    for (const c of others('knight')) expect(cost.knight, c).toBeLessThan(cost[c])
  })
  it('処刑人は、両手の武器で深く斬り、息を使わない', () => {
    const cut = each(chop)
    for (const c of others('headsman')) {
      expect(cut.headsman.harm, c).toBeGreaterThan(cut[c].harm)
      expect(cut.headsman.spent, c).toBeLessThan(cut[c].spent)
    }
  })
  it('墓荒らしの鉤は、離れた死者と落ちた物を引き寄せ、大きな敵は動かせない', () => {
    expect(pull('walker')).toBeGreaterThan(1.2)
    expect(pull('troll')).toBeLessThan(0.2)
    const g = arena({ cls: 'robber' }),
      { hero } = g.state
    order(g, { do: 'drop', index: 0, n: 1 }, 5)
    Object.assign(g.state.drops[0]!, { x: hero.x + 5, y: hero.y })
    hero.facing = 0
    order(g, { do: 'cast' }, 40)
    expect(g.state.drops[0]!.x - hero.x).toBeLessThan(1)
  })
})
