import { expect, it } from 'vitest'
import { cast, maroon } from '../src/sim/ashore.ts'
import { classes, newState, rate } from '../src/sim/state.ts'
import { arena, reload, run } from './sim-arena.ts'

// 島へ降ろされた直後。武器は後から投げられ、拾って始まる。
it.each(classes)('%s の武器は足元へ投げられ、拾うと初めの持ち方に戻る', (cls) => {
  const g = arena({ cls }),
    { hero } = g.state,
    first = newState(1, cls, { layer: 0, x: 0, y: 0, z: 0, turn: 0 }).hero
  maroon(g)
  expect(hero.right).toBeUndefined()
  run(g, cast.land - 5)
  expect(g.state.drops).toHaveLength(0)
  run(g, 10)
  const ids = g.state.drops.map((d) => d.stack.id)
  expect(ids).toContain(first.right!.id)
  for (const d of g.state.drops) expect(Math.hypot(d.x - hero.x, d.y - hero.y)).toBeLessThan(1.35)
  while (g.state.drops.length)
    run(g, 2, { commands: [{ do: 'use', act: 'pick', target: String(g.state.drops[0]!.id) }] })
  expect(hero.right?.id).toBe(first.right!.id)
  expect(hero.left?.id).toBe(first.left?.id)
})
it('武器が落ちる前に保存しても、読み直した後に落ちる', () => {
  const g = arena({ cls: 'knight' })
  maroon(g)
  run(g, rate)
  const next = reload(g)
  run(next, 2 * rate)
  expect(next.state.drops.length).toBe(2)
  run(next, cast.gone)
  expect(next.state.ashore).toBeUndefined()
})
