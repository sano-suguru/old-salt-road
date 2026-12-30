import { expect, it } from 'vitest'
import { offers } from '../src/sim/offers.ts'
import { arena, hunting, order, put, run } from './sim-arena.ts'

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
it('武器を持つ、同じ舟の罪人は斬りかかり、ただの死者は掴みかかるだけ', () => {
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
it('罪人が手にしている物だけを遺体の目印にし、取った物を出さない', () => {
  const g = arena(),
    f = put(g, 'walker', 1, 0, {
      dead: 0,
      who: 'knight',
      stock: [
        { id: 'sword', n: 1 },
        { id: 'shield', n: 1 },
      ],
    })
  const label = () => offers(g).find((o) => o.act === 'body' && o.target === f.id)?.text
  expect(label()).toBe('剣を持つ遺体を調べる')
  order(g, { do: 'take', store: `body/${f.id}`, index: 0, n: 1 })
  expect(label()).not.toContain('剣')
  expect(label()).toContain('遺体を調べる')
})
