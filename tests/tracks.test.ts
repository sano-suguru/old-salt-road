import { describe, expect, it } from 'vitest'
import { Scuffs } from '../src/render/scuffs.ts'
import { sheetWide, sprites } from '../src/render/sprites.ts'
import { foes } from '../src/sim/data/foes.ts'
import { feet, gaits, most, print } from '../src/sim/tracks.ts'
import { footFrame } from '../src/render/scuffs.ts'
import { legible, marks, stain } from '../src/view/marks.ts'
import type { Soil } from '../src/world/soil.ts'
import { arena, go, hunting, put, reload, run } from './sim-arena.ts'

// 足跡と血痕。残り方、数の上限、見分けやすさ。
const walked = (soil: Soil, ticks = 90) => {
  const g = arena({ soil })
  run(g, ticks, go(0))
  return g
}
const shapes = (kind: string) => {
  const g = arena({ soil: 'mud' }),
    f = put(g, kind, 14, 0, hunting(g))
  f.hp = 1e6
  run(g, 260, {}, () => g.state.prints.length > 4)
  return new Set(g.state.prints.map((p) => p.foot))
}
const left = (soil: Soil, hours: number, rain = false) => {
  const g = walked(soil)
  for (const p of g.state.prints) p.t -= hours
  if (rain) g.state.weather.kind = 'rain'
  run(g, rain ? 1800 : 90)
  return g.state.prints.length
}
const spotted = (cls: 'hunter' | 'knight') => {
  const g = arena({ soil: 'mud', cls }),
    out = new Scuffs()
  print(g, { ...g.state.hero, x: g.state.hero.x + 18 }, 'paw', 0, true)
  marks(g, out, 1)
  return out.count
}
const sum = (t: readonly number[]) => t.reduce((a, b) => a + b, 0)

describe('足跡', () => {
  it('柔らかい地面にだけ、左右交互に進む向きで残る', () => {
    for (const soil of ['mud', 'ash', 'sand', 'earth'] as const) {
      const { prints } = walked(soil).state
      expect(prints.length, soil).toBeGreaterThan(3)
      for (const [i, p] of prints.entries()) {
        expect(p.foot).toBe('boot')
        expect(Math.abs(p.turn)).toBeLessThan(0.2)
        if (i) expect(p.left).not.toBe(prints[i - 1]!.left)
      }
    }
    for (const soil of ['cobble', 'rock', 'grass', 'tile'] as const)
      expect(walked(soil).state.prints, soil).toHaveLength(0)
  })
  it('敵は種類ごとに違う形を残し、数の上限を超えない', () => {
    expect([...shapes('hound')]).toEqual(['paw'])
    expect([...shapes('troll')]).toEqual(['giant'])
    expect([...shapes('crawler')]).toEqual(['crawl'])
    expect(shapes('walker')).toEqual(new Set(['bare', 'drag']))
    const g = arena({ soil: 'mud' })
    for (let i = 0; i < most * 2; i++) print(g, g.state.hero, 'boot', i, true)
    expect(g.state.prints).toHaveLength(most)
    // 古い跡から消える。
    expect(g.state.prints.at(-1)!.turn).toBe(most * 2 - 1)
  })
  it('地面によって残る長さが違い、雨は早く流す', () => {
    expect(left('sand', 2)).toBe(0)
    expect(left('mud', 2)).toBeGreaterThan(0)
    expect(left('mud', 7)).toBe(0)
    expect(left('mud', 2, true)).toBe(0)
  })
  it('保存しても残る', () => {
    const g = walked('mud'),
      next = reload(g)
    expect(next.state.prints).toEqual(g.state.prints)
    Object.assign(next.state.prints[0]!, { foot: 'wheel' })
    expect(() => reload(next)).toThrow('足跡の形')
  })
  it('狩人は、遠く古い跡まで見分ける', () => {
    const p = { soil: 'mud', t: 0 } as const
    expect(legible(p, 0.5, true)).toBeGreaterThan(legible(p, 0.5, false))
    expect(legible(p, 4.5, false)).toBe(0)
    expect(legible(p, 4.5, true)).toBeGreaterThan(0.3)
    expect(spotted('hunter')).toBe(1)
    expect(spotted('knight')).toBe(0)
  })
  it('形はどれも違い、絵の枠に収まる', () => {
    const sheet = sprites(),
      ink = feet.map((foot) => {
        const f = footFrame(foot)
        let s = ''
        for (let y = 0; y < f.h; y++)
          for (let x = 0; x < f.w; x++)
            s += sheet[(f.x + x + (f.y + y) * sheetWide) * 4 + 3] ? 'x' : '.'
        return s
      })
    expect(new Set(ink).size).toBe(feet.length)
    for (const s of ink) expect(s.replaceAll('.', '').length).toBeGreaterThan(8)
    for (const [kind, k] of Object.entries(gaits)) {
      expect(kind in foes, kind).toBe(true)
      expect(feet).toContain(k?.foot)
    }
  })
})
describe('血痕', () => {
  it('鮮やかな赤から、暗い褐色へ乾く', () => {
    const now = stain('blood', 0).tint,
      hour = stain('blood', 1).tint,
      day = stain('blood', 20).tint
    expect(now[0] / now[1]).toBeGreaterThan(20)
    expect(sum(hour)).toBeLessThan(sum(now))
    expect(day[0]).toBeLessThan(hour[0])
    // 褐色は、赤の隣に緑が戻った色。
    expect(day[0] / day[1]).toBeLessThan(2.5)
  })
  it('残酷な表現を消す設定では置かない', () => {
    const g = arena(),
      out = new Scuffs()
    g.state.marks.push({ ...g.state.hero, kind: 'blood', r: 0.1, t: g.state.time, turn: 0 })
    marks(g, out, 1)
    expect(out.count).toBe(1)
    marks(g, out, 0)
    expect(out.count).toBe(0)
  })
})
