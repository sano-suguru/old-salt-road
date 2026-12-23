import { expect, test } from 'vitest'
import type { Land, Pos, Prop } from '../src/game/model'
import { readings, solid, wing } from '../src/world/depths'
import { generate } from '../src/world/land'
import { blocked, invalidate } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './sharedValley'
import * as stroll from './stroll'

const areas = ['A', 'B', 'C', 'D', 'E', 'F']
const part = (g: Land, id: string) => g.props.find((b) => b.id === id)!
const key = (p: Pos) => p.x + ',' + p.y
// 0.5 m格子で歩いて着ける範囲。開けられる戸は開けておく。
function walkable(g: Land, from: Pos) {
  const seen = new Set<string>()
  const queue = [at(Math.round(from.x * 2) / 2, Math.round(from.y * 2) / 2, -1)]
  for (const p of queue)
    for (const [dx, dy] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ] as const) {
      const q = at(p.x + dx, p.y + dy, -1)
      if (seen.has(key(q)) || blocked(g, q, 0.34)) continue
      seen.add(key(q))
      queue.push(q)
    }
  return (b: Pos, r = 1.45) => queue.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < r)
}
function prepared() {
  const g = valley518()
  for (const b of g.props) if (b.floor && b.kind === 'door' && !b.barred) b.open = true
  invalidate(g)
  return g
}
const entrance = (g: Land, area: string) =>
  area === 'D' ? part(g, 'D-tower-return') : part(g, area + '-cellar-5')

test('六か所とも、入口から鍵の箱と全ての痕跡へ着ける。施錠した部屋だけは鍵が要る', () => {
  const g = prepared()
  // 施療院へは予備庫の先の横木のある戸から入る。
  part(g, 'D-store').open = true
  for (const area of areas) {
    const inner = area === 'D' ? part(g, 'under-D-heart') : entrance(g, area)
    const start = area === 'D' ? at(inner.x, inner.y + 3, -1) : inner
    const near = walkable(g, start)
    const lock = part(g, `under-${area}-doorL0`),
      chest = part(g, `under-${area}-k0`),
      hoard = part(g, `under-${area}-s0`)
    expect(near(chest), area + ' 鍵').toBe(true)
    expect(near(part(g, `under-${area}-heart`), 4), area + ' 設備').toBe(true)
    for (const id of Object.keys(readings).filter((name) => name.startsWith(`under-${area}-`)))
      expect(near(part(g, id)), id).toBe(true)
    expect(near(hoard), area + ' 施錠').toBe(false)
    expect(lock.barred).toBe(true)
    expect(chest.items.map((s) => s.id)).toEqual([lock.keyId])
    lock.open = true
    invalidate(g)
    expect(walkable(g, start)(hoard), area + ' 解錠').toBe(true)
    expect(hoard.items.length).toBeGreaterThan(1)
  }
})

test('入口側から出口へは奥を回らないと着けず、仕切りの横木を外すと短く戻れる', () => {
  const g = prepared()
  for (const area of areas.filter((name) => name !== 'D')) {
    const from = entrance(g, area),
      to = part(g, area + '-cellar-7'),
      gate = g.props.find((b) => b.id.startsWith(area + '-cellar-') && b.kind === 'door')!
    expect(gate.barred, area).toBe(true)
    const length = () => steps(g, from, to)
    const around = length()
    gate.open = true
    invalidate(g)
    const direct = length()
    expect(around, area).toBeGreaterThan(direct * 2)
  }
})
function steps(g: Land, from: Pos, to: Pos) {
  const first = at(Math.round(from.x * 2) / 2, Math.round(from.y * 2) / 2, -1)
  const cost = new Map([[key(first), 0]])
  const queue = [first]
  for (const p of queue) {
    if (Math.hypot(p.x - to.x, p.y - to.y) < 1.2) return cost.get(key(p))! / 2
    for (const [dx, dy] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ] as const) {
      const q = at(p.x + dx, p.y + dy, -1)
      if (cost.has(key(q)) || blocked(g, q, 0.34)) continue
      cost.set(key(q), cost.get(key(p))! + 1)
      queue.push(q)
    }
  }
  return Infinity
}

test('教会から施療院へは病室側を回り、炉の裏戸の横木を外すと短く戻れる', () => {
  const g = prepared()
  const door = part(g, 'under-D-doorW0'),
    bar = part(g, 'under-D-bar'),
    stair = part(g, 'D-tower-return')
  expect(door.barred).toBe(true)
  expect(bar.to).toMatchObject({ x: door.x, y: door.y, floor: -1 })
  // 横木は炉の側にあり、裏戸の外からは手が届かない。
  expect(bar.x).toBeGreaterThan(door.x + 1)
  const around = steps(g, stair, bar)
  door.open = true
  invalidate(g)
  const direct = steps(g, stair, bar)
  expect(around).toBeLessThan(Infinity)
  expect(around).toBeGreaterThan(direct * 1.5)
})

test('歩ける升は岩盤で閉じていて、広間へ続く口のほかに外へ抜けられない', () => {
  const g = valley518()
  for (const area of areas) {
    const { x, y, rows } = wing(area)
    const width = rows[0]!.length
    expect(rows.every((row) => row.length === width)).toBe(true)
    let mouths = 0
    for (const j of rows.keys())
      for (let i = 0; i < width; i++) {
        if (solid(rows, i, j)) continue
        const edge = i === 0 || j === 0 || i === width - 1 || j === rows.length - 1
        if (edge) mouths++
        for (const [u, v] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const inner = rows[j + v]?.[i + u]
          if (inner !== '#') continue
          expect(
            blocked(g, at(x + i + u + 0.5, y + j + v + 0.5, -1), 0.05),
            [area, i + u, j + v].join(),
          ).toBe(true)
        }
      }
    // 広間へ下りる二本の通路、または施療院の裏戸と教会裏への近道。
    expect(mouths, area).toBe(4)
  }
})

const goods = (g: Land) =>
  g.props
    .filter((b) => b.id.startsWith('under-'))
    .map((b: Prop) => [b.id, b.x, b.y, b.open, b.items.map((s) => s.item).join()])

test('鍵と奥の品は同じ種から同じ場所に置かれ、別の種でも進める道は変わらない', () => {
  expect(goods(generate(77))).toEqual(goods(generate(77)))
  const other = generate(78)
  expect(goods(other)).not.toEqual(goods(generate(77)))
  expect(goods(other).map((row) => row.slice(0, 3))).toEqual(
    goods(generate(77)).map((row) => row.slice(0, 3)),
  )
})

test('地下と地上の札、痕跡、書き置きは、どれも手の届く所に立てる', () => {
  for (const seed of [518, 7, 42]) {
    const g = generate(seed)
    const stuck = g.props.filter((b) => b.kind === 'sign' && !stroll.around(g, b, 0.9).length)
    expect(stuck.map((b) => b.id)).toEqual([])
  }
})
