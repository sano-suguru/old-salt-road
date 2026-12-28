import { describe, expect, it } from 'vitest'
import { settleSeat } from '../src/sim/foes/spawn.ts'
import type { State } from '../src/sim/state.ts'
import { arena, mid, run } from './sim-arena.ts'

// 大虱は mid で北を向き、主人公は x だけ離れて立つ。
const lay = (x: number, torch = false) => {
  const g = arena({}),
    h = g.state.hero
  h.x = mid.x + x
  h.y = mid.y
  if (torch) h.left = { id: 'torch', n: 1, wear: 1 }
  else delete h.left
  settleSeat(g, { id: 's', kind: 'louse', layer: 0, x: mid.x, y: mid.y, z: h.z, turn: 0 })
  const f = g.state.foes.at(-1)!
  g.active.push(f)
  return { g, f, h }
}
const blaze = (s: State, x: number) =>
  s.blazes.push({
    id: 900,
    layer: 0,
    x: mid.x + x,
    y: mid.y,
    z: s.hero.z,
    r: 0.8,
    until: s.time + 1,
  })
describe('大虱', () => {
  it('灯りのない相手には、離れていれば気づかない', () => {
    const { g, f } = lay(9)
    run(g, 200, {})
    expect(f.mind).not.toBe('chase')
  })
  it('松明の熱は、同じ距離でも追ってくる', () => {
    const { g, f } = lay(9, true)
    run(g, 200, {})
    expect(f.mind).toBe('chase')
    expect(f.x).toBeGreaterThan(mid.x + 1)
  })
  it('濡れた体には、近くまで気づかない', () => {
    const { g, f, h } = lay(5.5)
    h.wet = 1
    run(g, 90, {}, () => !(h.wet = 1))
    expect(f.mind).not.toBe('chase')
    run(g, 90, {}, () => !!(h.wet = 0))
    expect(f.mind).toBe('chase')
  })
  it('火に腹から乗って消し、焼けて仰け反る', () => {
    const { g, f, h } = lay(-14)
    blaze(g.state, 6)
    const hp = f.hp
    run(g, 700, {}, () => f.stagger > 0)
    expect(f.stagger).toBeGreaterThan(60)
    expect(f.hp).toBeLessThan(hp - 40)
    expect(g.state.blazes).toHaveLength(0)
    expect(h.hp).toBe(100)
  })
  it('追われていても、足元より近い火へ向きを変える', () => {
    const { g, f, h } = lay(8, true)
    run(g, 60, {})
    delete h.left
    blaze(g.state, -5)
    run(g, 700, {}, () => f.stagger > 0)
    expect(f.stagger).toBeGreaterThan(0)
  })
  it('針が刺さると、血を吸って傷がふさがる', () => {
    const { g, f, h } = lay(4)
    f.hp = 300
    Object.assign(f, { mind: 'chase', aware: 1, target: 'hero' })
    f.act = { name: 'prick', t: 0, beat: [36, 5, 44], struck: [], aim: 0 }
    run(g, 50, {})
    expect(h.hp).toBeLessThan(100)
    expect(f.hp).toBe(325)
    expect(f.form['fed']).toBeGreaterThan(0)
  })
})
