import { expect, it } from 'vitest'
import { die } from '../src/sim/hurt.ts'
import { offers } from '../src/sim/offers.ts'
import { former } from '../src/sim/former.ts'
import type { ClassId } from '../src/sim/state.ts'
import { succeed } from '../src/sim/story.ts'
import { arena, at, hunting, mid, order, put, run } from './sim-arena.ts'

const risen = (cls: ClassId) => {
  const g = arena({ cls })
  die(g, { by: 'walker' })
  run(g, 170)
  succeed(g, cls === 'knight' ? 'hunter' : 'knight', { ...at(g), x: mid.x + 1, turn: 0 })
  return { g, f: g.state.foes.find((o) => o.who === cls)! }
}
const blows = (who?: string) => {
  const g = arena(),
    seen = new Set<string>()
  const f = put(g, 'walker', 1.4, 0, {
    ...hunting(g),
    ...(who ? { who, stock: [{ id: 'sword', n: 1 }] } : {}),
  })
  run(g, 600, {}, () => {
    g.state.hero.hp = 100
    if (f.act) seen.add(f.act.name)
    return false
  })
  return seen
}
it.each([
  ['knight', 'right'],
  ['headsman', 'right'],
  ['hunter', 'back'],
] as const)('起き上がった%sは、生きていた時の武器を持つ', (cls, hand) => {
  expect(former(risen(cls).f)?.[hand]).toBeDefined()
})
it('遺体から武器を取っておくと、起き上がっても武器を持たない', () => {
  const { g, f } = risen('knight')
  g.active.push(f)
  const box = `body/${f.id}`
  while (f.stock!.length) order(g, { do: 'take', store: box, index: 0, n: f.stock![0]!.n })
  expect(former(f)?.right).toBeUndefined()
})
it('武器を持つ前の主人公は斬りかかり、ただの死者は掴みかかるだけ', () => {
  expect(blows('knight').has('hack')).toBe(true)
  expect(blows().has('hack')).toBe(false)
})
it('遺体が重なっていても、候補に出すのはいちばん近い一体の分だけ', () => {
  const g = arena()
  put(g, 'walker', 0.6, 0, { dead: 0 })
  put(g, 'walker', 0.9, 0.4, { dead: 0 })
  put(g, 'runner', 0.8, -0.4, { dead: 0 })
  const about = offers(g).filter((o) => ['body', 'nail', 'burnBody'].includes(o.act))
  expect(about.length).toBeGreaterThan(1)
  expect(new Set(about.map((o) => o.target)).size).toBe(1)
})
it('前の罪人が手にしている物だけを遺体の目印にし、取った物を出さない', () => {
  const { g, f } = risen('knight')
  g.active.push(f)
  const label = () => offers(g).find((o) => o.act === 'body' && o.target === f.id)?.text
  expect(label()).toBe('剣を持つ遺体を調べる')
  const index = f.stock!.findIndex((s) => s.id === 'sword')
  order(g, { do: 'take', store: `body/${f.id}`, index, n: 1 })
  expect(label()).not.toContain('剣')
  expect(label()).toContain('遺体を調べる')
})
