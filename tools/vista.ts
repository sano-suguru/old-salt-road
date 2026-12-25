// タイトルの夜景を、実際の地形から描く。
// 使い方: node tools/vista.ts → public/packs/vista.png（光る前の絵）と vista.bin（光る所）
import fs from 'node:fs'
import path from 'node:path'
import { clamp, mix, smooth } from '../src/core/math.ts'
import { coast, places, size, veins } from '../src/world/chart.ts'
import { survey } from '../src/world/survey.ts'
import { png } from './png.ts'
import { stale } from './stale.ts'

const job = stale(
  'vista',
  [
    'tools/vista.ts',
    'src/world/chart.ts',
    'src/world/land.ts',
    'src/world/survey.ts',
    'src/world/regions',
  ],
  ['public/packs/vista.png', 'public/packs/vista.bin'],
)
if (job.same) process.exit()

const W = 640,
  H = 360,
  horizon = 128
const { land } = survey(1, [])
const base = new Float32Array(W * H * 3)
type Light = { at: number; a: number; b: number }
const glows: Light[] = [],
  lamps: Light[] = []
const put = (x: number, y: number, r: number, g: number, b: number) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return
  base.set([r, g, b], (y * W + x) * 3)
}
const noise = (x: number, y: number) => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return v - Math.floor(v)
}
const soft = (x: number, y: number) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, y - j)
  return (
    (noise(i, j) * (1 - u) + noise(i + 1, j) * u) * (1 - v) +
    (noise(i, j + 1) * (1 - u) + noise(i + 1, j + 1) * u) * v
  )
}
const cloudy = (x: number, y: number) =>
  soft(x, y) * 0.5 + soft(x * 2.1 + 7, y * 2.1) * 0.3 + soft(x * 4.3, y * 4.3 + 3) * 0.2

// 空。雲の裏の月明かりが、地平の近くと雲の縁に残る。
const moon = { x: 470, y: 34 }
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const u = clamp(y / horizon)
    const c = cloudy(x / 150 + 4, y / 26 + u * 1.6),
      edge = clamp(1 - Math.abs(c - 0.5) * 9)
    const m = Math.exp(-(((x - moon.x) / 150) ** 2) - ((y - moon.y) / 52) ** 2)
    const dark = smooth(0.42, 0.62, c)
    const r = mix(13, 46, u ** 1.7) + m * 46 + edge * (7 + m * 60),
      g = mix(17, 55, u ** 1.7) + m * 54 + edge * (8 + m * 66),
      b = mix(34, 86, u ** 1.7) + m * 66 + edge * (12 + m * 70)
    const k = 1 - dark * 0.42
    const star = noise(x * 1.7, y * 2.3) > 0.9978 && c < 0.45 ? 80 * (1 - u) * noise(x, y) : 0
    // 色の段を、升目の粒で崩す。
    const q = (v: number) => Math.round((v * k + star) / 5 + (((x + y) & 1) - 0.5) * 0.7) * 5
    put(x, y, q(r), q(g), q(b))
  }

// 血管までの距離と、陸か海かを、粗い升に求める。
const cell = 2,
  cols = Math.ceil(size.w / cell),
  rows = Math.ceil(size.h / cell)
const away = new Float32Array(cols * rows).fill(99),
  along = new Float32Array(cols * rows)
