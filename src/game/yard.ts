import type { Game, Pos, Prop } from './model'
import { waterways } from '../world/terrain'
import { mapVersion } from '../world/district'
import { nearby, propRevision, solid } from '../world/space'

type Bounds = { left: number; right: number; top: number; bottom: number }
const yards = new WeakMap<Game, { parts: number; state: number; areas: Bounds[] }>()
const covers = (b: Bounds, p: Pos) =>
  b.left <= p.x && p.x <= b.right && b.top <= p.y && p.y <= b.bottom
export const passableDoor = (b: Prop) => b.kind === 'door' && !b.barred && !b.keyId

// 幅60cmの人を挟めない障害物の連なりを拾う。床は壁を探す目印にだけ使い、
// 柱の間・土の中庭・開けられる戸の通行自体は通常の歩行格子で確かめる。
function ranges(g: Game, placed?: Prop, removed?: Prop) {
  const state = mapVersion(g),
    parts = propRevision(g)
  if (!placed) {
    const saved = yards.get(g)
    if (saved && saved.parts === parts && saved.state === state) return saved.areas
  }
  const areas: Bounds[] = [],
    seen = new Set<Prop>()
  const wall = (b: Prop) => b !== removed && !seen.has(b) && solid(b, 'walk') && !passableDoor(b)
  function measure(first: Prop) {
    if (!wall(first)) return
    const stack = [first]
    seen.add(first)
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity
    while (stack.length) {
      const a = stack.pop()!
      left = Math.min(left, a.x - a.w / 2)
      right = Math.max(right, a.x + a.w / 2)
      top = Math.min(top, a.y - a.h / 2)
      bottom = Math.max(bottom, a.y + a.h / 2)
      for (const b of nearby(g, a, Math.hypot(a.w, a.h) / 2 + 0.6)) {
        if (!wall(b)) continue
        const dx = Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2)
        const dy = Math.max(0, Math.abs(a.y - b.y) - (a.h + b.h) / 2)
        if (Math.hypot(dx, dy) > 0.6) continue
        seen.add(b)
        stack.push(b)
      }
    }
    if (Math.max(right - left, bottom - top) < 16) return
    // 川が曲がると、両端の壁を結ぶ線より外側に歩ける岸が残る。
    // 流れを横切る方向にだけ調査範囲を広げる。橋や浅瀬も実際の歩行判定で調べる。
    for (const { west, east, north, south } of waterways) {
      if (west > right + 0.3 || east < left - 0.3 || north > bottom + 0.3 || south < top - 0.3)
        continue
      if (east - west < south - north) {
        left = Math.min(left, west)
        right = Math.max(right, east)
      } else {
        top = Math.min(top, north)
        bottom = Math.max(bottom, south)
      }
    }
    areas.push({ left, right, top, bottom })
  }
  // 設置・移設で新たに閉じるのは仮置きの一部材に接する囲いだけ。
  // 寝具と復活の検査には既存の囲いを使い、地図や部材が変わるまで再利用する。
  if (placed) measure(placed)
  else {
    for (const b of g.props)
      if (!b.floor && b.kind === 'floor' && b.hp)
        for (const other of nearby(g, b, Math.SQRT1_2)) measure(other)
    yards.set(g, { parts, state, areas })
  }
  return areas
}
export function withinYard(g: Game, from: Pos, placed?: Prop, removed?: Prop) {
  const bounds = placed?.floor === 0 ? ranges(g, placed, removed) : ranges(g)
  const areas = bounds.filter((b) => covers(b, from))
  if (!areas.length) return undefined
  let extent = 0
  for (const b of areas)
    extent = Math.max(extent, b.right - from.x, from.x - b.left, b.bottom - from.y, from.y - b.top)
  return { extent, contains: (p: Pos) => areas.some((b) => covers(b, p)) }
}
