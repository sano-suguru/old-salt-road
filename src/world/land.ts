import { cloud, grain } from '../art/grain.ts'
import { clamp, mix, smooth, type Spot } from '../core/math.ts'
import { coast, outside, ridges, roads, size, tracks, veins } from './chart.ts'
import { kinds, soil, type Soil } from './soil.ts'

// 地形。高さ、材の重み、水面を、位置だけから決める。升ごとに一度計算して使い回す。
export type Box = readonly [x0: number, y0: number, x1: number, y1: number]
type Weights = Float32Array
export type Op = {
  box: Box
  // 今の高さを受け取り、変えた高さを返す。
  height?: (x: number, y: number, h: number) => number
  paint?: (x: number, y: number, w: Weights, h: number) => void
  // 水面の高さ。水がなければ undefined。name は水門で動く水域の名。
  water?: (x: number, y: number) => number | undefined
  name?: string
  // 道をならした後に削る。橋の下を流れる川に使う。
  cut?: boolean
}
export const dry = -99

// 折れ線までの距離と、その点の始点からの長さ。
export type Trail = {
  path: readonly Spot[]
  along: number[]
  box: Box
  long: number
  // 線分を8本ずつ囲む箱。遠い束を調べずに済ませる。
  packs: Float64Array
}
const bundle = 8
export function trail(path: readonly Spot[], pad: number): Trail {
  const along = [0]
  for (let i = 1; i < path.length; i++)
    along.push(along[i - 1]! + Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y))
  const xs = path.map((p) => p.x),
    ys = path.map((p) => p.y)
  const packs = new Float64Array(Math.ceil((path.length - 1) / bundle) * 4)
  for (let i = 0, k = 0; i < path.length - 1; i += bundle, k += 4) {
    const px = xs.slice(i, i + bundle + 1),
      py = ys.slice(i, i + bundle + 1)
    packs.set([Math.min(...px), Math.min(...py), Math.max(...px), Math.max(...py)], k)
  }
  return {
    path,
    along,
    packs,
    long: along.at(-1)!,
    box: [
      Math.min(...xs) - pad,
      Math.min(...ys) - pad,
      Math.max(...xs) + pad,
      Math.max(...ys) + pad,
    ],
  }
}
export const near = { d: 0, s: 0, side: 0 }
export function beside(t: Trail, x: number, y: number) {
  let best = 1e18
  const { path, along, packs } = t
  for (let from = 0, k = 0; from < path.length - 1; from += bundle, k += 4) {
    const ox = Math.max(packs[k]! - x, 0, x - packs[k + 2]!),
      oy = Math.max(packs[k + 1]! - y, 0, y - packs[k + 3]!)
    if (ox * ox + oy * oy >= best) continue
    const end = Math.min(path.length - 1, from + bundle)
    for (let i = from; i < end; i++) {
      const a = path[i]!,
        b = path[i + 1]!,
        ux = b.x - a.x,
        uy = b.y - a.y,
        n = ux * ux + uy * uy
      const f = n ? clamp(((x - a.x) * ux + (y - a.y) * uy) / n) : 0
      const dx = x - a.x - ux * f,
        dy = y - a.y - uy * f,
        d = dx * dx + dy * dy
      if (d < best) {
        best = d
        near.s = along[i]! + (along[i + 1]! - along[i]!) * f
        near.side = Math.sign(ux * dy - uy * dx)
      }
    }
  }
  near.d = Math.sqrt(best)
  return near
}
// 角を丸めた細かい折れ線にする。
export function curved(path: readonly Spot[], step = 6): Spot[] {
  const out: Spot[] = []
  for (let i = 0; i < path.length - 1; i++) {
    const p = path[Math.max(0, i - 1)]!,
      a = path[i]!,
      b = path[i + 1]!,
      q = path[Math.min(path.length - 1, i + 2)]!
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / step))
    for (let j = 0; j < n; j++) {
      const t = j / n,
        f = (c: 'x' | 'y') =>
          0.5 *
          (2 * a[c] +
            (b[c] - p[c]) * t +
            (2 * p[c] - 5 * a[c] + 4 * b[c] - q[c]) * t * t +
            (3 * a[c] - p[c] - 3 * b[c] + q[c]) * t ** 3)
      out.push({ x: f('x'), y: f('y') })
    }
  }
  out.push(path.at(-1)!)
  return out
}

