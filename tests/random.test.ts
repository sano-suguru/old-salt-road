import { expect, test } from 'vitest'
import { unit, worldRoll } from '../src/world/random.ts'

const draw = { version: 1, regionId: 'D', placeId: 'D01', purpose: 'spareBandage', index: 0 }

test.each([
  [0, 1564824011],
  [42, 80539528],
  [0xffff_ffff, 1137337172],
])('生成版1のシード%iで抽選結果が変わらない', (seed, expected) => {
  expect(worldRoll(seed, draw)).toBe(expected / 2 ** 32)
})

test.each([-1, 1.5, 2 ** 32, 2 ** 32 + 1, NaN, Infinity])('シード%sを丸めずに拒否する', (seed) => {
  expect(() => worldRoll(seed, draw)).toThrow(RangeError)
  expect(() => unit(seed, 'v1/raid')).toThrow(RangeError)
})

test('版・地域・場所・用途・抽選番号ごとに結果を分け、呼び出し順に依存しない', () => {
  const draws = [
    draw,
    { ...draw, version: 2 },
    { ...draw, regionId: 'F' },
    { ...draw, placeId: 'D02' },
    { ...draw, purpose: 'enemy' },
    { ...draw, index: 1 },
  ]
  const results = draws.map((d) => worldRoll(42, d))
  expect(new Set(results).size).toBe(draws.length)
  for (let index = 0; index < 50; index++) worldRoll(42, { ...draw, purpose: 'grass', index })
  expect(draws.toReversed().map((d) => worldRoll(42, d))).toEqual(results.toReversed())
})

test('空の識別子、区切り文字、非ASCII、無効な生成版と抽選番号を拒否する', () => {
  for (const change of [
    { regionId: '' },
    { placeId: 'D/01' },
    { purpose: '草' },
    { purpose: 'a\nb' },
    { version: 0 },
    { version: 1.5 },
    { index: -1 },
    { index: 0.5 },
    { index: 2 ** 53 },
  ])
    expect(() => worldRoll(42, { ...draw, ...change })).toThrow(RangeError)
})
