import { describe, expect, it } from 'vitest'
import { surge } from '../src/render/sky.ts'
import { rate } from '../src/sim/state.ts'
import { coursing, flow, swell, throb } from '../src/view/throb.ts'
import { mouths, seat } from '../src/world/regions/heart/index.ts'
import { core } from '../src/world/regions/heart/mains.ts'
import { village } from './sim-arena.ts'

// 心臓の地域で、鼓動のたびに床と壁がうねる。
const below = () => {
  const g = village(),
    { gate } = mouths(g.site)
  Object.assign(g.state.hero, { layer: gate.layer, x: seat.x, y: seat.y })
  g.state.beat.last = g.tick
  return g
}
const top = (t: { rings: Float32Array } | undefined) => Math.max(0, ...(t?.rings ?? []))
// 一番高く持ち上がる時と高さ。
const peak = (far: number) => {
  let best = 0,
    at = 0
  for (let t = 0; t < 4; t += 0.01)
    if (swell(far, t) > best) {
      best = swell(far, t)
      at = t
    }
  return { best, at }
}

describe('鼓動のうねり', () => {
  it('心臓から外へ遅れて伝わり、遠いほど小さく、やがて収まる', () => {
    expect(peak(40).at).toBeGreaterThan(peak(5).at + 0.8)
    expect(peak(40).best).toBeLessThan(peak(5).best)
    expect(swell(5, 0)).toBe(0)
    expect(swell(75, 3.2)).toBe(0)
  })
  it('鼓動の直後だけ動き、揺れの設定に比例し、0なら動かない', () => {
    const g = below(),
      k = 0.2 * rate
    const full = top(throb(g, k, 1))
    expect(full).toBeGreaterThan(1.5)
    expect(top(throb(g, k, 0.5))).toBeCloseTo(full / 2, 3)
    expect(throb(g, k, 0)).toBeUndefined()
    expect(throb(g, 5 * rate, 1)).toBeUndefined()
  })
  it('心臓の地域の外では動かず、世界の状態は変えない', () => {
    const g = below(),
      before = JSON.stringify(g.state)
    throb(g, 3, 1)
    expect(JSON.stringify(g.state)).toBe(before)
    g.state.hero.layer = 0
    expect(throb(g, 0.2 * rate, 1)).toBeUndefined()
  })
})

// 一番明るくなる時。
const shine = (at: (t: number) => number) => {
  let best = -1,
    when = 0
  for (let t = 0; t < 3; t += 0.01)
    if (at(t) > best) {
      best = at(t)
      when = t
    }
  return { best, when }
}
describe('地面を走る鼓動の光', () => {
  it('心臓に近い側から順に光り、主人公の所へは鼓動の音と同じ時に届く', () => {
    const g = village(),
      { hero } = g.state,
      away = Math.hypot(hero.x - core.x, hero.y - core.y),
      ux = (hero.x - core.x) / away,
      uy = (hero.y - core.y) / away
    const at = (m: number) =>
      shine((t) => coursing(flow(g, 0, hero, t, 1), hero.x + ux * m, hero.y + uy * m)).when
    const here = shine((t) => surge(t)).when
    expect(at(0)).toBeCloseTo(here, 1)
    expect(at(-17)).toBeCloseTo(here - 0.5, 1)
    expect(at(17)).toBeCloseTo(here + 0.5, 1)
  })
  it('夕方の大きな鼓動も同じ速さで伝わり、明るさは上限を超えない', () => {
    const g = village(),
      { hero } = g.state
    g.state.beat.last = g.tick
    const near = { x: hero.x + (core.x - hero.x) * 0.03, y: hero.y + (core.y - hero.y) * 0.03 }
    const f = (t: number) => flow(g, t * rate, hero, 1.6 + t, 1),
      far = Math.hypot(near.x - hero.x, near.y - hero.y)
    const first = shine((t) => coursing(f(t), near.x, near.y)),
      then = shine((t) => coursing(f(t), hero.x, hero.y))
    expect(then.when - first.when).toBeCloseTo(far / 34, 1)
    expect(Math.max(first.best, then.best)).toBeLessThanOrEqual(1)
  })
  it('画面の点滅を抑えると弱まり、鼓動が止まった後は光らない', () => {
    const g = village(),
      { hero } = g.state
    const best = (flash: number) =>
      shine((t) => coursing(flow(g, 0, hero, t, flash), hero.x, hero.y)).best
    expect(best(0)).toBeLessThan(best(1) * 0.5)
    g.state.ending = 'stop'
    expect(best(1)).toBeLessThan(0)
  })
  it('心臓の地域では、床のうねりと同じく心臓から始まる', () => {
    const f = flow(below(), 0, { x: core.x + 60, y: core.y }, 1, 1)
    expect(f.clock).toBe(1)
    expect(f.since).toBe(0)
  })
})