// 地形を変える部品。地域の設計から呼ぶ。
export const ground = {
  // 平らにする。r の内側は完全に平らで、fall m かけて元の高さへ戻す。
  level(x: number, y: number, r: number, z: number, fall = 8, squash = 1): Op {
    const pad = r + fall
    return {
      box: [x - pad, y - pad, x + pad, y + pad],
      height: (px, py, h) =>
        mix(
          z,
          h,
          smooth(
            r,
            r + fall,
            Math.hypot(px - x, (py - y) / squash) +
              (cloud(px * 0.12, py * 0.12, 5) - 0.5) * fall * 0.5,
          ),
        ),
    }
  },
  // 四角く平らにする。建物や広場の下に使う。
  shelf(x: number, y: number, w: number, d: number, z: number, fall = 3, turn = 0): Op {
    const pad = Math.hypot(w, d) / 2 + fall,
      c = Math.cos(turn),
      s = Math.sin(turn)
    return {
      box: [x - pad, y - pad, x + pad, y + pad],
      height: (px, py, h) => {
        const u = Math.abs((px - x) * c + (py - y) * s) - w / 2,
          v = Math.abs(-(px - x) * s + (py - y) * c) - d / 2
        return mix(z, h, smooth(0, fall, Math.hypot(Math.max(u, 0), Math.max(v, 0))))
      },
    }
  },
  // 盛り上げる（tall が負なら窪ませる）。steep が大きいほど縁が切り立つ。
  mound(x: number, y: number, r: number, tall: number, steep = 1, squash = 1): Op {
    return {
      box: [x - r, y - r, x + r, y + r],
      height: (px, py, h) => {
        const d =
          Math.hypot(px - x, (py - y) / squash) / r + (cloud(px * 0.1, py * 0.1, 7) - 0.5) * 0.25
        return h + tall * clamp((1 - smooth(0, 1, d)) * steep)
      },
    }
  },
  // 溝や川。水面は level を指定した時だけ張る。
  ditch(
    path: readonly Spot[],
    wide: number,
    deep: number,
    bank = 1.5,
    water?: number,
    name?: string,
  ): Op {
    const t = trail(curved(path, 4), wide / 2 + bank + 1)
    return {
      box: t.box,
      height: (px, py, h) => {
        const d = beside(t, px, py).d + (cloud(px * 0.3, py * 0.3, 3) - 0.5) * 0.7
        return h - deep * (1 - smooth(wide / 2 - 0.3, wide / 2 + bank, d))
      },
      ...(water === undefined
        ? {}
        : { water: (px, py) => (beside(t, px, py).d < wide / 2 + bank ? water : undefined) }),
      ...(name ? { name } : {}),
    }
  },
  // 川。水面を z0 から z1 へ下げながら、道の下も切り通す。
  stream(
    path: readonly Spot[],
    wide: number,
    z0: number,
    z1: number,
    deep = 0.7,
    bank = 2.2,
  ): Op[] {
    const t = trail(curved(path, 4), wide / 2 + bank + 3),
      level = (s: number) => mix(z0, z1, s / t.long)
    return [
      {
        box: t.box,
        cut: true,
        height: (px, py, was) => {
          const q = beside(t, px, py),
            // 斜面を横切る所では、低い側に岸を盛る。盛らないと、水面が空中で切れる。
            lip = level(q.s) + 0.22,
            h = was < lip ? mix(lip, was, smooth(wide / 2 + 1.2, wide / 2 + bank + 2.6, q.d)) : was,
            d = q.d + (cloud(px * 0.3, py * 0.3, 3) - 0.5) * 0.8,
            bed =
              level(q.s) -
              deep * (1 - smooth(0, wide / 2 + 0.3, d)) +
              0.25 * smooth(wide / 2, wide / 2 + 1, d)
          return mix(Math.min(h, bed), h, smooth(wide / 2, wide / 2 + bank, d))
        },
        water: (px, py) => {
          const q = beside(t, px, py)
          return q.d < wide / 2 + 0.9 ? level(q.s) : undefined
        },
        paint: (px, py, w) => {
          const f = 1 - smooth(wide / 2 - 0.2, wide / 2 + 0.8, beside(t, px, py).d)
          for (let k = 0; k < kinds; k++) w[k]! *= 1 - f
          w[soil.sand]! += 0.6 * f
          w[soil.rock]! += 0.5 * f
        },
      },
    ]
  },
  // 水面だけを置く。底は別に掘る。
  pool(x: number, y: number, r: number, level: number, name?: string, squash = 1): Op {
    return {
      box: [x - r, y - r, x + r, y + r],
      water: (px, py) => (Math.hypot(px - x, (py - y) / squash) < r ? level : undefined),
      ...(name ? { name } : {}),
    }
  },
  // 円い範囲を材で塗る。edge は縁の崩れの幅。
  patch(x: number, y: number, r: number, what: Soil, weight = 1, edge = 4, squash = 1): Op {
    const pad = r + edge
    return {
      box: [x - pad, y - pad, x + pad, y + pad],
      paint: (px, py, w) => {
        const d =
          Math.hypot(px - x, (py - y) / squash) + (cloud(px * 0.25, py * 0.25, 11) - 0.5) * edge * 2
        w[soil[what]]! += weight * (1 - smooth(r - edge, r + edge * 0.5, d))
      },
    }
  },
  // 四角い範囲を塗る。畑や床に使う。
  field(
    x: number,
    y: number,
    w: number,
    d: number,
    what: Soil,
    weight = 1,
    turn = 0,
    edge = 0.6,
  ): Op {
    const pad = Math.hypot(w, d) / 2 + edge,
      c = Math.cos(turn),
      s = Math.sin(turn)
    return {
      box: [x - pad, y - pad, x + pad, y + pad],
      paint: (px, py, out) => {
        const u = Math.abs((px - x) * c + (py - y) * s) - w / 2,
          v = Math.abs(-(px - x) * s + (py - y) * c) - d / 2
        out[soil[what]]! +=
          weight *
          (1 - smooth(-edge, edge, Math.max(u, v) + (cloud(px * 0.8, py * 0.8, 4) - 0.5) * edge))
      },
    }
  },
  // 折れ線に沿って塗る。
  strip(path: readonly Spot[], wide: number, what: Soil, weight = 1, edge = 1): Op {
    const t = trail(curved(path, 4), wide / 2 + edge + 1)
    return {
      box: t.box,
      paint: (px, py, w) => {
        const d = beside(t, px, py).d + (cloud(px * 0.5, py * 0.5, 9) - 0.5) * edge * 1.5
        w[soil[what]]! += weight * (1 - smooth(wide / 2 - edge * 0.5, wide / 2 + edge, d))
      },
    }
  },
}

