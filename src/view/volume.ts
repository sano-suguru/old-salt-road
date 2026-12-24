import { mat, palette, size as tileSize } from './palette'

// 人物・怪物・小物は、水平断面を積んだ立体として持つ。GPU では画素ごとに視線を断面へ
// 通すので、部位をどの角度へ曲げても層の隙間や板の重なりが見えない。
export type Volume = {
  w: number
  d: number
  h: number
  // 1画素の長さ（m）と、部位の原点（画素）。関節や足元を原点に合わせる。
  unit: number
  pivot: readonly [number, number, number]
  // 色は sRGB。α は 255 が固定色、1〜7 は個体ごとの染料の番号。
  colors: Uint8Array
  // 向きと艶。蝋や血、金属は艶で灯りを返す。
  normals: Uint8Array
}
export const slot = { cloth: 1, trim: 2, skin: 3, hair: 4 } as const
// 染料で塗る画素は明るさだけを保つ。色は個体の値を掛ける。
export const dyed = (which: number, shade = 1) =>
  (which << 24) | (Math.round(Math.max(0, Math.min(1.6, shade)) * 159) * 0x010101)
// 艶は8段階。色番号の上位5ビットに置く。
export const glossy = (ink: number, level: number) => (ink | (level << 27)) >>> 0

export function bakeVolume(
  w: number,
  d: number,
  h: number,
  unit: number,
  pivot: readonly [number, number, number],
  ink: Uint32Array,
): Volume {
  const n = w * d * h
  const colors = new Uint8Array(n * 4),
    normals = new Uint8Array(n * 4)
  const layer = w * d
  const solid = (x: number, y: number, z: number) =>
    x >= 0 && y >= 0 && z >= 0 && x < w && y < d && z < h && ink[x + y * w + z * layer]! !== 0
  for (let z = 0, i = 0; z < h; z++)
    for (let y = 0; y < d; y++)
      for (let x = 0; x < w; x++, i++) {
        const c = ink[i]!
        if (!c) continue
        const at = i * 4
        colors[at] = (c >> 16) & 255
        colors[at + 1] = (c >> 8) & 255
        colors[at + 2] = c & 255
        const which = (c >>> 24) & 7
        colors[at + 3] = which || 255
        normals[at + 3] = Math.round(((c >>> 27) * 255) / 7)
        // 表面だけ、周囲5画素の空きから滑らかな向きを求める。
        if (
          solid(x - 1, y, z) &&
          solid(x + 1, y, z) &&
          solid(x, y - 1, z) &&
          solid(x, y + 1, z) &&
          solid(x, y, z - 1) &&
          solid(x, y, z + 1)
        )
          continue
        let nx = 0,
          ny = 0,
          nz = 0
        for (let c0 = -2; c0 <= 2; c0++)
          for (let b0 = -2; b0 <= 2; b0++)
            for (let a0 = -2; a0 <= 2; a0++) {
              const r = a0 * a0 + b0 * b0 + c0 * c0
              if (!r || r > 6 || solid(x + a0, y + b0, z + c0)) continue
              nx += a0 / r
              ny += b0 / r
              nz += c0 / r
            }
        const length = Math.hypot(nx, ny, nz) || 1
        const flat = length < 0.8 ? 0 : 1 / length
        normals[at] = 128 + Math.round(nx * flat * 127)
        normals[at + 1] = 128 + Math.round(ny * flat * 127)
        normals[at + 2] = 128 + Math.round(nz * flat * 127)
      }
  return { w, d, h, unit, pivot, colors, normals }
}

// 小物の断面にも、床や壁と同じ木目と石目を重ねる。
let tiles: Uint8Array | undefined
export function textured(color: number, material: number, x: number, y: number) {
  if (!material || material === mat.flat) return color & 0xffffff
  tiles ??= palette()
  const i = 4 * (material * tileSize * tileSize + (y % tileSize) * tileSize + (x % tileSize))
  return (
    (((((color >> 16) & 255) * tiles[i]!) / 255) << 16) |
    (((((color >> 8) & 255) * tiles[i + 1]!) / 255) << 8) |
    (((color & 255) * tiles[i + 2]!) / 255)
  )
}

