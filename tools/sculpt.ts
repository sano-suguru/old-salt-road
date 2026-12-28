// 島と体の形、空、霧。タイトルの遠景、見晴らし、結末の絵で共用する。
import { clamp, mix, smooth } from '../src/core/math.ts'

export type V = [number, number, number]
type Spot = { x: number; y: number }

// 粒の模様。
export const fract = (v: number) => v - Math.floor(v)
function hash3(x: number, y: number, z: number) {
  const a = fract(x * 0.3183099 + 0.1) * 17,
    b = fract(y * 0.3183099 + 0.1) * 17,
    c = fract(z * 0.3183099 + 0.1) * 17
  return fract(a * b * c * (a + b + c))
}
export const hash2 = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
export function noise3(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z)
  let f = x - i,
    g = y - j,
    h = z - k
  f = f * f * (3 - 2 * f)
  g = g * g * (3 - 2 * g)
  h = h * h * (3 - 2 * h)
  const span = (b: number, c: number) => hash3(i, b, c) * (1 - f) + hash3(i + 1, b, c) * f
  return (
    (span(j, k) * (1 - g) + span(j + 1, k) * g) * (1 - h) +
    (span(j, k + 1) * (1 - g) + span(j + 1, k + 1) * g) * h
  )
}
function noise2(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y)
  let f = x - i,
    g = y - j
  f = f * f * (3 - 2 * f)
  g = g * g * (3 - 2 * g)
  return (
    (hash2(i, j) * (1 - f) + hash2(i + 1, j) * f) * (1 - g) +
    (hash2(i, j + 1) * (1 - f) + hash2(i + 1, j + 1) * f) * g
  )
}
export function cloud3(x: number, y: number, z: number, n = 5) {
  let a = 0.5,
    s = 0
  for (let i = 0; i < n; i++) {
    s += a * noise3(x, y, z)
    x = x * 2.03 + 7.1
    y = y * 2.03 + 7.1
    z = z * 2.03 + 7.1
    a *= 0.5
  }
  return s
}
export function cloud2(x: number, y: number) {
  let a = 0.5,
    s = 0
  for (let i = 0; i < 6; i++) {
    s += a * noise2(x, y)
    const u = 1.6 * x - 1.2 * y + 3.7
    y = 1.2 * x + 1.6 * y + 3.7
    x = u
    a *= 0.5
  }
  return s
}

