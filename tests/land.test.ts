import { expect, test } from 'vitest'
import { checkValley } from './valley'
import { generate } from '../src/world/land'
import { survey } from '../src/world/survey'
import { water } from '../src/world/terrain'

test('全域の戸口と街道の通行、初動、地域ごとの個体と物資の予算', () => {
  const count = Number(process.env.OSR_SEEDS ?? 1)
  checkValley(count)
}, 600000)

test('開始資材を守る戸を外から開けられず、村に入れない配置を検出する', () => {
  const g = generate(10)
  const front = g.props.find((p) => p.house === 'D-h0' && p.kind === 'door')!
  expect(front.open).toBe(false)
  front.barred = true
  expect(() => survey(g)).toThrow('初動')
  front.barred = false
  g.props.push({ ...front, id: 'fall', kind: 'stone', y: front.y + 1, w: 9 })
  expect(() => survey(g)).toThrow('初動経路')
  expect(front.open).toBe(false)
})

test('三案とも二本の渡河路を保つ', () => {
  for (let t = 0; t < 3; t++) {
    expect(water(561, 1510, t)).toBe('bridge')
    expect(water(561, 1540, t)).toBe('ford')
    expect(water(561, 1525, t)).toBe('river')
  }
})
