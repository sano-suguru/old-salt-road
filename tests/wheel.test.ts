import { test, expect } from 'vitest'
import { generate } from '../src/world/land'
import { at, water } from '../src/world/terrain'
import { blocked, move } from '../src/world/space'
import { start, step } from '../src/game/simulation'
import { actions } from '../src/game/life'
import { stack } from '../src/game/catalog'
import { footing } from '../src/view/audio'
import { reach } from '../src/ui/interact'
import { parse } from '../src/save/check'

test.each([4, 0, 518])('13　種%iの水輪をすり抜けず、西の板道を通って補修する', (seed) => {
  const g = start(generate(seed), seed, '工兵')
  const wheel = g.props.find((b) => b.name === '水車')!
  const p = g.player
  g.actors = []
  Object.assign(p, at(569, 1514))
  move(g, p, 0, 5)
  expect(p.y).toBeGreaterThan(1514.9)
  expect(p.y).toBeLessThan(1515.1)
  expect(blocked(g, wheel)).toBe(true)
  Object.assign(p, at(568, 1514))
  move(g, p, 0, 4.8)
  expect(p.y).toBeCloseTo(1518.8)
  move(g, p, 0, -1.8)
  expect(footing(g, p)).toBe('wood')
  expect(reach(g)).toContain(wheel)
  p.items = [{ ...stack('a', 'mallet'), slot: 'hand' }, stack('b', 'plank'), stack('c', 'nail', 2)]
  actions(g, wheel)[0]!.start()
  const input = { x: 0, y: 0, aim: wheel, run: false, guard: false, attack: false, push: false }
  for (let i = 0; i < 240; i++) step(g, input)
  expect(wheel.stage, g.notice).toBe(1)
  expect(p.wet).toBe(0)
  expect(water(566.8, 1517, g.template, g.generatorVersion)).toBe(
    g.template === 2 ? 'river' : 'ford',
  )
  if (g.template !== 2) {
    Object.assign(p, at(566.8, 1516))
    for (let i = 0; i < 13; i++) step(g, { ...input, y: 1 })
    expect(p.wet).toBeGreaterThan(0)
    expect(g.noises.some((n) => n.name === '水音')).toBe(true)
  }
})
test('生成版7で水輪の場所にいた人は再開後に離れられる', () => {
  const g = start(generate(518), 518, '工兵')
  g.generatorVersion = 7
  const wheel = g.props.find((b) => b.name === '水車')!
  wheel.w = wheel.h = 0.8
  Object.assign(g.player, at(569, 1517))
  const old = parse(JSON.stringify(g))
  expect(blocked(old, old.player)).toBe(false)
  move(old, old.player, 0, -3)
  expect(old.player.y).toBeCloseTo(1514)
})
