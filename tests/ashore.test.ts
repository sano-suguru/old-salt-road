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
it.each(classes)('%sの舟で鎖が鳴り、投げた武器が足元で一度だけ鳴る。敵は呼ばない', (cls) => {
  const g = arena({ cls })
  const { x } = g.state.hero,
    from = g.tick
  maroon(g)
  const { cues } = run(g, cast.land + 2)
  const chain = cues.filter((c) => c.name === 'chain')
  const landed = cues.filter((c) => c.name === 'cast')
  expect(chain).toHaveLength(1)
  expect(chain[0]!.t - from).toBe(cast.throw)
  expect(chain[0]!.x).toBeLessThan(x)
  expect(landed).toHaveLength(1)
  expect(landed[0]!).toMatchObject({
    t: from + cast.land,
    x: g.state.drops[0]!.x,
    stuff: cls === 'hunter' ? 'wood' : 'metal',
  })
  expect(cues.some((c) => c.name === 'block')).toBe(false)
  expect(g.state.noises).toEqual([])
})
it('舟が離れると水を押す音だけが遠ざかり、渡し守は声を出さない。敵は呼ばない', () => {
  const g = arena({ cls: 'knight' }),
    { hero } = g.state,
    from = g.tick
  maroon(g)
  const { cues } = run(g, cast.gone)
  expect(new Set(cues.map((c) => c.name))).toEqual(new Set(['chain', 'cast', 'oar']))
  expect(cues.every((c) => !c.who)).toBe(true)
  const strokes = cues.filter((c) => c.name === 'oar'),
    far = strokes.map((c) => Math.hypot(c.x - hero.x, c.y - hero.y))
  expect(strokes.length).toBeGreaterThan(3)
  expect(strokes[0]!.t - from).toBeGreaterThan(cast.leave)
  expect(far).toEqual(far.toSorted((a, b) => a - b))
  expect(far.at(-1)!).toBeGreaterThan(far[0]! + 12)
  expect(g.state.noises).toEqual([])
})
