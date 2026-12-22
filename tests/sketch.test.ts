import { expect, test } from 'vitest'
import { visit } from '../e2e/visit'

test('開発用撮影で拠点、井戸の東と湧水の西を別々に指定する', () => {
  const v = visit(['start', 'D-town-0@4,1', 'D-town-1'])
  expect(v).toEqual({
    seed: 518,
    hour: 14,
    job: '工兵',
    weather: '晴れ',
    low: false,
    angles: [30],
    scales: [16],
    targets: [
      { id: 'start', dx: 0, dy: 0 },
      { id: 'D-town-0', dx: 4, dy: 1 },
      { id: 'D-town-1', dx: -1.5, dy: 0 },
    ],
  })
  const night = visit([
    '--seed=0',
    '--job=修道騎士',
    '--hour=21.25',
    '--weather=雨',
    '--low',
    '--angle=120,300',
    '--scale=12,24',
    'B-town-18@-1.25,-1.125',
  ])
  expect(night).toEqual({
    seed: 0,
    job: '修道騎士',
    hour: 21.25,
    weather: '雨',
    low: true,
    angles: [120, 300],
    scales: [12, 24],
    targets: [{ id: 'B-town-18', dx: -1.25, dy: -1.125 }],
  })
})
test('指定外の表示、出力先に使えない名前、誤った種は撮影前に止める', () => {
  expect(() => visit([])).toThrow()
  for (const item of [
    './shot',
    'a/1',
    'a@0,NaN',
    'a@0,',
    '--angle=45',
    '--angle=30,30',
    '--scale=32',
    '--seed=0x9',
    '--seed=4294967296',
    '--hour=24',
    '--weather=雪',
    '--job=兵士',
    '--all',
  ])
    expect(() => visit(['start', item]), item).toThrow()
  expect(() =>
    visit([...Array<string>(5).fill('start'), '--angle=30,120,210,300', '--scale=12,16,24']),
  ).toThrow()
})

test('短い作業の順番なら四画面まで。通常は同じ場所を全倍率で撮れる', () => {
  const args = ['start', '--angle=30,120,210,300']
  expect(visit(args, true).angles).toHaveLength(4)
  args.push('--scale=12,16,24')
  expect(() => visit(args, true)).toThrow('4画面まで')
  expect(visit(args).scales).toHaveLength(3)
})
