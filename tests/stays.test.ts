import { beforeEach, describe, expect, it } from 'vitest'
import type { Thing } from '../src/render/stage.ts'
import type { Game } from '../src/sim/game.ts'
import { rate } from '../src/sim/state.ts'
import { stays, strands } from '../src/view/stays.ts'
import { begun, ends, strikes } from '../src/world/fall.ts'
import { falls } from '../src/world/regions/falls.ts'
import { partOf } from '../src/world/site.ts'
import { village } from './sim-arena.ts'

// 倒れる施設を支えていた綱の動き。
const held = falls.filter((f) => f.stays)
type Point = { x: number; y: number; z: number }
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
describe.each(held.map((f) => [f.id, f] as const))('%sの綱', (_, f) => {
  let g: Game
  beforeEach(() => {
    g = village()
    g.set(begun(f), 1)
  }, 120000)
  const at = (t: number, k = 0) => {
    const out: Thing[] = []
    g.state.tick = 1 + t
    stays(g, f, k, out)
    return out
  }
  const base = () => f.z ?? g.space.ground(0, f.x, f.y)
  const foot = (i: number) => {
    const [u, v, h] = f.stays![i]!.foot
    return {
      x: f.x + Math.cos(f.turn) * u - Math.sin(f.turn) * v,
      y: f.y + Math.sin(f.turn) * u + Math.cos(f.turn) * v,
      z: base() + h,
    }
  }
  const last = ends(f) + 2 * rate
  it('倒れる間も後も、端は杭から離れない', () => {
    for (let t = 0; t <= last; t++)
      for (const i of f.stays!.keys())
        expect(Math.min(...at(t).map((p) => gap(p, foot(i)))), `${t}`).toBeLessThan(0.45)
  })
  it('使う部品は実在する', () => {
    for (const part of strands) expect(() => partOf(part), part).not.toThrow()
  })
  it('倒れ始めに切れ、杭の側は着地までに地面へ落ちる', () => {
    const snap = Math.round(f.warn * rate)
    expect(at(snap + 1).length).toBe(at(snap).length - f.stays!.length)
    for (const i of f.stays!.keys()) {
      const near = at(strikes(f)).filter((p) => gap(p, foot(i)) < 5)
      expect(near.length).toBeGreaterThan(5)
      // 杭の結び目より上には、もう残っていない。
      for (const p of near) expect(p.z).toBeLessThan(foot(i).z + 0.1)
    }
  })
  it('節は飛ばず、最後には地面か残骸の上で止まる', () => {
    let was = at(0)
    for (let t = 1; t <= last; t++) {
      const now = at(t)
      if (now.length === was.length)
        for (const [i, p] of now.entries()) expect(gap(p, was[i]!), `${t} ${i}`).toBeLessThan(0.9)
      was = now
    }
    const rest = at(last - 5)
    for (const [i, p] of was.entries()) {
      expect(gap(p, rest[i]!)).toBeLessThan(0.05)
      expect(p.z).toBeGreaterThan(g.space.ground(0, p.x, p.y))
      expect(p.z - g.space.ground(0, p.x, p.y)).toBeLessThan(3)
    }
    // 落ち着いた後も、同じ所に残る。
    expect(at(last + 999)).toEqual(was)
  })
})