const shore = trail([...coast, coast[0]!], 40)
function inland(x: number, y: number) {
  let odd = false
  for (let i = 0, j = coast.length - 1; i < coast.length; j = i++) {
    const a = coast[i]!,
      b = coast[j]!
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) odd = !odd
  }
  return odd
}
// 海岸からの距離は滑らかなので、粗い升で求めて間を補う。陸が正。
const coarse = 6,
  wideCells = Math.ceil(size.w / coarse) + 14,
  deepCells = Math.ceil(size.h / coarse) + 14
let shoreMap: Float32Array | undefined
function offshore(x: number, y: number) {
  if (!shoreMap) {
    shoreMap = new Float32Array(wideCells * deepCells)
    for (let j = 0, k = 0; j < deepCells; j++)
      for (let i = 0; i < wideCells; i++, k++) {
        const px = (i - 6) * coarse,
          py = (j - 6) * coarse
        shoreMap[k] = beside(shore, px, py).d * (inland(px, py) ? 1 : -1)
      }
  }
  const u = clamp(x / coarse + 6, 0, wideCells - 1.001),
    v = clamp(y / coarse + 6, 0, deepCells - 1.001),
    i = Math.floor(u),
    j = Math.floor(v),
    k = i + j * wideCells,
    p = u - i,
    q = v - j
  const top = shoreMap[k]! * (1 - p) + shoreMap[k + 1]! * p,
    low = shoreMap[k + wideCells]! * (1 - p) + shoreMap[k + wideCells + 1]! * p
  return top * (1 - q) + low * q
}
const spines = ridges.map((r) => ({
  r0: r.r0,
  r1: r.r1,
  tall: r.tall,
  t: trail(curved(r.path, 10), Math.max(r.r0, r.r1) + 26),
}))
// 野の大きなまとまり。高さ、地面、草木を同じ区分から決める。0から1で、地域の内側では0。
const lie = { heath: 0, crag: 0, hollow: 0, edge: 0 }
export function tract(x: number, y: number) {
  const open = smooth(4, 22, outside(x, y))
  lie.heath = lie.crag = lie.hollow = lie.edge = 0
  if (open <= 0) return lie
  // 斜めに読み、位置をずらして、区切りが格子に沿わないようにする。
  const p = x + (cloud(x * 0.02, y * 0.02, 64) - 0.5) * 70,
    q = y + (cloud(x * 0.02, y * 0.02, 65) - 0.5) * 70,
    u = (p * 0.8 + q * 0.6) * 0.0125,
    v = (q * 0.8 - p * 0.6) * 0.0125,
    a = cloud(u, v, 61),
    b = cloud(u, v, 62)
  lie.crag = open * smooth(0.545, 0.6, b)
  lie.edge = open * smooth(0.625, 0.67, b)
  const rest = open - lie.crag
  lie.heath = rest * smooth(0.54, 0.575, a)
  lie.hollow = rest * (1 - smooth(0.4, 0.45, a))
  return lie
}
const inside = (b: Box, x: number, y: number) => x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3]
// 海の底から丘まで。道と地域の手を加える前の高さ。
function wild(x: number, y: number) {
  const off = offshore(x, y) + (cloud(x * 0.05, y * 0.05, 2) - 0.5) * 14
  let h =
    off < 0
      ? Math.max(-4, -0.6 + off * 0.35)
      : 3.6 * smooth(0, 26, off) - 0.6 * (1 - smooth(0, 6, off))
  if (off > 6)
    h +=
      ((cloud(x * 0.021, y * 0.021, 1) - 0.5) * 5 + (cloud(x * 0.09, y * 0.09, 3) - 0.5) * 1.1) *
      smooth(6, 40, off)
  if (off > 12) {
    const t = tract(x, y)
    h += smooth(12, 30, off) * (t.crag * 2 + t.edge * 1.8 - t.hollow * 1.2)
  }
  for (const s of spines) {
    if (!inside(s.t.box, x, y)) continue
    const q = beside(s.t, x, y),
      r = mix(s.r0, s.r1, q.s / s.t.long)
    const d = (q.d + (cloud(x * 0.06, y * 0.06, 8) - 0.5) * r * 0.35) / r
    const rise = s.tall * (1 - smooth(0.35, 1.12, d))
    if (rise > 0) h = Math.max(h, 3 + rise)
  }
  return h
}
const sea = 0

