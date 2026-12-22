import { expect, test } from 'vitest'
import type { Land, Pos, Prop } from '../src/game/model'
import {
  addProp,
  barrier,
  blocked,
  gap,
  intercept,
  move,
  nearby,
  relocate,
  solid,
} from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { savedVillage } from './saveFixture'

// 4 m格子から独立した全件走査。矩形との距離、セルの初出順、境界での包含を照合する。
function scan(g: Land, p: Pos, r: number) {
  const first = (a: number, b: number, size: number) =>
    Math.floor(Math.max(a - r, b - size / 2) / 4)
  const rank = (b: Prop) => first(p.x, b.x, b.w) * 1024 + first(p.y, b.y, b.h)
  return g.props.filter((b) => gap(p, b) <= r).toSorted((a, b) => rank(a) - rank(b))
}

function obstructs(g: Land, p: Pos, r: number) {
  if (p.x < r || p.x > 3072 - r || p.y < r || p.y > 2048 - r) return true
  const tile = p.floor === 0 ? water(p.x, p.y, g.template) : undefined
  if (tile === 'river' || tile === 'canal') return true
  // この試験に置く部材の中で袋、壊れた壁、開いた戸だけは通れる。
  return g.props.some(
    (b) => b.hp > 0 && b.kind !== 'bag' && !(b.kind === 'door' && b.open) && gap(p, b) < r,
  )
}

function floorPlan() {
  const g = savedVillage()
  const base = g.props[0]!
  const parts = ['post', 'door', 'wall', 'bag', 'window', 'crate'] as const
  g.props = Array.from({ length: 48 }, (_, i) => ({
    ...base,
    id: 'part-' + i,
    kind: parts[i % parts.length]!,
    x: 500 + ((i * 23) % 32) / 2,
    y: 1499 + ((i * 13) % 24) / 2,
    floor: i % 4 === 0 ? -1 : 0,
    w: i % 5 === 0 ? 10 : 0.3,
    h: i % 7 === 0 ? 9 : 1.5,
    hp: i % 9 === 0 ? 0 : 40,
    open: i % 5 === 1,
  }))
  return g
}

test('階とセル境界をまたぐ検索は全件走査と同じ対象を同じ順で一度ずつ返す', () => {
  const g = floorPlan()
  const radii = [0, 0.3, 0.5, 0.6, 0.8, 0.9, 1.5, 4, 16]
  const points = Array.from({ length: 250 }, (_, i) =>
    at(500 + ((i * 17) % 128) / 8, 1499 + ((i * 7) % 96) / 8, i % 3 === 0 ? -1 : 0),
  )
  for (const p of points) {
    for (const r of radii) {
      expect(nearby(g, p, r).map((b) => b.id)).toEqual(scan(g, p, r).map((b) => b.id))
      expect(blocked(g, p, r)).toBe(obstructs(g, p, r))
    }
  }
})

test('辺と角にちょうど触れた瞬間は操作でき、通行を妨げない', () => {
  const g = savedVillage()
  const box = g.props[0]!
  for (const [dx, dy] of [
    [0, 0],
    [0.3, 0],
    [0, 0.6],
    [0.3, 0.4],
    [0.25, 0.25],
    [3, 4],
  ] as const) {
    const p = at(box.x + 0.5 + dx, box.y + 0.5 + dy)
    const limit = gap(p, box)
    for (const r of [limit * (1 - Number.EPSILON), limit, limit * (1 + Number.EPSILON)]) {
      expect(blocked(g, p, r)).toBe(limit < r)
      expect(nearby(g, p, r).includes(box)).toBe(limit <= r)
    }
  }
})

test('戸の開閉、破損、再配置による通行の変化は同じ格子内でも即時に反映する', () => {
  const g = savedVillage(),
    door = g.props[0]!
  door.kind = 'door'
  const start = at(door.x, door.y)
  expect(blocked(g, start)).toBe(true)
  door.open = true
  expect(blocked(g, start)).toBe(false)
  door.open = false
  door.hp = 0
  expect(blocked(g, start)).toBe(false)
  door.hp = 40
  relocate(g, door, at(508, 1509, -1))
  expect(blocked(g, start)).toBe(false)
  expect(blocked(g, door)).toBe(true)
})

