import { chance, clamp, cloud, grain, step } from './grain.ts'
import { special, steps, tone } from './tones.ts'

// 建物、地面、木を 1/24 m の断面へ刻み、空でない所だけを小さな塊に分ける。
export const cell = 1 / 24
export const side = 16
type Brick = {
  // 模型の中での位置と大きさ（画素）。
  x: number
  y: number
  z: number
  w: number
  d: number
  h: number
  // 画素ごとに、色の番号と向きの番号を並べる。
  data: Uint8Array
}
// 距離は読み込んだ後に clearance で入れる。
type Block = { bricks: Brick[]; origin: readonly [number, number, number] }

// 形の式の答え。毎回オブジェクトを作らないよう、最も近い面をここへ書く。
export const hit = { d: 0, tone: 0, shade: 0, soft: 0 }
// 苔とツタを付けない材。
export const bare = 1
export type Form = (x: number, y: number, z: number) => void

export type Growth = {
  // ツタの多さ（0〜1）、苔の多さ、紅葉させるか、地面の草。
  ivy?: number
  moss?: number
  russet?: boolean
  grass?: number
  seed?: number
  // 部屋の中など、何も生やさない所。
  shelter?: (x: number, y: number, z: number) => boolean
}
// 向きを16×16通りの番号にする。0は「面の向きを使う」。
export function bearing(x: number, y: number, z: number) {
  const n = Math.abs(x) + Math.abs(y) + Math.abs(z)
  if (n < 1e-6) return 0
  let u = x / n,
    v = y / n
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]
  return Math.max(1, Math.round((u * 0.5 + 0.5) * 15) + 16 * Math.round((v * 0.5 + 0.5) * 15))
}
// 空の画素には、いちばん近い中身までの升の数を入れる。光線はその分をまとめて進む。
// 1行は最大16升。中身から縦・横・高さの3方向へ1升ずつ広げると、斜めも含む26近傍に届く。
export function clearance(data: Uint8Array, w: number, d: number, h: number) {
  const rows = new Uint16Array(d * h),
    spread = new Uint16Array(d * h),
    full = (1 << w) - 1
  let filled = 0
  for (let r = 0, at = 0; r < rows.length; r++) {
    let mask = 0
    for (let x = 0; x < w; x++, at += 2) if (data[at]) mask |= 1 << x
    rows[r] = mask
    if (mask === full) filled++
  }
  for (let distance = 1; filled < rows.length; distance++) {
    for (let r = 0; r < rows.length; r++) {
      let mask = rows[r]!
      if (r % d > 0) mask |= rows[r - 1]!
      if (r % d < d - 1) mask |= rows[r + 1]!
      spread[r] = (mask | (mask << 1) | (mask >> 1)) & full
    }
    let changed = false
    for (let r = 0; r < rows.length; r++) {
      const old = rows[r]!
      if (old === full) continue
      const mask = spread[r]! | (spread[r - d] ?? 0) | (spread[r + d] ?? 0)
      if (mask === old) continue
      changed = true
      rows[r] = mask
      if (mask === full) filled++
      // 初めて届いた升だけに距離を書き、中身の向きは残す。
      let added = mask ^ old
      while (added) {
        const x = 31 - Math.clz32(added)
        data[(r * w + x) * 2 + 1] = distance
        added ^= 1 << x
      }
    }
    if (!changed) {
      // 中身が一つもない塊。
      for (let i = 1; i < data.length; i += 2) data[i] = 64
      return
    }
  }
}

