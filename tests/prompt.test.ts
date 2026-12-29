import { expect, test } from 'vitest'
import { PromptSpot } from '../src/ui/hud.ts'

const own = { x: 300, y: 166, foot: 210 }
const door = { x: 312, y: 160 }
const dead = { x: 321, y: 117, foot: 159 }
const low = { x: 308, y: 218, foot: 257 }

test('同じ戸の前で敵が明滅しても、案内は足元からすぐに戻らない', () => {
  const spot = new PromptSpot()
  const show = (t: number, foes: (typeof dead)[], target = 'door') =>
    spot.top(door, own, foes, 48, 18, 360, t, target)
  expect(show(0, [])).toBe(142)
  expect(show(0.1, [dead])).toBe(220)
  expect(show(0.2, [])).toBe(220)
  expect(show(0.3, [dead])).toBe(220)
  expect(show(0.6, [])).toBe(220)
  expect(show(0.85, [])).toBe(142)
  expect(show(1, [dead])).toBe(220)
  expect(show(1.05, [], 'window')).toBe(142)
})

test('足元に相手が見えるか、画面に収まらない時はすぐ上へ移す', () => {
  const spot = new PromptSpot()
  const show = (t: number, foes: (typeof dead)[], height = 360) =>
    spot.top(door, own, foes, 48, 18, height, t, 'door')
  expect(show(0, [dead])).toBe(220)
  expect(show(0.1, [low])).toBe(142)
  expect(show(1, [dead])).toBe(220)
  expect(show(1.05, [], 232)).toBe(142)
  expect(show(2, [dead], 232)).toBe(142)
})
