import { describe, expect, it } from 'vitest'
import { Air } from '../src/render/air.ts'
import { Effects } from '../src/view/effects.ts'
import { tap } from '../src/world/regions/village/tower.ts'
import { arena, dummy, put, run } from './sim-arena.ts'

it('塔の血は、最後の一瓶を汲む前だけ、汲み口から噴き出す', () => {
  const g = arena(),
    air = new Air(),
    effects = new Effects()
  Object.assign(g.state.hero, tap)
  const drops = (n: number, open: number) => {
    g.set('tapDrawn', n)
    g.set('tapOpen', open)
    effects.clear()
    for (let i = 0; i < 30; i++) {
      g.state.tick++
      effects.react(g, [])
      effects.step(1 / 30, 0)
    }
    air.clear()
    const offsets: number[] = []
    effects.draw(air, (x) => {
      offsets.push(x - tap.x)
      return true
    })
    return offsets
  }
  expect(drops(2, 1)).toEqual([])
  const spray = drops(3, 1)
  // 鉢の前に立った主人公の体の左右まで飛ぶ。
  expect(Math.min(...spray)).toBeLessThan(-1.4)
  expect(Math.max(...spray)).toBeGreaterThan(1.4)
  expect(drops(3, 0)).toEqual([])
  expect(drops(4, 0)).toEqual([])
})
// 斬りつけた一撃から出た粒の数。
const grains = (kind: string, guard: boolean) => {
  const g = arena({ time: 12 }),
    effects = new Effects(),
    air = new Air()
  const f = put(g, kind, 1.3, 0, { ...dummy(), guard, facing: Math.PI })
  let metal = 0
  run(g, 40, (i: number) => {
    f.guard = guard
    metal += g.cues.filter((c) => c.name === 'hit' && c.stuff === 'metal').length
    effects.react(g, g.cues)
    return { attack: i < 2 }
  })
  effects.draw(air, () => true)
  return { metal, grains: air.count }
}
describe('当たりの見え方', () => {
  it('楔に応えた時だけ、声を上げた死者の足元から土が舞う', () => {
    const g = arena(),
      f = put(g, 'walker', 6),
      air = new Air(),
      effects = new Effects()
    g.sound('moan', f, 0, { who: f.kind })
    const particles = (seen: boolean) => {
      effects.clear()
      air.clear()
      effects.react(g, g.cues)
      effects.draw(air, (x, y) => seen && Math.hypot(x - f.x, y - f.y) < 0.7)
      return air.count
    }
    expect(particles(true)).toBe(0)
    f.form['answerAt'] = g.tick
    expect(particles(false)).toBe(0)
    expect(particles(true)).toBeGreaterThan(0)
    g.state.tick++
    expect(particles(true)).toBe(0)
  })
  it('盾で弾かれた一撃は、火花で分かる', () => {
    const { metal, grains: n } = grains('armored', true)
    expect(metal).toBeGreaterThan(0)
    expect(n).toBeGreaterThan(10)
  })
  it('盾で受けた一撃は、木片で分かる', () => {
    const g = arena({ time: 12 }),
      effects = new Effects(),
      air = new Air()
    g.sound('block', g.state.hero, 0, { by: 'hero', stuff: 'wood' })
    effects.react(g, g.cues)
    effects.draw(air, () => true)
    expect(air.count).toBeGreaterThan(8)
  })
  it('通った一撃では、鉄の火花を出さない', () => {
    expect(grains('walker', false).metal).toBe(0)
  })
})
