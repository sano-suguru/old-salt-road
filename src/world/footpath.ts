import design from '../../data/design.json' with { type: 'json' }
import { pos, type Pos, type Track } from '../game/model'
import { district, districtColumns } from './district'

// 地図は歩いた線を半径24 mでなぞる。記入済みの点を含む古い保存もそのまま読む。
export const reachMetres = 24
const tracks = new WeakMap<Track[], { size: number; cells: Map<number, Track[]> }>()
function index(history: Track[]) {
  let cache = tracks.get(history)
  if (!cache || cache.size > history.length) {
    cache = { size: 0, cells: new Map() }
    tracks.set(history, cache)
  }
  while (cache.size < history.length) {
    const v = history[cache.size++]!
    const id = district(v)
    const group = cache.cells.get(id)
    if (group) group.push(v)
    else cache.cells.set(id, [v])
  }
  return cache.cells
}

// 逆走時に生じた浮動小数点の差（1e-8 m以内）だけを許す。
function onTrack(v: Track, p: Pos) {
  const x = p.x - v.x,
    y = p.y - v.y
  if (!v.end) return x * x + y * y <= 1e-16
  const dx = v.end.x - v.x,
    dy = v.end.y - v.y
  const length = dx * dx + dy * dy
  const t = length ? Math.max(0, Math.min(1, (x * dx + y * dy) / length)) : 0
  return (x - t * dx) ** 2 + (y - t * dy) ** 2 <= 1e-16
}

// pを中心とする半径24 mの円周上の12方向。cの円に入る点だけビットを立てる。
// |p + 24n - c|² ≦ 24² を内積で調べる。中心を含まなければ使わない。
function directions(c: Pos, p: Pos) {
  const x = c.x - p.x,
    y = c.y - p.y
  const d = x * x + y * y
  if (d > reachMetres * reachMetres) return 0
  const r = d / reachMetres
  const u = x * Math.sqrt(3),
    v = y * Math.sqrt(3)
  return (
    (2 * x >= r ? 1 : 0) |
    (u + y >= r ? 2 : 0) |
    (x + v >= r ? 4 : 0) |
    (2 * y >= r ? 8 : 0) |
    (v - x >= r ? 16 : 0) |
    (y - u >= r ? 32 : 0) |
    (-2 * x >= r ? 64 : 0) |
    (-u - y >= r ? 128 : 0) |
    (-x - v >= r ? 256 : 0) |
    (-2 * y >= r ? 512 : 0) |
    (x - v >= r ? 1024 : 0) |
    (u - y >= r ? 2048 : 0)
  )
}

// 両端で隣り合う2方向が同じ円の中なら、間の30度の扇形も移動中ずっとその円の中。
function sectors(c: Pos, a: Pos, b: Pos) {
  const ends = directions(c, a) & directions(c, b)
  return ends & ((ends << 1) | (ends >>> 11))
}

// 古い円が今回の円周を覆う角度を昇順に保つ。隣り合う範囲に隙間があれば残す。
const turn = Math.PI * 2
type Arc = { start: number; end: number }

function addArc(arcs: Arc[], start: number, end: number) {
  let i = 0
  while (i < arcs.length && arcs[i]!.end < start) i++
  const first = arcs[i]
  if (!first || first.start > end) {
    arcs.splice(i, 0, { start, end })
    return false
  }
  first.start = Math.min(first.start, start)
  first.end = Math.max(first.end, end)
  while (i + 1 < arcs.length && arcs[i + 1]!.start <= first.end) {
    first.end = Math.max(first.end, arcs[i + 1]!.end)
    arcs.splice(i + 1, 1)
  }
  return first.start === 0 && first.end === turn
}

// 中心間距離dなら、半径Rの等しい二円は中心方向から左右acos(d / 2R)で交わる。
// 中心が一致すれば全周。一歩の両端で共通する角度だけを使い、途中の扇形も保証する。
function overlap(arcs: Arc[], c: Pos, a: Pos, b: Pos) {
  const ax = c.x - a.x,
    ay = c.y - a.y,
    bx = c.x - b.x,
    by = c.y - b.y
  const da = ax * ax + ay * ay,
    db = bx * bx + by * by
  if (Math.max(da, db) > reachMetres ** 2) return false
  if (!da && !db) return true
  const from = da ? Math.atan2(ay, ax) : Math.atan2(by, bx)
  let to = db ? Math.atan2(by, bx) : from
  if (to - from > Math.PI) to -= turn
  if (from - to > Math.PI) to += turn
  const u = da ? Math.acos(Math.sqrt(da) / (2 * reachMetres)) : Math.PI
  const v = db ? Math.acos(Math.sqrt(db) / (2 * reachMetres)) : Math.PI
  const start = Math.max(from - u, to - v),
    end = Math.min(from + u, to + v)
  if (end <= start) return false
  if (end < 0) return addArc(arcs, start + turn, end + turn)
  if (start < 0) return addArc(arcs, 0, end) || addArc(arcs, start + turn, turn)
  return addArc(arcs, start, end)
}

