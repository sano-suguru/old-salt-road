import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import type { Land } from '../src/game/model'
import { bluffs } from '../src/world/bluffs'
import { intercept, nearby } from '../src/world/space'
import { at } from '../src/world/terrain'
import { parish } from './parish'

const empty = (): Land => ({ spawn: at(512, 1510), roads: [], actors: [], props: [], houses: [] })

test('13　尾根の外から横切る道、余白ぎりぎりの人と地物を全件照合した時と同じ順で崖を置く', () => {
  const blank = empty()
  bluffs(blank)
  const g = empty()
  for (const [i, rock] of blank.props.entries()) {
    if (i % 41 === 0) {
      // 両端のどちらも尾根の外。道の余白にちょうど触れる線分も除く。
      const y = rock.y + rock.h / 2 + 3.5
      g.roads.push({ cart: false, points: [at(0, y), at(3071, y)] })
    }
    if (i % 31 === 1) {
      const home = at(rock.x + rock.w / 2 + 1.99, rock.y, i % 2 ? 0 : -1)
      g.actors.push({ ...home, home, hp: 1, id: 'a' + i, name: '兎', angle: 0, items: [] })
    }
    if (i % 29 === 2)
      g.props.push({ ...rock, id: 'p' + i, kind: 'tree', x: rock.x + rock.w / 2 + 1, w: 1 })
  }
  g.roads.push({ cart: true, points: [at(512, 0), at(512, 2047), at(2600, 200)] })
  const expected = blank.props.filter((b) => {
    const lane = { ...b, w: b.w + 7, h: b.h + 7 }
    if (
      g.roads.some((r) =>
        r.points.some((p, j) => j > 0 && intercept(r.points[j - 1]!, p, lane) <= 1),
      )
    )
      return false
    if (
      g.actors.some(
        (a) => !a.floor && Math.abs(a.x - b.x) < b.w / 2 + 2 && Math.abs(a.y - b.y) < b.h / 2 + 2,
      )
    )
      return false
    return !nearby(g, b, Math.hypot(b.w, b.h) / 2 + 2).some(
      (p) => Math.abs(p.x - b.x) < (p.w + b.w) / 2 + 1 && Math.abs(p.y - b.y) < (p.h + b.h) / 2 + 1,
    )
  })
  expect(expected.length).toBeGreaterThan(0)
  expect(expected.length).toBeLessThan(blank.props.length)
  const before = g.props.length
  bluffs(g)
  expect(g.props.slice(before)).toEqual(expected)
})

test('16　直前の地図で通れた経路を持ち越さず、計測に失敗しても戸を戻す', () => {
  const g = empty()
  g.template = 0
  const door = {
    ...at(515, 1510),
    kind: 'door' as const,
    id: 'door',
    house: 'D-h0',
    name: '板戸',
    hp: 1,
    w: 0.2,
    h: 2,
    items: [],
    open: false,
  }
  g.props.push(door, {
    ...at(520, 1510),
    kind: 'shelf',
    id: 'shelf',
    house: 'D-h0',
    name: '棚',
    hp: 1,
    w: 1,
    h: 1,
    items: [stack('spare', 'bandage')],
  })
  const routes = parish()
  routes.collect(g, [], 0, new Set())
  expect(door.open).toBe(false)
  expect(routes.report()[0]?.包帯までの中央値と90百分位).toEqual([6, 6])
  // 同じ地点へ向かう別の地図では、出発点を囲む一歩目を全て塞ぐ。
  const other = structuredClone(g)
  other.props.push({
    ...g.spawn,
    kind: 'stone',
    id: 'wall',
    name: '石壁',
    hp: 1,
    w: 1,
    h: 1,
    items: [],
  })
  expect(() => routes.collect(other, [], 0, new Set())).toThrow('村の収納か渡河点に届かない')
  expect(other.props[0]?.open).toBe(false)
  expect(() => routes.collect(g, [], 0, new Set())).not.toThrow()
})
