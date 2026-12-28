import { describe, expect, it } from 'vitest'
import { rate } from '../src/sim/state.ts'
import { go, hunting, put, run, village } from './sim-arena.ts'

// 古い坑口の北の崖と、沼の東岸の階段の脇。下に立つ点と、上へ登る向き。
const faces: [string, number, number, number][] = [
  ['古い坑口の北', 1085, 508, -Math.PI / 2],
  ['古い坑口の北', 1099, 508, -Math.PI / 2],
  ['階段の脇', 811, 588, -Math.PI / 2],
  ['階段の脇', 793, 565, -Math.PI / 2],
]
// 崖の上で高さを稼いだ量。
const climbed = (g: ReturnType<typeof village>, p: { x: number; y: number; z: number }) => {
  let z = p.z,
    sum = 0
  return () => {
    if (g.space.sheer({ layer: 0, ...p })) sum += Math.max(0, p.z - z)
    ;({ z } = p)
    return sum
  }
}
describe('地面の崖', () => {
  it.each(faces)('%s（%i, %i）は、どの向きに走っても登れない', (_, x, y, up) => {
    for (const off of [-1.1, -0.6, 0, 0.6, 1.1]) {
      const g = village(),
        h = g.state.hero
      for (const s of g.site.seats) g.state.spent[s.id] = 1
      Object.assign(h, { layer: 0, x, y, z: g.space.ground(0, x, y) })
      const sum = climbed(g, h)
      let most = 0
      run(g, 6 * rate, () => {
        h.hp = 100
        h.breath = 100
        most = sum()
        return go(up + off, { run: true })
      })
      expect(most, `${off}`).toBeLessThan(0.7)
    }
  })
  it('追ってくる者も、崖をまっすぐ登らずに回り込む', () => {
    const g = village(),
      h = g.state.hero
    for (const s of g.site.seats) g.state.spent[s.id] = 1
    Object.assign(h, { layer: 0, x: 1085, y: 498, z: g.space.ground(0, 1085, 498) })
    const f = put(g, 'walker', 0, 10, hunting(g)),
      low = f.z,
      sum = climbed(g, f)
    expect(h.z - low).toBeGreaterThan(4)
    let most = 0
    run(g, 10 * rate, () => {
      h.hp = 100
      f.seen = { layer: 0, x: h.x, y: h.y, z: h.z, t: g.tick }
      most = sum()
      return {}
    })
    expect(most).toBeLessThan(0.7)
  })
})
