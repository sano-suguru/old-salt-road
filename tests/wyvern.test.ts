import { expect, it } from 'vitest'
import { rate } from '../src/sim/state.ts'
import { arena, hunting, mid, put, run } from './sim-arena.ts'

const flown = (far: number) => {
  const g = arena(),
    f = put(g, 'wyvern', 14, 6, {
      ...hunting(g),
      mind: 'idle',
      aloft: 13,
    })
  f.home = { ...f.home, x: mid.x + far, y: mid.y }
  let roar = -1,
    dive = -1,
    t = 0
  run(g, 14 * rate, {}, () => {
    t++
    f.aware = 1
    g.state.hero.hp = 100
    if (roar < 0 && f.mind === 'chase') roar = t
    if (dive < 0 && f.form['swoop']) dive = t
    return dive > 0
  })
  return { roar, dive }
}
it('ワイバーンは縄張りの中の者に吠え、最初の急降下まで逃げ込む間を置く', () => {
  const { roar, dive } = flown(0)
  expect(roar).toBeGreaterThan(0)
  expect(dive - roar).toBeGreaterThanOrEqual(5 * rate)
})
it('縄張りの外にいる者は襲わない', () => {
  expect(flown(60)).toEqual({ roar: -1, dive: -1 })
})
