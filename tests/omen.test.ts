import { describe, expect, it } from 'vitest'
import { skyOf } from '../src/render/sky.ts'
import { dusk } from '../src/sim/omen.ts'
import { residents } from '../src/sim/data/people.ts'
import { type NightKind } from '../src/sim/state.ts'
import { greeting } from '../src/sim/story.ts'
import { evening } from '../src/view/airs.ts'
import { arena, calm, dummy, put, reload, run } from './sim-arena.ts'

// 夕方の空、最初の鼓動、動物、住民の言葉で、夜の種類を示す。
const kinds: NightKind[] = ['quiet', 'few', 'horde']
const from = 0.8
const before = (kind: NightKind, time = 18.95) => {
  const g = arena({ time, sky: true })
  g.state.night = {
    day: 0,
    kind,
    waves: kind === 'quiet' ? [] : [{ at: 22, kind, n: 1, from }],
    guard: [],
  }
  return g
}
const at = (kind: NightKind, hour: number) => {
  const g = before(kind, hour)
  return skyOf({
    hour,
    weather: 'clear',
    strength: 1,
    layer: 0,
    seconds: 0,
    cast: evening(g.state, {}),
  })
}
const light = (v: readonly number[]) => v[0]! * 0.3 + v[1]! * 0.59 + v[2]! * 0.11
describe('夜の予兆', () => {
  it('日の入りの空は、夜の種類で色が違い、明るさは変わらない', () => {
    const quiet = at('quiet', 18.5),
      few = at('few', 18.5),
      horde = at('horde', 18.5)
    const red = (s: typeof quiet) => s.sky[0] / s.sky[1],
      blue = (s: typeof quiet) => s.sky[2] / s.sky[1]
    expect(red(horde)).toBeGreaterThan(red(quiet) * 1.25)
    expect(blue(few)).toBeLessThan(blue(quiet) * 0.8)
    const all = [quiet, few, horde].map((s) => light(s.sky))
    expect(Math.max(...all) / Math.min(...all)).toBeLessThan(1.2)
    // 昼と夜半の空は、どの日も同じにする。
    for (const h of [12, 23]) expect(at('horde', h)).toEqual(at('quiet', h))
  })
  it.each([
    ['quiet', 1],
    ['few', 2],
    ['horde', 4],
  ] as const)('%s の夜は、最初の鼓動が %i 拍になる', (kind, n) => {
    const g = before(kind),
      log = run(g, 30 * 9)
    const beats = log.cues.filter((c) => c.name === 'heartbeat')
    expect(beats).toHaveLength(n)
    expect(beats.filter((c) => c.stuff === 'first')).toHaveLength(1)
    // 途中で保存しても、続きの拍は増えない。
    const h = before(kind)
    let from1 = run(h, 40, {}, () => h.state.beat.first === h.state.tick).cues
    const again = reload(h)
    from1 = [...from1, ...run(again, 30 * 7).cues]
    expect(from1.filter((c) => c.name === 'heartbeat')).toHaveLength(n)
  })
  it('カラスは、大勢が来る夜は飛び去り、強い者が来る夜は同じ方を向き、静かな夜は残る', () => {
    const seen = kinds.map((kind) => {
      const g = before(kind),
        f = put(g, 'crow', 14, 0)
      run(g, 30 * 5, {}, () => {
        calm(g)
        return false
      })
      return [f.mind, f.facing] as const
    })
    expect(seen.map((v) => v[0] === 'flee')).toEqual([false, false, true])
    expect(Math.abs(seen[1]![1] - from)).toBeLessThan(1.3)
  })
  it('犬は、夜に来る者の方へ唸り、大勢が来る日は反対へ逃げて鳴く', () => {
    const [few, horde] = (['few', 'horde'] as const).map((kind) => {
      const g = before(kind, 17),
        f = put(g, 'dog', 12, 0, dummy())
      f.form = {}
      const { cues } = run(g, 30 * 6)
      return { turn: f.facing, voices: new Set(cues.map((c) => c.name)) }
    })
    expect(few!.voices).toContain('growl')
    expect(horde!.voices).toContain('howl')
    expect(Math.cos(few!.turn - from)).toBeGreaterThan(0.9)
    expect(Math.cos(horde!.turn - from)).toBeLessThan(-0.9)
  })
  it('住民は日暮れ前に一度だけ、種類ごとに違う事を話し、答えは言わない', () => {
    for (const id of residents) {
      const lines = kinds.map((kind) => {
        const g = before(kind, 17.5)
        g.state.folk[id].met = true
        const said = greeting(g, id)[0]!
        expect(greeting(g, id)[0]).not.toBe(said)
        return said
      })
      expect(new Set(lines).size).toBe(3)
      expect(lines).toEqual(kinds.map((k) => dusk[id][k]))
      expect(lines.join('')).not.toMatch(/大群|大勢|静かな夜|今夜|襲|強い/)
    }
  })
})