// 一つの升に掛かる部品と道。升ごとに絞り、離れた場所の部品を調べない。
type Lot = { ops: Op[]; ways: Way[]; blood: Trail[] }
type Way = { t: Trail; z: number[]; step: number; wide: number; paved: boolean }
type Tile = {
  // 1 m ごとの高さと水面。端は隣の升と共有する。
  h: Float32Array
  w: Float32Array
  // 0.5 m ごとの材の重み。初めて読まれた時に塗る。
  paint: Float32Array | undefined
}
export const tileSide = 32
const nodes = tileSide + 1,
  marks = tileSide * 2 + 1

export class Land {
  private ops: Op[]
  private ways: Way[]
  private tiles = new Map<number, Tile>()
  private lots = new Map<number, Lot>()
  // まだ作っていない升を読んだ回数。
  private reads = new Map<number, number>()
  private one = new Float32Array(kinds)
  private wet: Tile[] = []
  // 水門で動く水位。名のある水域だけを変える。
  levels: Record<string, number> = {}
  constructor(ops: readonly Op[], closed: readonly string[] = []) {
    this.ops = [...ops]
    this.ways = []
    // 道は緩やかな勾配にならし、周りの斜面をなじませる。
    for (const r of [...roads, ...tracks]) {
      const t = trail(curved(r.path), r.wide / 2 + 8),
        step = 3,
        z: number[] = []
      for (let s = 0; s <= t.long; s += step) {
        const p = pointOn(t, s)
        z.push(this.shaped(p.x, p.y, this.lot(p.x, p.y)))
      }
      for (let pass = 0; pass < 14; pass++)
        for (let i = 1; i < z.length - 1; i++) z[i] = (z[i - 1]! + z[i]! * 2 + z[i + 1]!) / 4
      if (!closed.includes(r.id)) this.ways.push({ t, z, step, wide: r.wide, paved: 'paved' in r })
    }
    // 道が揃う前に作った分は、道を含まない。
    this.lots.clear()
  }
  private lot(x: number, y: number) {
    return this.lotAt(Math.floor(x / tileSide), Math.floor(y / tileSide))
  }
  private lotAt(i: number, j: number): Lot {
    const key = i * 4096 + j
    let l = this.lots.get(key)
    if (l) return l
    const x = i * tileSide,
      y = j * tileSide
    const meets = (b: Box) => b[0] <= x + tileSide && b[2] >= x && b[1] <= y + tileSide && b[3] >= y
    l = {
      ops: this.ops.filter((o) => meets(o.box)),
      ways: this.ways.filter((w) => meets(w.t.box)),
      blood: blood.filter((v) => meets(v.box)),
    }
    this.lots.set(key, l)
    return l
  }
  private shaped(x: number, y: number, lot: Lot) {
    let h = wild(x, y)
    for (const o of lot.ops) if (o.height && !o.cut && inside(o.box, x, y)) h = o.height(x, y, h)
    return h
  }
  private rough(x: number, y: number, lot: Lot) {
    let h = this.shaped(x, y, lot)
    for (const w of lot.ways) {
      if (!inside(w.t.box, x, y)) continue
      const q = beside(w.t, x, y)
      if (q.d > w.wide / 2 + 7) continue
      const f = Math.min(w.z.length - 1.001, q.s / w.step),
        i = Math.floor(f),
        z = mix(w.z[i]!, w.z[i + 1] ?? w.z[i]!, f - i)
      h = mix(z, h, smooth(w.wide / 2 + 0.4, w.wide / 2 + 6.5, q.d))
    }
    for (const o of lot.ops) if (o.cut && o.height && inside(o.box, x, y)) h = o.height(x, y, h)
    return h
  }
  private flood(x: number, y: number, h: number, lot: Lot) {
    let level: number = h < sea ? sea : dry
    for (const o of lot.ops)
      if (o.water && inside(o.box, x, y)) {
        const v = o.water(x, y)
        if (v !== undefined) level = (o.name ? this.levels[o.name] : undefined) ?? v
      }
    return level
  }
  private brush(x: number, y: number, w: Weights, h: number, slope: number, lot: Lot) {
    w.fill(0)
    w[soil.earth] = 0.42
    const lush = cloud(x * 0.045, y * 0.045, 21)
    w[soil.grass] = 0.25 + lush * 0.75
    w[soil.wild] = clamp((lush - 0.56) * 4) * 0.9
    w[soil.leaves] = clamp((cloud(x * 0.07, y * 0.07, 33) - 0.6) * 5) * 0.7
    const t = tract(x, y)
    if (t.heath > 0) {
      w[soil.heath] = t.heath * (0.7 + 0.6 * lush)
      w[soil.wild]! *= 1 - t.heath
    }
    if (t.hollow > 0) {
      const wet = cloud(x * 0.06, y * 0.06, 71)
      w[soil.reeds] = t.hollow * clamp((wet - 0.44) * 7) * 1.3
      w[soil.mud] = t.hollow * clamp((0.52 - wet) * 6)
    }
    if (t.crag > 0) w[soil.rock] = t.crag * clamp((cloud(x * 0.09, y * 0.09, 72) - 0.48) * 6) * 0.9
    if (h < 1.1) {
      const f = 1 - smooth(0.3, 1.1, h)
      w[soil.sand]! += 2 * f
      w[soil.grass]! *= 1 - f
      w[soil.wild]! *= 1 - f
      w[soil.heath]! *= 1 - f
    }
    // 急な斜面は岩肌が出る。
    w[soil.rock]! += clamp((slope - 0.42) * 4) * 1.6
    for (const v of lot.blood) {
      if (!inside(v.box, x, y)) continue
      const d = beside(v, x, y).d + (grain(x * 0.7, y * 0.7, 3) - 0.5) * 0.8
      w[soil.gore]! += 1.4 * (1 - smooth(0.25, 0.8, d))
    }
    for (const r of lot.ways) {
      if (!inside(r.t.box, x, y)) continue
      const d = beside(r.t, x, y).d + (cloud(x * 0.4, y * 0.4, 6) - 0.5) * 1.4,
        f = 1 - smooth(r.wide / 2 - 0.5, r.wide / 2 + 0.9, d)
      w[soil.earth]! += 1.3 * f
      for (const k of [soil.wild, soil.gore, soil.heath, soil.reeds, soil.rock]) w[k]! *= 1 - f
      if (r.paved) {
        // 縁の石から剥がれる。
        const bare = cloud(x * 0.16, y * 0.16, 47),
          rag = d + (grain(x * 1.1, y * 1.1, 48) - 0.5) * 1.1 + (0.5 - bare) * 1.6
        w[soil.cobble]! +=
          3.4 * (1 - smooth(r.wide / 2 - 0.7, r.wide / 2 + 0.2, rag)) * clamp((bare - 0.22) * 6)
      }
      // 車輪の跡に水が残る。
      w[soil.mud]! += f * clamp((cloud(x * 0.13, y * 0.13, 44) - 0.52) * 6)
    }
    for (const o of lot.ops) if (o.paint && inside(o.box, x, y)) o.paint(x, y, w, h)
  }
  tile(i: number, j: number): Tile {
    const key = i * 4096 + j
    let t = this.tiles.get(key)
    if (t) return t
    const x0 = i * tileSide,
      y0 = j * tileSide,
      lot = this.lotAt(i, j)
    t = {
      h: new Float32Array(nodes * nodes),
      w: new Float32Array(nodes * nodes),
      paint: undefined,
    }
    for (let b = 0, at = 0; b < nodes; b++)
      for (let a = 0; a < nodes; a++, at++) {
        t.h[at] = this.rough(x0 + a, y0 + b, lot)
        t.w[at] = this.flood(x0 + a, y0 + b, t.h[at]!, lot)
      }
    if (this.tiles.size > 1600) this.tiles.delete(this.tiles.keys().next().value!)
    this.tiles.set(key, t)
    return t
  }
  // 升の中の半メートルの点 a, b の材の重みを w へ書く。
  private dab(
    i: number,
    j: number,
    a: number,
    b: number,
    high: (p: number, q: number) => number,
    w: Weights,
  ) {
    // 高さは1 mごとなので、間の点は両隣の平均を取る。取らないと、斜めの岸の岩が鋸の歯の形に並ぶ。
    const u = a >> 1,
      v = b >> 1,
      u1 = Math.min(nodes - 1, (a + 1) >> 1),
      v1 = Math.min(nodes - 1, (b + 1) >> 1)
    const n = (p: number, q: number) => high(clamp(p, 0, nodes - 1), clamp(q, 0, nodes - 1))
    const h = (n(u, v) + n(u1, v) + n(u, v1) + n(u1, v1)) / 4,
      dx = (n(u1 + 1, v) + n(u1 + 1, v1) - n(u - 1, v) - n(u - 1, v1)) / 2,
      dy = (n(u, v1 + 1) + n(u1, v1 + 1) - n(u, v - 1) - n(u1, v - 1)) / 2,
      slope = Math.hypot(dx / (2 + u1 - u), dy / (2 + v1 - v))
    this.brush(i * tileSide + a / 2, j * tileSide + b / 2, w, h, slope, this.lotAt(i, j))
  }
  private painted(i: number, j: number) {
    const t = this.tile(i, j)
    if (t.paint) return t.paint
    const paint = (t.paint = new Float32Array(marks * marks * kinds)),
      w = new Float32Array(kinds)
    for (let b = 0, at = 0; b < marks; b++)
      for (let a = 0; a < marks; a++, at += kinds) {
        this.dab(i, j, a, b, (p, q) => t.h[p + q * nodes]!, w)
        paint.set(w, at)
      }
    // 塗りは重いので、古い物から捨てる。
    this.wet.push(t)
    if (this.wet.length > 300) this.wet.shift()!.paint = undefined
    return paint
  }
  // 名前の付いた水面の範囲。
  washed(names: readonly string[]) {
    return this.ops.flatMap((o) => (o.name && names.includes(o.name) ? [o.box] : []))
  }
  // 水位を変えた後に、名のある水域に掛かる升の水面だけを作り直す。
  refill() {
    const moving = this.ops.filter((o) => o.name)
    for (const [key, t] of this.tiles) {
      const x0 = Math.floor(key / 4096) * tileSide,
        y0 = (key % 4096) * tileSide,
        lot = this.lotAt(Math.floor(key / 4096), key % 4096)
      if (
        !moving.some(
          ({ box }) =>
            box[0] <= x0 + tileSide && box[2] >= x0 && box[1] <= y0 + tileSide && box[3] >= y0,
        )
      )
        continue
      for (let b = 0, at = 0; b < nodes; b++)
        for (let a = 0; a < nodes; a++, at++) t.w[at] = this.flood(x0 + a, y0 + b, t.h[at]!, lot)
    }
  }
  // 升を作らずに一点だけの高さと水の深さを求める。広い範囲へまばらに置く時に使う。
  peek(x: number, y: number) {
    const lot = this.lot(x, y),
      h = this.rough(x, y, lot)
    return { h, deep: Math.max(0, this.flood(x, y, h, lot) - h) }
  }
  // 数回しか読まれない升は、周りの点だけを計算して返す。値は升から読む時と同じになる。
  private sparse(i: number, j: number) {
    const key = i * 4096 + j
    if (this.tiles.has(key)) return false
    const n = this.reads.get(key) ?? 0
    this.reads.set(key, n + 1)
    return n < 14
  }
  height(x: number, y: number) {
    const i = Math.floor(x / tileSide),
      j = Math.floor(y / tileSide),
      u = x - i * tileSide,
      v = y - j * tileSide,
      a = Math.floor(u),
      b = Math.floor(v),
      p = u - a,
      q = v - b,
      at = a + b * nodes
    if (this.sparse(i, j)) {
      const lot = this.lotAt(i, j),
        x0 = i * tileSide + a,
        y0 = j * tileSide + b,
        n = (c: number, d: number) => Math.fround(this.rough(x0 + c, y0 + d, lot)),
        up = n(0, 0),
        down = n(0, 1),
        top = up + (n(1, 0) - up) * p,
        low = down + (n(1, 1) - down) * p
      return top + (low - top) * q
    }
    const { h } = this.tile(i, j)
    const top = h[at]! + (h[at + 1]! - h[at]!) * p,
      low = h[at + nodes]! + (h[at + nodes + 1]! - h[at + nodes]!) * p
    return top + (low - top) * q
  }
  // 水面の高さ。水がなければ dry。
  water(x: number, y: number) {
    const i = Math.floor(x / tileSide),
      j = Math.floor(y / tileSide)
    return this.tile(i, j).w[Math.round(x - i * tileSide) + Math.round(y - j * tileSide) * nodes]!
  }
  depth(x: number, y: number) {
    return Math.max(0, this.water(x, y) - this.height(x, y))
  }
  // 材の重みを半メートルの升から補間する。
  weigh(x: number, y: number, out: Weights) {
    const i = Math.floor(x / tileSide),
      j = Math.floor(y / tileSide)
    const paint = this.painted(i, j)
    const u = (x - i * tileSide) * 2,
      v = (y - j * tileSide) * 2,
      a = Math.floor(u),
      b = Math.floor(v),
      p = u - a,
      q = v - b,
      at = (a + b * marks) * kinds,
      low = at + marks * kinds
    for (let k = 0; k < kinds; k++) {
      const top = paint[at + k]! * (1 - p) + paint[at + kinds + k]! * p,
        end = paint[low + k]! * (1 - p) + paint[low + kinds + k]! * p
      out[k] = top * (1 - q) + end * q
    }
  }
  // その位置でいちばん重い材。
  soil(x: number, y: number): number {
    const i = Math.floor(x / tileSide),
      j = Math.floor(y / tileSide),
      a = Math.round((x - i * tileSide) * 2),
      b = Math.round((y - j * tileSide) * 2)
    let paint: Weights = this.one,
      at = 0
    if (this.sparse(i, j)) {
      const lot = this.lotAt(i, j)
      this.dab(
        i,
        j,
        a,
        b,
        (p, q) => Math.fround(this.rough(i * tileSide + p, j * tileSide + q, lot)),
        paint,
      )
    } else {
      paint = this.painted(i, j)
      at = (a + b * marks) * kinds
    }
    let best = 0
    for (let k = 1; k < kinds; k++) if (paint[at + k]! > paint[at + best]!) best = k
    return best
  }
}
function pointOn(t: Trail, s: number) {
  let i = 0
  while (i < t.path.length - 2 && t.along[i + 1]! < s) i++
  const a = t.path[i]!,
    b = t.path[i + 1]!,
    k = clamp((s - t.along[i]!) / Math.max(1e-6, t.along[i + 1]! - t.along[i]!))
  return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), turn: Math.atan2(b.y - a.y, b.x - a.x) }
}
const blood = veins.map((v) => trail(curved(v), 3))
// 地中を流れる神の血までの距離。
export const toBlood = (x: number, y: number) => Math.min(...blood.map((v) => beside(v, x, y).d))
export { size }