// 形。x が右、y が上、z が手前。
export const melt = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
export const egg = (
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  p: number,
  q: number,
  r: number,
) => {
  x -= a
  y -= b
  z -= c
  const k0 = Math.hypot(x / p, y / q, z / r),
    k1 = Math.hypot(x / (p * p), y / (q * q), z / (r * r))
  return (k0 * (k0 - 1)) / (k1 || 1e-6)
}
export function limb(x: number, y: number, z: number, a: V, b: V, ra: number, rb: number) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  const t = clamp(
    ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz),
  )
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(ra, rb, t)
}
export const unit = (x: number, y: number, z: number): V => {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export const heart: V = [-1.2, 0.45, 0.45]
// 肋骨の先の折れ方、手前と奥。
const tips = [1.75, 2.3, 2.62, 1.28, 2.5, 2.1, 1.5],
  backs = [1, 1.35, 1.35, 1.7, 1.35, 1, 1.35]
export const ribX = (f: number) => -2.95 + f * 0.58,
  ribLean = (f: number) => (f - 3) * 0.085,
  ribBig = (f: number) => 1.95 - 0.062 * (f - 2.6) * (f - 2.6)
// 都。胸の上と前の斜面に、尖った塔が寄り集まる。
export function spires(x: number, y: number, z: number) {
  const cx = Math.floor(x / 0.17),
    cz = Math.floor(z / 0.19),
    tx = cx * 0.17,
    tz = cz * 0.19,
    away = Math.hypot((tx + 1.2) * 0.62, (tz - 0.15) * 0.8)
  if (away < 1.15 && Math.hypot(x - heart[0], z - heart[2] - 0.55) > 0.42) {
    const tallness = hash2(cx, cz),
      dome = 1 - ((tx + 1.2) / 2.2) ** 2 - (tz / 1.35) ** 2,
      base = 0.72 * Math.sqrt(Math.max(0, dome)) - 0.12,
      tall = (0.13 + 0.42 * tallness * tallness) * (1.2 - 0.6 * away),
      wide = 0.045 + 0.022 * hash2(cx + 5, cz + 5),
      qx = Math.abs(x - tx - 0.085),
      qy = y - base,
      qz = Math.abs(z - tz - 0.095)
    const ax = qx - wide,
      ay = Math.abs(qy - tall / 2) - tall / 2,
      az = qz - wide
    let e =
      Math.hypot(Math.max(ax, 0), Math.max(ay, 0), Math.max(az, 0)) +
      Math.min(Math.max(ax, ay, az), 0)
    e = Math.min(
      e,
      Math.max(Math.max(qx, qz) * 0.9594 + (qy - tall) * 0.2822 - wide * 0.959, tall - qy),
    )
    e *= 0.6
    return e
  }
  return 1e9
}
// 肋骨のアーチ。near より遠い物は測らない。
export function arches(x: number, y: number, z: number, near: number) {
  for (let i = 0; i < 7; i++) {
    const big = ribBig(i),
      up = Math.max(y - 0.05, 0),
      px = x - ribX(i) - ribLean(i) * up - 0.1 * Math.sin((y - 0.05) * 1.7 + i)
    if (Math.abs(px) - 0.3 > near) continue
    const qy = y - 0.05,
      a = Math.atan2(qy / 1.2, z / 0.86),
      top = tips[i]!,
      t = clamp(a, -0.2, top)
    let thick =
      (0.105 + 0.025 * Math.sin(i * 2.1)) *
        (1 - 0.72 * smooth(0.55, top, t)) *
        (1 + 0.34 * cloud3(x * 6, y * 6, z * 6, 3)) +
      0.05 * smooth(0.5, 0, t)
    // 削り取られた跡。
    thick *= 1 - 0.2 * smooth(0.52, 0.8, noise3(t * 9 + i * 3, x * 6, 1))
    const e =
      (Math.hypot(px, qy - Math.sin(t) * big * 1.2, z - Math.cos(t) * big * 0.86) - thick) * 0.75
    near = Math.min(near, e)
    const bk = backs[i]!,
      t2 = clamp(a < 0 && z < 0 ? a + 6.28319 : a, Math.PI - bk, 3.35),
      e2 =
        (Math.hypot(px, qy - Math.sin(t2) * big * 1.2, z - Math.cos(t2) * big * 0.86) -
          0.1 * (1 - 0.6 * smooth(3.1, Math.PI - bk, t2))) *
        0.75
    near = Math.min(near, e2)
  }
  return near
}
// 空と霧。
export function heaven(d: V, x: number, y: number, moon: Spot): V {
  const up = Math.max(d[1], 0),
    m = Math.hypot(x - moon.x, y - moon.y),
    k = smooth(0, 0.3, up)
  const c: V = [mix(0.105, 0.012, k), mix(0.125, 0.017, k), mix(0.19, 0.04, k)]
  const n = cloud2(d[0] * 9, d[1] * 9) * 1.3,
    cl = cloud2(d[0] * 7 + 2 + n, up * 20 + n),
    cl2 = cloud2(d[0] * 16 + 4, up * 46 + 4),
    den = smooth(0.4, 0.74, cl * 0.75 + cl2 * 0.25)
  const a = Math.exp(-m / 62) * 0.95,
    b = Math.exp(-m / 170)
  c[0] += 0.3 * a + 0.12 * b
  c[1] += 0.36 * a + 0.15 * b
  c[2] += 0.48 * a + 0.24 * b
  const disc = smooth(47.5, 46, m)
  if (disc > 0) {
    const sea = cloud2((x - moon.x) * 0.045 + 9, (y - moon.y) * 0.045 + 9),
      v = (0.74 + 0.42 * smooth(0.35, 0.62, sea)) * (1 - 0.18 * smooth(20, 47, m))
    c[0] = mix(c[0], 0.92 * v, disc)
    c[1] = mix(c[1], 0.93 * v, disc)
    c[2] = mix(c[2], 0.86 * v, disc)
  }
  const lit = Math.exp(-m / 85) * (1 - 0.75 * smooth(0.5, 1, den)),
    thick = den * 0.9 * smooth(-0.02, 0.05, up + 0.03)
  c[0] = mix(c[0], mix(0.03, 0.4, lit), thick)
  c[1] = mix(c[1], mix(0.037, 0.44, lit), thick)
  c[2] = mix(c[2], mix(0.066, 0.52, lit), thick)
  if (hash2(x, y) > 0.9984 && den < 0.25) {
    const v = hash2(x + 9, y + 9) * smooth(30, 140, m)
    c[0] += 0.35 * v
    c[1] += 0.4 * v
    c[2] += 0.5 * v
  }
  return c
}
export const mist = (x: number, y: number, moon: Spot, row: number): V => {
  const v = Math.exp(-Math.hypot((x - moon.x) * 0.6, y - row + 40) / 120)
  return [0.115 + 0.2 * v, 0.14 + 0.22 * v, 0.205 + 0.25 * v]
}
const curve = (v: number) => {
  const w = v / (1 + 0.3 * v)
  return mix(w, w * w * (3 - 2 * w) * 1.05, 0.55)
}
// 明るさの調子を整えて、画面の色にする。
export function develop(c: V, x: number, y: number): V {
  const o: V = [curve(c[0]), curve(c[1]), curve(c[2])]
  const grey = o[0] * 0.3 + o[1] * 0.55 + o[2] * 0.15,
    dull = o[2] >= o[0] ? 0.42 : 0,
    // 段の境を散らす。
    speck = (hash2(x + 0.5, y + 7.5) - 0.5) / 255
  const last = (v: number, k: number) =>
    Math.sqrt(Math.max(mix(v, grey * k, dull) * 1.02 - 0.006, 0)) + speck
  return [last(o[0], 0.97), last(o[1], 1), last(o[2], 1.08)]
}
