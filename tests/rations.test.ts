import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { distribute, furnish, stockBlocks } from '../src/world/interiors'
import { at } from '../src/world/terrain'
import { checkRations } from './rations'
import { valley518 } from './valleyFixture'

test('14　通り沿いの二軒を残して遠い区画を分け、端数は一組に留める', () => {
  const rooms = [0, 17].flatMap((y) =>
    [0, 14, 140, 154].map((x) => ({
      home: { ...at(x, y), name: '農家', id: x + '-' + y, w: 7, h: 7 },
    })),
  )
  const blocks = stockBlocks(rooms)
  expect(blocks.map((b) => b.map((r) => r.home.x))).toEqual([
    [0, 14, 0, 14],
    [140, 154, 140, 154],
  ])
  expect(stockBlocks(rooms.toReversed())).toEqual(blocks)
  expect(stockBlocks(rooms.slice(0, 6)).map((b) => b.length)).toEqual([4, 2])
})

const draw = (_: string, key: string) => (key === 'budget-food' ? 0.99 : 0.5)
const rations = (raids: number, reverse = false) => {
  const homes = Array.from({ length: 4 }, (_, i) => {
    const h = { ...at(i * 14, 0), id: 'A-h' + i, name: '猟師宅', w: 7, h: 7 }
    let n = 0
    return furnish(
      h,
      1,
      i === 0,
      i < raids ? 'raid' : 'intact',
      (kind, name, x, y, w, height) => ({
        id: h.id + '-' + n++,
        kind,
        name,
        ...at(x, y),
        w,
        h: height,
        hp: 1,
        items: [],
      }),
      draw,
    )
  })
  if (reverse) for (const room of homes) room.containers.reverse()
  distribute(reverse ? homes.toReversed() : homes, draw)
  return homes.map((room) => {
    const food = room.containers.flatMap((b) => b.items).filter((s) => s.item === 'meat')
    expect(food.length).toBeLessThanOrEqual(1)
    const count = food[0]?.count ?? 0
    expect(count).toBeLessThanOrEqual(3)
    return count
  })
}

test('14　品目が一つでも予算の七食を残し、荒らしの棟数と優先度を反映する', () => {
  for (let i = 0; i <= 4; i++) {
    const counts = rations(i)
    expect(counts.reduce((a, b) => a + b, 0)).toBe(Math.ceil((7 * (8 - i)) / 8))
    expect(rations(i, true)).toEqual(counts)
  }
  expect(rations(1)[0]).toBe(0)
})

test('14・23　別の路地と予算を分けた漁師宅の二尾を減らすと予算違反。旧版の保存は維持', () => {
  const g = start(valley518(), 518, '従士')
  checkRations(g, 518)
  const shelf = g.props.find((p) => p.id === 'F-h7-36')!
  expect(shelf.items[0]).toEqual(stack('F-h7-36-i0', 'fish', 2))
  shelf.items = [stack('F-h7-36-i0', 'fish', 1)]
  expect(() => checkRations(g, 518)).toThrow('食数')
  for (const [version, amount] of [
    [12, 1],
    [16, 3],
  ] as const) {
    g.generatorVersion = version
    shelf.items = [stack('F-h7-36-i0', 'fish', amount)]
    const restored = parse(JSON.stringify(g))
    expect(restored.generatorVersion).toBe(version)
    expect(restored.props.find((p) => p.id === shelf.id)?.items).toEqual(shelf.items)
  }
})

const guardhouses = (...points: [number, number][]) =>
  points.map(([x, y], i) => ({
    home: { ...at(x, y), name: '詰所', id: 'D-h' + i, w: 7, h: 7 },
  }))

test('14　同じ用途の家が四軒以下でも両岸、遠い路地、鎖状の端同士で分ける', () => {
  const watch = stockBlocks(guardhouses([546, 1502], [575, 1502]))
  expect(watch.map((b) => b.length)).toEqual([1, 1])
  const isolated = stockBlocks(guardhouses([482, 1451], [482, 1502]))
  expect(isolated).toHaveLength(2)
  const chain = guardhouses([440, 1502], [468, 1502], [496, 1502], [524, 1502])
  const local = stockBlocks(chain)
  expect(local.map((b) => b.length)).toEqual([2, 2])
  expect(stockBlocks(chain.toReversed())).toEqual(local)
})

test('14　地上の来歴と別に遠征や長期滞在に使った棚を調べる', () => {
  const g = valley518()
  for (const [id, item, count] of [
    ['A-h9-30', 'coat', 1],
    ['C-h1-28', 'nail', 4],
    ['E-h2-29', 'rope', 1],
    ['F-h2-29', 'wood', 1],
  ] as const) {
    const p = g.props.find((b) => b.id === id)!
    expect(p.items.find((s) => s.item === item)?.count).toBeGreaterThanOrEqual(count)
  }
})
