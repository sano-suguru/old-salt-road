import { terrainVersion } from '../world/version'
import { altitude, rise as climb, scarp } from '../world/elevation'
import { monument } from '../world/monuments'
import { covered } from '../world/rain'
import { lintel } from './pins'
import { elevation, postHeight, roofSections, wallTop } from './roofline'
import { blocked, gap, intercept, isChannel, nearby, waistHigh } from '../world/space'
import { distance, pos, type Land, type Pos, type Prop } from './model'

// 表示上カットした屋根も遮蔽判定に使う。既存の屋根と増築した屋根を分けて扱う。
export { covered }
export function openGround(g: Land, p: Pos, radius: number) {
  return !blocked(g, p, radius) && !covered(g, p)
}

// 空中で倒れた個体や折れた柱から落ちる個体を、壁の中や水面へ置かない。
export function touchdown(g: Land, p: Pos) {
  if (openGround(g, p, 0.3)) return pos(p)
  for (let k = 1; k <= 32; k++)
    for (let n = 0; n < 16; n++) {
      const angle = (n * Math.PI) / 8
      const q = {
        x: p.x + k * 0.5 * Math.cos(angle),
        y: p.y + k * 0.5 * Math.sin(angle),
        floor: p.floor,
      }
      if (openGround(g, q, 0.3)) return q
    }
  return pos(p)
}

// 半径付きの線分と点の最初の接触時刻。既に接しているときは0。
export function contact(from: Pos, to: Pos, p: Pos, r: number) {
  if (p.floor !== from.floor) return Infinity
  const dx = to.x - from.x,
    dy = to.y - from.y,
    x = from.x - p.x,
    y = from.y - p.y
  const c = x * x + y * y - r * r
  if (c <= 0) return 0
  const a = dx * dx + dy * dy,
    b = x * dx + y * dy,
    d = b * b - a * c
  if (!a || b >= 0 || d < 0) return Infinity
  const t = (-b - Math.sqrt(d)) / a
  return t <= 1 ? t : Infinity
}
export function between(from: Pos, to: Pos, t: number) {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, floor: from.floor }
}
// 平面で部材を半径だけ広げる。四隅は円弧なので、角をかすめるだけでは止めない。
export function entry(from: Pos, to: Pos, b: Prop, r: number) {
  if (gap(from, b) <= r) return 0
  let time = Math.min(
    intercept(from, to, { ...b, w: b.w + 2 * r }),
    intercept(from, to, { ...b, h: b.h + 2 * r }),
  )
  for (const x of [b.x - b.w / 2, b.x + b.w / 2])
    for (const y of [b.y - b.h / 2, b.y + b.h / 2])
      time = Math.min(time, contact(from, to, { x, y, floor: b.floor }, r))
  return time
}

const tops: Partial<Record<Prop['kind'], number>> = {
  wall: wallTop,
  window: wallTop,
  door: wallTop,
  tree: 5,
  apple: 4,
  // 飛行経路の余裕。射線は各柱の実寸で調べる。
  post: 3.25,
  stone: 2.6,
}
function top(b: Prop) {
  return scarp(b) || monument(b) ? b.stage! / 100 : tops[b.kind]
}
// 降下区間のうち、胴の下端が部材の頂部を下回った部分だけを検査。
// 巡航の高さなら北塔の壁の上を通過できる。
export function obstruction(g: Land, from: Pos, to: Pos, z0: number, z1: number, r: number) {
  let first = Infinity
  for (const b of nearby(g, between(from, to, 0.5), distance(from, to) / 2 + r)) {
    const h = b.kind === 'roof' ? elevation(b) : top(b)
    if (!h || !b.hp || z1 > h || (b.kind === 'door' && b.open)) continue
    const start = z0 <= h ? 0 : (z0 - h) / (z0 - z1)
    const t = entry(between(from, to, start), to, b, r)
    if (t <= 1) first = Math.min(first, start + (1 - start) * t)
  }
  return Math.min(first, attic(g, from, to, z0, z1, r))
}

