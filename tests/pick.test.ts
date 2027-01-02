import { describe, expect, it } from 'vitest'
import { harvest } from '../src/body/core/carvings.ts'
import { Cast, Volumes } from '../src/body/index.ts'
import { wrap } from '../src/core/math.ts'
import { cast, maroon } from '../src/sim/ashore.ts'
import { drop, stackOf } from '../src/sim/bag.ts'
import type { Game } from '../src/sim/game.ts'
import type { Input } from '../src/sim/input.ts'
import { gripOf, picked, sideOf, turnOf } from '../src/sim/pick.ts'
import { classes, rate, type Drop } from '../src/sim/state.ts'
import { leaving } from '../src/view/ashore.ts'
import { armed, heroSubject } from '../src/view/poses.ts'
import { arena, floor, raise, run } from './sim-arena.ts'

const begin = (g: Game, d: Drop, o: Partial<Input> = {}) =>
  run(g, 1, { ...o, commands: [{ do: 'use', act: 'pick', target: String(d.id) }] })
const body = (g: Game) => heroSubject(g, { ...g.state.hero, aloft: 0 }, 1, 0)
function beside(g: Game, id: string, x: number, y = 0) {
  const { hero } = g.state,
    d = drop(g, stackOf(id), hero)
  return Object.assign(d, { x: hero.x + x, y: hero.y + y })
}
function landed(cls: (typeof classes)[number]) {
  const g = arena({ cls })
  maroon(g)
  run(g, cast.land + 1)
  return g
}
describe('落ちている物を拾う', () => {
  it.each(classes)('%sの手が柄に届いてから、武器が地面から手へ移る', (cls) => {
    const g = landed(cls),
      troupe = new Cast()
    const draw = () => troupe.draw(new Volumes(), body(g), g.tick / rate)
    for (let n = 0; n < 20; n++) {
      run(g, 1)
      draw()
    }
    while (g.state.drops.length) {
      const d = g.state.drops[0]!,
        side = sideOf(g.state.hero, d),
        at = gripOf(d)
      const gap = () => {
        const [x, y, z] = draw().hands[side]
        return Math.hypot(x - at.x, y - at.y, z - d.z)
      }
      expect(gap()).toBeGreaterThan(0.8)
      begin(g, d)
      let last = gap()
      while (picked(g)) {
        last = gap()
        run(g, 1)
      }
      expect(g.state.drops).not.toContain(d)
      expect(last).toBeLessThan(0.15)
      // 手に入った直後も、手はまだ地面の近くにある。
      expect(gap()).toBeLessThan(0.15)
      for (let n = 0; n < 20; n++) {
        run(g, 1)
        draw()
      }
      expect(draw().hands[side][2]).toBeGreaterThan(0.6)
    }
  })
  it.each(classes)('%sの武器は、手に入る前に用意した断面だけで描ける', (cls) => {
    const g = arena({ cls })
    maroon(g)
    const troupe = new Cast()
    const ready = () => {
      for (const s of [body(g), ...armed(g, body(g))]) Cast.models(s.kind, s.seed, s)
    }
    ready()
    const late: string[] = []
    const draw = () =>
      late.push(
        ...harvest(() => troupe.draw(new Volumes(), body(g), g.tick / rate)).map(([k]) => k),
      )
    while (g.state.ashore!.arms.length || g.state.drops.length) {
      if (!picked(g) && g.state.drops[0]) {
        ready()
        begin(g, g.state.drops[0])
      } else run(g, 1)
      draw()
    }
    for (let n = 0; n < 40; n++) {
      run(g, 1)
      draw()
    }
    expect(late).toEqual([])
  })
  it('投げられた武器は、落ちた時の向きのまま地面に残る', () => {
    const g = arena({ cls: 'knight' })
    maroon(g)
    run(g, cast.land - 1)
    const flying = leaving(g, 1, 0)!.thrown.map((v) => v.turn)
    run(g, 1)
    expect(flying).toHaveLength(2)
    for (const [i, d] of g.state.drops.entries())
      expect(Math.abs(wrap(turnOf(d) - flying[i]!))).toBeLessThan(0.01)
  })
  it('途中で打たれるか身をかわすと、武器は地面に残る', () => {
    for (const stop of ['hit', 'dodge'] as const) {
      const g = landed('headsman'),
        [d] = g.state.drops
      begin(g, d!)
      run(g, 2)
      if (stop === 'hit') g.state.hero.stagger = 8
      run(g, 1, stop === 'dodge' ? { dodge: true } : {})
      run(g, 20)
      expect(g.state.drops, stop).toContain(d)
      expect(g.state.hero.right, stop).toBeUndefined()
    }
  })
  it('歩きながらでも、構えながらでも拾える', () => {
    for (const held of [{ mx: 0, my: 1 }, { guard: true }]) {
      const g = landed('headsman')
      begin(g, g.state.drops[0]!, held)
      run(g, 20, held)
      expect(g.state.hero.right?.id).toBe('greataxe')
    }
  })
  it('段の下にある物へは、踏み外さずに手だけを伸ばす', () => {
    const g = arena()
    raise(g, floor(-2.6, 0, 0.9))
    const { hero } = g.state
    hero.z = 0.9
    const { x } = hero
    const d = beside(g, 'bread', 1.1)
    d.z = 0
    begin(g, d)
    run(g, 20)
    expect(hero.x).toBeCloseTo(x, 1)
    expect(hero.z).toBeCloseTo(0.9, 1)
  })
})
