import { test, expect } from 'vitest'
import { room, input, spawn, foe } from './ranks'
import { step } from '../src/game/simulation'
import { stack } from '../src/game/catalog'

const dash = { ...input, x: 1, run: true }

function corner() {
  const g = room()
  g.props.push({
    ...spawn,
    x: spawn.x + 0.82,
    w: 1,
    h: 4,
    id: 'wall',
    hp: 60,
    items: [],
    kind: 'wall',
    name: '木壁',
  })
  return g
}

test('09　壁際で走るキーを押し続けても、水分は立ち止まった分だけ減る', () => {
  const g = corner()
  const p = g.player
  p.water = 20.1
  p.stamina = 90
  for (let i = 0; i < 90; i++) step(g, dash)
  expect(p.x).toBe(spawn.x)
  expect(p.moving).toBe(false)
  expect(p.stamina).toBe(100)
  expect(g.noises).toHaveLength(0)
  expect(p.water).toBeCloseTo(20.1 - (4 * 90) / 4500, 8)
  expect(p.running).toBe(false)
  expect(g.notice).not.toContain('喉が渇いた')
})
test('09　壁沿いと離れる一歩は走行中。止まった刻だけ水分の割り増しを外す', () => {
  const g = corner()
  const p = g.player
  step(g, { ...dash, y: 1 })
  expect(p.running).toBe(true)
  expect(p.x).toBe(spawn.x)
  expect(p.y).toBeGreaterThan(spawn.y)
  step(g, dash)
  expect(p.running).toBe(false)
  step(g, { ...dash, x: -1 })
  expect(p.running).toBe(true)
  expect(p.x).toBeCloseTo(spawn.x - 4.3 / 30)
  expect(p.water).toBeCloseTo(65 - (6 + 4 + 6) / 4500, 8)
  expect(p.stamina).toBeCloseTo(100 - (2 * 10) / 30)
})
test('09　通路をふさぐ死者がいて押し戻された場合も、逃げられた一歩だけ走行分を減らす', () => {
  const g = room({ ...foe('block', '歩く死者', 0.61), stun: 30 })
  const p = g.player
  step(g, dash)
  expect(p.x).toBe(spawn.x)
  expect(p.running).toBe(false)
  expect(p.water).toBeCloseTo(65 - 4 / 4500, 8)
  step(g, { ...dash, x: -1 })
  expect(p.running).toBe(true)
  expect(p.water).toBeCloseTo(65 - 10 / 4500, 8)
})
test('07B　壁に止められている間は弩の装填を続け、実際に走り出したら止める', () => {
  const g = corner()
  const p = g.player
  p.items = [{ ...stack('crossbow', 'crossbow'), slot: 'hand' }, stack('shaft', 'bolt')]
  for (let i = 0; i < 95; i++) step(g, { ...dash, guard: true })
  expect(p.combat?.aim).toBe(95)
  step(g, { ...dash, guard: true, x: -1 })
  expect(p.running).toBe(true)
  expect(p.combat?.aim).toBe(0)
  expect(p.items[0]!.loaded).toBeFalsy()
  expect(p.items[1]!.count).toBe(1)
})
