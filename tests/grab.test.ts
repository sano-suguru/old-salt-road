import { describe, expect, it } from 'vitest'
import { heroSubject } from '../src/view/poses.ts'
import { dist } from '../src/core/math.ts'
import type { Game } from '../src/sim/game.ts'
import { classes, rate, type ClassId, type Foe } from '../src/sim/state.ts'
import { arena, hunting, put, run, wall } from './sim-arena.ts'

// 掴まれてから、振りほどいて離れるまで。
const night = 47
// 息を使い切り、壁を背にして掴まれた所から始める。
function caught(cls: ClassId, kinds: readonly string[], time = night) {
  const g = arena({ cls, time, lay: (s) => s.wall(wall(-1.1, 0, 0.1, 4)) })
  const h = g.state.hero
  const foes = kinds.map((k, i) =>
    put(g, k, i ? 0.5 : 0.8, [0, 1.1, -1.1][i], { ...hunting(g), facing: Math.PI }),
  )
  run(g, 4 * rate, {}, () => !!h.held)
  expect(h.held).toBeDefined()
  h.breath = 3
  h.hp = 60
  return { g, h, foes }
}
const mash = (g: Game) =>
  run(
    g,
    6 * rate,
    (t) => ({ shove: t % 5 === 0 }),
    () => !g.state.hero.held,
  )
const nearest = (g: Game, foes: readonly Foe[]) =>
  Math.min(...foes.filter((f) => f.dead === undefined).map((f) => dist(f, g.state.hero)))
describe('振りほどく', () => {
  it('時間だけでは腕が伸びず、抵抗して押し離すと一度だけ息を吸う', () => {
    const { g, h } = caught('hunter', ['walker'])
    const freed = () => heroSubject(g, { ...h, aloft: 0 }, 1, 0).act?.power
    expect(freed()).toBe(0)
    run(g, 5)
    expect(freed()).toBe(0)
    run(g, 1, { shove: true })
    expect(freed()).toBeGreaterThan(0)
    expect(freed()).toBeLessThan(1)
    const { cues } = mash(g)
    expect(h.held).toBeUndefined()
    expect(cues.filter((c) => c.name === 'gasp' && c.who === 'hunter')).toHaveLength(1)
  })
  for (const cls of classes)
    it(`${cls} は、息が切れて2体に掴まれても、連打で抜け出して走って離れられる`, () => {
      const { g, h, foes } = caught(cls, ['walker', 'walker'])
      mash(g)
      expect(h.held).toBeUndefined()
      const { hp } = h
      expect(foes.every((f) => f.stagger > 0)).toBe(true)
      run(g, 2 * rate, { mx: 0.75, my: -0.66, run: true })
      expect(h.hp).toBeGreaterThan(hp - 2)
      expect(nearest(g, foes)).toBeGreaterThan(3)
    })
  it('抜けた後の1秒は、連打を続けても息が減らず、走り出せる', () => {
    const { g, h, foes } = caught('knight', ['walker', 'walker'])
    mash(g)
    run(g, 0.9 * rate, (t) => ({ shove: t % 5 === 0 }))
    expect(h.breath).toBeGreaterThan(40)
    run(g, 1.5 * rate, { mx: 0.75, my: -0.66, run: true })
    expect(nearest(g, foes)).toBeGreaterThan(3)
  })
  it('掴んでいた相手は仲間へ投げられ、二人とも転ぶ', () => {
    const { g, foes } = caught('knight', ['walker', 'walker'])
    const down = () => foes.map((f) => f.form['fallen'])
    mash(g)
    expect(down()).toEqual([1, 1])
    run(g, 80)
    expect(down()).toEqual([undefined, undefined])
  })
  it('3体に囲まれても、抜けた後の1秒半は誰にも打たれない', () => {
    const { g, h } = caught('robber', ['walker', 'walker', 'walker'])
    mash(g)
    const { hp } = h
    run(g, 1.4 * rate)
    expect(h.hp).toBeGreaterThan(hp - 2)
    expect(h.held).toBeUndefined()
  })
  it('走る死者を振りほどくと、2秒は倒れていて、その間に離れられる', () => {
    const { g, h, foes } = caught('hunter', ['runner'])
    mash(g)
    run(g, 2 * rate, { mx: 0, my: 1, run: true })
    expect(h.held).toBeUndefined()
    expect(nearest(g, foes)).toBeGreaterThan(5)
  })
  it('這う手を振りほどくと、2秒は床でもがき、その間にどの職業でも倒せる', () => {
    for (const cls of classes) {
      const { g, h, foes } = caught(cls, ['hand'])
      const f = foes[0]!
      mash(g)
      const freed = g.tick
      run(g, 2 * rate, {}, () => f.stagger <= 0)
      expect(g.tick - freed, cls).toBe(2 * rate)
      expect(h.held, cls).toBeUndefined()
      const other = caught(cls, ['hand'])
      const prey = other.foes[0]!
      mash(other.g)
      const began = other.g.tick
      run(
        other.g,
        2 * rate,
        (t) => ({
          attack: t % 20 === 6,
          aimed: true,
          aim: Math.atan2(prey.y - other.h.y, prey.x - other.h.x),
          mx: Math.sign(prey.x - other.h.x) * Number(dist(prey, other.h) > 0.9),
        }),
        () => prey.dead !== undefined,
      )
      expect(prey.dead, `${cls} ${other.g.tick - began}`).toBeDefined()
    }
  })
})
describe('走る死者から逃げる', () => {
  it('追いつかれる手前で横へ折れると、転んで距離が開く', () => {
    const g = arena({ time: night, cls: 'knight' }),
      h = g.state.hero,
      f = put(g, 'runner', -9, 0, hunting(g))
    let fell = 0,
      way = 0
    run(
      g,
      9 * rate,
      () => {
        if (!f.form['fallen'] && dist(f, h) < 2.2 && f.running && !way) way = 1.7
        return { mx: Math.cos(way), my: Math.sin(way), run: true }
      },
      () => !!f.form['fallen'] && ++fell > 40,
    )
    expect(fell).toBeGreaterThan(30)
    expect(dist(f, h)).toBeGreaterThan(5)
  })
})
