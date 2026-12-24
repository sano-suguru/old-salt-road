import { bakeVolume, type Volume } from './volume'

// 人物、怪物、道具の形を、丸みのある部材の重なりから断面へ刻む。
// 座標は m。x は前、y は右、z は上。原点は関節や握りに置く。
export type Field = (x: number, y: number, z: number) => number
export type Ink = (x: number, y: number, z: number, depth: number) => number
export type Layer = { field: Field; ink: Ink | number }
// 塗らずに形をえぐる印。
export const hollow = -1

// Math.hypot は桁あふれへの備えで遅く、数十万画素の計算では時間の大半を占める。
const length = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z)

export const ball =
  (cx: number, cy: number, cz: number, rx: number, ry = rx, rz = rx): Field =>
  (x, y, z) => {
    const a = (x - cx) / rx,
      b = (y - cy) / ry,
      c = (z - cz) / rz
    return (length(a, b, c) - 1) * Math.min(rx, ry, rz)
  }
export function limb(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  ra: number,
  rb = ra,
): Field {
  // 1画素より細い線は途切れるため、必ず画素の中心を通る太さにする。
  ra = Math.max(ra, 0.0149)
  rb = Math.max(rb, 0.0149)
  const ux = bx - ax,
    uy = by - ay,
    uz = bz - az
  const n = ux * ux + uy * uy + uz * uz || 1e-6
  return (x, y, z) => {
    const px = x - ax,
      py = y - ay,
      pz = z - az
    const t = Math.max(0, Math.min(1, (px * ux + py * uy + pz * uz) / n))
    return length(px - ux * t, py - uy * t, pz - uz * t) - (ra + (rb - ra) * t)
  }
}
export const slab =
  (cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, round = 0): Field =>
  (x, y, z) => {
    const a = Math.abs(x - cx) - hx + round,
      b = Math.abs(y - cy) - hy + round,
      c = Math.abs(z - cz) - hz + round
    return (
      length(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) +
      Math.min(Math.max(a, b, c), 0) -
      round
    )
  }
// 高さごとの半径を並べた胴や裾。断面は楕円で、前後左右の中心もずらせる。
export type Ring = readonly [z: number, rx: number, ry: number, cx?: number, cy?: number]
export function lathe(rings: readonly Ring[], square = 2): Field {
  return (x, y, z) => {
    let i = 0
    while (i < rings.length - 2 && z > rings[i + 1]![0]) i++
    const a = rings[i]!,
      b = rings[i + 1]!
    let t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0] || 1)))
    t = t * t * (3 - 2 * t)
    const rx = a[1] + (b[1] - a[1]) * t,
      ry = a[2] + (b[2] - a[2]) * t
    const u = Math.abs(x - (a[3] ?? 0) - ((b[3] ?? 0) - (a[3] ?? 0)) * t) / rx,
      v = Math.abs(y - (a[4] ?? 0) - ((b[4] ?? 0) - (a[4] ?? 0)) * t) / ry
    const r = square === 2 ? length(u, v) : (u ** square + v ** square) ** (1 / square)
    const side = (r - 1) * Math.min(rx, ry)
    return Math.max(side, rings[0]![0] - z, z - rings.at(-1)![0])
  }
}
export const join =
  (k: number, ...fields: Field[]): Field =>
  (x, y, z) => {
    let d = fields[0]!(x, y, z)
    for (let i = 1; i < fields.length; i++) {
      const e = fields[i]!(x, y, z)
      if (k <= 0) {
        if (e < d) d = e
        continue
      }
      const h = Math.max(0, k - Math.abs(d - e)) / k
      d = Math.min(d, e) - (h * h * k) / 4
    }
    return d
  }
export const carved =
  (field: Field, ...cuts: Field[]): Field =>
  (x, y, z) => {
    let d = field(x, y, z)
    for (const cut of cuts) d = Math.max(d, -cut(x, y, z))
    return d
  }
export const within =
  (a: Field, b: Field): Field =>
  (x, y, z) =>
    Math.max(a(x, y, z), b(x, y, z))
export const swell =
  (field: Field, by: number): Field =>
  (x, y, z) =>
    field(x, y, z) - by
// 首や腕を根元から曲げて彫るときに使う。
export function turned(
  field: Field,
  at: readonly [number, number, number],
  pitch: number,
  roll = 0,
  yaw = 0,
): Field {
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(roll),
    sr = Math.sin(roll),
    cw = Math.cos(yaw),
    sw = Math.sin(yaw)
  return (x, y, z) => {
    let a = x - at[0],
      b = y - at[1],
      c = z - at[2]
    ;[a, b] = [a * cw + b * sw, -a * sw + b * cw]
    ;[a, c] = [a * cp - c * sp, a * sp + c * cp]
    ;[b, c] = [b * cr - c * sr, b * sr + c * cr]
    return field(a + at[0], b + at[1], c + at[2])
  }
}

