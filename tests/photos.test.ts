import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { bosses } from '../src/sim/data/foes.ts'
import { frames, readPhotos, select } from '../tools/director/photos.ts'
import { keyFor } from '../tools/director/cache.ts'

const samples = readPhotos(readFileSync('tools/director/photos.json', 'utf8'))
const lane = { id: 'lane', x: 430, y: 233, hour: 12 }
it('全ボスと九地域を別々に選び、日本語の場面名と id を併用できる', () => {
  const list = select(samples, [], 'bosses')
  expect(list.map((p) => p.subject)).toEqual(bosses)
  expect(select(samples, [], 'regions')).toHaveLength(9)
  expect(select(samples, ['騎士団長ヴォルフラム', 'village']).map((p) => p.id)).toEqual([
    'wolfram',
    'village',
  ])
  expect(() => select(samples, ['absent'])).toThrow()
  expect(() => select(samples, ['village'], 'bosses')).toThrow()
})
it('保存用の設定を読み戻せて、同じ範囲内でコマを指定できる', () => {
  const p = readPhotos(
    JSON.stringify([{ ...lane, seconds: 1, frame: 2, keys: [[2, 9, 'attack']] }]),
  )[0]!
  expect(frames(p, 10, 3)).toEqual([2, 5, 8, 11, 14, 17, 20, 23, 26, 29])
  for (const [count, step] of [
    [11, 3],
    [0, 1],
    [2, 0],
    [1.5, 1],
    [121, 1],
  ] as const)
    expect(() => frames(p, count, step)).toThrow()
  expect(readPhotos(JSON.stringify(samples))).toEqual(samples)
})
it('不正なファイル名、重複、画角、時刻、敵、操作を描画前に拒否する', () => {
  for (const bad of [
    { id: '../bad' },
    { hour: 24 },
    { weather: 'snow' },
    { camera: [1, 2, 3, 0] },
    { camera: [1, 2, '3', 24] },
    { camera: [1, 3, 24] },
    { subject: 'toString' },
    { frame: -1 },
    { frame: 3600 },
    { walk: [[-1, 2, '0']] },
    { typo: 1 },
  ]) {
    expect(() => readPhotos(JSON.stringify([{ ...lane, ...bad }]))).toThrow()
  }
  expect(() => readPhotos(JSON.stringify([lane, { ...lane, id: 'LANE' }]))).toThrow(/重複/)
})
it('カメラ位置やコマが違う画像を再利用しない', () => {
  const p = samples[0]!
  for (const other of [
    { ...p, frame: 1 },
    { ...p, camera: [0, 1, 2, 32] as const },
  ]) {
    expect(keyFor(p, 'v', 1, false)).not.toBe(keyFor(other, 'v', 1, false))
  }
})
