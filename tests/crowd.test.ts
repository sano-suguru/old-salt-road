import { describe, expect, it } from 'vitest'
import { offers } from '../src/sim/offers.ts'
import { build } from '../src/world/build.ts'
import { unreached } from './world-walk.ts'
import { bagAt, carry, hunting, put, reload, run, use, village, arena } from './sim-arena.ts'

// 置いてある敵の数と、つながれた犬。
const site = build(1)
const alone = new Set([
  'oswald',
  'congregation',
  'golm',
  'caller',
  'eye',
  'knell',
  'sexton',
  'thatcher',
])
const by = new Map<string, Set<string>>()
const count = new Map<string, number>()
for (const s of site.seats) {
  if (s.when?.includes('shift/')) continue
  count.set(s.kind, (count.get(s.kind) ?? 0) + 1)
  by.set(s.kind, (by.get(s.kind) ?? new Set()).add(s.id.split('/')[1]!))
}
describe('敵の数', () => {
  it('世界に1体だけの敵は、ボスと屋根葺きに限る', () => {
    expect([...count].filter(([k, n]) => n < 2 && !alone.has(k))).toEqual([])
    expect([...alone].filter((k) => count.get(k) !== 1)).toEqual([])
  })
  it('大きな敵は、楔を打つ前から、離れた二つ以上の土地と道に4体以上いる', () => {
    for (const k of ['kelpie', 'bearer', 'troll', 'bowel', 'charger']) {
      expect(by.get(k)!.size, k).toBeGreaterThanOrEqual(2)
      expect(count.get(k), k).toBeGreaterThanOrEqual(4)
    }
    expect(by.get('dog')!.size).toBeGreaterThanOrEqual(4)
  })
  it('水馬は、泳げる深さの水の中にいる', () => {
    const g = village('knight')
    for (const s of site.seats.filter((v) => v.kind === 'kelpie'))
      expect(g.space.depth(s), s.id).toBeGreaterThan(0.3)
  })
  it('大きな敵が、30 m 以内に四体以上は集まらない', () => {
    const big = site.seats.filter(
      (s) =>
        !s.when && ['kelpie', 'bearer', 'troll', 'bowel', 'charger', 'wyvern'].includes(s.kind),
    )
    for (const a of big) {
      const near = big.filter((b) => b.layer === a.layer && Math.hypot(a.x - b.x, a.y - b.y) < 30)
      expect(near.length, a.id).toBeLessThan(4)
    }
  })
  it('足した敵の所へも歩いて行ける', () => {
    expect(unreached(build(1), ['heartOpen', 'knellSits'])).toEqual([])
  })
})
describe('つながれた犬', () => {
  it('食べ物をやると主人公には吠えなくなり、近づく敵の方へ吠える', () => {
    const g = arena(),
      f = put(g, 'dog', 1.2)
    g.state.hero.bag = []
    expect(offers(g).find((o) => o.act === 'feedDog')?.why).toBeTruthy()
    expect(run(g, 60).cues.some((c) => c.name === 'bark')).toBe(true)
    carry(g, 'bread')
    use(g, 'feedDog', f.id, 'bread')
    run(g, 30)
    expect(bagAt(g, 'bread')).toBe(-1)
    expect(run(g, 90).cues.some((c) => c.name === 'bark')).toBe(false)
    const again = reload(g),
      dog = again.active.find((o) => o.kind === 'dog')!
    expect(offers(again).some((o) => o.act === 'feedDog')).toBe(false)
    const foe = put(again, 'walker', 16, 12, hunting(again))
    expect(run(again, 45).cues.some((c) => c.name === 'bark')).toBe(true)
    const way = Math.atan2(foe.y - dog.y, foe.x - dog.x)
    expect(Math.cos(dog.facing - way)).toBeGreaterThan(0.85)
  })
})
