import { describe, expect, it } from 'vitest'
import { hurtFoe, type Cut } from '../src/sim/strike.ts'
import { arena, hunting, put } from './sim-arena.ts'

const cut = (o: Partial<Cut> = {}): Cut => ({
  harm: 30,
  how: 'slash',
  weight: 10,
  from: 0,
  by: 'hero',
  zone: 'body',
  ...o,
})
const strike = (kind: string, o: Partial<Cut> = {}) => {
  const g = arena()
  const f = put(g, kind, 1, 0, { ...hunting(g), facing: Math.PI, hp: 900 })
  g.cues.length = 0
  hurtFoe(g, f, cut(o))
  return { f, cues: g.cues, marks: g.state.marks.length }
}
describe('打ち込みの手応え', () => {
  it('甲で止まった刃は、金属の音と火花だけを返し、血も声も出さない', () => {
    const { cues, f, marks } = strike('armored')
    expect(cues.find((c) => c.name === 'hit')?.stuff).toBe('metal')
    expect(cues.some((c) => c.name === 'hurt')).toBe(false)
    expect(f.form['turned']).toBe(1)
    expect(marks).toBe(0)
  })
  it('通った打撃と、甲のない相手への刃は、血と声を返す', () => {
    for (const { cues, f, marks } of [strike('armored', { how: 'blunt' }), strike('walker')]) {
      expect(cues.find((c) => c.name === 'hit')?.stuff).toBe('flesh')
      expect(cues.some((c) => c.name === 'hurt')).toBe(true)
      expect(f.form['turned']).toBeUndefined()
      expect(marks).toBeGreaterThan(0)
    }
  })
})
