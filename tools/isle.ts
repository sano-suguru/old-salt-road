// タイトルの遠景を描く。海の上に見える島の、肋骨のアーチと、その足元の都。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { clamp, mix, smooth } from '../src/core/math.ts'
import { isle } from '../src/render/isle.ts'
import { png } from './png.ts'
import { stale } from './stale.ts'
import { usage } from './usage.ts'

usage(`node tools/isle.ts
public/packs へ isle.png（光る前の絵）と isleGlow.png を描く。
isleGlow.png は、赤が胸の光、緑が窓の灯り、青が空の見える度合い。`)

const { w: W, row, moon, focal } = isle
type V = [number, number, number]

// 粒の模様。
const fract = (v: number) => v - Math.floor(v)
function hash3(x: number, y: number, z: number) {
  const a = fract(x * 0.3183099 + 0.1) * 17,
    b = fract(y * 0.3183099 + 0.1) * 17,
    c = fract(z * 0.3183099 + 0.1) * 17
  return fract(a * b * c * (a + b + c))
}
const hash2 = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
function noise3(x: number, y: number, z: number) {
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
function cloud3(x: number, y: number, z: number, n = 5) {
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
function cloud2(x: number, y: number) {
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
const melt = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
const egg = (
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
function limb(x: number, y: number, z: number, a: V, b: V, ra: number, rb: number) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  const t = clamp(
    ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz),
  )
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - mix(ra, rb, t)
}
const cr = Math.cos(0.62),
  sr = Math.sin(0.62)
const spin = (x: number, y: number, z: number): V => [cr * x - sr * z, y, sr * x + cr * z]
const back = (x: number, y: number, z: number): V => [cr * x + sr * z, y, -sr * x + cr * z]
const heart: V = [-1.2, 0.45, 0.45]
const ground = 1,
  bone = 2,
  tower = 4
// 肋骨の先の折れ方、手前と奥。
const tips = [1.75, 2.3, 2.62, 1.28, 2.5, 2.1, 1.5],
  backs = [1, 1.35, 1.35, 1.7, 1.35, 1, 1.35]
const ribX = (f: number) => -2.95 + f * 0.58,
  ribLean = (f: number) => (f - 3) * 0.085,
  ribBig = (f: number) => 1.95 - 0.062 * (f - 2.6) * (f - 2.6)
let kind = 0
function map(wx: number, wy: number, wz: number) {
  const x = cr * wx - sr * wz,
    y = wy,
    z = sr * wx + cr * wz
  // 岩山。横たわる体だとは分からないよう、大きく崩しておく。
  let d = egg(x, y, z, -1.2, -0.1, 0, 2.2, 0.92, 1.35)
  d = melt(d, egg(x, y, z, -4.65, 0.42, 0, 1.08, 0.92, 0.95), 0.5)
  d = melt(d, egg(x, y, z, -4.6, 1.3, 0.1, 0.17, 0.36, 0.2), 0.42)
  d = melt(d, egg(x, y, z, -3.92, 0.98, 0.1, 0.2, 0.27, 0.3), 0.35)
  d = melt(d, limb(x, y, z, [-3.8, 0.35, 0], [-2.7, 0.35, 0], 0.5, 0.6), 0.5)
  d = melt(d, egg(x, y, z, 1.2, -0.15, 0, 1.7, 0.66, 1.1), 0.7)
  d = melt(d, limb(x, y, z, [2.1, 0.25, 0.2], [3.75, 1.95, 0.1], 0.62, 0.34), 0.7)
  d = melt(d, limb(x, y, z, [3.75, 1.95, 0.1], [5, -0.1, 0.2], 0.34, 0.36), 0.35)
  d = melt(d, limb(x, y, z, [3.2, 0, 0.2], [4.4, 0.2, 0.2], 0.5, 0.5), 0.5)
  d = melt(d, limb(x, y, z, [2, 0.1, -0.7], [6.4, 0, -0.5], 0.5, 0.3), 0.6)
  d = melt(d, egg(x, y, z, -0.4, -0.55, 0.5, 6.6, 0.72, 1.9), 0.5)
  if (d < 0.75) {
    const rock = cloud3(x * 1.6, y * 2.2, z * 1.6),
      ridge = 1 - Math.abs(2 * noise3(x * 3.6 + 5, y * 1.2 + 5, z * 3.6 + 5) - 1)
    d += (0.5 - rock) * 0.6 - ridge * 0.1 * smooth(-0.1, 0.6, y)
  } else d -= 0.3
  // 胸に開いた口。奥で赤く光る。
  const gx = x - heart[0],
    gy = y - heart[1] - 0.05,
    gz = z - heart[2] - 0.72
  if (gx * gx + gy * gy + gz * gz < 4)
    d = Math.max(
      d,
      0.34 - Math.hypot(gx * (0.62 + 0.4 * noise3(x * 4, y * 4, z * 4)), gy * 1.7, gz),
    )
  let near = d * 0.62
  kind = ground
  // 都。胸の上と前の斜面に、尖った塔が寄り集まる。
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
    if (e < near) {
      near = e
      kind = tower
    }
  }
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
    if (e < near) {
      near = e
      kind = bone
    }
    const bk = backs[i]!,
      t2 = clamp(a < 0 && z < 0 ? a + 6.28319 : a, Math.PI - bk, 3.35),
      e2 =
        (Math.hypot(px, qy - Math.sin(t2) * big * 1.2, z - Math.cos(t2) * big * 0.86) -
          0.1 * (1 - 0.6 * smooth(3.1, Math.PI - bk, t2))) *
        0.75
    if (e2 < near) {
      near = e2
      kind = bone
    }
  }
  return near
}
const unit = (x: number, y: number, z: number): V => {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
const eye: V = [0, 0.09, 12]
const look = (px: number, py: number) => unit((px - W / 2) / focal, (row - py) / focal, -1)
const toMoon = look(moon.x, moon.y),
  light = unit(toMoon[0], toMoon[1] + 0.12, toMoon[2])
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// 空と霧。
function heaven(d: V, x: number, y: number): V {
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
const mist = (x: number, y: number): V => {
  const v = Math.exp(-Math.hypot((x - moon.x) * 0.6, y - row + 40) / 120)
  return [0.115 + 0.2 * v, 0.14 + 0.22 * v, 0.205 + 0.25 * v]
}
const curve = (v: number) => {
  const w = v / (1 + 0.3 * v)
  return mix(w, w * w * (3 - 2 * w) * 1.05, 0.55)
}
// 明るさの調子を整えて、画面の色にする。
function develop(c: V, x: number, y: number): V {
  const o: V = [curve(c[0]), curve(c[1]), curve(c[2])]
  const grey = o[0] * 0.3 + o[1] * 0.55 + o[2] * 0.15,
    dull = o[2] >= o[0] ? 0.42 : 0,
    // 段の境を散らす。
    speck = (hash2(x + 0.5, y + 7.5) - 0.5) / 255
  const last = (v: number, k: number) =>
    Math.sqrt(Math.max(mix(v, grey * k, dull) * 1.02 - 0.006, 0)) + speck
  return [last(o[0], 0.97), last(o[1], 1), last(o[2], 1.08)]
}

// 1画素。光る前の色と、胸の光、窓の灯り、空の見える度合いを返す。
function pixel(x: number, y: number) {
  const d = look(x + 0.5, y + 0.5),
    sky = heaven(d, x, y)
  let t = 7,
    hit = false,
    haze = 0
  for (let i = 0; i < 230; i++) {
    const px = eye[0] + d[0] * t,
      py = eye[1] + d[1] * t,
      pz = eye[2] + d[2] * t
    if (py < -0.02 || (py > 3.4 && d[1] >= 0) || t > 22) break
    const r = map(px, py, pz),
      s = spin(px, py, pz),
      g = Math.hypot(s[0] - heart[0], s[1] - heart[1] - 0.05, s[2] - heart[2] - 0.75)
    haze += (0.002 / (0.03 + g * g)) * Math.min(r, 0.15) * 6
    if (r < 0.0014 * t) {
      hit = true
      break
    }
    t += r * 0.8
  }
  if (!hit) return { c: sky, red: haze, window: 0, open: 1 }
  const p: V = [eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t]
  map(...p)
  const what = kind
  const e = 0.012,
    a = map(p[0] + e, p[1] - e, p[2] - e),
    b = map(p[0] - e, p[1] - e, p[2] + e),
    q = map(p[0] - e, p[1] + e, p[2] - e),
    f = map(p[0] + e, p[1] + e, p[2] + e)
  const n = unit(a - b - q + f, q + f - a - b, b + f - a - q)
  const along = (k: number) => map(p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k)
  const shut = clamp(along(0.12) / 0.12) * 0.6 + clamp(along(0.4) / 0.4) * 0.4
  let shade = 1,
    s = 0.05
  for (let i = 0; i < 22 && shade > 0.01; i++) {
    const k = map(p[0] + light[0] * s, p[1] + light[1] * s, p[2] + light[2] * s)
    shade = Math.min(shade, (8 * k) / s)
    s += clamp(k, 0.05, 0.3)
  }
  shade = clamp(shade)
  const tex = cloud3(p[0] * 11, p[1] * 11, p[2] * 11),
    beds = cloud3(p[0] * 3, p[1] * 14, p[2] * 3),
    sp = spin(...p)
  let own: V
  if (what === bone) {
    // 縦に走る深い筋と、横に入った割れ、根元の苔。
    const streak = 0.42 + 0.58 * smooth(0.3, 0.62, noise3(sp[0] * 34, sp[1] * 1.7, sp[2] * 5)),
      split = Math.abs(noise3(sp[0] * 5, sp[1] * 7 + 0.8 * tex, sp[2] * 5) - 0.5),
      moss = smooth(0.1, 1.2, sp[1] + 0.5 * tex),
      v = (0.3 + 1.1 * tex) * streak * (split < 0.022 ? 0.45 : 1)
    own = [0.6 * v * mix(0.5, 1, moss), 0.56 * v * mix(0.6, 1, moss), 0.48 * v * mix(0.5, 1, moss)]
  } else {
    const v = 0.6 + 0.8 * tex
    own = [mix(0.17, 0.3, beds) * v, mix(0.17, 0.28, beds) * v, mix(0.19, 0.28, beds) * v]
    if (n[1] > 0.55) {
      const grass = smooth(0.45, 0.6, cloud3(p[0] * 4, p[1] * 4, p[2] * 4)) * 0.8
      own = [mix(own[0], 0.09, grass), mix(own[1], 0.11, grass), mix(own[2], 0.1, grass)]
    }
  }
  const rim = Math.pow(1 - Math.max(-dot(n, d), 0), 3) * Math.max(0, dot(light, d) * 0.5 + 0.5),
    sun = Math.max(dot(n, light), 0) * shade * 1.25,
    fill = (0.45 + 0.55 * n[1]) * shut * 1.5,
    side = Math.max(0, (-0.5 * n[0] + 0.35 * n[1] + 0.8 * n[2]) / 1.0062) * shut * 0.95,
    edge = rim * shade * 0.75 * (what === bone ? 1.3 : 1)
  let c: V = [
    own[0] * (0.95 * sun + 0.105 * fill + 0.13 * side) + 0.5 * edge,
    own[1] * (1.05 * sun + 0.135 * fill + 0.16 * side) + 0.56 * edge,
    own[2] * (1.25 * sun + 0.215 * fill + 0.23 * side) + 0.66 * edge,
  ]
  // 胸の光は、骨の内側と周りの岩を下から照らす。
  const hx = heart[0] - sp[0],
    hy = heart[1] + 0.12 - sp[1],
    hz = heart[2] + 0.75 - sp[2],
    far = Math.hypot(hx, hy, hz),
    m = spin(...n)
  let red =
    haze * 0.5 +
    (own[0] * 2.1 * (Math.max(0, (m[0] * hx + m[1] * hy + m[2] * hz) / far) + 0.18)) /
      (0.35 + far * far * 1.5)
  let window = 0
  if (what === ground) {
    const v =
      Math.abs(cloud3(p[0] * 2.3 + 3, p[1] * 2.3 + 3, p[2] * 2.3 + 3) - 0.5) +
      0.12 * Math.abs(noise3(p[0] * 9, p[1] * 9, p[2] * 9) - 0.5)
    red += smooth(0.02, 0.004, v) * smooth(3.6, 0.4, far) * 1.2
  }
  if (what === tower) {
    const v = 0.3 + 0.7 * shut
    c = [0.05 * v + 0.24 * rim, 0.055 * v + 0.28 * rim, 0.075 * v + 0.34 * rim]
    red = haze * 0.5 + 0.17 / (0.3 + far * far)
    const u = (sp[0] + sp[2]) * 26,
      w = sp[1] * 22,
      fu = fract(u),
      fw = fract(w)
    if (
      hash2(Math.floor(u), Math.floor(w)) > 0.7 &&
      fu > 0.22 &&
      fu < 0.82 &&
      fw > 0.18 &&
      fw < 0.78 &&
      Math.abs(n[1]) < 0.4
    )
      window = 0.45 + 0.55 * hash2(Math.floor(u) + 3, Math.floor(w) + 3)
  }
  const bank = cloud3(p[0] * 0.7, p[1] * 2.6, p[2] * 0.4 + 2),
    fog =
      Math.max(
        1 - Math.exp(-t * 0.03),
        smooth(0.75, -0.05, p[1] + 0.55 * (bank - 0.5)) * (t > 8 ? 0.8 : 0.35),
      ) * 0.64,
    grey = mist(x, y)
  return {
    c: [mix(c[0], grey[0], fog), mix(c[1], grey[1], fog), mix(c[2], grey[2], fog)] as V,
    red: red * (1 - fog),
    window: window * (1 - fog * 0.5),
    open: 0,
  }
}
// 肋骨から肋骨へ渡した綱と、そこに吊った灯り。都の人が張った物なので、手前の肋骨どうしだけを結ぶ。
const ropes = [
  [0, 1.2, 1, 1.5, 0.3],
  [1, 1.05, 2, 1.32, 0.34],
  [2, 1.6, 4, 1.42, 0.5],
  [2, 0.92, 4, 0.8, 0.42],
  [4, 1.1, 5, 1.22, 0.3],
  [5, 0.8, 6, 0.95, 0.24],
] as const
const onRib = (i: number, t: number): V => {
  const big = ribBig(i),
    y = 0.05 + Math.sin(t) * big * 1.2,
    x = ribX(i) + ribLean(i) * (y - 0.05) + 0.1 * Math.sin((y - 0.05) * 1.7 + i)
  return [x, y, Math.cos(t) * big * 0.86 + 0.08]
}
const spot = (v: V) => {
  const [x, y, z] = back(...v),
    k = focal / (eye[2] - z)
  return [W / 2 + (x - eye[0]) * k, row - (y - eye[1]) * k] as const
}

if (isMainThread) {
  const job = stale(
    'isle',
    ['tools/isle.ts', 'src/render/isle.ts'],
    ['public/packs/isle.png', 'public/packs/isleGlow.png'],
  )
  if (!job.same) {
    const base = new Float32Array(W * row * 3),
      glow = new Float32Array(W * row * 3)
    let next = 0
    await Promise.all(
      Array.from(
        { length: Math.max(1, Math.min(8, os.availableParallelism())) },
        () =>
          new Promise<void>((ok, no) => {
            const w = new Worker(new URL(import.meta.url), { workerData: 'isle' })
            const send = () => (next < row ? w.postMessage(next++) : (void w.terminate(), ok()))
            w.on('error', no)
            w.on('message', (m: { y: number; base: Float32Array; glow: Float32Array }) => {
              base.set(m.base, m.y * W * 3)
              glow.set(m.glow, m.y * W * 3)
              send()
            })
            send()
          }),
      ),
    )
    // 綱と灯り。
    const put = (x: number, y: number, k: number, lamp: number) => {
      const i = (Math.round(y) * W + Math.round(x)) * 3
      if (x < 0 || y < 0 || x >= W || y >= row || i < 0 || i >= base.length) return
      for (let q = 0; q < 3; q++) base[i + q] = mix(base[i + q]!, [0.16, 0.17, 0.22][q]!, k)
      if (lamp) glow[i + 1] = Math.max(glow[i + 1]!, lamp)
    }
    for (const [i, s, j, t, sag] of ropes) {
      const a = onRib(i, s),
        b = onRib(j, t)
      for (let k = 0; k <= 260; k++) {
        const u = k / 260,
          v: V = [
            mix(a[0], b[0], u),
            mix(a[1], b[1], u) - sag * 4 * u * (1 - u),
            mix(a[2], b[2], u),
          ],
          [x, y] = spot(v)
        put(x, y, 0.75, 0)
        if (k % 26 === 13) {
          put(x, y + 1, 0.8, 0)
          put(x, y + 2, 0.8, 0.95)
          put(x, y + 3, 0.8, 0.7)
        }
      }
    }
    const out = path.resolve(import.meta.dirname, '../public/packs')
    fs.mkdirSync(out, { recursive: true })
    const save = (name: string, v: Float32Array) =>
      fs.writeFileSync(
        path.join(out, `${name}.png`),
        png(
          W,
          row,
          Uint8Array.from(v, (c) => clamp(Math.round(c * 255), 0, 255)),
        ),
      )
    save('isle', base)
    save('isleGlow', glow)
    job.done()
  }
} else if (workerData === 'isle')
  parentPort!.on('message', (y: number) => {
    const base = new Float32Array(W * 3),
      glow = new Float32Array(W * 3)
    for (let x = 0; x < W; x++) {
      const v = pixel(x, y)
      base.set(develop(v.c, x, y), x * 3)
      glow.set([Math.min(1, Math.sqrt(v.red) * 0.7), v.window, v.open], x * 3)
    }
    parentPort!.postMessage({ y, base, glow })
  })
