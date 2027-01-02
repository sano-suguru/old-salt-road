import { expect, test } from 'vitest'
import { around, crop, viewport } from '../src/render/screen.ts'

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

test('縦横比を保ち、絵を切らずに画面の中央へ広げる', () => {
  expect(viewport(1600, 900)).toEqual({ scale: 2.5, x: 0, y: 0, w: 1600, h: 900, glY: 0 })
  expect(viewport(1920, 1080)).toEqual(viewport(1920, 1080, true))
  expect(viewport(3440, 1440)).toMatchObject({ x: 440, y: 0, w: 2560, h: 1440 })
  expect(viewport(1280, 801)).toMatchObject({ x: 0, y: 40, w: 1280, h: 720, glY: 41 })
  expect(viewport(1366, 768)).toMatchObject({ x: 0, y: 0, w: 1365, h: 768 })
  expect(viewport(0, 0)).toBeUndefined()
})
test('整数倍を選ぶと、等倍でも収まらない時だけ縮小する', () => {
  expect(viewport(1600, 900, true)).toEqual({ scale: 2, x: 160, y: 90, w: 1280, h: 720, glY: 90 })
  expect(viewport(480, 300, true)).toMatchObject({ scale: 0.75, x: 0, y: 15, w: 480, h: 270 })
})
