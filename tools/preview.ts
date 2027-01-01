// 部品や人物を、ブラウザを使わずにゲームと同じ投影でPNGに描く。
// 人物などは sheet() を読み込んで使う。
import fs from 'node:fs'
import path from 'node:path'
import { bake, cell } from '../src/art/bake.ts'
import type { Part, Parts } from '../src/art/part.ts'
import { packs } from '../src/art/parts/index.ts'
import { look, row as rowOf, tones } from '../src/art/tones.ts'
import { has } from '../src/core/keys.ts'
import { png } from './png.ts'
import { usage } from './usage.ts'

// m は列ベクトル3本と原点。1画素の長さを掛けた行列で、断面の角 (0,0,0) が原点になる。
export type Shape = {
  w: number
  d: number
  h: number
  m: readonly number[]
  // 色 (0〜255) と、向き (-1〜1)、自ら光るか。空なら false を返す。
  read: (i: number, out: Float32Array) => boolean
}
const sinB = Math.sin((35 * Math.PI) / 180),
  cosB = Math.cos((35 * Math.PI) / 180)
const three = (f: (j: number) => number): [number, number, number] => [f(0), f(1), f(2)]
function invert(m: readonly number[]) {
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0, i = 0] = m
  const A = e * i - f * h,
    B = f * g - d * i,
    C = d * h - e * g,
    t = 1 / (a * A + b * B + c * C)
  return [
    A * t,
    (c * h - b * i) * t,
    (b * f - c * e) * t,
    B * t,
    (a * i - c * g) * t,
    (c * d - a * f) * t,
    C * t,
    (b * g - a * h) * t,
    (a * e - b * d) * t,
  ]
}
export type Light = { night?: boolean; ground?: boolean; back?: number }
type Axis = readonly [number, number, number]
// 視線を断面の座標へ移し、升を順に進む。
function cast(
  shapes: readonly Shape[],
  dir: Axis,
  right: Axis,
  down: Axis,
  W: number,
  H: number,
  ox: number,
  oy: number,
  scale: number,
  write: (at: number, t: number, s: Shape, i: number, face: number) => void,
) {
  const pixel = new Float32Array(7)
  for (const s of shapes) {
    const n = invert(s.m)
    let x0 = 1e9,
      x1 = -1e9,
      y0 = 1e9,
      y1 = -1e9
    for (let q = 0; q < 8; q++) {
      const a = q & 1 ? s.w : 0,
        b = q & 2 ? s.d : 0,
        c = q & 4 ? s.h : 0
      const p = three((j) => s.m[j]! * a + s.m[j + 3]! * b + s.m[j + 6]! * c + s.m[j + 9]!)
      const u = (p[0] * right[0] + p[1] * right[1] + p[2] * right[2]) * scale + ox,
        v = (p[0] * down[0] + p[1] * down[1] + p[2] * down[2]) * scale + oy
      x0 = Math.min(x0, u)
      x1 = Math.max(x1, u)
      y0 = Math.min(y0, v)
      y1 = Math.max(y1, v)
    }
    // invert は行と列が入れ替わった並びで返すので、読み方を合わせる。
    const L = (v: readonly number[]) => {
      const r = [
        n[0]! * v[0]! + n[3]! * v[1]! + n[6]! * v[2]!,
        n[1]! * v[0]! + n[4]! * v[1]! + n[7]! * v[2]!,
        n[2]! * v[0]! + n[5]! * v[1]! + n[8]! * v[2]!,
      ]
      return r
    }
    const D = L(dir)
    for (let j = 0; j < 3; j++) if (Math.abs(D[j]!) < 1e-7) D[j] = 1e-7
    for (let py = Math.max(0, Math.floor(y0)); py < Math.min(H, Math.ceil(y1)); py++)
      for (let px = Math.max(0, Math.floor(x0)); px < Math.min(W, Math.ceil(x1)); px++) {
        const u = (px + 0.5 - ox) / scale,
          v = (py + 0.5 - oy) / scale
        const world = [0, 1, 2].map(
          (j) => right[j]! * u + down[j]! * v - dir[j]! * 60 - s.m[j + 9]!,
        )
        const O = L(world)
        let t0 = -1e9,
          t1 = 1e9,
          face = 0
        const size = [s.w, s.d, s.h]
        for (let j = 0; j < 3; j++) {
          const a = -O[j]! / D[j]!,
            b = (size[j]! - O[j]!) / D[j]!
          const lo = Math.min(a, b)
          if (lo > t0) {
            t0 = lo
            face = j
          }
          t1 = Math.min(t1, Math.max(a, b))
        }
        if (t0 >= t1) continue
        const c = three((j) =>
          Math.max(0, Math.min(size[j]! - 1, Math.floor(O[j]! + D[j]! * (t0 + 1e-5)))),
        )
        let [i, jj, kk] = c,
          t = t0
        const go = D.map(Math.sign)
        const next = [0, 1, 2].map((j) => (c[j]! + (go[j]! > 0 ? 1 : 0) - O[j]!) / D[j]!),
          leap = D.map((q) => Math.abs(1 / q))
        for (;;) {
          const at = i + (jj + kk * s.d) * s.w
          if (s.read(at, pixel)) {
            write(px + py * W, t, s, at, face)
            break
          }
          if (next[0]! < next[1]! && next[0]! < next[2]!) {
            t = next[0]!
            next[0]! += leap[0]!
            i += go[0]!
            face = 0
            if (i < 0 || i >= s.w) break
          } else if (next[1]! < next[2]!) {
            t = next[1]!
            next[1]! += leap[1]!
            jj += go[1]!
            face = 1
            if (jj < 0 || jj >= s.d) break
          } else {
            t = next[2]!
            next[2]! += leap[2]!
            kk += go[2]!
            face = 2
            if (kk < 0 || kk >= s.h) break
          }
        }
      }
  }
}
// 1枚の絵の画素ごとの、手前の面までの奥行き、色、向き、光るかどうか。中央の足元が (cx, cy) に来る。
// pitch は見下ろす角度。省くと、ゲームと同じ35°。
export function trace(
  shapes: readonly Shape[],
  w: number,
  h: number,
  k: number,
  angle: number,
  cx: number,
  cy: number,
  pitch = (35 * Math.PI) / 180,
) {
  const cosA = Math.cos(angle),
    sinA = Math.sin(angle),
    sinP = Math.sin(pitch),
    cosP = Math.cos(pitch)
  const depth = new Float32Array(w * h).fill(-1e9),
    color = new Float32Array(w * h * 3),
    normal = new Float32Array(w * h * 3),
    // 0は空、1は面、2は自ら光る面。
    lit = new Uint8Array(w * h)
  const pixel = new Float32Array(7)
  // 奥へ向かう視線、画面の右、画面の下。
  const dir = [-sinA * cosP, -cosA * cosP, -sinP] as const,
    right = [cosA, -sinA, 0] as const,
    down = [sinA * sinP, cosA * sinP, -cosP] as const
  cast(shapes, dir, right, down, w, h, cx, cy, k, (at, t, s, i, face) => {
    if (-t <= depth[at]!) return
    depth[at] = -t
    s.read(i, pixel)
    let x = 0,
      y = 0,
      z = 0
    const own = [pixel[3]!, pixel[4]!, pixel[5]!]
    const l = Math.hypot(...own)
    const D = [0, 1, 2].map(
      (j) => s.m[j * 3]! * dir[0] + s.m[j * 3 + 1]! * dir[1] + s.m[j * 3 + 2]! * dir[2],
    )
    if (l < 0.3) own.fill(0)
    own[face]! -= Math.sign(D[face]!) * (l < 0.3 ? 1 : 0.3)
    for (let j = 0; j < 3; j++) {
      x += s.m[j * 3]! * own[j]!
      y += s.m[j * 3 + 1]! * own[j]!
      z += s.m[j * 3 + 2]! * own[j]!
    }
    const q = Math.hypot(x, y, z) || 1
    color.set([pixel[0]!, pixel[1]!, pixel[2]!], at * 3)
    normal.set([x / q, y / q, z / q], at * 3)
    lit[at] = pixel[6]! ? 2 : 1
  })
  return { depth, color, normal, lit, dir, right, down }
}
export function render(
  shapes: readonly Shape[],
  w: number,
  h: number,
  k: number,
  angle: number,
  { night = false, ground = true, back = night ? 0x14151f : 0x55564f }: Light = {},
  cx = w / 2,
  cy = h * 0.75,
) {
  const { depth, color, normal, lit, dir, right, down } = trace(shapes, w, h, k, angle, cx, cy)
  if (ground)
    for (let py = 0; py < h; py++)
      for (let px = 0; px < w; px++) {
        const at = px + py * w,
          v = (py + 0.5 - cy) / k
        // 地面 z=0 との交点までの距離。
        const z0 = down[2] * v + sinB * 60,
          hit = z0 / sinB
        if (-hit <= depth[at]!) continue
        depth[at] = -hit
        const g = night ? 30 : 74
        color.set([g, g * 0.96, g * 0.88], at * 3)
        normal.set([0, 0, 1], at * 3)
        lit[at] = 1
      }
  // 日影
  const sun = [-0.62, 0.5, 0.95],
    l = Math.hypot(...sun),
    S = three((j) => sun[j]! / l)
  const side = Math.hypot(S[0], S[1]),
    sr = [-S[1] / side, S[0] / side, 0] as const,
    sd = [
      S[1] * sr[2] - S[2] * sr[1],
      S[2] * sr[0] - S[0] * sr[2],
      S[0] * sr[1] - S[1] * sr[0],
    ] as const
  const M = 900,
    ms = Math.min(40, k)
  const shade = new Float32Array(M * M).fill(1e9)
  cast(shapes, [-S[0], -S[1], -S[2]], sr, sd, M, M, M / 2, M / 2, ms, (at, t) => {
    if (t < shade[at]!) shade[at] = t
  })
  const out = new Uint8Array(w * h * 3)
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const at = px + py * w
      if (!lit[at]) {
        out.set([(back >> 16) & 255, (back >> 8) & 255, back & 255], at * 3)
        continue
      }
      const c = color.subarray(at * 3, at * 3 + 3)
      if (lit[at] === 2) {
        out.set(c, at * 3)
        continue
      }
      const u = (px + 0.5 - cx) / k,
        v = (py + 0.5 - cy) / k,
        t = -depth[at]!
      const p = three((j) => right[j]! * u + down[j]! * v + dir[j]! * (t - 60))
      const N = normal.subarray(at * 3, at * 3 + 3)
      const a = Math.floor((p[0] * sr[0] + p[1] * sr[1] + p[2] * sr[2]) * ms + M / 2),
        b = Math.floor((p[0] * sd[0] + p[1] * sd[1] + p[2] * sd[2]) * ms + M / 2)
      const far = 60 - (p[0] * S[0] + p[1] * S[1] + p[2] * S[2])
      const open = a < 0 || b < 0 || a >= M || b >= M || shade[a + b * M]! > far - 0.12
      const day = Math.max(0, N[0]! * S[0] + N[1]! * S[1] + N[2]! * S[2]) * (open ? 1 : 0)
      const zu = py > 0 ? depth[at - w]! : -1e9
      const rim = depth[at]! - zu > 0.16 ? 0.35 : 0
      const sky = 0.62 + 0.38 * N[2]!
      const L = night
        ? [0.42 * day + 0.3 * sky, 0.46 * day + 0.32 * sky, 0.72 * day + 0.52 * sky]
        : [1.55 * day + 0.42 * sky, 1.35 * day + 0.5 * sky, 1.05 * day + 0.72 * sky]
      for (let j = 0; j < 3; j++) {
        const q = (c[j]! / 255) * (1 + rim) * L[j]!
        out[at * 3 + j] = Math.min(
          255,
          Math.round(255 * (q > 0.62 ? 0.62 + 0.38 * (1 - Math.exp(-(q - 0.62) / 0.5)) : q)),
        )
      }
    }
  return out
}
export function save(file: string, w: number, h: number, rgb: Uint8Array) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, png(w, h, rgb))
}
// 同じ大きさの絵を横に cols 枚ずつ並べる。scale は整数倍の拡大。
export function sheet(
  file: string,
  tiles: Uint8Array[],
  w: number,
  h: number,
  cols: number,
  scale = 1,
) {
  const R = Math.ceil(tiles.length / cols),
    W = w * cols * scale,
    H = h * R * scale
  const out = new Uint8Array(W * H * 3)
  tiles.forEach((t, n) => {
    const x0 = (n % cols) * w,
      y0 = Math.floor(n / cols) * h
    for (let y = 0; y < h * scale; y++)
      for (let x = 0; x < w * scale; x++) {
        const from = (Math.floor(x / scale) + Math.floor(y / scale) * w) * 3,
          to = (x0 * scale + x + (y0 * scale + y) * W) * 3
        out[to] = t[from]!
        out[to + 1] = t[from + 1]!
        out[to + 2] = t[from + 2]!
      }
  })
  save(file, W, H, out)
}
const inks = tones()
// 部品をその場で刻み、描く形へ直す。
export const shapeOf = (p: Part, ...rest: Rest) =>
  shaped(bake(p.lo, p.hi, p.form, p.growth, p.slack, p.detail), ...rest)
