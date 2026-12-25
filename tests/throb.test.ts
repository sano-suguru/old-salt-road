import { describe, expect, it } from 'vitest'
import { rate } from '../src/sim/state.ts'
import { swell, throb } from '../src/view/throb.ts'
import { mouths, seat } from '../src/world/regions/heart/index.ts'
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
