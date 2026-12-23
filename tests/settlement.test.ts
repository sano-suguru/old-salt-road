import { expect, test } from 'vitest'
import { type Land, distance } from '../src/game/model'
import {
  frontWidth,
  depthOf,
  fromLot,
  lotPoint,
  sideways,
  streetPoint,
} from '../src/world/frontage'
import { generate } from '../src/world/land'
import { line } from '../src/world/line'
import { monument, tallness } from '../src/world/monuments'
import { plotAt } from '../src/world/ruins'
import { blocked } from '../src/world/space'
import { water } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

const worlds = [518, 3, 41].map((seed) => (seed === 518 ? valley518() : generate(seed)))
const plan = (g: Land) => g.houses.map((h) => [h.id, h.x, h.y, h.face, h.w, h.h, h.history])
const area = (g: Land, id: string) => g.houses.filter((h) => h.id.startsWith(id + '-'))

test('家の座標と街路の座標は同じ対応で行き来する', () => {
  for (const face of [0, 1, 2, 3] as const) {
    const h = { x: 10, y: 20, w: 9, h: 7, face, reach: 8 }
    const p = lotPoint(h, 2, 5)
    expect(fromLot(h, p)).toEqual({ across: 2, depth: 5 })
    expect(frontWidth(h)).toBe(sideways(h) ? 7 : 9)
    expect(depthOf(h)).toBe(sideways(h) ? 9 : 7)
    expect(distance({ ...h, floor: 0 }, streetPoint(h))).toBe(8)
  }
})

test('地上144棟を通りに沿って並べ、格子に揃えない。戸口は通りへ続く', () => {
  for (const g of worlds) {
    expect(g.houses.filter((h) => !h.floor)).toHaveLength(144)
    const ways = g.roads.map((r) => line(r.points))
    for (const id of 'ABCDEF') {
      const homes = area(g, id)
      // 同じ行や列に並ぶ家が、集落の多くを占めない。
      const rows = new Map<number, number>()
      for (const h of homes) rows.set(h.y, (rows.get(h.y) ?? 0) + 1)
      expect(Math.max(...rows.values()) / homes.length, id).toBeLessThan(0.4)
      expect(new Set(homes.map((h) => h.face ?? 1)).size, id).toBeGreaterThan(1)
      for (const h of homes) {
        // 猟師宅と水辺の家は通りから離して建て、細い道でつなぐ。
        const far = ['A-h2', 'D-h3', 'D-h4', 'E-h2', 'F-h1', 'F-h2', 'F-h3', 'F-h4'].includes(h.id)
        const p = streetPoint(h)
        expect(
          ways.some((way) => way.near(p, far ? 14 : 1.5)),
          h.id,
        ).toBe(true)
      }
      for (const [i, a] of homes.entries())
        for (const b of homes.slice(i + 1))
          expect(
            Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2,
            a.id + ' ' + b.id,
          ).toBe(true)
    }
  }
})

test('同じ種の地割りと廃墟は変わらず、種が違えば家並みも変わる', () => {
  expect(plan(generate(3))).toEqual(plan(worlds[1]!))
  expect(generate(3).plots).toEqual(worlds[1]!.plots)
  const moved = worlds[1]!.houses.filter((h, i) => {
    const other = worlds[2]!.houses[i]!
    return h.x !== other.x || h.y !== other.y
  })
  expect(moved.length).toBeGreaterThan(60)
})

test('家にならなかった宅地には焼け跡、倒壊、畑、囲いなどの跡が残る', () => {
  const uses = new Set<string>()
  for (const g of worlds) {
    expect(g.plots!.length).toBeGreaterThan(12)
    for (const plot of g.plots!) {
      uses.add(plot.use)
      expect(plotAt(g, plot)?.use).toBeDefined()
      for (const h of g.houses)
        if (!h.floor && !['nave', 'keep', 'square', 'bridge'].includes(plot.use))
          expect(
            Math.abs(h.x - plot.x) >= (h.w + plot.w) / 2 ||
              Math.abs(h.y - plot.y) >= (h.h + plot.h) / 2,
            h.id + ' ' + plot.use,
          ).toBe(true)
    }
    const { x, y } = g.plots![0]!
    expect(plotAt(g, { x, y, floor: -1 })).toBeUndefined()
  }
  for (const use of [
    'burnt',
    'collapsed',
    'field',
    'pen',
    'timber',
    'midden',
    'sunk',
    'nave',
    'keep',
  ])
    expect(uses, use).toContain(use)
})

test('城塞と大聖堂は標準の表示範囲に収まらず、門と戸口から中へ入れる', () => {
  for (const g of worlds) {
    const walls = g.props.filter(monument)
    const nave = g.plots!.find((p) => p.use === 'nave')!,
      keep = g.plots!.find((p) => p.use === 'keep')!
    const extent = (names: string[]) => {
      const list = walls.filter((b) => names.includes(b.name))
      const xs = list.flatMap((b) => [b.x - b.w / 2, b.x + b.w / 2])
      return { width: Math.max(...xs) - Math.min(...xs), top: Math.max(...list.map(tallness)) }
    }
    const church = extent(['聖堂の壁', '鐘塔の壁']),
      fort = extent(['城塞の壁', '主塔の壁'])
    // 屋外の表示範囲は横27 m。
    expect(church.width).toBeGreaterThan(27)
    expect(church.top).toBeGreaterThan(12)
    expect(fort.width).toBeGreaterThan(100)
    expect(fort.top).toBeGreaterThan(10)
    // 大聖堂は西の正面、主塔は内郭を向いた戸口。
    for (let x = nave.x - 27; x < nave.x + 11; x += 0.5)
      expect(blocked(g, { x, y: nave.y, floor: 0 }, 0.4), 'x ' + x).toBe(false)
    for (let y = keep.y + 13; y > keep.y + 4; y -= 0.5)
      expect(blocked(g, { x: keep.x, y, floor: 0 }, 0.4), 'y ' + y).toBe(false)
  }
})

test('街道の目印と音を立てる物は、道と川を塞がない', () => {
  for (const g of worlds) {
    const marks = g.props.filter((b) => b.id.startsWith('mark-'))
    expect(marks.length).toBeGreaterThan(300)
    expect(new Set(marks.map((b) => b.name)).size).toBeGreaterThan(14)
    const roads = g.roads.map((r) => ({ way: line(r.points), half: r.cart ? 1.4 : 0.8 }))
    for (const b of marks) {
      expect(water(b.x, b.y, g.template), b.id).toBeUndefined()
      for (const { way, half } of roads)
        expect(way.near(b, half + Math.min(b.w, b.h) / 2), b.id).toBe(false)
    }
  }
})