// 建材や家財の色を、煤をかぶった鈍い色へ寄せる。面を描くシェーダーと同じ式を使う。
export const soot = { keep: 0.5, dim: 0.74, cast: [0.98, 0.95, 0.88] } as const
export function grade(color: number) {
  const r = (color >> 16) & 255,
    g = (color >> 8) & 255,
    b = color & 255
  const grey = (r * 0.3 + g * 0.5 + b * 0.2) * (1 - soot.keep)
  const f = (v: number, i: 0 | 1 | 2) =>
    Math.round((grey * soot.cast[i] + v * soot.keep) * soot.dim)
  return (f(r, 0) << 16) | (f(g, 1) << 8) | f(b, 2)
}

// 1体・1部位につき28値。行列、原点、染料、傷み具合を送る。
export const stride = 28
export type Dress = {
  cloth?: number
  trim?: number
  skin?: number
  hair?: number
  gore?: number
  wet?: number
  flash?: number
  fade?: number
  seed?: number
}
export class Volumes {
  models: Volume[] = []
  data = new Float32Array(64 * stride)
  count = 0
  // 列ベクトル三本と原点。向きだけを渡し、画素の寸法はここで掛ける。
  put(model: Volume, m: ArrayLike<number>, dress: Dress = plain, size = 1) {
    if ((this.count + 1) * stride > this.data.length) {
      const next = new Float32Array(this.data.length * 2)
      next.set(this.data)
      this.data = next
    }
    const a = this.data,
      i = this.count * stride,
      u = model.unit * size
    this.models[this.count++] = model
    const [px, py, pz] = model.pivot
    for (let j = 0; j < 3; j++) {
      const x = m[j]! * u,
        y = m[j + 3]! * u,
        z = m[j + 6]! * u
      a[i + j] = x
      a[i + 4 + j] = y
      a[i + 8 + j] = z
      a[i + 3 + 4 * j] = m[j + 9]! - x * px - y * py - z * pz
    }
    a[i + 16] = model.w
    a[i + 17] = model.d
    a[i + 18] = model.h
    a[i + 19] = dress.fade ?? 1
    a[i + 20] = dress.cloth ?? 0xffffff
    a[i + 21] = dress.trim ?? 0xffffff
    a[i + 22] = dress.skin ?? 0xffffff
    a[i + 23] = dress.hair ?? 0xffffff
    a[i + 24] = dress.gore ?? 0
    a[i + 25] = dress.wet ?? 0
    a[i + 26] = dress.flash ?? 0
    a[i + 27] = dress.seed ?? 0
  }
}
const plain: Dress = {}

export const atlas = { w: 256, d: 256, h: 80 } as const

// 高さの近い断面を同じ段に集め、段の中では奥行きの近いものを同じ列に並べる。
export class Racks {
  private slabs: { z: number; h: number; rows: { y: number; d: number; x: number }[] }[] = []
  private top = 0
  place(w: number, d: number, h: number) {
    const height = Math.ceil(h / 4) * 4,
      depth = Math.ceil(d / 4) * 4
    if (w > atlas.w || depth > atlas.d || height > atlas.h) throw Error('断面の寸法が大きすぎます')
    const fresh = this.top + height <= atlas.h
    // 新しい段を作れなくなったら、高さや奥行きの合わない段の空きも使う。空け直すと全部を送り直すため。
    for (const slack of fresh ? [8] : [8, Infinity])
      for (const slab of this.slabs) {
        if (slab.h < h || slab.h > height + slack) continue
        for (const row of slab.rows)
          if (row.d >= d && row.d <= depth + slack && row.x + w <= atlas.w) {
            const x = row.x
            row.x += w
            return [x, row.y, slab.z] as const
          }
        const last = slab.rows.at(-1)!
        const y = last.y + last.d
        if (y + depth <= atlas.d) {
          slab.rows.push({ y, d: depth, x: w })
          return [0, y, slab.z] as const
        }
      }
    if (!fresh) return undefined
    const z = this.top
    this.slabs.push({ z, h: height, rows: [{ y: 0, d: depth, x: w }] })
    this.top += height
    return [0, 0, z] as const
  }
}
