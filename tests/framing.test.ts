import { describe, expect, it } from 'vitest'
import { Sight } from '../src/render/sight.ts'
import { Eye, ladder, steps } from '../src/view/camera.ts'
import { Framing, giant, narrow, Watch, type Around } from '../src/view/framing.ts'
import { arena, hunting, mid, put, wall, type Arena } from './sim-arena.ts'

// 画面の引きと寄せ。
const plain: Around = {
  indoors: false,
  under: false,
  fight: false,
  vast: false,
  grand: false,
  narrow: false,
}
const settle = (f: Framing, o: Partial<Around>, seconds: number) => {
  let step = 0
  for (let t = 0; t < seconds; t += 1 / 30) step = f.step({ ...plain, ...o }, 1 / 30)
  return step
}
// 主人公の目で見渡した後の、段とずれ。
const watch = (o: Arena, set: (g: ReturnType<typeof arena>) => void = () => {}, seconds = 5) => {
  const g = arena(o),
    { hero } = g.state,
    eye = { layer: 0, x: hero.x, y: hero.y, z: hero.z }
  set(g)
  const sight = new Sight(),
    w = new Watch()
  sight.look(g.space, { ...eye, facing: 0, storey: '', crouch: false }, 1, 18)
  let out = { step: 0, lean: { x: 0, y: 0 } }
  for (let t = 1; t < 1 + seconds; t += 1 / 30)
    out = w.look(g, eye, sight, () => true, { indoors: false, under: false }, t, 1 / 30)
  return out
}
const corridor = (half: number) => {
  const g = arena({
      lay: (s) => {
        s.wall(wall(0, -half - 0.1, 9, 0.1))
        s.wall(wall(0, half + 0.1, 9, 0.1))
      },
    }),
    sight = new Sight()
  sight.look(g.space, { layer: 0, ...mid, z: 0, facing: 0, storey: '', crouch: false }, 1, 12)
  return narrow(sight)
}

describe('カメラの引きと寄せ', () => {
  it('大きな物の前では引き、廊下では寄せ、どちらも決まった段だけを使う', () => {
    const f = new Framing()
    expect(settle(f, {}, 1)).toBe(steps.open)
    expect(settle(f, { grand: true }, 2)).toBe(steps.open - 1)
    expect(settle(f, {}, 3)).toBe(steps.open)
    expect(settle(f, { indoors: true }, 1)).toBe(steps.indoors)
    expect(settle(f, { indoors: true, narrow: true }, 2)).toBe(steps.indoors + 1)
    expect(settle(f, { under: true, vast: true }, 2)).toBe(steps.open - 1)
    const eye = new Eye()
    for (eye.zoom = 0; eye.zoom < 3; eye.zoom++)
      for (let s = 0; s < 6; s++) expect(ladder).toContain(eye.scale(s))
    eye.zoom = 1
    expect([steps.open - 1, steps.open, steps.indoors].map((s) => eye.scale(s))).toEqual([
      18, 24, 32,
    ])
  })
  it('一瞬の出入りでは切り替えず、戦いになるとすぐ通常へ戻す', () => {
    const f = new Framing()
    settle(f, {}, 1)
    expect(settle(f, { grand: true }, 0.3)).toBe(steps.open)
    settle(f, {}, 0.1)
    settle(f, { grand: true }, 2)
    expect(settle(f, {}, 1)).toBe(steps.open - 1)
    expect(settle(f, { grand: true, fight: true }, 0.4)).toBe(steps.open)
  })
  it('巨大な敵へ中心をずらし、追われている間はずらさない', () => {
    expect(giant('troll') && giant('wyvern') && giant('belfry')).toBe(true)
    expect(giant('walker') || giant('blackKnight') || giant('basilisk')).toBe(false)
    const calm = watch({}, (g) => put(g, 'troll', 18, 0))
    expect(calm.step).toBe(steps.open - 1)
    expect(calm.lean.x).toBeGreaterThan(20)
    const fight = watch({}, (g) => put(g, 'troll', 18, 0, hunting(g)))
    expect(fight.step).toBe(steps.open)
    expect(Math.abs(fight.lean.x)).toBeLessThan(1)
    expect(watch({}, (g) => put(g, 'walker', 18, 0)).step).toBe(steps.open)
  })
  it('壁に挟まれた細長い所だけを廊下とみなす', () => {
    expect(corridor(1)).toBe(true)
    expect(corridor(2.5)).toBe(false)
  })
})
