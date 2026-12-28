import { expect, test } from 'vitest'
import { around, crop } from '../src/render/screen.ts'

const seen = [48, 48, 688, 408] as const
test('写す範囲は、物の周りだけに絞る', () => {
  const [box] = crop([around(200.4, 100.6, 20)], seen)
  expect(box).toEqual([177, 77, 224, 124])
})
test('見える範囲の外にある物は写さず、縁に掛かる物は縁までを写す', () => {
  expect(crop([around(-90, 100, 20), around(60, 60, 30)], seen)).toEqual([[48, 48, 93, 93]])
})
test('大きさの分からない物や、重なりの多い物がある時は、見える範囲を一度に写す', () => {
  expect(crop([around(200, 100, Infinity), around(300, 100, 20)], seen)).toEqual([seen])
  expect(crop(Array(9).fill(around(300, 200, 100)), seen)).toEqual([seen])
})
