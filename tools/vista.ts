// 高い所からの眺めと結末の絵を、実際の地形から描く。
import fs from 'node:fs'
import path from 'node:path'
import { clamp, mix, smooth } from '../src/core/math.ts'
import { coast, places, size, veins } from '../src/world/chart.ts'
import { marksOf, outlooks, spread } from '../src/world/outlooks.ts'
import { survey } from '../src/world/survey.ts'
import { png } from './png.ts'
import { arches, cloud2, cloud3, dot, egg, noise3, spires, unit, type V } from './sculpt.ts'
import { stale } from './stale.ts'
import { usage } from './usage.ts'

usage(`node tools/vista.ts
public/packs へ、場所ごとの昼と夜の眺め outlook-場所-Day.png・outlook-場所-Night.png と、
楔の立つ位置 outlook.json、大地を走る神の血 outlook-場所.bin を描く。`)

const job = stale(
  'vista',
  [
    'tools/vista.ts',
    'tools/sculpt.ts',
    'src/world/chart.ts',
    'src/world/land.ts',
    'src/world/survey.ts',
    'src/world/outlooks.ts',
    'src/world/regions',
  ],
  [
    ...Object.keys(outlooks).flatMap((id) => [
      `outlook-${id}-Day.png`,
      `outlook-${id}-Night.png`,
      `outlook-${id}.bin`,
    ]),
    'outlook.json',
    'endStop.png',
    'endGuard.png',
  ].map((f) => `public/packs/${f}`),
)
if (job.same) process.exit()

const W = 640,
  // 肋骨の形の1が、何mに当たるか。
  unitSize = 62
const { land } = survey(1, [])
type Rgb = [number, number, number]
type Light = { at: number; a: number; b: number }
type Tone = { high: Rgb; low: Rgb; glare: Rgb; mist: Rgb; bank: Rgb; land: Rgb }
const night: Tone = {
  high: [15, 17, 26],
  low: [54, 59, 76],
  glare: [0.86, 0.94, 1.14],
  mist: [50, 55, 71],
  bank: [64, 69, 87],
  land: [1.12, 1.04, 0.86],
}
const day: Tone = {
  high: [78, 85, 98],
  low: [184, 171, 150],
  glare: [1.2, 1.08, 0.84],
  mist: [150, 145, 137],
  bank: [184, 176, 160],
  land: [3.7, 2.95, 2.5],
}
// 結末の二つの空。鼓動の止まった朝と、静かな夜。
const dawn: Tone = {
  high: [74, 82, 104],
  low: [220, 176, 146],
  glare: [1.3, 0.96, 0.62],
  mist: [186, 160, 148],
  bank: [214, 186, 166],
  land: [2.9, 2.3, 2.1],
}
const calm: Tone = { ...night, high: [11, 14, 23], low: [48, 56, 74] }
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

const step = (p: V, d: V, k: number): V => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k]