type Rest = [row?: number, cut?: number, turn?: number, x?: number, y?: number]
// 刻んだ断面を描く形へ直す。cut より上は切り落とす。
export function shaped(
  { bricks, origin }: ReturnType<typeof bake>,
  ...[row = 0, cut = Infinity, turn = 0, x = 0, y = 0]: Rest
): Shape[] {
  const c = Math.cos(turn) * cell,
    s = Math.sin(turn) * cell
  return bricks.flatMap((b) => {
    const u = origin[0] / cell + b.x,
      v = origin[1] / cell + b.y,
      z = origin[2] + b.z * cell
    const h = Math.min(b.h, Math.floor((cut - z) / cell))
    if (h <= 0) return []
    return [
      {
        w: b.w,
        d: b.d,
        h,
        m: [c, s, 0, -s, c, 0, 0, 0, cell, x + u * c - v * s, y + u * s + v * c, z],
        read: (i: number, out: Float32Array) => {
          const ink = b.data[i * 2]!
          if (!ink) return false
          const way = b.data[i * 2 + 1]!,
            at = (row * 256 + ink) * 4
          out[0] = inks[at]!
          out[1] = inks[at + 1]!
          out[2] = inks[at + 2]!
          out[6] = inks[at + 3] === 255 ? 1 : 0
          if (way) {
            let q = (way & 15) / 7.5 - 1,
              r = (way >> 4) / 7.5 - 1
            const t = 1 - Math.abs(q) - Math.abs(r)
            if (t < 0)
              [q, r] = [(1 - Math.abs(r)) * (q < 0 ? -1 : 1), (1 - Math.abs(q)) * (r < 0 ? -1 : 1)]
            const l = Math.hypot(q, r, t)
            out[3] = q / l
            out[4] = r / l
            out[5] = t / l
          } else out[3] = out[4] = out[5] = 0
          return true
        },
      },
    ]
  })
}
if (import.meta.main) {
  usage(`node tools/preview.ts <部品名…> [--k=48] [--night] [--look=village] [--cut=0.9] [--dirs=2]
coverage/preview/ へ描く。`)
  const args = process.argv.slice(2),
    option = (n: string, d: string) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d
  const night = args.includes('--night'),
    k = Number(option('k', '48')),
    dirs = Number(option('dirs', '2')),
    cut = Number(option('cut', 'Infinity')),
    tint = option('look', 'plain')
  if (!has(look, tint)) throw Error('色違いがない ' + tint)
  const row = rowOf(look[tint], night ? 'night' : 'day')
  const all: Record<string, Part> = Object.assign(
    {},
    ...Object.values(packs as Record<string, Parts>),
  )
  for (const name of args.filter((a) => !a.startsWith('--'))) {
    const p = all[name]
    if (!p) throw Error('部品がない ' + name)
    const shapes = shapeOf(p, row, cut)
    const r = Math.max(...p.lo.slice(0, 2).map(Math.abs), ...p.hi.slice(0, 2).map(Math.abs)),
      tall = Math.min(p.hi[2], cut)
    const w = Math.ceil(r * 2.3 * k + 20),
      h = Math.ceil((r * 2.4 * sinB + tall * cosB) * k + 20)
    const cy = Math.ceil((r * 1.2 * sinB + tall * cosB) * k + 8)
    const tiles = Array.from({ length: dirs }, (_, i) =>
      render(
        shapes,
        w,
        h,
        k,
        ((30 + i * (dirs === 2 ? 180 : 90)) * Math.PI) / 180,
        { night },
        w / 2,
        cy,
      ),
    )
    const file = path.resolve('coverage/preview', `${name}.png`)
    sheet(file, tiles, w, h, Math.min(2, dirs))
    console.log(file, `${w * Math.min(2, dirs)}×${h * Math.ceil(dirs / 2)}`)
  }
}