const hash = (x: number, y: number, z: number, s: number) => {
  let h =
    Math.imul(x, 0x1f1f1f1f) ^
    Math.imul(y, 0x5bd1e995) ^
    Math.imul(z, 0x27d4eb2d) ^
    Math.imul(s, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}
const mix = (p: number, q: number, t: number) => p + (q - p) * t
// 0〜1の滑らかなむら。scale は1 mあたりの粒の数。
export function mottle(x: number, y: number, z: number, scale: number, seed = 0) {
  x = x * scale + 512
  y = y * scale + 512
  z = z * scale + 512
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z)
  const a = x - i,
    b = y - j,
    c = z - k
  const row = (v: number, w: number) => mix(hash(i, v, w, seed), hash(i + 1, v, w, seed), a)
  return mix(mix(row(j, k), row(j + 1, k), b), mix(row(j, k + 1), row(j + 1, k + 1), b), c)
}

// 割れた板。板ごとの番号（0〜1）と、割れ目までの距離を返す。距離は scale を掛けた値。
export function plates(x: number, y: number, z: number, scale: number, seed = 0) {
  x = x * scale + 512
  y = y * scale + 512
  z = z * scale + 512
  let near = Infinity,
    next = Infinity,
    id = 0
  for (let i = Math.floor(x) - 1; i <= Math.floor(x) + 1; i++)
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++)
      for (let k = Math.floor(z) - 1; k <= Math.floor(z) + 1; k++) {
        const own = hash(i, j, k, seed)
        const d = length(
          i + own - x,
          j + hash(i, j, k, seed + 1) - y,
          k + hash(i, j, k, seed + 2) - z,
        )
        if (d < near) {
          next = near
          near = d
          id = own
        } else if (d < next) next = d
      }
  return [id, next - near] as const
}

const block = 4
// 色と艶。染料を使わない固定色は 0xRRGGBB をそのまま渡す。
export function sculpt(
  unit: number,
  lo: readonly [number, number, number],
  hi: readonly [number, number, number],
  layers: readonly Layer[],
): Volume {
  const w = Math.ceil((hi[0] - lo[0]) / unit),
    d = Math.ceil((hi[1] - lo[1]) / unit),
    h = Math.ceil((hi[2] - lo[2]) / unit)
  const cells = new Uint32Array(w * d * h)
  let x0 = w,
    x1 = 0,
    y0 = d,
    y1 = 0,
    z0 = h,
    z1 = 0
  // 塊の中心から遠い層は、その塊では計算しない。形の式は正確な距離ではないため、
  // 塊の半径の倍と、肌の凹凸の分を余分に見る。
  const reach = block * unit * Math.sqrt(3) + 0.05
  const near: Layer[] = []
  for (let kk = 0; kk < h; kk += block)
    for (let jj = 0; jj < d; jj += block)
      for (let ii = 0; ii < w; ii += block) {
        const cx = lo[0] + (ii + block / 2) * unit,
          cy = lo[1] + (jj + block / 2) * unit,
          cz = lo[2] + (kk + block / 2) * unit
        near.length = 0
        for (let n = layers.length - 1; n >= 0; n--)
          if (layers[n]!.field(cx, cy, cz) < reach) near.push(layers[n]!)
        if (!near.length) continue
        for (let k = kk; k < Math.min(h, kk + block); k++) {
          const z = lo[2] + (k + 0.5) * unit
          for (let j = jj; j < Math.min(d, jj + block); j++) {
            const y = lo[1] + (j + 0.5) * unit
            for (let i = ii; i < Math.min(w, ii + block); i++) {
              const x = lo[0] + (i + 0.5) * unit
              for (const layer of near) {
                const depth = layer.field(x, y, z)
                if (depth >= 0) continue
                const c = typeof layer.ink === 'number' ? layer.ink : layer.ink(x, y, z, -depth)
                if (c === hollow) break
                if (!c) continue
                cells[i + (j + k * d) * w] = c
                if (i < x0) x0 = i
                if (i >= x1) x1 = i + 1
                if (j < y0) y0 = j
                if (j >= y1) y1 = j + 1
                if (k < z0) z0 = k
                if (k >= z1) z1 = k + 1
                break
              }
            }
          }
        }
      }
  if (x1 <= x0) throw Error('断面が空です')
  const W = x1 - x0,
    D = y1 - y0,
    H = z1 - z0
  const kept = new Uint32Array(W * D * H)
  for (let k = 0; k < H; k++)
    for (let j = 0; j < D; j++) {
      const from = x0 + (y0 + j) * w + (z0 + k) * w * d
      kept.set(cells.subarray(from, from + W), (j + k * D) * W)
    }
  return bakeVolume(
    W,
    D,
    H,
    unit,
    [-lo[0] / unit - x0, -lo[1] / unit - y0, -lo[2] / unit - z0],
    kept,
  )
}
