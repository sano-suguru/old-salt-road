import { expect, it } from 'vitest'
import { bosses, foes, isDead } from '../src/sim/data/foes.ts'
import { keysOf } from '../src/core/keys.ts'
import { quell } from '../src/sim/quell.ts'
import { rate } from '../src/sim/state.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import { arena, hunting, put, run } from './sim-arena.ts'

const wind = 18
const beat = (g: ReturnType<typeof arena>, ticks = wind + 1) => {
  run(g, 1, { commands: [{ do: 'quell' }] })
  run(g, ticks)
}
it('手を当てると、近くの死者が4秒だけ止まる。傷つかず、離れた死者は止まらない', () => {
  const g = arena(),
    near = put(g, 'walker', 4, 0, hunting(g)),
    far = put(g, 'walker', 11, 0, hunting(g)),
    full = near.hp
  beat(g)
  const { x } = near,
    out = far.x
  run(g, quell.long - 8)
  expect(Math.abs(near.x - x)).toBeLessThan(0.1)
  expect(near.act).toBeUndefined()
  expect(near.hp).toBe(full)
  expect(out - far.x).toBeGreaterThan(0.4)
  run(g, 60)
  expect(x - near.x).toBeGreaterThan(0.3)
})
it('使うたびに体の変化が進み、最初の夜から誰でも使える', () => {
  const g = arena(),
    { hero } = g.state,
    old = hero.vein
  beat(g)
  expect(hero.vein).toBeCloseTo(old + quell.vein, 0)
  expect(g.state.used.blood).toBe(0)
})
it('止まった死者は、殴られると動き出す', () => {
  const g = arena(),
    f = put(g, 'walker', 3, 0, hunting(g))
  beat(g)
  expect(f.form['quelled']).toBeGreaterThan(g.tick)
  hurtFoe(g, f, { harm: 5, weight: 0.5, how: 'slash', from: Math.PI, by: 'hero', zone: 'body' })
  const { x } = f
  run(g, 70)
  expect(x - f.x).toBeGreaterThan(0.3)
})
it('手を当てる間は無防備で、打たれると鼓動は出ない', () => {
  const g = arena(),
    f = put(g, 'walker', 3, 0, hunting(g)),
    old = g.state.hero.vein
  run(g, 1, { commands: [{ do: 'quell' }] })
  run(g, 4)
  const at = { ...g.state.hero }
  run(g, 3, { mx: 1 })
  expect(Math.hypot(g.state.hero.x - at.x, g.state.hero.y - at.y)).toBeLessThan(0.15)
  delete g.state.hero.act
  run(g, 40)
  expect(f.form['quelled']).toBeUndefined()
  expect(g.state.hero.vein).toBeLessThan(old + 1)
})
it('ボスと生きている者は止まらない', () => {
  for (const kind of keysOf(foes)) {
    if (
      isDead(kind) &&
      foes[kind].size === 'human' &&
      !(bosses as readonly string[]).includes(kind)
    )
      continue
    const g = arena(),
      f = put(g, kind, 4, 0)
    beat(g, wind)
    if ((bosses as readonly string[]).includes(kind) || !isDead(kind))
      expect(f.form['quelled'], kind).toBeUndefined()
  }
})
it('心臓を止めた後は、何も返ってこない', () => {
  const g = arena(),
    old = g.state.hero.vein
  g.state.ending = 'stop'
  beat(g, rate)
  expect(g.state.quell).toBeUndefined()
  expect(g.state.hero.vein).toBeLessThanOrEqual(old)
})
