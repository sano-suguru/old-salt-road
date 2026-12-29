import { describe, expect, it } from 'vitest'
import { settleSeat } from '../src/sim/foes/spawn.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import { arena, mid, run, wall, type Arena } from './sim-arena.ts'
import { villageSite } from './village.ts'

// 持ち場は mid、注ぐ所はその3 m先。主人公は x だけ離れて立つ。
const lay = (o: { x: number; walled?: boolean } & Arena) => {
  const g = arena({ ...o, lay: (s) => o.walled && s.wall(wall(3, 0, 0.4, 3)) }),
    h = g.state.hero
  h.x = mid.x + o.x
  settleSeat(g, {
    id: 's',
    kind: 'bailer',
    layer: 0,
    x: mid.x,
    y: mid.y,
    z: h.z,
    turn: 0,
    rounds: [{ x: mid.x - 3, y: mid.y }],
  })
  const f = g.state.foes.at(-1)!
  g.active.push(f)
  return { g, f, h }
}
const angry = { mind: 'chase', aware: 1, target: 'hero' } as const
const drench = (o: { guard?: boolean; walled?: boolean }) => {
  const { g, f, h } = lay({ x: 5, ...o })
  h.left = o.guard ? { id: 'shield', n: 1, wear: 1 } : { id: 'torch', n: 1, wear: 1 }
  Object.assign(f, angry, { seen: { layer: 0, x: h.x, y: h.y, z: h.z, t: g.tick } })
  f.form['fill'] = 1
  f.act = { name: 'spray', t: 0, beat: [42, 16, 40], struck: [], aim: 0 }
  h.facing = Math.PI
  run(g, 60, { guard: !!o.guard, aim: Math.PI, aimed: true })
  return { soaked: h.soaked > g.state.time, lit: h.left?.loaded !== false, left: f.form['fill'] }
}
describe('汲み手', () => {
  it('桶を満たして注ぎに行き、また汲みに戻る', () => {
    const { g, f } = lay({ x: 25 })
    let far = 0,
      poured = false
    run(g, 700, {}, () => {
      far = Math.max(far, mid.x - f.x)
      poured ||= far > 2 && f.form['fill']! < 0.06
      return poured && Math.abs(f.x - mid.x) < 0.8 && f.form['bail'] === 1
    })
    expect(far).toBeGreaterThan(2)
    expect(poured).toBe(true)
    expect(Math.abs(f.x - mid.x)).toBeLessThan(0.8)
  })
  it('噴いた血は松明を消して匂いを残し、桶の血を減らす', () => {
    const r = drench({})
    expect(r).toMatchObject({ soaked: true, lit: false })
    expect(r.left).toBeCloseTo(0.66, 1)
  })
  it('盾と壁は、噴いた血を止める', () => {
    expect(drench({ guard: true }).soaked).toBe(false)
    expect(drench({ walled: true })).toMatchObject({ soaked: false, lit: true })
  })
  it('桶が空になると、戦いの途中でも汲みに戻る', () => {
    const { g, f, h } = lay({ x: 12 })
    Object.assign(f, angry, { x: mid.x + 6 })
    f.form['fill'] = 0
    let back = false
    run(g, 400, {}, () => {
      Object.assign(f, { aware: 1, seen: { layer: 0, x: h.x, y: h.y, z: h.z, t: g.tick } })
      back ||= f.form['bail'] === 1 && Math.abs(f.x - mid.x) < 0.8
      return back && f.form['fill']! > 0.9
    })
    expect(back).toBe(true)
    expect(f.form['fill']).toBeGreaterThan(0.9)
  })
  it('桶は後ろから打つと割れ、前からでは割れない', () => {
    const { g, f } = lay({ x: 12 })
    f.form['fill'] = 1
    const cut = { harm: 30, how: 'blunt', weight: 1, by: 'hero' } as const
    for (let i = 0; i < 3; i++) hurtFoe(g, f, { ...cut, from: f.facing + Math.PI })
    expect(f.form['crack']).toBeUndefined()
    for (let i = 0; i < 2; i++) hurtFoe(g, f, { ...cut, from: f.facing })
    expect(f.form).toMatchObject({ crack: 1, fill: 0 })
    expect(f.stagger).toBeGreaterThan(40)
    run(g, 200)
    expect(f.form['fill']).toBe(0)
  })
  it('鉱山の三か所にいて、神の血を持っている', () => {
    const list = villageSite().seats.filter((v) => v.kind === 'bailer')
    expect(list).toHaveLength(3)
    expect(list.every((v) => v.drops?.includes('bloodVial'))).toBe(true)
  })
})