type Sight = {
  eye: { x: number; y: number; z: number }
  turn: number
  focal: number
  horizon: number
  // 地面を描き始める距離。
  first: number
  tall?: number
  moon?: { x: number; y: number }
  t: Tone
}
function paint({
  eye,
  turn,
  focal,
  horizon,
  first,
  tall: H = 360,
  moon = { x: 470, y: 34 },
  t,
}: Sight) {
  const base = new Float32Array(W * H * 3)
  const glows: Light[] = [],
    lamps: Light[] = [],
    { mist } = t,
    aim = places.city
  const ca = Math.cos(turn),
    sa = Math.sin(turn)
  const put = (x: number, y: number, r: number, g: number, b: number) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return
    base.set([r, g, b], (y * W + x) * 3)
  }
  // 空。雲の裏の光が、雲の縁と地平の近くに残る。
  const dark = t === night || t === calm
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = clamp(y / horizon),
        m = Math.hypot((x - moon.x) * 0.72, y - moon.y),
        high = ((horizon - y) / 360) * 7.4
      const n = cloud2(x / 76, high * 0.5) * 1.3,
        den = smooth(
          0.4,
          0.74,
          cloud2(x / 98 + 2 + n, high + n) * 0.75 + cloud2(x / 43 + 4, high * 2.3 + 4) * 0.25,
        ),
        glow = Math.exp(-m / 52) * 0.8 + Math.exp(-m / 150) * 0.42,
        lit = Math.exp(-m / 120) * (1 - 0.8 * smooth(0.45, 1, den)),
        star = dark && den < 0.25 && noise(x * 1.7, y * 2.3) > 0.9978 ? 80 * (1 - u) : 0
      const c = [0, 1, 2].map((q) => {
        const open = mix(t.high[q]!, t.low[q]!, u ** 1.7) + glow * 62 * t.glare[q]!,
          bank =
            mix(t.high[q]! * 0.62, t.low[q]! * 0.62, u ** 1.3) +
            lit * (dark ? 74 : 104) * t.glare[q]!
        return mix(open, bank, den * 0.92) + star + (noise(x + q, y) - 0.5) * 2.4
      })
      put(x, y, c[0]!, c[1]!, c[2]!)
    }

  const column = (x: number, y: number) => {
    const d = (x - eye.x) * ca + (y - eye.y) * sa,
      lat = -(x - eye.x) * sa + (y - eye.y) * ca
    return { d, x: W / 2 + (lat / d) * focal }
  }
  const top = new Int16Array(W).fill(H)
  for (let d = first; d < 1700; d *= 1.0052) {
    const far = 1 - Math.exp(-(((d - first) / 720) ** 1.7))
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
      const fx = x / 3.4 - i - 0.5 - (noise(i + 31, j) - 0.5) * 0.62,
        fy = y / 3.4 - j - 0.5 - (noise(i, j + 17) - 0.5) * 0.62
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
        ;[r, g, b] = [
          (15 + wave + m) * t.land[0],
          (22 + wave + m) * t.land[1],
          (42 + wave * 1.4 + m) * t.land[2],
        ]
      } else {
        const e = land.height(x + 5, y - 7) - h
        const lit = clamp(0.9 + e * 0.24, 0.3, 2.1)
        const hue = soft(x / 60 + 9, y / 60)
        if (wood > 0.3) {
          const k = (0.5 + tree * 0.1) * (1 - fx * ca - fy * sa) * (0.8 + 0.4 * noise(j, i))
          ;[r, g, b] = [17 * k, 22 * k, 23 * k]
        } else [r, g, b] = [(17 + 17 * hue) * lit, (27 + 9 * hue) * lit, (34 - 4 * hue) * lit]
        r *= t.land[0]
        g *= t.land[1]
        b *= t.land[2]
      }
      r = mix(r, mist[0], far)
      g = mix(g, mist[1], far)
      b = mix(b, mist[2], far)
      const v = dry && !water ? sample(away, x, y, 99) : 99,
        // 近くの筋は、川のように広がらない幅に抑える。
        reach = Math.min(1.5 + d * 0.0028, 0.35 + d * 0.0075)
      for (let yy = from; yy < top[sx]!; yy++) {
        const q = 0.93 + noise(sx, yy) * 0.14
        put(sx, yy, r * q, g * q, b * q)
        if (v < reach * 7) {
          const vein = Math.exp(-((v / reach) ** 2)),
            halo = Math.exp(-v / (reach * 2.2)) * 0.26
          const power =
            (vein * (0.55 + 0.45 * noise(Math.floor(x / 3), Math.floor(y / 3))) + halo) *
            (1 - far * 0.55) *
            (1 - wood * 0.8)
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
  // 都をまたぐ肋骨と、その間に寄り集まる塔。タイトルの島と同じ形を、霧の向こうに見せる。
  {
    const at = column(aim.x, aim.y),
      low = land.height(aim.x, aim.y) * 1.5,
      foot = horizon + ((eye.z - low) / at.d) * focal,
      wide = Math.ceil((3.9 * unitSize * focal) / at.d)
    // 体の軸。頭は城塞の側にある。
    const ex = places.city.x - places.fortress.x,
      ey = places.city.y - places.fortress.y,
      el = Math.hypot(ex, ey),
      ax = ex / el,
      ay = ey / el
    const into = (x: number, y: number, z: number): V => [
      (x * ax + y * ay) / unitSize,
      z / unitSize,
      (x * ay - y * ax) / unitSize,
    ]
    const from = into(eye.x - aim.x, eye.y - aim.y, eye.z - low),
      ray = (sx: number, sy: number) => {
        const lat = (sx + 0.5 - W / 2) / focal
        return unit(...into(ca - sa * lat, sa + ca * lat, (horizon - sy - 0.5) / focal))
      }
    from[0] -= 1.2
    const sun = ray(moon.x, moon.y - 30),
      start = at.d / unitSize - 3.8
    let kind = 0
    const map = ([x, y, z]: V) => {
      let d = egg(x, y, z, -1.2, -0.12, 0, 2.5, 0.72, 1.5)
      if (d < 0.6) d += (0.5 - cloud3(x * 1.6, y * 2.2, z * 1.6)) * 0.5
      let near = d * 0.62
      kind = 0
      const e = spires(x, y, z)
      if (e < near) {
        near = e
        kind = 1
      }
      const r = arches(x, y, z, near)
      if (r < near) {
        near = r
        kind = 2
      }
      return near
    }
    for (let y = Math.max(0, Math.floor(foot - wide)); y < Math.min(H, foot + 3); y++)
      for (let x = Math.max(0, Math.floor(at.x - wide)); x < Math.min(W, at.x + wide); x++) {
        const d = ray(x, y)
        let k = start,
          hit = false
        for (let i = 0; i < 150 && k < start + 8; i++) {
          const r = map(step(from, d, k))
          if (r < 0.006) {
            hit = true
            break
          }
          k += r * 0.85
        }
        if (!hit) continue
        const p = step(from, d, k)
        map(p)
        const what = kind,
          e = 0.02,
          a = map([p[0] + e, p[1] - e, p[2] - e]),
          b = map([p[0] - e, p[1] - e, p[2] + e]),
          q = map([p[0] - e, p[1] + e, p[2] - e]),
          f = map([p[0] + e, p[1] + e, p[2] + e]),
          n = unit(a - b - q + f, q + f - a - b, b + f - a - q),
          shut = clamp(map(step(p, n, 0.22)) / 0.22) * 0.7 + 0.3
        const grain = cloud3(p[0] * 9, p[1] * 9, p[2] * 9),
          streak = 0.6 + 0.4 * smooth(0.3, 0.62, noise3(p[0] * 30, p[1] * 1.7, p[2] * 5)),
          own = what === 2 ? 0.95 * (0.5 + grain) * streak : what === 1 ? 0.2 : 0.3 + 0.3 * grain
        const lit = Math.max(0, dot(n, sun)) * 0.9 + (0.42 + 0.4 * n[1]) * shut * 0.62,
          rim =
            (1 - Math.max(0, -dot(n, d))) ** 3 *
            Math.max(0, dot(sun, d)) *
            (what === 2 ? 0.5 : 0.3),
          haze = 0.2 + 0.62 * smooth(0.75, -0.05, p[1]),
          warm = what === 2 ? [1.06, 1, 0.9] : [0.92, 0.95, 1]
        const c = [0, 1, 2].map((v) =>
          mix(own * lit * t.low[v]! * 0.92 * warm[v]! + rim * t.low[v]! + 4, mist[v]!, haze),
        )
        // 根元は、後ろの土地へ溶け込ませる。
        const i = (y * W + x) * 3,
          thin = smooth(0.3, -0.04, p[1])
        for (let v = 0; v < 3; v++) base[i + v] = mix(c[v]!, base[i + v]!, thin)
        // 窓の灯りと、肋骨に吊った灯り。
        const hung = what === 2 && p[1] > 0.12 && x % 5 === 2 && noise(x * 2.1, y * 1.3) > 0.9
        if (hung || (what === 1 && Math.abs(n[1]) < 0.4 && noise(x * 1.3, y * 2.1) > 0.94))
          lamps.push({ at: y * W + x, a: 0.72 + 0.28 * noise(x, y), b: 0.5 })
      }
  }
  // 地平の霧の層。
  for (let y = horizon - 6; y < H; y++)
    for (let x = 0; x < W; x++) {
      const m =
        0.34 *
        Math.exp(-(((y - horizon - 26) / 15) ** 2)) *
        smooth(0.3, 0.75, cloudy(x / 95, y / 13 + 20))
      const i = (y * W + x) * 3
      base[i] = mix(base[i]!, t.bank[0], m)
      base[i + 1] = mix(base[i + 1]!, t.bank[1], m)
      base[i + 2] = mix(base[i + 2]!, t.bank[2], m)
    }

  return { base, glows, lamps, column }
}
const out = path.resolve(import.meta.dirname, '../public/packs')
fs.mkdirSync(out, { recursive: true })
const save = (name: string, base: Float32Array) =>
  fs.writeFileSync(
    path.join(out, `${name}.png`),
    png(
      W,
      base.length / W / 3,
      Uint8Array.from(base, (v) => clamp(Math.round(v), 0, 255)),
    ),
  )
// 渡し場の上空から、都の方を見る。
const above = { x: places.ferry.x - 60, y: places.ferry.y + 130, z: 112 }
// 結末の絵。同じ島を、選んだ後の姿で見せる。
const tint = (list: Light[], page: Float32Array, c: Rgb, k: number) => {
  for (const l of list)
    for (let q = 0; q < 3; q++) {
      const i = l.at * 3 + q
      page[i] = mix(page[i]!, c[q]!, clamp(l.b * k))
    }
}
{
  const same = {
    eye: above,
    turn: Math.atan2(places.city.y - above.y, places.city.x - above.x) - 0.12,
    focal: 520,
    horizon: 250,
    first: 40,
    tall: 500,
    moon: { x: 420, y: 130 },
  }
  // 血の流れは乾いて黒い筋になり、灯りは一つもない。
  const stop = paint({ ...same, t: dawn })
  tint(stop.glows, stop.base, [54, 34, 40], 0.9)
  save('endStop', stop.base)
  // 血は細く残り、村と都に、人の点けた灯りだけが見える。
  const guard = paint({ ...same, t: calm })
  tint(guard.glows, guard.base, [128, 34, 26], 0.42)
  tint(
    guard.lamps.filter((l) => l.a > 0.72),
    guard.base,
    [255, 190, 104],
    1.4,
  )
  save('endGuard', guard.base)
}
const views = { Day: day, Night: night }
for (const [id, v] of Object.entries(outlooks))
  for (const [name, t] of Object.entries(views)) {
    const { base, glows } = paint({ ...v, t })
    save(`outlook-${id}-${name}`, base)
    if (t !== night) continue
    // 位置3バイト、都からの遠さと明るさを1バイトずつ。
    const bin = Buffer.alloc(glows.length * 5)
    for (const [i, l] of glows.entries()) {
      bin.writeUIntLE(l.at, i * 5, 3)
      bin[i * 5 + 3] = clamp(Math.round(l.a / spread), 0, 255)
      bin[i * 5 + 4] = clamp(Math.round(l.b * 200), 0, 255)
    }
    fs.writeFileSync(path.join(out, `outlook-${id}.bin`), bin)
  }
fs.writeFileSync(
  path.join(out, 'outlook.json'),
  JSON.stringify(
    Object.fromEntries(
      Object.entries(outlooks).map(([id, v]) => [id, marksOf(v, (x, y) => land.height(x, y))]),
    ),
  ),
)
job.done()
