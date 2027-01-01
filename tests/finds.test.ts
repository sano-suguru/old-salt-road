import { expect, it } from 'vitest'
import { hit } from '../src/art/bake.ts'
import { looseBoard } from '../src/art/forms/village-tap.ts'
import { Cast, Volumes } from '../src/body/index.ts'
import { dist, toward } from '../src/core/math.ts'
import { count } from '../src/sim/bag.ts'
import { settleSeat } from '../src/sim/foes/spawn.ts'
import { die } from '../src/sim/hurt.ts'
import { offers } from '../src/sim/offers.ts'
import { rise } from '../src/sim/rise.ts'
import { foeSubject } from '../src/view/poses.ts'
import { carry, order, reload, run, use, village } from './sim-arena.ts'

it.each([
  ['act/village/board', 'looseBoard', 'ring', '指輪', 'creak'],
  ['act/field/buried', 'dugSoil', 'tonic', '血抜きの薬', 'dig'],
] as const)(
  '%s は手がかりに近づき、最後まで調べた一度だけ手に入る',
  (id, part, item, name, sound) => {
    let g = village()
    for (const s of g.site.seats) g.state.spent[s.id] = 1
    carry(g)
    const p = g.site.posts.find((o) => o.id === id)!
    const clue = g.site.items.find((i) => i.part === part && dist(i, p) < 0.1)!
    const approach = (d: number) => {
      const x = p.x,
        y = p.y + d,
        z = g.space.stand(p.layer, x, y, p.z + 0.3)
      Object.assign(g.state.hero, { layer: p.layer, x, y, z, facing: -Math.PI / 2 })
      return offers(g).find((o) => o.target === id)
    }
    expect(g.site.shown(clue)).toBe(true)
    expect(approach(1.5)).toBeUndefined()
    expect(approach(0.55)).toMatchObject({ act: 'deed' })
    const h = g.state.hero
    expect(g.space.free(h.layer, h.x, h.y, h.z, 0.3)).toBe(true)
    order(g, { do: 'use', act: 'deed', target: id }, 10)
    expect(h.task?.target).toBe(id)
    run(g, 2, { mx: 1 })
    expect(h.task).toBeUndefined()
    expect(count(h.bag, item)).toBe(0)
    expect(g.site.shown(clue)).toBe(true)
    g = reload(g)
    expect(approach(0.6)?.text).not.toContain(name)
    carry(g, 'bread')
    order(g, { do: 'assign', slot: 0, id: 'bread' })
    order(g, { do: 'use', act: 'deed', target: id })
    expect(g.state.hero.task?.target).toBe(id)
    const meal = order(g, { do: 'quick', slot: 0 }, 60)
    expect(meal.cues.some((c) => c.name === 'chew')).toBe(true)
    expect(meal.cues.some((c) => c.name === sound)).toBe(false)
    expect(count(g.state.hero.bag, item)).toBe(0)
    expect(g.site.shown(clue)).toBe(true)
    order(g, { do: 'use', act: 'deed', target: id })
    const log = run(g, 60)
    expect(log.said.some((line) => line.includes(name))).toBe(true)
    expect(log.cues.some((c) => c.name === sound)).toBe(true)
    expect(count(g.state.hero.bag, item)).toBe(1)
    expect(g.site.shown(clue)).toBe(false)
    g = reload(g)
    expect(approach(0.55)).toBeUndefined()
    use(g, 'deed', id)
    expect(count(g.state.hero.bag, item)).toBe(1)
    die(g, { by: 'bleed' })
    rise(g)
    expect(approach(0.55)).toBeUndefined()
    expect(g.site.shown(clue)).toBe(false)
  },
)
it('古戦場の死者は土を掘る方を向き、去った後も土に包みが残る', () => {
  const g = village()
  const f = g.site.seats.find((s) => s.id === 'foe/field/digger')!
  const p = g.site.posts.find((o) => o.id === 'act/field/buried')!
  expect(f.routine).toBe('dig')
  expect(toward(f, p)).toBeCloseTo(f.turn)
  expect(dist(f, p)).toBeLessThan(1)
  g.state.spent[f.id] = 1
  expect(g.site.shown(p)).toBe(true)
})

const boardAt = (z: number) => {
  looseBoard.form(0.72, -0.06, z)
  return { ...hit }
}
it('浮いた木口と暗い床下の間に、隙間が開く', () => {
  const below = boardAt(0.02),
    edge = boardAt(0.22)
  expect(below.d).toBeLessThan(0)
  expect(boardAt(0.1).d).toBeGreaterThan(0)
  expect(edge.d).toBeLessThan(0)
  expect(edge.shade).toBeGreaterThan(below.shade)
})

it('古戦場で布を掴んだ手が土から上がる。気づいて手を止めると布が離れ、回収後も引き上げない', () => {
  const g = village(),
    f = settleSeat(
      g,
      g.site.seats.find((s) => s.id === 'foe/field/digger')!,
    ),
    look = () => foeSubject(g, f, { ...f, aloft: 0 }, 1, 0, 1)
  f.mind = 'work'
  const digging = look()
  expect(digging.ties).toHaveLength(1)
  f.mind = 'watch'
  expect(look().ties).toBeUndefined()
  f.mind = 'work'
  g.set('soilDug')
  const bare = look()
  expect(bare.ties).toBeUndefined()
  const first = new Cast(),
    second = new Cast(),
    heights: number[] = []
  for (let i = 0; i < 150; i++) {
    const cloth = new Volumes(),
      empty = new Volumes()
    const hand = first.draw(cloth, digging, i / 30).hands[1]
    second.draw(empty, bare, i / 30)
    if (cloth.count > empty.count) heights.push(hand[2] - f.z)
  }
  expect(Math.max(...heights)).toBeGreaterThan(0.6)
  expect(Math.min(...heights)).toBeLessThan(0.4)
})