const trace = (v: readonly { x: number; y: number }[], thin: number) => {
  for (let i = 0; i + 1 < v.length; i++) {
    const a = v[i]!,
      b = v[i + 1]!,
      n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y))
    for (let k = 0; k <= n; k++) {
      // まっすぐな所も、土の下で曲がりくねらせる。
      const x0 = a.x + ((b.x - a.x) * k) / n,
        y0 = a.y + ((b.y - a.y) * k) / n
      const x = x0 + (soft(x0 / 22, y0 / 22) - 0.5) * 26 + (soft(x0 / 7, y0 / 7) - 0.5) * 7,
        y = y0 + (soft(x0 / 22 + 40, y0 / 22) - 0.5) * 26 + (soft(x0 / 7 + 9, y0 / 7) - 0.5) * 7
      const R = 9
      for (let j = -R; j <= R; j++)
        for (let q = -R; q <= R; q++) {
          const c = Math.floor(x / cell) + q,
            r = Math.floor(y / cell) + j
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue
          const d = Math.hypot((c + 0.5) * cell - x, (r + 0.5) * cell - y) + thin
          if (d >= away[r * cols + c]!) continue
          away[r * cols + c] = d
          along[r * cols + c] = Math.hypot(x - places.city.x, y - places.city.y)
        }
    }
  }
}
for (const v of veins) {
  trace(v, 0)
  // 細い枝。
  for (let i = 0; i + 1 < v.length; i++)
    for (let n = 0; n < 5; n++) {
      const u = noise(i * 7 + n, v.length),
        a = v[i]!,
        b = v[i + 1]!,
        x = mix(a.x, b.x, u),
        y = mix(a.y, b.y, u)
      const turn = Math.atan2(b.y - a.y, b.x - a.x) + (n & 1 ? 1 : -1) * (0.5 + noise(n, i) * 0.8),
        long = 40 + noise(i, n + 9) * 80
      trace(
        [
          { x, y },
          { x: x + Math.cos(turn) * long, y: y + Math.sin(turn) * long },
        ],
        2.4,
      )
    }
}
const solid = (x: number, y: number) => {
  let c = false
  for (let i = 0, j = coast.length - 1; i < coast.length; j = i++) {
    const a = coast[i]!,
      b = coast[j]!
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}
const sample = (field: Float32Array, x: number, y: number, none: number) => {
  const u = x / cell - 0.5,
    v = y / cell - 0.5,
    i = Math.floor(u),
    j = Math.floor(v)
  if (i < 0 || j < 0 || i + 1 >= cols || j + 1 >= rows) return none
  const f = u - i,
    g = v - j,
    k = j * cols + i
  return (
    (field[k]! * (1 - f) + field[k + 1]! * f) * (1 - g) +
    (field[k + cols]! * (1 - f) + field[k + cols + 1]! * f) * g
  )
}

// 渡し場の上空から、都の方を見る。
const eye = { x: places.ferry.x - 60, y: places.ferry.y + 130, z: 112 },
  aim = places.city
const turn = Math.atan2(aim.y - eye.y, aim.x - eye.x) - 0.12,
  ca = Math.cos(turn),
  sa = Math.sin(turn),
  focal = 520
const column = (x: number, y: number) => {
  const d = (x - eye.x) * ca + (y - eye.y) * sa,
    lat = -(x - eye.x) * sa + (y - eye.y) * ca
  return { d, x: W / 2 + (lat / d) * focal }
}
const mist: [number, number, number] = [44, 54, 84]
const top = new Int16Array(W).fill(H)
for (let d = 40; d < 1700; d *= 1.0052) {
  const far = 1 - Math.exp(-(((d - 40) / 720) ** 1.7))
  for (let sx = 0; sx < W; sx++) {
    if (top[sx]! <= horizon - 40) continue
    const lat = ((sx - W / 2) / focal) * d,
      x = eye.x + ca * d - sa * lat,
      y = eye.y + sa * d + ca * lat
    const dry = solid(x, y),
      h = dry ? land.height(x, y) : 0,
      water = !dry || land.water(x, y) > h
    // 林は、梢の高さで輪郭を作る。
    const wood =
      dry && !water
        ? smooth(0.44, 0.56, soft(x / 46, y / 46) * 0.7 + soft(x / 15, y / 15) * 0.3)
        : 0
    const i = Math.floor(x / 3.4),
      j = Math.floor(y / 3.4)
    const fx = x / 3.4 - i - 0.5,
      fy = y / 3.4 - j - 0.5
    const tree =
      wood > 0.3 ? wood * (3.5 + 4 * noise(i, j)) * Math.max(0, 1 - 1.5 * Math.hypot(fx, fy)) : 0
    const rough = water ? 0 : tree + (noise(Math.floor(x), Math.floor(y)) - 0.5) * 0.5
    const sy = Math.round(horizon + ((eye.z - h * 1.5 - rough) / d) * focal),
      from = Math.max(0, sy)
    if (from >= top[sx]!) continue
    let r: number, g: number, b: number
    if (water) {
      const wave =
        noise(Math.floor(x / 5), Math.floor(d / (1 + d * 0.004))) > 0.86 ? 16 * (1 - far) : 0
      const m = Math.exp(-(((sx - moon.x) / 70) ** 2)) * 18
      ;[r, g, b] = [15 + wave + m, 22 + wave + m, 42 + wave * 1.4 + m]
    } else {
      const e = land.height(x + 5, y - 7) - h
      const lit = clamp(0.9 + e * 0.24, 0.3, 2.1)
      const hue = soft(x / 60 + 9, y / 60)
      if (wood > 0.3) {
        const k = 0.62 + tree * 0.09
        ;[r, g, b] = [15 * k, 21 * k, 30 * k]
      } else;
      ;[r, g, b] = [(24 + 12 * hue) * lit, (28 + 8 * hue) * lit, (38 + 2 * hue) * lit]
    }
    r = mix(r, mist[0], far)
    g = mix(g, mist[1], far)
    b = mix(b, mist[2], far)
    const v = dry && !water ? sample(away, x, y, 99) : 99,
      reach = 1.5 + d * 0.0028
    for (let yy = from; yy < top[sx]!; yy++) {
      const q = 0.93 + noise(sx, yy) * 0.14
      put(sx, yy, r * q, g * q, b * q)
      if (v < reach * 7) {
        const vein = Math.exp(-((v / reach) ** 2)),
          halo = Math.exp(-v / (reach * 2.2)) * 0.26
        const power =
          (vein * (0.55 + 0.45 * noise(Math.floor(x / 3), Math.floor(y / 3))) + halo) *
          (1 - far * 0.55) *
          (1 - wood * 0.55)
        if (power > 0.03) glows.push({ at: yy * W + sx, a: sample(along, x, y, 0), b: power })
      }
    }
    const c = Math.hypot(x - aim.x, y - aim.y)
    const town = c < 130 ? 0.2 * (1 - c / 140) : 0,
      village = Math.hypot(x - places.village.x, y - places.village.y) < 34 ? 0.022 : 0
    if (!water && noise(Math.floor(x * 1.3), Math.floor(y * 1.3)) < town + village && from > 1) {
      const s = noise(x, y)
      lamps.push({
        at: (from - (d < 700 ? 1 : 2)) * W + sx,
        a: s,
        b: (s > 0.8 ? 1 : 0) + 0.5 * noise(y, x),
      })
    }
    top[sx] = from
  }
}
// 大聖堂と都の屋根。霧の向こうに、輪郭だけを見せる。
{
  const at = column(aim.x, aim.y),
    k = focal / at.d,
    foot = Math.round(horizon + ((eye.z - land.height(aim.x, aim.y) * 1.5) / at.d) * focal) + 1
  const ink = (h: number, side: number): [number, number, number] => {
    const f = 0.2 + 0.22 * clamp(1 - h / 60)
    return [
      mix(9, mist[0], f) + side * 12,
      mix(11, mist[1], f) + side * 13,
      mix(20, mist[2], f) + side * 17,
    ]
  }
  const block = (x0: number, x1: number, h0: number, h1: number, side = 0) => {
    for (let y = Math.round(foot - h1 * k); y < Math.round(foot - h0 * k); y++)
      for (let x = Math.round(at.x + x0 * k); x < Math.round(at.x + x1 * k); x++) {
        const rim = x >= Math.round(at.x + x1 * k) - 1 ? 1 : 0
        put(x, y, ...ink((foot - y) / k, side + rim))
      }
  }
  const spire = (x: number, w: number, h: number, tip: number) => {
    block(x - w / 2, x + w / 2, 0, h)
    for (let i = 0; i < tip; i += 0.35) {
      const q = (w / 2) * (1 - i / tip) ** 1.15
      block(x - q, x + q, h + i, h + i + 0.7)
    }
    // 角の小さな塔。
    for (const s of [-1, 1])
      for (let i = 0; i < tip * 0.3; i += 0.35) {
        const q = 1.6 * (1 - i / (tip * 0.3))
        block(x + (s * w) / 2 - q, x + (s * w) / 2 + q, h - 3 + i, h - 2.3 + i)
      }
  }
  for (let i = 0; i < 46; i++) {
    const x = (noise(i, 1) - 0.5) * 210,
      w = 5 + noise(i, 2) * 9,
      h = 5 + noise(i, 3) * 9 * (1 - Math.abs(x) / 150)
    block(x - w / 2, x + w / 2, 0, h)
    for (let q = 0; q < w / 2; q += 0.4)
      block(x - w / 2 + q, x + w / 2 - q, h + q * 1.3, h + q * 1.3 + 0.8)
  }
  // 身廊の屋根と控え壁。
  block(-20, 58, 0, 27)
  for (let q = 0; q < 9; q += 0.4) block(-18 + q * 0.3, 58 - q * 0.5, 27 + q, 27.8 + q)
  for (let i = 0; i < 7; i++) spire(-8 + i * 10, 2, 24, 9)
  spire(-34, 14, 62, 44)
  spire(-15, 14, 66, 48)
  spire(34, 6, 37, 34)
  for (let i = 0; i < 60; i++)
    lamps.push({
      at:
        Math.round(foot - (3 + noise(i, 3) * (i < 40 ? 24 : 58)) * k) * W +
        Math.round(at.x + (i < 40 ? noise(i, 7) * 76 - 18 : noise(i, 7) * 26 - 38) * k),
      a: noise(i, 5),
      b: 0.4,
    })
}
// 地平の霧の層。
for (let y = horizon - 6; y < H; y++)
  for (let x = 0; x < W; x++) {
    const m =
      0.34 *
      Math.exp(-(((y - horizon - 26) / 15) ** 2)) *
      smooth(0.3, 0.75, cloudy(x / 95, y / 13 + 20))
    const i = (y * W + x) * 3
    base[i] = mix(base[i]!, 58, m)
    base[i + 1] = mix(base[i + 1]!, 68, m)
    base[i + 2] = mix(base[i + 2]!, 98, m)
  }

const out = path.resolve(import.meta.dirname, '../public/packs')
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(
  path.join(out, 'vista.png'),
  png(
    W,
    H,
    Uint8Array.from(base, (v) => clamp(Math.round(v), 0, 255)),
  ),
)
// 位置3バイト、心臓からの遠さと強さを1バイトずつ。先頭に光の数を置く。
const bin = Buffer.alloc(8 + (glows.length + lamps.length) * 5)
bin.writeUInt32LE(glows.length, 0)
bin.writeUInt32LE(lamps.length, 4)
let at = 8
for (const [list, ka, kb] of [
  [glows, 255 / 1000, 200],
  [lamps, 255, 160],
] as const)
  for (const l of list) {
    bin.writeUIntLE(clamp(l.at, 0, W * H - 1), at, 3)
    bin[at + 3] = clamp(Math.round(l.a * ka), 0, 255)
    bin[at + 4] = clamp(Math.round(l.b * kb), 0, 255)
    at += 5
  }
fs.writeFileSync(path.join(out, 'vista.bin'), bin)
console.log('光る所', glows.length, '灯り', lamps.length)
job.done()
