import { expect, test, vi } from 'vitest'
import { generate } from '../src/world/land'
import * as corners from '../src/world/corners'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { connected, neighborhood, type Site } from '../src/world/corners'
import { unit } from '../src/world/random'
import { addProp } from '../src/world/space'
import { at, centre, water } from '../src/world/terrain'
import { checkCorners } from './corners'
import { valley518 } from './valleyFixture'

test('14　納屋の向かいと隣に限る。裏通り、斜め向かい、隣の隣、開始家屋には広げない', () => {
  const sites: Site[] = [
    ['農家', 1, -8],
    ['納屋', -14, -8],
    ['農家', -14, 8],
    ['農家', -28, -8],
    ['農家', -42, -8],
    ['農家', -28, 8],
    ['農家', -14, 25],
  ]
  const result = neighborhood(518, 'D', sites, 0)
  expect(result.index).toBe(1)
  expect([...result.neighbors]).toEqual([2, 3])
  // 孤立した家なら人家の多い場所を優先するが、一軒だけ襲う場合もある。
  const choices = new Set<number>()
  for (let seed = 0; seed < 12; seed++) choices.add(neighborhood(seed, 'D', sites, 0.99).index)
  expect(choices.has(6)).toBe(true)
  expect(choices.size).toBeGreaterThan(1)
})

test('14　戸の真向かいでも、塀や道の途切れ、表戸の欠落があれば別の組', () => {
  const g = valley518()
  const a = g.houses.find((h) => h.id === 'D-h27')!,
    b = g.houses.find((h) => h.id === 'D-h19')!
  expect(connected(g, a, b)).toBe(true)
  expect(connected(g, b, a)).toBe(true)
  expect(connected({ ...g, roads: [] }, a, b)).toBe(false)
  const door = g.props.find((p) => p.house === b.id && p.kind === 'door' && !p.barred)!
  expect(connected({ ...g, props: g.props.filter((p) => p !== door) }, a, b)).toBe(false)
  addProp(g, { ...door, ...at(468, 1511), id: 'partition', kind: 'stone', hp: 100 })
  expect(connected(g, a, b)).toBe(false)
  // 同じ種で補正しても同じ側の戸とはつながる。
  const town = centre('D')
  const plots: Site[] = g.houses
    .filter((h) => h.id.startsWith('D-'))
    .map((h) => [h.name, h.x - town.x, h.y - town.y])
  const adjusted = neighborhood(518, 'D', plots, unit(518, 'v2/D/houses/raid/0'), g)
  expect(adjusted.index).toBe(27)
  expect([...adjusted.neighbors]).toEqual([14, 30])
})

test('14　川を隔てた二軒は橋の道沿いでも隣に数えない', () => {
  const g = valley518()
  const a = { ...g.houses.find((h) => h.id === 'D-h27')!, x: 554 }
  const b = { ...g.houses.find((h) => h.id === 'D-h30')!, x: 568 }
  g.props = g.props.filter(
    (p) => (p.house === a.id || p.house === b.id) && p.kind === 'door' && !p.barred,
  )
  for (const d of g.props) d.x = d.house === a.id ? a.x : b.x
  expect(water(561, 1510, g.template)).toBe('bridge')
  expect(connected(g, a, b)).toBe(false)
  // 同じ間隔と道路のまま両戸を西岸に寄せれば通る。
  a.x -= 14
  b.x -= 14
  g.props = g.props.map((d) => ({ ...d, x: d.x - 14 }))
  expect(connected(g, a, b)).toBe(true)
})

test('14・16　六つの中心から実際の戸まで歩き、隣の隣への誤配と裏通りへの波及を検出する', () => {
  const g = valley518()
  const centers = ['A-h10', 'B-h4', 'C-h14', 'D-h27', 'E-h11', 'F-h9'].map((id) =>
    g.houses.find((h) => h.id === id)!,
  )
  const near = checkCorners(g, 518, centers)
  expect([...near].filter((h) => h.id.startsWith('D-')).map((h) => h.id)).toEqual([
    'D-h14',
    'D-h19',
    'D-h30',
  ])
  for (const id of ['D-h19', 'D-h23', 'D-h26']) {
    const h = g.houses.find((v) => v.id === id)!
    const original = h.history!
    h.history = h.history === 'raid' ? 'intact' : 'raid'
    expect(() => checkCorners(g, 518, centers)).toThrow('被害の重み ' + id)
    h.history = original
  }
})

test('23　生成版15で無傷だった納屋の向かいの農家を、再開時に荒らさない', () => {
  const g = start(valley518(), 518, '従士')
  const h = g.houses.find((v) => v.id === 'D-h19')!
  const d = g.props.find((p) => p.id === 'D-h19-0')!
  expect(h.history).toBe('raid')
  expect(d.hp).toBe(0)
  g.generatorVersion = 15
  h.history = 'intact'
  d.hp = 40
  d.open = false
  const again = parse(JSON.stringify(g))
  expect(again.generatorVersion).toBe(15)
  expect(again.houses.find((v) => v.id === h.id)).toEqual(h)
  expect(again.props.find((p) => p.id === d.id)).toEqual(d)
})

test('16　一巡目だけ分断した通りの両戸を記録し、採用した配置の補正を重ねない', () => {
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