// 始点から24 mで線を分ける。前後1区画だけ調べれば、逆走時にも同じ線を見つけられる。
function already(history: Track[], a: Pos, b: Pos) {
  const cells = index(history)
  const id = district(a)
  // まず逆走と、各区画の直近8本の30度ごとの重なりを調べる。
  // 境目が扇形の途中にある場合や壁際で少しずつずれた往復は、円弧で確かめる。
  let covered = 0
  for (let pass = 0; pass < 2; pass++) {
    const arcs: Arc[] | undefined = pass ? [] : undefined
    for (let y = -districtColumns; y <= districtColumns; y += districtColumns)
      for (let x = -1; x <= 1; x++) {
        const group = cells.get(id + x + y)
        if (!group) continue
        for (let i = group.length - 1; i >= 0; i--) {
          const v = group[i]!
          if (v.floor !== a.floor) continue
          if (arcs) {
            if (overlap(arcs, v, a, b) || (v.end && overlap(arcs, v.end, a, b))) return true
            continue
          }
          if (onTrack(v, a) && (a === b || onTrack(v, b))) return true
          if (i >= group.length - 8) {
            covered |= sectors(v, a, b)
            if (v.end) covered |= sectors(v.end, a, b)
            if (covered === 0xfff) return true
          }
        }
      }
  }
  return false
}

export function traceStep(history: Track[], b: Pos, a: Pos = b) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  // 階段、再出発、乗降や取っ手の回転では、間の未踏地点を塗らない。
  if (a.floor !== b.floor || dx * dx + dy * dy > 0.15 ** 2) a = b
  const last = history.at(-1)
  if (last?.end && last.floor === a.floor && last.end.x === a.x && last.end.y === a.y) {
    if (a === b) return
    const x = a.x - last.x,
      y = a.y - last.y
    if (
      dx * x + dy * y > 0 &&
      Math.abs(dx * y - dy * x) < 1e-9 &&
      (b.x - last.x) ** 2 + (b.y - last.y) ** 2 <= reachMetres ** 2
    ) {
      last.end.x = b.x
      last.end.y = b.y
      return
    }
  }
  if (already(history, a, b)) return
  if (a === b) history.push(pos(b))
  else history.push({ ...pos(a), end: pos(b) })
}

// 旅の地図の「遠く」。集落に近づいたことがあるときだけ、通った地点に地名を記す。
// 橋や塔の記号は近くの図で独立して扱う。地域境を越えただけでは市街地の位置を明かさない。
export function settlements(history: Track[]) {
  const result: (Pos & { name: string })[] = []
  for (const r of design.regions) {
    const u = r.centerM[0]!,
      v = r.centerM[1]!
    let best = 64 ** 2
    let anchor: Pos | undefined
    for (const t of history) {
      if (t.floor || Math.abs(t.x - u) > 64 + reachMetres || Math.abs(t.y - v) > 64 + reachMetres)
        continue
      const dx = t.end ? t.end.x - t.x : 0,
        dy = t.end ? t.end.y - t.y : 0
      const d = dx * dx + dy * dy
      const f = d ? Math.max(0, Math.min(1, ((u - t.x) * dx + (v - t.y) * dy) / d)) : 0
      const x = t.x + dx * f,
        y = t.y + dy * f
      const gap = (x - u) ** 2 + (y - v) ** 2
      if (gap < best) {
        best = gap
        anchor = { x, y, floor: 0 }
      }
    }
    if (anchor) result.push({ ...anchor, name: r.name })
  }
  return result
}

// 谷は南北2048 m。最も広く開くときは紙面440のうち384に収め、上下に余白を残す。
export const widestScale = 3 / 16
export function overview(history: Track[], p: Pos, floor: number) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  const include = (v: Pos) => {
    if (v.floor !== floor) return
    left = Math.min(left, v.x)
    right = Math.max(right, v.x)
    top = Math.min(top, v.y)
    bottom = Math.max(bottom, v.y)
  }
  for (const v of history) {
    include(v)
    if (v.end) include(v.end)
  }
  include(p)
  if (right < left) return undefined
  const w = right - left,
    h = bottom - top
  const scale = w > 2680 || h > 1536 ? widestScale : w > 1340 || h > 686 ? 0.25 : 0.5
  return { x: (left + right) / 2, y: (top + bottom) / 2, scale }
}
