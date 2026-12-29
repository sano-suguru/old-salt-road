import { describe, expect, it } from 'vitest'
import { dist } from '../src/core/math.ts'
import { stoops } from '../src/sim/foes/air.ts'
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
    if (dive < 0 && f.form['aims']) dive = t
    return dive > 0
  })
  return { roar, dive }
}
it('ワイバーンは縄張りの中の者に吠え、最初の急降下まで逃げ込む間を置く', () => {
  const { roar, dive } = flown(0)
  expect(roar).toBeGreaterThan(0)
  expect(dive - roar).toBeGreaterThanOrEqual(5 * rate)
})
it('吠えて向かってくることを、一度だけ伝える', () => {
  const g = arena()
  for (const [i, want] of [1, 0].entries()) {
    const f = put(g, 'wyvern', 14 - i, 6, { ...hunting(g), mind: 'idle', aloft: 13 })
    const { said } = run(g, 40, () => {
      f.aware = 1
      return {}
    })
    expect(f.mind).toBe('chase')
    expect(said.filter((t) => t.includes('翼の主'))).toHaveLength(want)
  }
})
it('縄張りの外にいる者は襲わない', () => {
  expect(flown(60)).toEqual({ roar: -1, dive: -1 })
})
// 狙い始めた時の距離と、打たれるまでの秒を調べる。
const swooped = (flee: boolean) => {
  const g = arena(),
    h = g.state.hero,
    f = put(g, 'wyvern', 25, 10, { ...hunting(g), aloft: 15 }),
    froms: number[] = [],
    waits: number[] = []
  let since = 0,
    aimed = false
  run(g, 40 * rate, (t) => {
    h.breath = 100
    f.form['dives'] = 0
    if (f.form['aims'] && !aimed) {
      froms.push(dist(f, h))
      since = t
    }
    aimed = !!f.form['aims']
    if (h.hp < 100) waits.push((t - since) / rate)
    Object.assign(h, { hp: 100, wounds: [] })
    const way = f.form['way'] ?? 0
    return flee && f.form['swoop'] ? { mx: Math.sin(way), my: -Math.cos(way), run: true } : {}
  })
  return { froms, waits }
}
describe('急降下', () => {
  it('画面に入る近さで羽をたたんで叫び、1.5秒より後に打つ', () => {
    const { froms, waits } = swooped(false)
    expect(froms.length).toBeGreaterThan(2)
    expect(Math.max(...froms)).toBeLessThanOrEqual(stoops.far)
    expect(waits.length).toBeGreaterThan(1)
    expect(Math.min(...waits)).toBeGreaterThan(1.5)
  })
  it('降り始めてから横へ走れば当たらない', () => {
    const { froms, waits } = swooped(true)
    expect(froms.length).toBeGreaterThan(2)
    expect(waits).toEqual([])
  })
})
