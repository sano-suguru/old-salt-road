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
  // 向きと艶。血と金属は艶で灯りを返す。
  normals: Uint8Array
}
export const slot = { cloth: 1, trim: 2, skin: 3, hair: 4, ember: 5 } as const
// 染料で塗る画素は明るさだけを保つ。色は個体の値を掛ける。
export const dyed = (which: number, shade = 1) =>
  (which << 24) | (Math.round(Math.max(0, Math.min(1.6, shade)) * 159) * 0x010101)
// 体の裂け目からのぞく神の血。自ら光り、鼓動に合わせて明滅する。
export const ember = (c: number) => ((slot.ember << 24) | c) >>> 0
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
  // 外に空の 2 画素を足し、縁でも同じ添字の差で周囲を調べる。
  const row = w + 4,
    layer = row * (d + 4),
    solid = new Uint8Array(layer * (h + 4))
  for (let z = 0, i = 0; z < h; z++)
    for (let y = 0; y < d; y++) {
      const start = (z + 2) * layer + (y + 2) * row + 2
      for (let x = 0; x < w; x++, i++) if (ink[i]) solid[start + x] = 1
    }
  // 足し合わせる順と精度を保つため、z、y、x の順に倍精度のまま並べる。
  const samples: { offset: number; x: number; y: number; z: number }[] = []
  for (let z = -2; z <= 2; z++)
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) {
        const r = x * x + y * y + z * z
        if (r && r <= 6)
          samples.push({ offset: x + y * row + z * layer, x: x / r, y: y / r, z: z / r })
      }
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
        const p = x + 2 + (y + 2) * row + (z + 2) * layer
        if (
          solid[p - 1] &&
          solid[p + 1] &&
          solid[p - row] &&
          solid[p + row] &&
          solid[p - layer] &&
          solid[p + layer]
        )
          continue
        let nx = 0,
          ny = 0,
          nz = 0
        for (const s of samples) {
          if (solid[p + s.offset]) continue
          nx += s.x
          ny += s.y
          nz += s.z
        }
        const length = Math.hypot(nx, ny, nz) || 1
        const flat = length < 0.8 ? 0 : 1 / length
        normals[at] = 128 + Math.round(nx * flat * 127)
        normals[at + 1] = 128 + Math.round(ny * flat * 127)
        normals[at + 2] = 128 + Math.round(nz * flat * 127)
      }
  return { w, d, h, unit, pivot, colors, normals }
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
  // 主人公の体の終わりと、そばに詰め寄る者の体の終わり。
  front = 0
  close = 0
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