const band = (base: number, v: number) => base + clamp(Math.floor(v * steps), 0, steps - 1)
export function bake(
  lo: readonly [number, number, number],
  hi: readonly [number, number, number],
  form: Form,
  growth: Growth = {},
  // 粗い塊を飛ばすときに見込む、形の式の誤差（m）。
  slack = 0.14,
  detail?: (set: (x: number, y: number, z: number, ink: number, way: number) => void) => void,
): Block {
  const w = Math.ceil((hi[0] - lo[0]) / cell),
    d = Math.ceil((hi[1] - lo[1]) / cell),
    h = Math.ceil((hi[2] - lo[2]) / cell)
  const layer = w * d,
    n = layer * h
  // 0は空。形を刻む間は、色の帯と明るさを別に持つ。
  const kind = new Uint8Array(n),
    shade = new Uint8Array(n),
    plain = new Uint8Array(n)
  const block = 4,
    reach = block * cell * 0.87 + slack
  const X = (i: number) => lo[0] + (i + 0.5) * cell,
    Y = (j: number) => lo[1] + (j + 0.5) * cell,
    Z = (k: number) => lo[2] + (k + 0.5) * cell
  const coarse = 16
  for (let k1 = 0; k1 < h; k1 += coarse)
    for (let j1 = 0; j1 < d; j1 += coarse)
      for (let i1 = 0; i1 < w; i1 += coarse) {
        form(X(i1 + 7.5), Y(j1 + 7.5), Z(k1 + 7.5))
        if (hit.d > coarse * cell * 0.87 + slack * 2) continue
        for (let kk = k1; kk < Math.min(h, k1 + coarse); kk += block)
          for (let jj = j1; jj < Math.min(d, j1 + coarse); jj += block)
            for (let ii = i1; ii < Math.min(w, i1 + coarse); ii += block) {
              form(X(ii + 1.5), Y(jj + 1.5), Z(kk + 1.5))
              if (hit.d > reach) continue
              const deep = hit.d < -reach
              for (let k = kk; k < Math.min(h, kk + block); k++)
                for (let j = jj; j < Math.min(d, jj + block); j++)
                  for (let i = ii; i < Math.min(w, ii + block); i++) {
                    const at = i + j * w + k * layer
                    if (deep) {
                      kind[at] = special.cut
                      continue
                    }
                    form(X(i), Y(j), Z(k))
                    if (hit.d >= 0) continue
                    kind[at] = hit.d < -0.13 ? special.cut : hit.tone || special.cut
                    shade[at] = Math.round(clamp(hit.shade) * 255)
                    plain[at] = hit.soft
                  }
            }
      }

  // 0.17 m の粗い升に埋まり具合をまとめ、広い範囲の暗がりを求める。
  const cw = Math.ceil(w / block) + 2,
    cd = Math.ceil(d / block) + 2,
    ch = Math.ceil(h / block) + 2
  let fill = new Float32Array(cw * cd * ch)
  for (let k = 0, i0 = 0; k < h; k++)
    for (let j = 0; j < d; j++)
      for (let i = 0; i < w; i++, i0++)
        if (kind[i0]) fill[1 + (i >> 2) + (1 + (j >> 2)) * cw + (1 + (k >> 2)) * cw * cd]! += 1 / 64
  // 地面の下は埋まっているとみなす。
  for (let k = 0; k < ch; k++)
    if (lo[2] + (k - 0.5) * block * cell < -0.05) fill.fill(1, k * cw * cd, (k + 1) * cw * cd)
  const spread = (r: number) => {
    let from = fill
    for (const [stride, count] of [
      [1, cw],
      [cw, cd],
      [cw * cd, ch],
    ] as const) {
      const to = new Float32Array(from.length)
      for (let i = 0; i < from.length; i++) {
        const p = Math.floor(i / stride) % count
        let sum = 0
        for (let q = -r; q <= r; q++)
          sum += from[i + clamp(p + q, 0, count - 1) * stride - p * stride]!
        to[i] = sum / (2 * r + 1)
      }
      from = to
    }
    return from
  }
  const small = spread(1),
    large = spread(4)
  const dense = (map: Float32Array, i: number, j: number, k: number) => {
    // 粗い升の間を滑らかにつなぐ。
    const x = clamp(i / block + 0.5, 0, cw - 1.001),
      y = clamp(j / block + 0.5, 0, cd - 1.001),
      z = clamp(k / block + 0.5, 0, ch - 1.001)
    const a = Math.floor(x),
      b = Math.floor(y),
      c = Math.floor(z)
    let sum = 0
    for (let q = 0; q < 8; q++) {
      const u = q & 1,
        v = (q >> 1) & 1,
        t = q >> 2
      sum +=
        map[a + u + (b + v) * cw + (c + t) * cw * cd]! *
        (u ? x - a : 1 - x + a) *
        (v ? y - b : 1 - y + b) *
        (t ? z - c : 1 - z + c)
    }
    return sum
  }

  const ink = new Uint8Array(n),
    way = new Uint8Array(n)
  const full = (i: number, j: number, k: number) =>
    k < 0 ? 1 : i < 0 || j < 0 || i >= w || j >= d || k >= h ? 0 : kind[i + j * w + k * layer]
  const { ivy = 0, moss = 0.5, grass = 0, seed = 0, shelter } = growth
  type Leaf = [number, number, number, number, number]
  const leaves: Leaf[] = [],
    nests = new Set<number>()
  for (let k = 0, at = 0; k < h; k++)
    for (let j = 0; j < d; j++)
      for (let i = 0; i < w; i++, at++) {
        const own = kind[at]!
        if (!own) continue
        ink[at] = own > 240 ? own : own + 1
        if (
          full(i - 1, j, k) &&
          full(i + 1, j, k) &&
          full(i, j - 1, k) &&
          full(i, j + 1, k) &&
          full(i, j, k - 1) &&
          full(i, j, k + 1) &&
          full(i - 1, j - 1, k) &&
          full(i + 1, j - 1, k) &&
          full(i - 1, j + 1, k) &&
          full(i + 1, j + 1, k) &&
          full(i - 1, j, k + 1) &&
          full(i + 1, j, k + 1) &&
          full(i, j - 1, k + 1) &&
          full(i, j + 1, k + 1)
        ) {
          ink[at] = special.cut
          continue
        }
        const x = X(i),
          y = Y(j),
          z = Z(k)
        // 向きは刻んだ段からではなく、元の形の式から取る。瓦や石の1枚が1つの面に見える。
        // 瓦は1枚の幅で平均して屋根を1つの面として照らし、段は色で描く。
        const e = own === tone.slate ? 0.17 : cell * 0.6
        form(x + e, y, z)
        let nx = hit.d
        form(x - e, y, z)
        nx -= hit.d
        form(x, y + e, z)
        let ny = hit.d
        form(x, y - e, z)
        ny -= hit.d
        form(x, y, z + e)
        let nz = hit.d
        form(x, y, z - e)
        nz -= hit.d
        const l = Math.hypot(nx, ny, nz)
        if (l > 1e-5) {
          nx /= l
          ny /= l
          nz /= l
          way[at] = bearing(nx, ny, nz)
        }
        if (own > 240) continue
        const veil =
          1 -
          0.75 * dense(small, i + nx * 5, j + ny * 5, k + nz * 5) -
          0.85 * dense(large, i + nx * 11, j + ny * 11, k + nz * 11 + 2)
        let base = own,
          v = shade[at]! / 255
        const damp = step(1.5, 0, z + (cloud(x * 1.6, y * 1.6, seed) - 0.5) * 1.8)
        const soft = !plain[at] && !shelter?.(x, y, z)
        if (soft) {
          v -= 0.13 * damp * (nz < 0.6 ? 1 : 0)
          // 上を向いた面には苔の塊、壁の低い所と軒下にはカビを付ける。
          const cover =
            cloud(x * 0.8 + 9, y * 0.8 + 1 + seed, z * 0.8) +
            (chance(i >> 1, j >> 1, k >> 1) - 0.5) * 0.05
          if (nz > 0.3 && cover + moss * 0.3 > 0.74) {
            const gap = own === tone.slate && v < 0.2 ? 0.2 : 0
            base = tone.moss
            v = 0.34 - gap + 0.1 * step(0.4, 0.6, chance(i >> 1, j >> 1, 77)) + 0.7 * (cover - 0.5)
          } else if (nz < 0.5 && cover + moss * 0.2 + damp * 0.16 > 0.78 && base === tone.plaster) {
            base = tone.moss
            v *= 0.8
          } else if (
            ivy > 0 &&
            nz < 0.6 &&
            own === tone.bone &&
            cover + moss * 0.3 + damp * 0.2 > 0.8
          ) {
            // 骨には葉の代わりに苔の染みを付け、根元ほど広くする。
            base = tone.moss
            v = 0.3 + 0.45 * v
          }
        }
        v *= clamp(veil + 0.3, 0.35, 1)
        ink[at] = band(base, v)
        // 滑らかで明るい骨の上では、離れた葉が紙片に見えるので置かない。
        if (soft && ivy > 0 && own !== tone.bone) {
          const dense2 =
            cloud(x * 0.75 + seed * 3, y * 0.75 + seed, z * 0.55) + ivy - 0.26 * step(0.5, 8.5, z)
          // 葉は3画素の升に1枚までとし、葉どうしの間に暗い隙間を残す。
          const odds = clamp((dense2 - 0.71) * 6, 0, 0.92),
            nest = Math.floor(i / 3) + Math.floor(j / 3) * 4096 + Math.floor(k / 3) * 16777216
          if (!nests.has(nest) && chance(i, j, k + seed * 977) < 0.3) {
            nests.add(nest)
            if (chance(Math.floor(i / 3), Math.floor(j / 3), Math.floor(k / 3) + 77) < odds)
              leaves.push([i, j, k, at, clamp(veil, 0.45, 1) * (0.62 + 0.3 * odds)])
          }
        }
        if (
          grass > 0 &&
          nz > 0.7 &&
          (own === tone.earth || own === tone.mire || base === tone.moss)
        ) {
          const thick = cloud(x * 0.55, y * 0.55, 12 + seed) + grass
          if (
            thick > 0.8 &&
            chance(i, j, 9000 + seed) < (thick - 0.77) * (own === tone.earth ? 0.5 : 0.16)
          ) {
            const tall = 2 + Math.floor(chance(i, j, 9001) * 9 * clamp(thick - 0.35)),
              dry = grain(x * 0.8, y * 0.8, 31) > 0.42
            const lean = chance(i, j, 9002) * 2 - 1,
              lie = chance(i, j, 9003) * 2 - 1
            for (let q = 1; q <= tall; q++) {
              const g = i + Math.round((lean * q * q) / tall / 3),
                f = j + Math.round((lie * q * q) / tall / 3)
              if (g < 0 || f < 0 || g >= w || f >= d || k + q >= h) break
              const to = g + f * w + (k + q) * layer
              if (ink[to]) continue
              ink[to] = band(
                dry ? tone.hay : tone.moss,
                (0.16 + (0.5 * q) / tall) * clamp(veil + 0.1, 0.4, 1),
              )
              way[to] = bearing(lean * 0.4, 0.3 + lie * 0.3, 0.9)
            }
          }
        }
      }
  // 葉は面から1〜2画素浮かせた小さな束で置く。
  for (const [i, j, k, at, light] of leaves) {
    const code = way[at]! || 136
    let u = ((code & 15) / 15) * 2 - 1,
      v = ((code >> 4) / 15) * 2 - 1
    const z = 1 - Math.abs(u) - Math.abs(v)
    if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]
    const out = 1 + (chance(i, k, j) < 0.45 ? 1 : 0)
    const a = i + Math.round(u * 1.6 * out),
      b = j + Math.round(v * 1.6 * out),
      c = k + Math.round(Math.max(z, 0) * 1.2 * out)
    const pick = chance(j, k, i + 5),
      red = growth.russet && cloud(i * 0.02, j * 0.02, k * 0.02) > 0.5
    const hue = red ? tone.russet : pick > 0.86 ? tone.moss : tone.ivy
    const own = bearing(u * 0.8 + pick - 0.5, v * 0.8 + 0.25, Math.max(z, 0) + 0.35)
    for (const [e, f, g, tint] of [
      [0, 0, 0, 0],
      [Math.abs(u) > Math.abs(v) ? 0 : 1, Math.abs(u) > Math.abs(v) ? 1 : 0, 0, -0.04],
      [0, 0, 1, 0.12],
      [Math.abs(u) > Math.abs(v) ? 0 : 1, Math.abs(u) > Math.abs(v) ? 1 : 0, 1, 0.08],
    ] as const) {
      const p = a + e,
        q = b + f,
        r = c + g
      if (p < 0 || q < 0 || r < 0 || p >= w || q >= d || r >= h) continue
      const to = p + q * w + r * layer
      if (kind[to]) continue
      ink[to] = band(hue, clamp(light * (0.32 + pick * 0.62) + tint))
      way[to] = own
    }
  }

  detail?.((x, y, z, c, turn) => {
    const i = Math.floor((x - lo[0]) / cell),
      j = Math.floor((y - lo[1]) / cell),
      k = Math.floor((z - lo[2]) / cell)
    if (i < 0 || j < 0 || k < 0 || i >= w || j >= d || k >= h) return
    const at = i + j * w + k * layer
    if (kind[at]) return
    ink[at] = c
    way[at] = turn
  })

  const bricks: Brick[] = []
  for (let k0 = 0; k0 < h; k0 += side)
    for (let j0 = 0; j0 < d; j0 += side)
      for (let i0 = 0; i0 < w; i0 += side) {
        let a0 = w,
          a1 = -1,
          b0 = d,
          b1 = -1,
          c0 = h,
          c1 = -1,
          skin = false
        for (let k = k0; k < Math.min(h, k0 + side); k++)
          for (let j = j0; j < Math.min(d, j0 + side); j++)
            for (let i = i0; i < Math.min(w, i0 + side); i++) {
              const c = ink[i + j * w + k * layer]!
              if (!c) continue
              if (c !== special.cut) skin = true
              if (i < a0) a0 = i
              if (i > a1) a1 = i
              if (j < b0) b0 = j
              if (j > b1) b1 = j
              if (k < c0) c0 = k
              if (k > c1) c1 = k
            }
        if (!skin) continue
        const W = a1 - a0 + 1,
          D = b1 - b0 + 1,
          H = c1 - c0 + 1
        const data = new Uint8Array(W * D * H * 2)
        for (let k = 0, o = 0; k < H; k++)
          for (let j = 0; j < D; j++)
            for (let i = 0; i < W; i++) {
              const at = a0 + i + (b0 + j) * w + (c0 + k) * layer
              data[o++] = ink[at]!
              data[o++] = way[at]!
            }
        bricks.push({ x: a0, y: b0, z: c0, w: W, d: D, h: H, data })
      }
  return { bricks, origin: lo }
}
