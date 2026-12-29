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

test('薬棚の前で案内が住民の顔を隠す時は二人の上に出し、離れた人には合わせない', () => {
  const spot = new PromptSpot()
  const hero = { x: 612, y: 310, foot: 414 }
  const liese = { folk: true, x: 552, y: 279, foot: 370 }
  const offer = { x: 552, y: 310 }
  const show = (others: (typeof liese)[]) => spot.top(offer, hero, others, 59, 56, 720, 0, 'liese')
  expect(show([])).toBe(248)
  expect(show([liese])).toBe(217)
  expect(show([liese, { folk: true, x: 801, y: 140, foot: 235 }])).toBe(217)
})

test('会話相手の頭上にも空きがなければ、二人に重ならない足元を使う', () => {
  const spot = new PromptSpot()
  const hero = { x: 210, y: 48, foot: 126 }
  const person = { folk: true, x: 200, y: 11, foot: 108 }
  expect(spot.top({ x: 200, y: 60 }, hero, [person], 48, 42, 360, 0, 'talk')).toBe(136)
})
