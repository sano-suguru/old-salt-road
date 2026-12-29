import { describe, expect, it } from 'vitest'
import { Air } from '../src/render/air.ts'
import { Cast, Volumes } from '../src/body/index.ts'
import { stride } from '../src/body/core/volume.ts'
import { TAU } from '../src/core/math.ts'
import { harmHero } from '../src/sim/hurt.ts'
import { ebb } from '../src/sim/lamps.ts'
import { wear } from '../src/sim/strike.ts'
import { Effects } from '../src/view/effects.ts'
import { heroSubject } from '../src/view/poses.ts'
import { arena, run } from './sim-arena.ts'

// 文で言わずに、体と道具と場所の見た目で伝えること。
const posed = (g: ReturnType<typeof arena>) => {
  const h = g.state.hero
  return heroSubject(g, { ...h, aloft: 0 }, 1, 0)
}
// いちばん高い部位の、足元からのずれ。
const head = (v: Volumes) => {
  let top = [0, 0, -9]
  for (let n = 0; n < v.count; n++) {
    const at = [3, 7, 11].map((i) => v.data[n * stride + i]!)
    if (at[2]! > top[2]!) top = at
  }
  return top
}

describe('主人公が打たれた時', () => {
  it.each([0, 1, 2, 3])('押された向きへ体が流れ、血もその向きへ飛ぶ(%i)', (n) => {
    const way = (n * TAU) / 4,
      g = arena({ time: 12 }),
      cast = new Cast(),
      effects = new Effects()
    let was = head(new Volumes())
    for (let i = 0; i < 20; i++) {
      const out = new Volumes()
      cast.draw(out, posed(g), i / 30)
      was = head(out)
    }
    harmHero(g, { harm: 10, how: 'slash', by: 'test', from: way })
    effects.react(g, g.cues)
    let out = new Volumes()
    for (let i = 20; i < 25; i++) {
      out = new Volumes()
      cast.draw(out, { ...posed(g), hurt: (i - 20) / 30 }, i / 30)
    }
    const now = head(out)
    expect(
      (now[0]! - was[0]!) * Math.cos(way) + (now[1]! - was[1]!) * Math.sin(way),
    ).toBeGreaterThan(0.04)
    for (let i = 0; i < 4; i++) effects.step(1 / 30, 0)
    const { x, y } = g.state.hero,
      drops = effects['list'].filter((p) => p.what === 'drop')
    expect(drops.length).toBeGreaterThan(10)
    for (const p of drops)
      expect((p.x - x) * Math.cos(way) + (p.y - y) * Math.sin(way)).toBeGreaterThan(0)
  })
  it('凍えや渇きのように打たれていない傷では、血が飛ばない', () => {
    const g = arena({ time: 12 }),
      effects = new Effects(),
      air = new Air()
    harmHero(g, { harm: 10, how: 'cold', by: 'need' })
    effects.react(g, g.cues)
    effects.draw(air, () => true)
    expect(air.count).toBe(0)
  })
})
describe('体の具合', () => {
  it('寒さと飢えは、姿勢に出る', () => {
    const g = arena({ time: 12 }),
      h = g.state.hero
    Object.assign(h, { warm: 80, food: 80, drink: 80, tired: 0 })
    const fine = posed(g)
    expect(fine.chill ?? 0).toBe(0)
    Object.assign(h, { warm: 10, food: 4 })
    const poor = posed(g)
    expect(poor.chill).toBeGreaterThan(0.7)
    expect(poor.worn).toBeGreaterThan((fine.worn ?? 0) + 0.3)
  })
  it('空腹と渇きと寒さは、最初の一度だけ文で言う', () => {
    const g = arena({ time: 12 }),
      h = g.state.hero,
      said: string[] = []
    for (const [food, drink, warm] of [
      [25, 25, 30],
      [80, 80, 80],
      [5, 5, 10],
    ]) {
      Object.assign(h, { food, drink, warm })
      said.push(...run(g, 40).said)
    }
    for (const word of ['腹が減って', '喉が渇いて', '体が冷えて'])
      expect(said.filter((t) => t.includes(word))).toHaveLength(1)
  })
  it('神の血を浴びて匂う間は、滴と湯気が出る', () => {
    const g = arena({ time: 12 }),
      effects = new Effects()
    const count = () => {
      for (let i = 0; i < 30; i++) effects.reek(g, 1 / 30)
      const air = new Air()
      effects.draw(air, () => true)
      return air.count
    }
    expect(count()).toBe(0)
    g.state.hero.soaked = g.state.time + 1
    expect(count()).toBeGreaterThan(10)
  })
})
describe('武器の傷み', () => {
  it('傷むと刃が錆びて欠け、折れかけると短くなる', () => {
    const g = arena({ time: 12 }),
      h = g.state.hero
    const looks = [1, 0.4, 0.1].map((left) => {
      h.right = { id: 'sword', n: 1, wear: left }
      const s = posed(g).right!
      return [!!s.dull, !!s.broken]
    })
    expect(looks).toEqual([
      [false, false],
      [true, false],
      [true, true],
    ])
  })
  it('折れる前に、一度だけ文で言う', () => {
    const g = arena({ time: 12 }),
      h = g.state.hero
    h.right = { id: 'sword', n: 1, wear: 0.5 }
    for (let i = 0; i < 45; i++) wear(g, h, 0.01)
    expect(g.news.flatMap((n) => (n.kind === 'say' ? [n.text] : []))).toEqual([
      '剣が折れかけている',
    ])
  })
})
describe('血の塔の光', () => {
  it('夜は点き、夜が明けると上から消え、日が暮れると下から満ちる', () => {
    for (const z of [0, 8, 17]) {
      expect(ebb(23, z)).toBe(1)
      expect(ebb(3, z)).toBe(1)
      expect(ebb(12, z)).toBeLessThan(0.2)
    }
    expect(ebb(5.3, 17)).toBeLessThan(ebb(5.3, 2))
    expect(ebb(18.4, 17)).toBeLessThan(ebb(18.4, 2))
  })
})