// 屋根裏を底面と二つの斜面で閉じ、線分のパラメータ区間を順に絞る。
// 軒からの張り出しは雨や描画と共通。塔・門楼と二階のある家は2.44mから上が塞がる。
function attic(g: Land, from: Pos, to: Pos, z0: number, z1: number, r: number) {
  // 高い土台から軒下を狙うときも、屋根の高さをその家の床から測る。
  const max = Math.max(z0, z1)
  if (
    from.floor ||
    (max < 2.44 &&
      ((g.generatorVersion ?? 0) < terrainVersion || max + distance(from, to) * 0.46 < 2.44))
  )
    return Infinity
  let first = Infinity
  const mid = between(from, to, 0.5)
  const rx = Math.abs(from.x - to.x) / 2 + r + 1,
    ry = Math.abs(from.y - to.y) / 2 + r + 1
  for (const h of g.houses) {
    if (h.floor || Math.abs(h.x - mid.x) > rx + h.w / 2 || Math.abs(h.y - mid.y) > ry + h.h / 2)
      continue
    const start = z0 + climb(g, h, from),
      end = z1 + climb(g, h, to)
    if (Math.max(start, end) < 2.44) continue
    for (const { north, run, peak, rise, w, z, tall } of roofSections(h)) {
      let enter = 0,
        exit = 1
      // 線形補間した値が0以下になる範囲。
      function clip(a: number, b: number) {
        if (a > 0 && b > 0) exit = -1
        else if (a > 0) enter = Math.max(enter, a / (a - b))
        else if (b > 0) exit = Math.min(exit, a / (a - b))
      }
      const bottom = tall || !rise ? 2.44 : z
      clip(bottom - start, bottom - end)
      const u = north ? 'y' : 'x',
        v = north ? 'x' : 'y'
      for (const side of [-1, 1]) {
        const x0 = side * (from[u] - h[u]) - r,
          x1 = side * (to[u] - h[u]) - r
        const y0 = side * (from[v] - h[v]) - r,
          y1 = side * (to[v] - h[v]) - r
        clip(x0 - w / 2, x1 - w / 2)
        clip(y0 - run, y1 - run)
        clip(start - peak + (rise * y0) / run, end - peak + (rise * y1) / run)
      }
      if (enter <= exit) first = Math.min(first, enter)
    }
  }
  return first
}

// 高さで切り詰めた区間だけ平面の部材に照合する。庇の下を通る水平射撃は遮らない。
export function traceShot(g: Land, from: Pos, to: Pos, z0: number, z1: number) {
  let t = attic(g, from, to, z0, z1, 0)
  let face: Prop | undefined
  let kind: Prop['kind'] | undefined = t <= 1 ? 'roof' : undefined
  const dz = z1 - z0 + climb(g, from, to)
  // 一射は直線で進む。登りの地面が射線を越えた地点と、矢の直前の面を比べる。
  const run = distance(from, to)
  if (
    !from.floor &&
    (g.generatorVersion ?? 0) >= terrainVersion &&
    Math.min(z0, z1) <= 0.46 * run
  ) {
    const n = Math.max(2, Math.ceil(run * 2))
    const base = altitude(g, from)
    let prev = z0
    for (let i = 1; i <= n; i++) {
      const at = i / n
      const above = i === n ? z1 : z0 + dz * at + base - altitude(g, between(from, to, at))
      if (above < 0) {
        const hit = (i - 1 + (prev > 0 ? prev / (prev - above) : 0)) / n
        if (hit < t) {
          t = hit
          // 木の床や舗装は着地点で調べる。上に重なる壁や人の判定を先に済ませる。
          kind = 'floor'
        }
        break
      }
      prev = above
    }
  }
  for (const b of nearby(g, between(from, to, 0.5), distance(from, to) / 2 + 1e-5)) {
    if (!b.hp || (b.kind === 'door' && b.open)) continue
    const rim =
      b.kind === 'roof'
        ? elevation(b)
        : b.kind === 'post'
          ? postHeight(b)
          : isChannel(b)
            ? 0.385
            : waistHigh(b)
              ? 0.9
              : top(b)
    if (!rim) continue
    const base = climb(g, from, b),
      high = rim + base
    const low =
      base +
      (b.kind === 'roof'
        ? b.name === '街道の庇' || b.name === '回廊の屋根'
          ? 2.4
          : 2.5
        : b.kind === 'window' && !b.barred
          ? lintel
          : 0)
    if (Math.max(z0, z0 + dz) < low || Math.min(z0, z0 + dz) > high) continue
    const start = dz ? Math.max(0, ((dz > 0 ? low : high) - z0) / dz) : 0
    const end = dz ? Math.min(1, ((dz > 0 ? high : low) - z0) / dz) : 1
    const f = intercept(between(from, to, start), between(from, to, end), b)
    if (f > 1) continue
    const time = start + (end - start) * f
    if (time < t) {
      t = time
      kind = b.kind
      face = b
    }
  }
  return { t, kind, face }
}
export function raycast(g: Land, from: Pos, to: Pos, z0: number, z1: number) {
  return traceShot(g, from, to, z0, z1).t
}
