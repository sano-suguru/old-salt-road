import { expect, test, vi } from 'vitest'
import { create, generate } from '../src/world/land'
import * as corners from '../src/world/corners'
import { connected, neighborhood } from '../src/world/corners'
import { addProp } from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { pos, type House, type Land, type Prop } from '../src/game/model'
import { streetPoint } from '../src/world/frontage'
import { checkCorners, inhabited } from './corners'
import { valley518 } from './sharedValley'

// 東西に延びる通りに面した家並み。face 1 は南、3 は北を向く。
const row = (specs: readonly (readonly [string, number, number, 1 | 3])[]): House[] =>
  specs.map(([name, x, y, face], i) => ({
    id: 'D-h' + (i ? i + 10 : 0),
    name,
    ...at(1000 + x, 1000 + y),
    w: 7,
    h: 7,
    face,
    reach: 8,
  }))

test('同じ通りの向かいと隣に限り、裏通りや隣の隣、開始家屋には被害を広げない', () => {
  const homes = row([
    ['農家', 1, -8, 1],
    ['納屋', -14, -8, 1],
    ['農家', -14, 8, 3],
    ['農家', -28, -8, 1],
    ['農家', -42, -8, 1],
    ['農家', -50, 8, 3],
    ['農家', -14, 25, 1],
  ])
  const result = neighborhood(518, 'D', homes, 0)
  expect(result.index).toBe(1)
  expect([...result.neighbors]).toEqual([2, 3])
  // 孤立した家なら人家の多い場所を優先するが、一軒だけ襲う場合もある。
  const choices = new Set<number>()
  for (let seed = 0; seed < 12; seed++) choices.add(neighborhood(seed, 'D', homes, 0.99).index)
  expect(choices.has(6)).toBe(true)
  expect(choices.size).toBeGreaterThan(1)
})

// 表の道でつながる二軒を、実際の配置から選ぶ。
function neighbors(g: Land, area = 'D') {
  for (const a of g.houses)
    for (const b of g.houses)
      if (a !== b && a.id[0] === area && b.id[0] === area && connected(g, a, b))
        return [a, b] as const
  throw Error('つながる二軒がない')
}
test('同じ通りの二軒でも、道の途切れ、表戸の欠落、塀があれば別の組', () => {
  const g = valley518()
  const [a, b] = neighbors(g)
  expect(connected(g, b, a)).toBe(true)
  expect(connected({ ...g, roads: [] }, a, b)).toBe(false)
  const door = g.props.find((p) => p.house === b.id && p.kind === 'door' && !p.barred)!
  expect(connected({ ...g, props: g.props.filter((p) => p !== door) }, a, b)).toBe(false)
  addProp(g, { ...door, ...pos(streetPoint(a)), id: 'partition', kind: 'stone', hp: 100 })
  expect(connected(g, a, b)).toBe(false)
})

const wide = (h: House, x: number, face: 0 | 2) => ({
  ...h,
  ...at(x, 1518),
  w: 7,
  h: 7,
  face,
  reach: 6,
})
const gate = (h: House, dx: number): Prop => ({
  id: 'gate-' + h.id,
  kind: 'door',
  name: '戸',
  house: h.id,
  ...at(h.x + dx, h.y),
  w: 0.2,
  h: 1,
  hp: 40,
  items: [],
})
const fixed = (h: House) =>
  ['教会', '施療棟'].includes(h.name) || ['D-h0', 'A-h2', ...inhabited].includes(h.id)

test('川を挟んだ二軒は隣に数えない', () => {
  const g = valley518()
  const [first, second] = neighbors(g)
  const place = (x: number) => {
    const a = wide(first, x, 0),
      b = wide(second, x + 16, 2)
    const map: Land = {
      ...g,
      houses: [a, b],
      props: [gate(a, 3.5), gate(b, -3.5)],
      roads: [{ cart: true, points: [at(x + 6, 1518), at(x + 10, 1518)] }],
    }
    return connected(map, a, b)
  }
  // 街道の橋から離れた川筋。
  expect(water(561, 1518, g.template)).toBe('river')
  expect(place(553)).toBe(false)
  expect(place(520)).toBe(true)
})

test('六つの中心から実際の戸まで歩き、隣の隣への誤配と裏通りへの波及を検出する', () => {
  const { land: g, raids: centers } = create(518)
  const near = checkCorners(g, 518, centers)
  expect(near.size).toBeGreaterThan(0)
  const far = g.houses.filter((h) => !centers.includes(h) && !near.has(h) && !fixed(h))
  for (const h of [[...near][0]!, far[0]!, far.at(-1)!]) {
    const original = h.history!
    h.history = h.history === 'raid' ? 'intact' : 'raid'
    expect(() => checkCorners(g, 518, centers)).toThrow('被害の重み ' + h.id)
    h.history = original
  }
})

test('一巡目だけ分断した通りの両戸を記録し、採用した配置の補正を重ねない', () => {
  const cut = vi.spyOn(corners, 'connected').mockReturnValueOnce(false)
  try {
    const g = generate(518)
    const [, a, b] = cut.mock.calls[0]!
    expect(g.layoutSeed).toBeUndefined()
    expect(g.repairs).toEqual([
      `被害が広がる通りを補正 ${a.id}・${b.id} 1巡目`,
      ...valley518().repairs!,
    ])
  } finally {
    cut.mockRestore()
  }
})