test('低速移動と突進の停止位置は0.15 mずつ軸ごとに調べた位置と一致する', () => {
  const g = floorPlan()
  const p = at(510, 1510),
    ref = { ...p }
  for (let i = 0; i < 250; i++) {
    const dx = Math.sin(i * 0.07) * (i % 9 === 0 ? 0.41 : 0.04),
      dy = Math.cos(i * 0.03) * 0.08
    const n = Math.ceil(Math.hypot(dx, dy) / 0.15)
    for (let j = 0; j < n; j++) {
      if (!obstructs(g, at(ref.x + dx / n, ref.y), 0.3)) ref.x += dx / n
      if (!obstructs(g, at(ref.x, ref.y + dy / n), 0.3)) ref.y += dy / n
    }
    move(g, p, dx, dy)
    expect(p).toEqual(ref)
  }
})

test('動いた荷台の後に物を置いても、全域を再登録した場合と遮蔽の優先順が一致する', () => {
  const g = savedVillage()
  const first = g.props[0]!
  const second = { ...first, id: 'another' }
  const center = at(first.x, first.y)
  expect(nearby(g, center, 1)).toEqual([first])
  addProp(g, second)
  expect(nearby(g, center, 1)).toEqual([first, second])
  relocate(g, first, at(first.x + 0.2, first.y))
  expect(nearby(g, center, 1)).toEqual([second, first])
  const third = { ...second, id: 'new' }
  addProp(g, third)
  expect(nearby(g, center, 1)).toEqual([first, second, third])
  expect(barrier(g, center, at(center.x + 1, center.y))).toBe(first)
})

test('同じ地物を共有する地図は移動を共有し、同数の別配列へ替えれば古い位置を忘れる', () => {
  const g = savedVillage(),
    other = { ...g }
  const b = g.props[0]!,
    before = at(b.x, b.y),
    after = at(b.x + 16, b.y + 9)
  expect(nearby(g, before, 0)).toContain(b)
  relocate(other, b, after)
  expect(nearby(g, before, 0)).not.toContain(b)
  expect(nearby(g, after, 0)).toContain(b)
  g.props = g.props.map((p) => (p === b ? { ...p, ...before } : p))
  expect(nearby(g, after, 0)).not.toContain(b)
  expect(nearby(g, before, 0)).toContain(g.props[0])
  expect(nearby(other, after, 0)).toContain(b)
})

test('21B　線分を遮る最初の部材と同距離の順序が円内の全候補を調べた時と一致する', () => {
  const g = floorPlan()
  const low = g.props[5]!
  Object.assign(low, { kind: 'stone', name: '支柱の隙間', stage: 45 })
  for (let i = 0; i < 250; i++) {
    const a = at(500 + ((i * 17) % 128) / 8, 1499 + ((i * 7) % 96) / 8, i % 3 === 0 ? -1 : 0)
    const b =
      i % 13 === 0 ? a : at(i % 2 ? a.x : 500 + (i % 16), i % 5 ? 1500 + (i % 11) : a.y, a.floor)
    const r = Math.hypot(b.x - a.x, b.y - a.y) / 2 + 0.00001
    const ordered = scan(g, at((a.x + b.x) / 2, (a.y + b.y) / 2, a.floor), r)
    for (const mode of ['walk', 'shot', 'sight'] as const) {
      const crawl = i % 2 === 0
      let t = Infinity,
        first: Prop | undefined
      for (const p of ordered) {
        const contact = intercept(a, b, p)
        if (contact < t && solid(p, mode, crawl)) {
          t = contact
          first = p
        }
      }
      expect(barrier(g, a, b, mode, crawl)).toBe(first)
    }
  }
})
