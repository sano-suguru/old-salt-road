import type { Land, Pos, Prop } from '../game/model'
import { water } from './terrain'

// 地上と地下の4 m格子。広い部材も接する全セルに入れる。
const grid = new WeakMap<Land, { size: number; cells: Map<number, Prop[]> }>()
const key = (x: number, y: number, f: number) => x + 1024 * y + 1048576 * f
function index(g: Land) {
  const previous = grid.get(g)
  if (previous && previous.size === g.props.length) return previous.cells
  const cells = new Map<number, Prop[]>()
  for (const p of g.props) {
    for (let x = Math.floor((p.x - p.w / 2) / 4); x <= (p.x + p.w / 2) / 4; x++)
      for (let y = Math.floor((p.y - p.h / 2) / 4); y <= (p.y + p.h / 2) / 4; y++) {
        const k = key(x, y, p.floor),
          bucket = cells.get(k)
        if (bucket) bucket.push(p)
        else cells.set(k, [p])
      }
  }
  grid.set(g, { size: g.props.length, cells })
  return cells
}
export function invalidate(g: Land) {
  grid.delete(g)
}
export function addProp(g: Land, p: Prop) {
  g.props.push(p)
}
export function gap(a: Pos, b: Prop) {
  return a.floor === b.floor
    ? Math.hypot(
        Math.max(0, Math.abs(a.x - b.x) - b.w / 2),
        Math.max(0, Math.abs(a.y - b.y) - b.h / 2),
      )
    : Infinity
}
export function nearby(g: Land, p: Pos, r: number) {
  const cells = index(g),
    out: Prop[] = []
  for (let x = Math.floor((p.x - r) / 4); x <= (p.x + r) / 4; x++)
    for (let y = Math.floor((p.y - r) / 4); y <= (p.y + r) / 4; y++) {
      const bucket = cells.get(key(x, y, p.floor))
      if (bucket)
        for (const b of bucket) {
          if (
            Math.floor(Math.max(p.x - r, b.x - b.w / 2) / 4) !== x ||
            Math.floor(Math.max(p.y - r, b.y - b.h / 2) / 4) !== y
          )
            continue
          if (gap(p, b) <= r) out.push(b)
        }
    }
  return out
}
export function inside(g: Land, p: Pos) {
  return g.houses.find(
    (b) => b.floor === p.floor && Math.abs(b.x - p.x) < b.w / 2 && Math.abs(b.y - p.y) < b.h / 2,
  )
}
type Mode = 'sight' | 'shot' | 'walk'
function solid(b: Prop, mode: Mode) {
  if (b.hp <= 0) return false
  switch (b.kind) {
    case 'door':
      return !b.open
    case 'window':
      return mode === 'walk' || !!b.barred
    case 'wall':
    case 'stone':
    case 'post':
    case 'tree':
    case 'apple':
      return true
    case 'shelf':
    case 'crate':
    case 'well':
    case 'grave':
    case 'loom':
    case 'hearth':
      return mode === 'walk'
    default:
      return false
  }
}
export function blocked(g: Land, p: Pos, radius = 0.3) {
  if (p.x < radius || p.y < radius || p.x > 3072 - radius || p.y > 2048 - radius) return true
  if (p.floor === 0) {
    const tile = water(p.x, p.y, g.template)
    if (tile === 'river' || tile === 'canal') return true
  }
  return nearby(g, p, radius).some((b) => solid(b, 'walk') && gap(p, b) < radius)
}
export function move(g: Land, p: Pos, dx: number, dy: number, radius = 0.3) {
  const n = Math.ceil(Math.hypot(dx, dy) / 0.15)
  for (let i = 0; i < n; i++) {
    if (dx && !blocked(g, { x: p.x + dx / n, y: p.y, floor: p.floor }, radius)) p.x += dx / n
    if (dy && !blocked(g, { x: p.x, y: p.y + dy / n, floor: p.floor }, radius)) p.y += dy / n
  }
}
// 線分の各軸が矩形内にある区間を重ね、入口が一番近い遮蔽物を選ぶ。
export function intercept(a: Pos, b: Pos, p: Prop) {
  let enter = 0,
    exit = 1
  for (const axis of ['x', 'y'] as const) {
    const half = (axis === 'x' ? p.w : p.h) / 2,
      d = b[axis] - a[axis],
      c = p[axis] - a[axis]
    if (!d) {
      if (Math.abs(c) > half) return Infinity
      continue
    }
    const near = (c - half) / d,
      far = (c + half) / d
    enter = Math.max(enter, Math.min(near, far))
    exit = Math.min(exit, Math.max(near, far))
    if (enter > exit) return Infinity
  }
  return enter
}
export function barrier(g: Land, a: Pos, b: Pos, mode: Mode = 'walk') {
  if (a.floor !== b.floor) return undefined
  let first: Prop | undefined,
    t = Infinity
  for (const p of nearby(
    g,
    { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, floor: a.floor },
    Math.hypot(b.x - a.x, b.y - a.y) / 2 + 0.00001,
  )) {
    if (!solid(p, mode)) continue
    const contact = intercept(a, b, p)
    if (contact < t) {
      t = contact
      first = p
    }
  }
  return first
}

// 動く荷台だけを入れ替え、静止した家の登録には触らない。
export function relocate(g: Land, b: Prop, to: Pos) {
  const cells = index(g)
  function visit(fn: (k: number) => void) {
    for (let x = Math.floor((b.x - b.w / 2) / 4); x <= (b.x + b.w / 2) / 4; x++)
      for (let y = Math.floor((b.y - b.h / 2) / 4); y <= (b.y + b.h / 2) / 4; y++)
        fn(key(x, y, b.floor))
  }
  visit((k) => {
    const bucket = cells.get(k)
    if (!bucket) return
    const i = bucket.indexOf(b)
    if (i >= 0) bucket.splice(i, 1)
    if (!bucket.length) cells.delete(k)
  })
  b.x = to.x
  b.y = to.y
  b.floor = to.floor
  visit((k) => {
    const bucket = cells.get(k)
    if (bucket) bucket.push(b)
    else cells.set(k, [b])
  })
}
