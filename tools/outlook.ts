// 高い所から見る夜、朝、昼、夕方。島の地形と、置いてある家や木をそのまま写し、遠い層ほど色と形を減らす。
import fs from 'node:fs'
import path from 'node:path'
import { clamp, mix, smooth } from '../src/core/math.ts'
import type { Spot } from '../src/core/math.ts'
import { packs } from '../src/art/parts/index.ts'
import { row as rowIn, special, tones } from '../src/art/tones.ts'
import { Cast, Volumes, type Subject } from '../src/body/index.ts'
import type { Parts } from '../src/art/part.ts'
import { build, floored } from '../src/world/build.ts'
import { stake } from '../src/world/regions/field/land.ts'
import { coast, places, roads, tracks, veins } from '../src/world/chart.ts'
import { beside, curved, trail } from '../src/world/land.ts'
import { classes } from '../src/sim/state.ts'
import { hours, outlooks, targets } from '../src/world/outlooks.ts'
import type { Item } from '../src/world/site.ts'
import { bump, cells, plot, sunk as floor, turf } from '../src/world/turf.ts'
import { shapes as limbs } from './lineup.ts'
import { packed, packFiles } from './packed.ts'
import { png } from './png.ts'
import { facing as faceOf, shaped, trace, type Shape } from './preview.ts'
import {
  cloud2,
  develop,
  heaven,
  hash2,
  ribBig,
  ribLean,
  ribX,
  spires,
  unit,
  type V,
} from './sculpt.ts'
import { stale } from './stale.ts'
import { usage } from './usage.ts'

usage(`node tools/outlook.ts village|field|flower
先に node tools/bake.ts を実行しておく。public/packs へ、奥から順に重ねる層 outlook-場所-時刻.png、
クラスごとの後ろ姿と手前の手すり outlook-場所Front-時刻.png、流れる霧 outlook-場所Fog.png、楔の立つ位置 outlook-場所.json、
大地を走る神の血 outlook-場所.bin を描く。field では、すぐ脇の楔 outlook-fieldSpike-時刻.png と、その割れ目 outlook-fieldSpike.bin も描く。
ゲームに出る画面として撮る時は node tools/director/view.ts を使う。`)

const name = (['field', 'flower'] as const).find((v) => v === process.argv[2]) ?? 'village',
  view = outlooks[name]
const job = stale(
  `outlook-${name}`,
  [
    'tools/outlook.ts',
    'tools/lineup.ts',
    'tools/packed.ts',
    'tools/preview.ts',
    'tools/sculpt.ts',
    'src/world',
    'src/body',
    'src/art',
    'src/sim/state.ts',
    'src/sim/data/items.ts',
    'src/sim/data/people.ts',
    ...packFiles,
  ],
  [
    ...hours.flatMap((n) => [`outlook-${name}-${n}.png`, `outlook-${name}Front-${n}.png`]),
    `outlook-${name}Fog.png`,
    `outlook-${name}.json`,
    `outlook-${name}.bin`,
    ...(name === 'field'
      ? [...hours.map((n) => `outlook-fieldSpike-${n}.png`), 'outlook-fieldSpike.bin']
      : []),
  ].map((f) => `public/packs/${f}`),
)
if (job.same) process.exit()

const W = 640,
  H = 360
const { eye, turn, focal, horizon, moon, rib } = view
const ca = Math.cos(turn),
  sa = Math.sin(turn)
const site = build(1),
  { land } = site.survey
const index: Parts = Object.assign({}, ...Object.values(packs))
type Rgb = readonly [number, number, number]
const triple = (list: Float32Array, i: number): [number, number, number] => [
  list[i]!,
  list[i + 1]!,
  list[i + 2]!,
]
const blend = (a: Rgb, b: Rgb, k: number): Rgb => [
  mix(a[0], b[0], k),
  mix(a[1], b[1], k),
  mix(a[2], b[2], k),
]
// 4画素四方の網点。段の境だけを散らす。
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const mesh = (x: number, y: number) => (bayer[(x & 3) + 4 * (y & 3)]! + 0.5) / 16
// 0〜1を n 段にする。much は、境を散らす幅。
const terrace = (v: number, n: number, x: number, y: number, much = 1) =>
  clamp(Math.floor(clamp(v) * n + 0.5 + (mesh(x, y) - 0.5) * much), 0, n) / n
// 目から見た前後と左右の距離。
const place = ({ x, y }: Spot) => {
  const dx = x - eye.x,
    dy = y - eye.y
  return { d: dx * ca + dy * sa, l: dy * ca - dx * sa }
}
// 遠い起伏と木は、霞の中でも読めるように強める。
const lift = (d: number) => 1 + smooth(70, 430, d),
  swell = (d: number) => 1 + 0.7 * smooth(60, 360, d)
const rowOf = (z: number, d: number) => horizon + ((eye.z - z * lift(d)) / d) * focal

// 画素ごとの、面までの距離、材、そこが道や谷の霧にどれだけ沈むか。
const ground = {
  shade: 1,
  plain: 2,
  lit: 3,
  road: 4,
  water: 5,
  earth: 6,
}
const depth = new Float32Array(W * H).fill(Infinity),
  tone = new Uint8Array(W * H),
  sunk = new Float32Array(W * H),
  thing = new Uint8Array(W * H),
  // 置いた物の、部品が持つ色。
  hue = new Float32Array(W * H * 3),
  // 置いた物の、面が上を向く度合い。
  rise = new Float32Array(W * H),
  // 手前の、空からの明かりと日を受けた色。どちらも時刻の光を掛ける前の値。
  calm = new Float32Array(W * H * 3),
  struck = new Float32Array(W * H * 3),
  rich = new Uint8Array(W * H),
  // 手前の水の、岸からの距離（m）。水でない所は負。
  offing = new Float32Array(W * H).fill(-1),
  // 水に映る物の、暗さ。
  echo = new Float32Array(W * H)
const close = view.near
const solid = (x: number, y: number) => {
  let c = false
  for (let i = 0, j = coast.length - 1; i < coast.length; j = i++) {
    const a = coast[i]!,
      b = coast[j]!
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}
const near = (list: readonly { t: ReturnType<typeof trail> }[], x: number, y: number) => {
  let best = 99
  for (const { t } of list) {
    const b = t.box
    if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) continue
    best = Math.min(best, beside(t, x, y).d)
  }
  return best
}
const ways = [...roads, ...tracks].map((r) => ({ t: trail(curved(r.path), 9), wide: r.wide }))
// 谷の霧の濃さ。低い土地ほど沈む。
const valley = (h: number, d: number) => smooth(9.5, 3, h) * smooth(55, 120, d)
{
  const top = new Int16Array(W).fill(H)
  for (let d = 7; d < 1500; d *= 1.004)
    for (let sx = 0; sx < W; sx++) {
      if (top[sx]! <= horizon - 50) continue
      const l = ((sx + 0.5 - W / 2) / focal) * d,
        x = eye.x + ca * d - sa * l,
        y = eye.y + sa * d + ca * l
      const dry = solid(x, y),
        bed = dry ? land.height(x, y) : 0,
        level = dry ? land.water(x, y) : 0,
        wet = !dry || level > bed,
        h = wet ? Math.max(level, 0) : bed,
        row = Math.max(0, Math.round(rowOf(h, d)))
      if (row >= top[sx]!) continue
      let kind = ground.water
      if (!wet) {
        // 月の側へ下る面だけが、光を拾う。
        const fall = land.height(x + 4, y + 1.2) - bed
        kind = fall < -0.55 ? ground.lit : fall > 0.4 ? ground.shade : ground.plain
        for (const w of ways)
          if (near([w], x, y) < Math.max(w.wide / 2, d * 0.002)) kind = ground.road
      }
      for (let yy = row; yy < top[sx]!; yy++) {
        const at = yy * W + sx
        depth[at] = d
        tone[at] = kind
        sunk[at] = valley(h, d)
      }
      top[sx] = row
    }
}

// 大地を走る神の血。地図の血管を目から見た線にし、都から外へ向かって枝を分ける。
const fromCity = (p: Spot) => Math.hypot(p.x - places.city.x, p.y - places.city.y)
const glows = new Map<number, { far: number; k: number }>()
{
  const open = depth.slice()
  const mark = (x: number, y: number, d: number, far: number, k: number) => {
    const at = y * W + x
    if (x < 0 || y < 0 || x >= W || y >= H || open[at]! < d * 0.94 - 2) return
    const old = glows.get(at)
    if (!old || old.k < k) glows.set(at, { far, k })
  }
  // 小刻みに折れながら進む線。thin は細り方。
  const bolt = (course: readonly Spot[], far: (i: number) => number, k: (i: number) => number) => {
    let last: { x: number; y: number } | undefined
    for (const [i, p] of course.entries()) {
      const { d, l } = place(p)
      if (d < 9 || Math.abs(l / d) > 1.3) {
        last = undefined
        continue
      }
      const jag = Math.min(5, 260 / d + 1.4),
        x = Math.round(W / 2 + (l / d) * focal + (hash2(i, course.length) - 0.5) * 2 * jag),
        y = Math.round(
          rowOf(land.height(p.x, p.y), d) +
            (hash2(course.length, i) - 0.5) * jag * (d < 260 ? 1 : 0.35),
        ),
        wide = k(i) > 0.7 ? clamp(Math.round(190 / d), 1, 3) : 1
      if (last) {
        const n = Math.max(Math.abs(x - last.x), Math.abs(y - last.y), 1)
        for (let j = 0; j <= n; j++)
          for (let w = 0; w < wide; w++)
            mark(
              Math.round(mix(last.x, x, j / n)),
              Math.round(mix(last.y, y, j / n)) + w,
              d,
              far(i),
              k(i) * Math.exp(-d / 900) * (w && w === wide - 1 ? 0.6 : 1),
            )
      }
      last = { x, y }
    }
  }
  // 道のりを、遠いほど粗い間隔に取り直す。
  const walk = (course: readonly Spot[]) => {
    const list: Spot[] = [course[0]!]
    for (let i = 0; i + 1 < course.length; i++) {
      const a = course[i]!,
        b = course[i + 1]!,
        n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y))
      for (let j = 1; j <= n; j++) {
        const q = { x: mix(a.x, b.x, j / n), y: mix(a.y, b.y, j / n) },
          e = list.at(-1)!
        if (Math.hypot(q.x - e.x, q.y - e.y) > view.blood.stride + place(q).d * 0.028) list.push(q)
      }
    }
    return list
  }
  for (const [v, vein] of veins.entries()) {
    const course = walk(curved(vein))
    bolt(
      course,
      (i) => fromCity(course[i]!),
      () => 1,
    )
    for (let i = 2; i + 2 < course.length; i++) {
      if (hash2(i * 3 + 1, v + 5) > 0.5) continue
      const a = course[i - 1]!,
        b = course[i + 1]!,
        out = fromCity(b) > fromCity(a) ? 0 : Math.PI,
        side = hash2(i, v + 9) > 0.5 ? 1 : -1,
        n = 6 + Math.floor(hash2(i + 7, v) * 13),
        stride = view.blood.stride + 0.2 + place(a).d * 0.03
      let way = Math.atan2(b.y - a.y, b.x - a.x) + out + side * (0.45 + 0.6 * hash2(v, i))
      const twig: Spot[] = [course[i]!]
      for (let j = 0; j < n; j++) {
        way += (hash2(j + i, v + 31) - 0.5) * 1.5
        const e = twig.at(-1)!
        twig.push({ x: e.x + Math.cos(way) * stride, y: e.y + Math.sin(way) * stride })
      }
      const start = fromCity(course[i]!)
      bolt(
        twig,
        (j) => start + j * stride,
        (j) => 0.66 * (1 - (0.7 * j) / n),
      )
    }
  }
}

// 月明かりの来る向き。
const beam = { way: turn + Math.atan((moon.x - W / 2) / focal), up: 0.42 },
  light: V = [
    Math.cos(beam.up) * Math.cos(beam.way),
    Math.cos(beam.up) * Math.sin(beam.way),
    Math.sin(beam.up),
  ]
// 手前の色を決める光。影が長く伸びすぎないように、高めから差す。
const noon: V = [
  Math.cos(0.72) * Math.cos(beam.way),
  Math.cos(0.72) * Math.sin(beam.way),
  Math.sin(0.72),
]
// 部品を、目から見た向きと大きさの、3色の影絵にする。1画素を3×3点で読み、細い線のちらつきを除く。
type Cutout = {
  w: number
  h: number
  cx: number
  cy: number
  ink: Uint8Array
  hue: Float32Array
  rise: Float32Array
}
const fine = 3
type Portrait = {
  w: number
  h: number
  cx: number
  cy: number
  calm: Float32Array
  sunny: Float32Array
  lit: Uint8Array
}
const portraits = new Map<string, Portrait>()
const frame = (part: string, k: number, pitch: number) => {
  const { lo, hi } = index[part]!,
    r = Math.max(-lo[0], -lo[1], hi[0], hi[1]) * 1.42,
    cx = Math.ceil(r * k) + 1,
    cy = Math.ceil((hi[2] * Math.cos(pitch) + r * Math.sin(pitch)) * k) + 1
  return { cx, cy, w: cx * 2, h: cy + Math.ceil((r * Math.sin(pitch) + 0.5) * k) + 1 }
}
// 手前の部品を、その土地の色のまま写す。
function portrait(
  part: string,
  tint: number,
  k: number,
  angle: number,
  pitch: number,
  turned: number,
) {
  const key = [part, tint, ...[k, angle, pitch, turned].map((v) => v.toFixed(2))].join(),
    old = portraits.get(key)
  if (old) return old
  const { w, h, cx, cy } = frame(part, k, pitch),
    q = trace(
      shaped(packed(part)!, rowIn(tint, 'day')),
      w * fine,
      h * fine,
      k * fine,
      angle,
      cx * fine,
      cy * fine,
      pitch,
    ),
    made = {
      w,
      h,
      cx,
      cy,
      calm: new Float32Array(w * h * 3),
      sunny: new Float32Array(w * h * 3),
      lit: new Uint8Array(w * h),
    },
    c = Math.cos(turned),
    s = Math.sin(turned)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const to = y * w + x
      let n = 0
      for (let i = 0; i < fine * fine; i++) {
        const at = (y * fine + Math.floor(i / fine)) * w * fine + x * fine + (i % fine)
        if (!q.lit[at]) continue
        n++
        // 鮮やかな血は、楔より目立たない暗い色へ沈める。
        const [red, green] = triple(q.color, at * 3),
          blood = smooth(1.8, 3, red / (green + 12)) * smooth(50, 90, red),
          [nx, ny, nz] = triple(q.normal, at * 3),
          sun = Math.max(
            0,
            // 光を背にした面にも、回り込む分を残す。
            ((nx * c - ny * s) * noon[0] + (nx * s + ny * c) * noon[1] + nz * noon[2] + 0.4) / 1.4,
          )
        for (let j = 0; j < 3; j++) {
          const own = mix(q.color[at * 3 + j]!, dried[j]!, blood)
          made.calm[to * 3 + j]! += own * (0.66 + 0.34 * nz)
          made.sunny[to * 3 + j]! += own * sun
        }
      }
      if (n < fine * fine * 0.45) continue
      made.lit[to] = 1
      for (let j = 0; j < 3; j++) {
        made.calm[to * 3 + j]! /= n
        made.sunny[to * 3 + j]! /= n
      }
    }
  portraits.set(key, made)
  return made
}
const stock = new Map<string, Shape[]>(),
  cutouts = new Map<string, Cutout>()
const clay = [1.16, 0.9, 0.78]
function cutout(part: string, k: number, angle: number, pitch: number, turned: number) {
  const key = [part, k.toFixed(3), angle.toFixed(2), pitch.toFixed(2)].join(),
    old = cutouts.get(key)
  if (old) return old
  let shapes = stock.get(part)
  if (!shapes) stock.set(part, (shapes = shaped(packed(part)!)))
  const { w, h, cx, cy } = frame(part, k, pitch)
  const q = trace(shapes, w * fine, h * fine, k * fine, angle, cx * fine, cy * fine, pitch),
    ink = new Uint8Array(w * h),
    own = new Float32Array(w * h * 3),
    tops = new Float32Array(w * h),
    c = Math.cos(turned),
    s = Math.sin(turned)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let n = 0,
        sum = 0,
        flat = 0
      const rgb = [0, 0, 0]
      for (let i = 0; i < fine * fine; i++) {
        const at = (y * fine + Math.floor(i / fine)) * w * fine + x * fine + (i % fine)
        if (!q.lit[at]) continue
        n++
        for (let j = 0; j < 3; j++) rgb[j]! += q.color[at * 3 + j]!
        const [nx, ny, nz] = triple(q.normal, at * 3),
          facing = (nx * c - ny * s) * light[0] + (nx * s + ny * c) * light[1] + nz * light[2]
        flat += nz
        sum += Math.max(0, facing) * 0.9 + 0.2 * Math.max(0, nz) + 0.1
      }
      if (n < fine * fine * 0.45) continue
      const v = sum / n
      tops[y * w + x] = flat / n
      own.set(
        rgb.map((all) => all / n),
        (y * w + x) * 3,
      )
      ink[y * w + x] = v > 0.66 ? ground.lit : v > 0.36 ? ground.plain : ground.shade
    }
  const roofed = /^(house|barn)/.test(part)
  // 細かい模様は、部品全体の色へ寄せてならす。家は、野に紛れない赤茶に寄せる。鮮やかな血は、暗い色へ沈める。
  const mean = [0, 0, 0]
  let n = 0
  for (let i = 0; i < w * h; i++)
    if (ink[i]) {
      n++
      for (let j = 0; j < 3; j++) mean[j]! += own[i * 3 + j]!
    }
  for (let i = 0; i < w * h; i++) {
    if (!ink[i]) continue
    const [red, g, b] = triple(own, i * 3)
    const blood = smooth(1.8, 3, red / (g + 12)) * smooth(50, 90, red)
    own.set(
      [red, g, b].map((v, j) =>
        mix(
          mix(v, mean[j]! / n, roofed ? 0.86 : 0.72) * (roofed ? clay[j]! : 1),
          [46, 22, 22][j]!,
          blood,
        ),
      ),
      i * 3,
    )
  }
  const made = { w, h, cx, cy, ink, hue: own, rise: tops }
  cutouts.set(key, made)
  return made
}
// 始めた時に立っている物。楔は打ち込みの状態で変わるので、見る時に描く。
const stands = (it: Item) =>
  it.layer === 0 &&
  (!it.when || it.when === '!closed' || it.when === '!closing' || site.shown(it)) &&
  !/^(stake|rib|bloodVein|bridge|pier)/.test(it.part)
const wooded = /^(pine|birch|oak|maple|willow|alder|thornTree|appleTree|sapling)/
const step = (v: number, n: number) => Math.round(v * n) / n
const seen = site.items
  .filter(stands)
  .map((it) => {
    const { d, l } = place(it)
    return { it, d, l }
  })
  .filter(({ it, d, l }) => {
    const p = index[it.part]
    if (!p || d < 7 || d > 900 || Math.abs(l / d) > 1.35) return false
    const tall = p.hi[2] * it.size,
      wide = Math.max(p.hi[0] - p.lo[0], p.hi[1] - p.lo[1]) * it.size
    // 水に沈んだ物は、ゲーム中でも見えない。
    if (d < close && it.z + tall < land.water(it.x, it.y)) return false
    return (
      (d < close || (tall > 0.9 && tall * wide > 1.2)) &&
      ((tall * focal) / d) * swell(d) > 2.2 &&
      // 遠くでは、木と大きな建物だけを残す。
      (d < 150 || tall > 4 || wooded.test(it.part))
    )
  })
  .toSorted((a, b) => b.d - a.d)
// 神の血の光る色。眺めでは、鼓動の光が届いた時だけ光らせる。
const molten = new Set<number>([
    special.ember,
    special.vein,
    special.blaze,
    special.flare,
    special.fire,
    special.spark,
  ]),
  dried = [46, 20, 20] as const
// 水際からの距離を測る幅（m）。
const shoal = 2.5
// 手前の地面。ゲーム中の地面と同じ升を読み、置いた物の影を落とす。
{
  const span = 0.25,
    reach = close + 12,
    side = Math.ceil((2 * reach) / span),
    shadow = new Float32Array(side * side),
    touch = new Float32Array(side * side)
  const blot = (to: Float32Array, x: number, y: number, r: number, k: number) => {
    const u = (x - eye.x + reach) / span,
      v = (y - eye.y + reach) / span,
      n = r / span
    for (let b = Math.max(0, Math.ceil(v - n)); b <= Math.min(side - 1, v + n); b++)
      for (let a = Math.max(0, Math.ceil(u - n)); a <= Math.min(side - 1, u + n); a++) {
        const e = Math.hypot(a - u, b - v) / n
        if (e < 1) to[b * side + a] = Math.max(to[b * side + a]!, k * smooth(1, 0.55, e))
      }
  }
  for (const it of site.items.filter(stands)) {
    const p = index[it.part]
    if (!p || Math.hypot(it.x - eye.x, it.y - eye.y) > reach) continue
    const tall = p.hi[2] * it.size,
      r = ((p.hi[0] - p.lo[0] + p.hi[1] - p.lo[1]) / 4) * it.size,
      tree = wooded.test(it.part)
    if (tall < 0.25 || r < 0.1) continue
    blot(touch, it.x, it.y, tree ? Math.max(0.9, r * 0.45) : r * 1.25 + 0.2, tree ? 0.8 : 0.7)
    const long = tall / Math.tan(0.72)
    for (let s = 0; s <= long; s += span) {
      const u = s / long,
        wide = tree
          ? u < 0.3
            ? 0.16
            : Math.sqrt(Math.max(0, 1 - ((u - 0.64) / 0.38) ** 2))
          : 1 - 0.35 * u
      if (wide > 0)
        blot(
          shadow,
          it.x - Math.cos(beam.way) * s,
          it.y - Math.sin(beam.way) * s,
          Math.max(0.3, r * wide),
          0.85,
        )
    }
  }
  if ('hero' in view) {
    blot(touch, view.hero.x, view.hero.y, 0.7, 0.8)
    for (let s = 0; s < 2; s += span)
      blot(
        shadow,
        view.hero.x - Math.cos(beam.way) * s,
        view.hero.y - Math.sin(beam.way) * s,
        0.4,
        0.9,
      )
  }
  const at = (from: Float32Array, x: number, y: number) => {
    const u = (x - eye.x + reach) / span,
      v = (y - eye.y + reach) / span,
      a = clamp(Math.floor(u), 0, side - 2),
      b = clamp(Math.floor(v), 0, side - 2),
      i = b * side + a
    return mix(
      mix(from[i]!, from[i + 1]!, clamp(u - a)),
      mix(from[i + side]!, from[i + side + 1]!, clamp(u - a)),
      clamp(v - b),
    )
  }
  // 水際からの距離。
  const brink = new Float32Array(side * side).fill(shoal)
  {
    const deep = new Float32Array(side * side)
    for (let b = 0; b < side; b++)
      for (let a = 0; a < side; a++) {
        const x = eye.x - reach + a * span,
          y = eye.y - reach + b * span
        deep[b * side + a] = land.water(x, y) - land.height(x, y)
      }
    const n = Math.ceil(shoal / span)
    const mark = (u: number, v: number) => {
      for (let b = Math.max(0, Math.ceil(v - n)); b <= Math.min(side - 1, v + n); b++)
        for (let a = Math.max(0, Math.ceil(u - n)); a <= Math.min(side - 1, u + n); a++) {
          const i = b * side + a
          brink[i] = Math.min(brink[i]!, Math.hypot(a - u, b - v) * span)
        }
    }
    for (let b = 0; b + 1 < side; b++)
      for (let a = 0; a + 1 < side; a++) {
        const here = deep[b * side + a]!
        for (const [da, db] of [
          [1, 0],
          [0, 1],
        ] as const) {
          const there = deep[(b + db) * side + a + da]!
          if (here > 0 === there > 0) continue
          // 池の外では水の高さが無いので、境は半ばに置く。
          const k = Math.min(here, there) < -9 ? 0.5 : here / (here - there)
          mark(a + da * k, b + db * k)
        }
      }
  }
  const tiles = new Map<string, Uint8Array>(),
    inks = tones(),
    bare = floored(site, 0)
  const tile = (x: number, y: number) => {
    const key = `${x},${y}`
    let data = tiles.get(key)
    if (!data) {
      ;({ data } = turf(land, x * plot, y * plot, site.survey.lookAt, undefined, bare))
      tiles.set(key, data)
    }
    return data
  }
  const w = W * fine,
    h = H * fine,
    paint = new Float32Array(w * h * 6),
    done = new Uint8Array(w * h),
    hot = new Uint8Array(w * h),
    way = [Math.cos(beam.way), Math.sin(beam.way)] as const
  for (let sx = 0; sx < w; sx++) {
    const lean = ((sx + 0.5) / fine - W / 2) / focal
    let top = h,
      slope = 0,
      next = 0
    for (let d = 7; d < close * 1.03; d += Math.max(0.016, (d * d) / 11000)) {
      const x = eye.x + ca * d - sa * lean * d,
        y = eye.y + sa * d + ca * lean * d,
        low = land.height(x, y),
        level = land.water(x, y),
        wet = level > low
      // 草がいちばん高くても手前に隠れる所は、模様を作らない。
      if (rowOf(Math.max(level, low + 0.45), d) * fine >= top) continue
      if (d > next) {
        slope = land.height(x + way[0], y + way[1]) - low
        next = d + 0.5
      }
      const px = Math.floor(x / plot),
        py = Math.floor(y / plot),
        data = tile(px, py),
        i = (Math.floor((x / plot - px) * cells) + Math.floor((y / plot - py) * cells) * cells) * 4,
        high = data[i + 2]! * bump - floor,
        row = Math.max(0, Math.round(rowOf(wet ? level : low + high, d) * fine))
      if (row >= top) continue
      const ink = data[i]!,
        from = (rowIn(data[i + 3]! >> 3, 'day') * 256 + ink) * 4,
        [nx, ny, nz] = faceOf(data[i + 1]!),
        dark = at(shadow, x, y),
        damp = at(touch, x, y),
        shore = at(brink, x, y),
        // 水に近い土は、濡れて暗い。
        soaked =
          1 -
          0.3 * terrace(smooth(0.9, 0.1, shore + 0.5 * cloud2(x * 1.3, y * 1.3)), 3, sx, row, 0.4),
        sky = (0.66 + 0.34 * nz) * (1 - 0.4 * damp) * soaked,
        // 近くの土の陰影は、ぼかさず数段に分ける。
        sun =
          terrace(
            nx * noon[0] + ny * noon[1] + nz * noon[2] - slope * 0.75 * smooth(0.5, shoal, shore),
            7,
            sx,
            row,
            0.2,
          ) *
          soaked *
          (1 - dark * (0.75 + 0.5 * (cloud2(x * 1.7, y * 1.7) - 0.5)))
      for (let sy = row; sy < top; sy++) {
        const to = sy * w + sx
        hot[to] = molten.has(ink) ? 1 : 0
        if (!wet) done[to] = 1
        else if (sy % fine === 1 && sx % fine === 1)
          offing[Math.floor(sy / fine) * W + Math.floor(sx / fine)] = shore
        for (let j = 0; j < 3; j++) {
          // 水溜まりは、曇った空を映す。
          const own =
            ink === special.water
              ? [92, 98, 108][j]!
              : molten.has(ink)
                ? dried[j]!
                : inks[from + j]!
          paint[to * 6 + j] = own * sky
          paint[to * 6 + 3 + j] = own * sun
        }
      }
      top = row
    }
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const to = y * W + x
      let n = 0,
        lit = 0
      for (let i = 0; i < fine * fine; i++) {
        const q = (y * fine + Math.floor(i / fine)) * w + x * fine + (i % fine)
        if (!done[q]) continue
        n++
        lit += hot[q]!
        for (let j = 0; j < 3; j++) {
          calm[to * 3 + j]! += paint[q * 6 + j]!
          struck[to * 3 + j]! += paint[q * 6 + 3 + j]!
        }
      }
      if (!n) continue
      if (lit > 1) {
        const l = ((x + 0.5 - W / 2) / focal) * depth[to]!,
          d = depth[to]!
        glows.set(to, {
          far: fromCity({ x: eye.x + ca * d - sa * l, y: eye.y + sa * d + ca * l }),
          k: Math.min(1, lit / 4),
        })
      }
      rich[to] = n > 4 && depth[to]! < close * 1.03 && tone[to] !== ground.water ? 1 : 0
      for (let j = 0; j < 3; j++) {
        calm[to * 3 + j]! /= n
        struck[to * 3 + j]! /= n
      }
    }
}
for (const { it, d, l } of seen) {
  const tree = wooded.test(it.part),
    tall = index[it.part]!.hi[2] * it.size,
    k = (focal / d) * it.size * swell(d),
    // 遠い物は、向きと大きさの近い影絵を使い回す。
    way = Math.atan2(it.y - eye.y, it.x - eye.x) - it.turn,
    angle = Math.atan2(-Math.cos(way), -Math.sin(way)),
    pitch = clamp(Math.atan2(eye.z - it.z - tall / 2, Math.hypot(d, l)), 0, 1.2)
  const x = Math.round(W / 2 + (l / d) * focal),
    foot = Math.round(rowOf(it.z, d)),
    low = valley(it.z, d)
  if (d < close) {
    const c = portrait(it.part, it.look, k, angle, pitch, it.turn)
    // 手前に水があれば、逆さに映る。
    let level = -99
    for (let s = 0; s < tall * 2 + 2 && level < 0; s += 0.5) {
      const X = it.x - ca * s,
        Y = it.y - sa * s
      if (land.water(X, Y) > land.height(X, Y)) level = land.water(X, Y)
    }
    const glass = level < 0 ? H * 9 : 2 * rowOf(level, d)
    for (let v = 0; v < c.h; v++)
      for (let u = 0; u < c.w; u++) {
        const from = v * c.w + u,
          X = x - c.cx + u,
          Y = foot - c.cy + v,
          at = Y * W + X
        if (!c.lit[from] || X < 0 || X >= W) continue
        const under = Math.round(glass - Y),
          wet = under * W + X
        if (under >= 0 && under < H && offing[wet]! >= 0) echo[wet] = 1
        if (Y < 0 || Y >= H || depth[at]! < d - 1.5) continue
        // 根元は、後ろの草の色になじませる。
        const up = (foot - Y) / k
        if (up < 0.14 && hash2(X, Y) < 0.45) continue
        const root = tone[at] === ground.water ? 1 : mix(0.4, 1, smooth(0, 0.55, up))
        depth[at] = d
        tone[at] = ground.plain
        thing[at] = rich[at] = 1
        sunk[at] = low * clamp(1.1 - up / 8)
        for (let j = 0; j < 3; j++) {
          calm[at * 3 + j] = mix(calm[at * 3 + j]!, c.calm[from * 3 + j]!, root)
          struck[at * 3 + j] = mix(struck[at * 3 + j]!, c.sunny[from * 3 + j]!, root)
        }
      }
    continue
  }
  const c = cutout(
    it.part,
    Math.exp(step(Math.log(k), 6)),
    tree ? step(angle, 1 / 2.1) : step(angle, 4),
    step(pitch, 8),
    tree ? 0 : it.turn,
  )
  const x0 = x - c.cx,
    y0 = foot - c.cy
  for (let y = 0; y < c.h; y++)
    for (let u = 0; u < c.w; u++) {
      const ink = c.ink[y * c.w + u]!,
        X = x0 + u,
        Y = y0 + y,
        at = Y * W + X
      if (!ink || X < 0 || Y < 0 || X >= W || Y >= H || depth[at]! < d - 1.5) continue
      depth[at] = d
      tone[at] = ink
      thing[at] = 1
      hue.set(c.hue.subarray((y * c.w + u) * 3, (y * c.w + u) * 3 + 3), at * 3)
      rise[at] = c.rise[y * c.w + u]!
      // 根元から梢へ向かって、霧から抜ける。
      sunk[at] = low * clamp(1.1 - (foot - Y) / (k * 8))
    }
}

// 光の源の近さ。霞は、その下だけが明るい。
const glowAt = (x: number, y: number) =>
  Math.exp(-Math.hypot((x - moon.x) * 0.62, y - moon.y - 14) / 92)
const upward = (x: number, y: number) => unit((x - W / 2) / focal, (horizon - y) / focal, -1)
// 夜の空は、タイトルと同じ雲と月。
const moonlit = (x: number, y: number): Rgb => {
  const big = 47 / moon.r,
    d = upward(x, y),
    c = develop(
      heaven(
        [d[0] * 0.8, d[1] * 0.62, d[2]],
        moon.x + (x - moon.x) * big,
        moon.y + (y - moon.y) * big,
        moon,
      ),
      x,
      y,
    )
  return [c[0] * 255, c[1] * 255, c[2] * 255]
}
const along = (ramp: readonly Rgb[], v: number): Rgb => {
  const u = clamp(v) * (ramp.length - 1),
    i = Math.min(Math.floor(u), ramp.length - 2)
  return blend(ramp[i]!, ramp[i + 1]!, u - i)
}
// 夜と同じ形の雲の濃さ。
const clouds = (u: number, v: number) => {
  const n = cloud2(u * 9, v * 9) * 1.3
  return smooth(
    0.38,
    0.72,
    cloud2(u * 7 + 2 + n, v * 20 + n) * 0.75 + cloud2(u * 16 + 4, v * 46 + 4) * 0.25,
  )
}
// 昼の空は、雲の切れ間から薄日が都へ差す。明るさだけを決めて、青い灰から金色までの色の並びに当てる。
const overcast =
  (ramp: readonly Rgb[]) =>
  (x: number, y: number): Rgb => {
    const d = upward(x, y),
      u = d[0] * 0.8,
      v = Math.max(d[1] * 0.62, 0),
      m = Math.hypot((x - moon.x) * 0.8, y - moon.y),
      sunny = Math.exp(-m / 74),
      low = smooth(0.36, 0, v)
    // 雲の下へ伸びる光の筋。
    const turned = Math.atan2(x - moon.x, y - moon.y + 46),
      ray =
        smooth(0.5, 0.68, cloud2(turned * 9 + 30, 4)) *
        smooth(1.25, 0.5, Math.abs(turned)) *
        smooth(6, 40, y - moon.y + 46) *
        Math.exp(-m / 120)
    const open = mix(mix(0.3, 0.6, low), 1, sunny),
      bank = mix(mix(0, 0.34, low), 0.8, sunny * 0.9)
    return along(
      ramp,
      terrace(mix(mix(open, bank, clouds(u, v) * 0.92), 1, ray * 0.3), 16, x, y, 0.3),
    )
  }
// 朝夕の空には月も日もなく、地平の近くにだけ色が残る。
const twilit =
  (ramp: readonly Rgb[]) =>
  (x: number, y: number): Rgb => {
    const d = upward(x, y),
      u = d[0] * 0.8,
      v = Math.max(d[1] * 0.62, 0),
      low = smooth(0.3, 0, v) ** 1.5,
      side = Math.exp(-(((x - moon.x) / 210) ** 2)),
      open = mix(0.2, 0.7, low) + 0.3 * side * low
    return along(ramp, terrace(mix(open, open * 0.6, clouds(u, v) * 0.9), 16, x, y, 0.3))
  }
type Sky = {
  name: (typeof hours)[number]
  of: (x: number, y: number) => Rgb
  // 霞の暗い所と明るい所。
  haze: readonly [Rgb, Rgb]
  // アーチの影と月の側の縁、間に立つ塔。
  bone: Rgb
  edge: Rgb
  spire: Rgb
  // 土地の、陰、面、日向、道、水。
  inks: Record<number, Rgb>
  // 部品の色に掛ける光。夜は色が見えないので、土地と同じ色で塗る。
  sun?: Rgb
  gleam: Rgb
  rim: Rgb
  // ゲーム中の色で描く所の、空からの明かりと日の色、残す鮮やかさ。
  near: { fill: Rgb; key: Rgb; hue: number }
  // 層ごとの色数。
  few: readonly number[]
  // 手前の、空からの明かりと光の色、体の明るさ、色のくすみ、下の端の暗さ。
  front: { fill: Rgb; key: Rgb; body: number; dull: number; sink: number }
}
const skies: readonly Sky[] = [
  {
    name: 'Night',
    of: moonlit,
    haze: [
      [66, 72, 93],
      [136, 141, 152],
    ],
    bone: [33, 36, 51],
    edge: [88, 92, 108],
    spire: [44, 48, 65],
    inks: {
      1: [8, 10, 16],
      2: [18, 22, 31],
      3: [52, 59, 76],
      4: [66, 71, 84],
      5: [44, 50, 66],
      6: [26, 27, 35],
    },
    gleam: [150, 154, 162],
    rim: [72, 79, 98],
    near: { fill: [0.44, 0.45, 0.58], key: [0.74, 0.74, 0.9], hue: 0.5 },
    few: [36, 12, 32, 64],
    front: { fill: [0.36, 0.42, 0.58], key: [0.62, 0.7, 0.9], body: 0.5, dull: 0, sink: 0.45 },
  },
  {
    name: 'Dawn',
    of: twilit([
      [52, 62, 86],
      [84, 94, 118],
      [126, 128, 148],
      [180, 156, 164],
      [222, 186, 176],
    ]),
    haze: [
      [106, 112, 132],
      [194, 166, 166],
    ],
    bone: [48, 50, 68],
    edge: [124, 112, 122],
    spire: [66, 68, 86],
    inks: {
      1: [22, 27, 32],
      2: [42, 49, 47],
      3: [74, 78, 74],
      4: [100, 94, 96],
      5: [92, 96, 114],
      6: [58, 54, 52],
    },
    sun: [0.56, 0.56, 0.64],
    gleam: [206, 176, 172],
    rim: [122, 110, 118],
    near: { fill: [0.76, 0.74, 0.84], key: [0.66, 0.56, 0.56], hue: 0.68 },
    few: [36, 14, 32, 64],
    front: { fill: [0.42, 0.44, 0.54], key: [0.84, 0.74, 0.78], body: 0.62, dull: 0.3, sink: 0.4 },
  },
  {
    name: 'Day',
    of: overcast([
      [70, 88, 114],
      [114, 131, 150],
      [170, 174, 168],
      [222, 204, 166],
      [250, 236, 200],
    ]),
    haze: [
      [140, 157, 170],
      [234, 213, 168],
    ],
    bone: [62, 68, 84],
    edge: [150, 142, 124],
    spire: [92, 98, 110],
    inks: {
      1: [50, 55, 40],
      2: [86, 84, 54],
      3: [126, 115, 72],
      4: [164, 136, 94],
      5: [98, 126, 142],
      6: [104, 88, 62],
    },
    sun: [1.04, 0.95, 0.82],
    gleam: [244, 228, 184],
    rim: [196, 178, 128],
    near: { fill: [1.2, 1.2, 1.2], key: [1.42, 1.2, 1.04], hue: 0.72 },
    few: [36, 16, 32, 64],
    front: { fill: [0.48, 0.5, 0.54], key: [1.06, 0.94, 0.7], body: 0.8, dull: 0.5, sink: 0.35 },
  },
  {
    name: 'Dusk',
    of: twilit([
      [48, 52, 76],
      [82, 78, 98],
      [130, 104, 108],
      [178, 126, 98],
      [214, 158, 104],
    ]),
    haze: [
      [100, 94, 108],
      [188, 138, 108],
    ],
    bone: [46, 42, 56],
    edge: [132, 102, 90],
    spire: [68, 62, 74],
    inks: {
      1: [24, 26, 28],
      2: [48, 46, 38],
      3: [82, 70, 54],
      4: [108, 88, 74],
      5: [94, 88, 98],
      6: [62, 50, 42],
    },
    sun: [0.62, 0.53, 0.52],
    gleam: [210, 156, 112],
    rim: [136, 104, 82],
    near: { fill: [0.74, 0.65, 0.7], key: [1, 0.68, 0.46], hue: 0.72 },
    few: [36, 14, 32, 64],
    front: { fill: [0.44, 0.42, 0.48], key: [0.92, 0.7, 0.52], body: 0.62, dull: 0.25, sink: 0.4 },
  },
]
// 鈍い色を、少しだけ鮮やかにする。
const vivid = ([r, g, b]: Rgb, k: number): Rgb => {
  const grey = r * 0.3 + g * 0.55 + b * 0.15
  return [mix(grey, r, k), mix(grey, g, k), mix(grey, b, k)]
}
// 部品の色に掛ける明るさ。陰、面、日向。
const shine = [0, 0.5, 0.78, 1.12]
const out = path.resolve(import.meta.dirname, '../public/packs')
fs.mkdirSync(out, { recursive: true })
// 層ごとに決まった数の色へ寄せる。tint は、明るさに加えて色味の差を見る重さ。
// 0 だと、花のように狭くて明るさが周りに近い色は、絵が少し変わるだけで消えることがある。
function settle(page: Float32Array, n: number, much: number, tint = 0) {
  const seenAt: number[] = []
  for (let i = 0; i < page.length; i += 4) if (page[i + 3]) seenAt.push(i)
  const lum = (i: number) => page[i]! * 0.3 + page[i + 1]! * 0.55 + page[i + 2]! * 0.15
  const order = seenAt.toSorted((a, b) => lum(a) - lum(b))
  // 広く使う色と、月や縁のように狭くても明るい色の、両方から始める。
  const dim = lum(order[0]!),
    bright = lum(order.at(-1)!)
  let pal = Array.from({ length: n }, (_, j) => {
    const u = (j + 0.5) / n,
      i =
        j & 1
          ? order[Math.floor(u * order.length)]!
          : (order.find((v) => lum(v) >= mix(dim, bright, u)) ?? order[0]!)
    return [page[i]!, page[i + 1]!, page[i + 2]!]
  })
  const nearest = (i: number, off = 0) => {
    let best = 0,
      least = Infinity
    for (const [j, p] of pal.entries()) {
      const r = p[0]! - page[i]!,
        g = p[1]! - page[i + 1]!,
        b = p[2]! - page[i + 2]!,
        e = (r - off) ** 2 + (g - off) ** 2 + (b - off) ** 2 + tint * ((r - g) ** 2 + (g - b) ** 2)
      if (e < least) {
        least = e
        best = j
      }
    }
    return best
  }
  for (let pass = 0; pass < 14; pass++) {
    const sums = pal.map(() => [0, 0, 0, 0])
    for (let q = pass % 3; q < seenAt.length; q += 3) {
      const i = seenAt[q]!,
        s = sums[nearest(i)]!
      for (let c = 0; c < 3; c++) s[c]! += page[i + c]!
      s[3]!++
    }
    pal = sums.map((s, j) => (s[3] ? [s[0]! / s[3], s[1]! / s[3], s[2]! / s[3]] : pal[j]!))
  }
  for (const i of seenAt) {
    const off = (mesh((i / 4) % W, Math.floor(i / 4 / W)) - 0.5) * much
    page.set(pal[nearest(i, off)]!.map(Math.round), i)
  }
}
// 都を囲む骨の、手前と奥の腕がどこまで回り込むか（rad）と、先が折れているか。輪に閉じる物を少なくする。
const arms = [
  { fore: 1.7, back: 0.9, snapped: 0 },
  { fore: 2.3, back: 0.6, snapped: 2 },
  { fore: 2.56, back: 1.2, snapped: 0 },
  { fore: 1.2, back: 1.62, snapped: 1 },
  { fore: 2.48, back: 1.1, snapped: 0 },
  { fore: 2.1, back: 0.66, snapped: 2 },
  { fore: 1.5, back: 1, snapped: 0 },
] as const
// 根元が太く先の細い骨。遠くから影だけで読めるように、タイトルの骨より太さの差を強める。
function cage(x: number, y: number, z: number) {
  let least = 9
  const qy = y - 0.05
  for (const [i, arm] of arms.entries()) {
    const big = ribBig(i),
      px = x - ribX(i) - ribLean(i) * Math.max(qy, 0) - 0.16 * Math.sin(qy * 1.5 + i * 1.7)
    if (Math.abs(px) - 0.4 > least) continue
    const a = Math.atan2(qy / 1.2, z / 0.86),
      b = Math.PI - (a < 0 && z < 0 ? a + Math.PI * 2 : a)
    for (const [side, round, end, root] of [
      [1, a, arm.fore, 0.19],
      [-1, b, arm.back, 0.14],
    ] as const) {
      const t = clamp(round, -0.2, end),
        u = clamp(t / end),
        // 折れた骨は、太いまま斜めに断ち切れる。
        thin = arm.snapped === (side > 0 ? 1 : 2) ? 0.6 : 0.13,
        thick = root * mix(1, thin, u ** 0.9) * (1 + 0.16 * Math.sin(t * 5 + i * 2.3))
      least = Math.min(
        least,
        (Math.hypot(px, qy - Math.sin(t) * big * 1.2, z - side * Math.cos(t) * big * 0.86) -
          thick) *
          0.7,
      )
    }
  }
  return least
}
// 霧に浮かぶ骨と、間に立つ塔。lit は月の側の面の明るさ、far は霞の色へ寄る割合、fade は後ろの空へ溶ける割合、ember は都の光を受ける割合。
const ribs: {
  at: number
  kind: 'bone' | 'edge' | 'spire'
  lit: number
  far: number
  fade: number
  ember: number
}[] = []
{
  const at = place(places.city),
    low = rowOf(land.height(places.city.x, places.city.y), at.d),
    size = rib.size,
    course =
      Math.atan2(places.city.y - places.fortress.y, places.city.x - places.fortress.x) + rib.turn,
    ex = Math.cos(course),
    ey = Math.sin(course)
  const into = (x: number, y: number, z: number): V => [
    (x * ex + y * ey) / size,
    z / size,
    (x * ey - y * ex) / size,
  ]
  const from = into(eye.x - places.city.x, eye.y - places.city.y, ((low - horizon) / focal) * at.d)
  from[0] -= 1.2
  const middle = W / 2 + (at.l / at.d) * focal + rib.aside,
    wide = Math.ceil((3.9 * size * focal) / at.d)
  // 月は骨の後ろの高い所にあり、上と月の側の面を照らす。
  const side = (moon.x - W / 2) / focal,
    glow = unit(...into(ca - sa * side, sa + ca * side, 1.1))
  const march = (sx: number, sy: number, map: (p: V) => number) => {
    const l = (sx - W / 2 - rib.aside) / focal,
      d = unit(...into(ca - sa * l, sa + ca * l, (horizon - sy) / focal))
    for (let k = at.d / size - 4, i = 0; i < 150 && k < at.d / size + 4.5; i++) {
      const p: V = [from[0] + d[0] * k, from[1] + d[1] * k, from[2] + d[2] * k],
        r = map(p)
      if (r < 0.01) return { p, k: k - at.d / size }
      k += r * 0.85
    }
    return undefined
  }
  for (let y = 30; y < low + 2; y++)
    for (let x = Math.floor(middle - wide); x < middle + wide; x++) {
      let bone = 0,
        spire = 0,
        edge = 0,
        up = 0,
        deep = 0,
        lit = 0
      for (let i = 0; i < 4; i++) {
        const sx = x + 0.25 + (i & 1) * 0.5,
          sy = y + 0.25 + (i >> 1) * 0.5,
          hit = march(sx, sy, (v) => cage(...v))
        if (hit) {
          bone++
          const [px, py, pz] = hit.p,
            here = cage(px, py, pz),
            n = unit(
              cage(px + 0.02, py, pz) - here,
              cage(px, py + 0.02, pz) - here,
              cage(px, py, pz + 0.02) - here,
            ),
            // 月の側の縁。奥の骨に重なる所にも引く。
            next = march(sx + Math.sign(moon.x - x) * 1.4, sy - 1.4, (v) => cage(...v))
          up += py
          deep += hit.k
          lit += Math.max(0, n[0] * glow[0] + n[1] * glow[1] + n[2] * glow[2])
          if (!next || next.k > hit.k + 0.3) edge++
        } else if (march(sx, sy, (v) => Math.min(spires(...v), 0.4))) spire++
      }
      if (bone + spire < 2) continue
      const only = bone < 2
      if (bone) {
        up /= bone
        deep /= bone
        lit /= bone
      }
      // 足元は霧に消え、上だけが浮かぶ。奥の骨ほど、空の色に近づく。
      const mist = smooth(1, 0.1, only ? (low - y) / 24 : up) * 0.95,
        far = only ? 0 : 0.45 * terrace(smooth(-0.7, 1.8, deep), 5, x, y, 0)
      ribs.push({
        at: y * W + x,
        kind: only ? 'spire' : edge > 1 ? 'edge' : 'bone',
        lit: only ? 0 : terrace(lit, 3, x, y, 0),
        far,
        fade: terrace(mist, 5, x, y, 0.8),
        ember: only ? 0 : terrace(smooth(1.15, 0.35, up) * (1 - lit), 3, x, y, 0.8),
      })
    }
}
// 手前の池は、さざ波で崩れた空を映し、岸の近くだけ底の土が透ける。
function pool(sky: Sky, x: number, y: number) {
  const at = y * W + x,
    shore = offing[at]!,
    wave = cloud2(x / 17, y / 2.6) - 0.5,
    up = clamp(horizon - (y - horizon) * 0.7 + wave * 20, 4, horizon),
    body = blend(sky.inks[ground.water]!, sky.inks[ground.shade]!, 0.45)
  let c = blend(body, vivid(sky.of(clamp(x * 0.8 + 90 + wave * 24, 0, W - 1), up), 0.5), 0.6)
  c = blend(c, sky.inks[ground.earth]!, 0.5 * terrace(smooth(1.1, 0, shore), 3, x, y, 0.5))
  // 向こう岸の土手と、岸に立つ物の影。
  let top = y
  while (top > 0 && offing[top * W - W + x]! >= 0) top--
  const bank = (0.5 / depth[at]!) * focal * (0.8 + wave)
  if (echo[at] || y - top < bank) c = blend(c, sky.inks[ground.shade]!, 0.55)
  if (wave > 0.2 && !echo[at]) c = blend(c, sky.haze[1], 0.16)
  // 水際の淡い線は、ところどころで切れる。
  if (shore < Math.max(0.16, depth[at]! * 0.009) && cloud2(x / 9, y / 4) > 0.4)
    c = blend(c, sky.haze[1], 0.34)
  return c
}
for (const sky of skies) {
  const haze = (x: number, y: number): Rgb =>
    blend(...sky.haze, terrace(glowAt(x, Math.max(y, horizon - 8)) * 1.25, 6, x, y))
  const layers = Array.from({ length: 4 }, () => new Float32Array(W * H * 4))
  const put = (n: number, at: number, [r, g, b]: Rgb) => layers[n]!.set([r, g, b, 255], at * 4)
  // 一番奥は、空と海と、霧に浮かぶ骨のアーチ。
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const melt = smooth(horizon - 34, horizon - 2, y)
      put(
        0,
        y * W + x,
        blend(sky.of(x, Math.min(y, horizon)), haze(x, y), terrace(melt * 0.9, 5, x, y)),
      )
    }
  for (const { at, kind, lit, far, fade, ember } of ribs) {
    const own = kind === 'bone' ? blend(sky.bone, sky.edge, 0.22 * lit) : sky[kind],
      [r, g, b] = own,
      warm: Rgb = [r * 1.5 + 12, g * 0.84, b * 0.8]
    put(
      0,
      at,
      blend(
        blend(blend(own, warm, ember * 0.6), sky.haze[0], far),
        triple(layers[0]!, at * 4),
        fade,
      ),
    )
  }
  // 陸。遠いほど霞へ寄せる。霞の境は、土地のうねりに沿って入り組ませる。
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const at = y * W + x,
        d = depth[at]!
      if (d > 1400) continue
      const own = tone[at]!,
        warp = thing[at] ? 1 : 0.75 + 0.5 * cloud2(x / 60, y / 9),
        far = 1 - Math.exp(-(((d * warp) / 430) ** 1.15)),
        k = clamp(
          far * 0.84 +
            sunk[at]! *
              0.62 *
              (1 - far) *
              (thing[at] ? 1 : 0.55 + 0.9 * smooth(0.36, 0.62, cloud2(x / 46 + 4, y / 7))),
        ),
        fog = terrace(
          k + (rich[at] ? 0.2 * smooth(30, 84, d) * (1 - far) : 0),
          9,
          x,
          y,
          thing[at] ? 0 : d < view.cuts[0] ? 0.15 : 0.4,
        ),
        // 遠い物は、明暗を捨てて1色の影にする。
        flat = thing[at] && d > 330 ? ground.shade : thing[at] && d > 130 ? Math.min(own, 2) : own
      let ink = sky.inks[flat]!
      if (sky.sun && thing[at]) {
        // 空を向いた屋根と梢だけが明るい。壁は暗いまま残す。
        const raw = triple(hue, at * 3),
          // 針葉樹の青緑は、枯れた野になじむ色へ寄せる。
          own3 = vivid(
            [Math.max(raw[0], raw[1] * 0.74), raw[1], raw[2] * (raw[1] > raw[0] ? 0.86 : 1)],
            1.12,
          ),
          lit = shine[flat]! + 0.85 * smooth(0.42, 0.72, rise[at]!)
        const [r, g, b] = sky.sun,
          most = (v: number) => Math.min(235, v * lit)
        ink = [most(own3[0] * r), most(own3[1] * g), most(own3[2] * b)]
      }
      if (rich[at]) {
        const { fill, key } = sky.near,
          shown = (j: 0 | 1 | 2) => calm[at * 3 + j]! * fill[j] + struck[at * 3 + j]! * key[j],
          own3: Rgb = [shown(0), shown(1), shown(2)],
          // 明るい花も白く飛ばさず、色を残す。
          most = Math.min(1, 232 / Math.max(...own3))
        const worn = vivid([own3[0] * most, own3[1] * most, own3[2] * most], sky.near.hue)
        // 奥の描き方へは、起伏に沿ってゆっくり移る。
        ink = thing[at]
          ? worn
          : blend(
              worn,
              ink,
              smooth(close * 0.6, close, d + 0.3 * close * (cloud2(x / 40, y / 6) - 0.5)),
            )
      }
      let c = blend(ink, haze(x, y), fog)
      if (own === ground.water) {
        const gleam =
          Math.exp(-(((x - moon.x) / 46) ** 2)) * smooth(0.5, 0.66, cloud2(x / 7, y * 1.3))
        c = blend(c, sky.gleam, terrace(gleam * 0.8, 3, x, y))
        if (offing[at]! >= 0) c = pool(sky, x, y)
      }
      // 手前の屋根と梢は、月の側の縁だけが光る。
      if (thing[at] && d < view.cuts[0] && y > 0 && x > 0) {
        const over = Math.min(depth[at - W]!, depth[at - W - 1]!)
        if (over > d + 9 && hash2(x >> 1, y >> 1) > 0.22) c = sky.rim
      }
      put(d < view.cuts[0] ? 3 : d < view.cuts[1] ? 2 : 1, at, c)
    }

  layers.forEach((page, n) =>
    settle(page, sky.few[n]!, n ? 0 : 4, name === 'flower' && n === 3 ? 1 : 0),
  )
  // 炉に火のある家の、こちらを向いた窓と、東の門の焚き火だけに灯りをともす。
  if (sky.name !== 'Day') {
    const warm: readonly Rgb[] = [
      [244, 176, 92],
      [176, 104, 52],
      [64, 46, 44],
    ]
    const lamp = (x: number, y: number, w: number, h: number) => {
      for (let j = -h - 2; j <= h + 2; j++)
        for (let i = -w - 2; i <= w + 2; i++) {
          const q = (y + j) * W + x + i,
            far = Math.max(Math.abs(i) - w, Math.abs(j) - h)
          if (x + i < 0 || x + i >= W || y + j >= H || !layers[3]![q * 4 + 3]) continue
          if (far <= 0) put(3, q, warm[j > 0 ? 1 : 0]!)
          else if (far === 1 || (far === 2 && !i) || (far === 2 && !j)) put(3, q, warm[2]!)
        }
    }
    for (const { it, d } of seen) {
      if (!['houseB', 'houseC', 'hermitHut'].includes(it.part)) continue
      const c = Math.cos(it.turn),
        q = Math.sin(it.turn)
      for (const g of index[it.part]!.gaps ?? []) {
        const x = it.x + g.x * c - g.y * q,
          y = it.y + g.x * q + g.y * c,
          at = place({ x, y }),
          facing =
            Math.cos(g.turn + it.turn) * (eye.x - x) + Math.sin(g.turn + it.turn) * (eye.y - y)
        if (g.kind !== 'window' || facing < 0) continue
        const sx = Math.round(W / 2 + (at.l / at.d) * focal),
          sy = Math.round(rowOf(it.z + g.z + g.h / 2, d))
        if (Math.abs((depth[sy * W + sx] ?? 0) - d) < 1) lamp(sx, sy, 1, 1)
      }
    }
    for (const it of site.items) {
      const { d, l } = place(it)
      const high = { campfire: 0.4, brazierIron: 2.3, candleWall: 1 }[it.part]
      if (it.layer || !high || d < 7 || d > view.cuts[0]) continue
      lamp(Math.round(W / 2 + (l / d) * focal), Math.round(rowOf(it.z + high, d)), 0, 1)
    }
  }
  const sheet = new Uint8Array(W * H * 4 * layers.length)
  layers.forEach((page, n) => sheet.set(Uint8Array.from(page), n * W * H * 4))
  fs.writeFileSync(
    path.join(out, `outlook-${name}-${sky.name}.png`),
    png(W, H * layers.length, sheet, 4),
  )
}

// 光を背にした影に、縁だけを明るく描いて、絵の (m, n) 番目へ写す。体と楔は影に沈め、縁だけを強く光らせる。
type Look = {
  // 光の来る向き。
  up: V
  // 縁の光る側。
  side: number
  dark: (at: number) => boolean
  sink: (y: number) => number
}
function relief(q: ReturnType<typeof trace>, { front }: Sky, { up, side, dark, sink }: Look) {
  const page = new Float32Array(W * H * 4)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const at = y * W + x
      if (!q.lit[at]) continue
      const [nx, ny, nz] = triple(q.normal, at * 3),
        open = (i: number, j: number) => {
          const t = at + i * side + j * W
          return (
            y + j < 0 ||
            x + i * side < 0 ||
            x + i * side >= W ||
            !q.lit[t] ||
            q.depth[t]! < q.depth[at]! - 0.5
          )
        },
        rim = open(0, -1) ? 1 : open(-1, 0) ? 0.8 : open(0, -2) || open(-2, 0) ? 0.3 : 0,
        facing = Math.max(0, nx * up[0] + ny * up[1] + nz * up[2]),
        body = dark(at),
        grey = q.color[at * 3]! * 0.3 + q.color[at * 3 + 1]! * 0.55 + q.color[at * 3 + 2]! * 0.15
      const c = [0, 1, 2].map((j) => {
        // 昼は、飾りの鮮やかな色も空気にくすませる。
        const own = mix(q.color[at * 3 + j]!, grey, front.dull) / 255,
          fill = front.fill[j]!,
          key = front.key[j]!
        return (
          (own * (fill * (0.7 + 0.5 * nz) + key * facing * 0.55) * (body ? front.body : 1) +
            rim * key * (body ? 0.34 + 0.4 * own : 0.2 + 0.5 * own)) *
          255 *
          sink(y)
        )
      })
      page.set([c[0]!, c[1]!, c[2]!, 255], at * 4)
    }
  settle(page, 22, 0)
  return Uint8Array.from(page, (v) => Math.min(255, v))
}
// 横に pages 枚を縦に続けた絵を、時刻ごとに書き出す。
function album(kind: string, pages: number) {
  const sheets = skies.map(() => new Uint8Array(W * H * 4 * pages))
  return {
    put: (m: number, n: number, page: Uint8Array) => sheets[m]!.set(page, n * W * H * 4),
    save() {
      for (const [m, sky] of skies.entries())
        fs.writeFileSync(
          path.join(out, `outlook-${name}${kind}-${sky.name}.png`),
          png(W, H * pages, sheets[m]!, 4),
        )
    },
  }
}
// 髪と布が落ち着くまで進めた体。
function posed(who: Subject) {
  const bodies = new Volumes(),
    cast = new Cast()
  for (let i = 0; i < 40; i++) {
    bodies.count = 0
    bodies.models.length = 0
    cast.draw(bodies, who, 1 + i / 30)
  }
  return limbs(bodies)
}
const away = Math.PI / 2
// 村では、手前の手すりに手を置く主人公。
if ('front' in view) {
  const { k, tilt, rail, hero } = view.front,
    angle = Math.atan2(-Math.cos(away), -Math.sin(away)),
    size = 1.14
  // 見張り台の四方の手すりから、向こう側の1面だけを切り出して横へ並べる。
  const panel = (side: number, x: number) =>
    shaped(packed('watchtower')!, 0, 6.75, side, x, 0).map((v): Shape => {
      const { m, w, d, h } = v
      return {
        w,
        d,
        h,
        m,
        read: (i, o) => {
          const a = i % v.w,
            b = Math.floor(i / v.w) % v.d,
            c = Math.floor(i / v.w / v.d),
            px = m[0]! * a + m[3]! * b + m[9]! - x,
            py = m[1]! * a + m[4]! * b + m[10]!,
            pz = m[2]! * a + m[8]! * c + m[11]!
          return py > 1.22 && Math.abs(px) < size && pz > 5.3 && v.read(i, o)
        },
      }
    })
  const wall = [0, Math.PI, 0, Math.PI, 0].flatMap((side, i) =>
      panel(side, (i - 2) * size * 2 + 0.5),
    ),
    cx = W / 2,
    cy = rail + 6.45 * Math.cos(tilt) * k + 1.3 * Math.sin(tilt) * k
  const book = album('Front', classes.length),
    // 月の向きを、手前の部品の座標で表す。
    way = away + Math.atan((moon.x - W / 2) / focal),
    up: V = [Math.cos(0.5) * Math.cos(way), Math.cos(0.5) * Math.sin(way), Math.sin(0.5)]
  for (const [n, kind] of classes.entries()) {
    const body = posed({
      id: `outlook/${kind}`,
      kind,
      seed: 20,
      x: (cx - hero) / k,
      y: 1.02,
      z: 5.56,
      facing: away,
      beat: 0,
      seat: {
        // 手すりに両手を置き、都の方へ顔を向ける。
        hands: [
          [0.36, -0.34, 0.98],
          [0.36, 0.3, 0.98],
        ],
        elbows: [
          [-0.4, -1, -0.4],
          [-0.4, 1, -0.4],
        ],
        grip: [true, true],
        spine: [0.16, 0, 0],
        neck: [-0.1, 0, view.front.gaze],
      },
    })
    const q = trace([...wall, ...body], W, H, k, angle, cx, cy, tilt),
      fence = trace(wall, W, H, k, angle, cx, cy, tilt)
    for (const [m, sky] of skies.entries())
      book.put(
        m,
        n,
        relief(q, sky, {
          up,
          side: 1,
          dark: (at) => q.depth[at] !== fence.depth[at],
          sink: (y) => mix(1, sky.front.sink, smooth(rail, H - 20, y)),
        }),
      )
  }
  book.save()
}
// 古戦場の丘では、すぐ脇にそびえる楔と、その足元に立つ主人公。どちらも実際の大きさの比で描く。
if ('hero' in view) {
  const look = (p: Spot, z: number, tall: number) => {
    const { d, l } = place(p),
      way = Math.atan2(p.y - eye.y, p.x - eye.x)
    return {
      d,
      k: focal / d,
      angle: Math.atan2(-Math.cos(way), -Math.sin(way)),
      pitch: Math.atan2(eye.z - z - tall / 2, Math.hypot(d, l)),
      cx: Math.round(W / 2 + (l / d) * focal),
      cy: Math.round(rowOf(z, d)),
    }
  }
  const lay = { up: light, sink: () => 1 }
  const spikes = album('Spike', 2)
  for (const [n, part] of (name === 'field' ? ['stakeLoose', 'stakeDriven'] : []).entries()) {
    const it = site.items.find(
        (v) => v.part === part && !v.layer && Math.hypot(v.x - eye.x, v.y - eye.y) < 60,
      )!,
      tall = index[part]!.hi[2],
      v = look(it, it.z, tall),
      shapes = shaped(packed(part)!, 0, Infinity, it.turn),
      q = trace(shapes, W, H, v.k, v.angle, v.cx, v.cy, v.pitch),
      cracks: number[] = []
    for (let at = 0; at < W * H; at++) {
      // 手前の丘と物に隠れる所は描かない。
      if (depth[at]! < v.d - 1.5) q.lit[at] = 0
      if (q.lit[at] !== 2) {
        // 空を背にしても木目と鉄の輪が沈まないように、元の色を持ち上げる。
        const own = triple(q.color, at * 3),
          grey = own[0] * 0.3 + own[1] * 0.55 + own[2] * 0.15
        q.color.set(
          own.map((c) => Math.min(255, mix(c, grey, 0.6) * 1.6)),
          at * 3,
        )
        continue
      }
      cracks.push(at)
      q.color.set([40, 24, 24], at * 3)
    }
    for (const [m, sky] of skies.entries())
      spikes.put(
        m,
        n,
        relief(q, sky, { ...lay, side: Math.sign(v.cx - moon.x), dark: () => false }),
      )
    if (n) continue
    // 光は、大地の筋から続けて根元から頭へ上る。
    const bin = Buffer.alloc(cracks.length * 5)
    for (const [i, at] of cracks.entries()) {
      const up = Math.max(0, v.cy - Math.floor(at / W)) / v.k
      bin.writeUIntLE(at, i * 5, 3)
      bin[i * 5 + 3] = clamp(Math.round((fromCity(it) + up * 9) / view.blood.step), 0, 255)
      bin[i * 5 + 4] = 200
    }
    fs.writeFileSync(path.join(out, 'outlook-fieldSpike.bin'), bin)
  }
  if (name === 'field') spikes.save()
  // 花の中でも人だと分かるように、手前の景色より少し明るくする。
  const shone = ({ near: { fill, key } }: Sky) => ({
    fill: [fill[0] * 1.3, fill[1] * 1.3, fill[2] * 1.3] as const,
    key,
    body: 1,
    dull: 0,
    sink: 1,
  })
  const book = album('Front', classes.length),
    z = land.height(view.hero.x, view.hero.y),
    v = look(view.hero, z, 1.8)
  for (const [n, kind] of classes.entries()) {
    const body = posed({
      id: `outlook/${kind}`,
      kind,
      seed: 20,
      x: 0,
      y: 0,
      z: 0,
      facing: turn,
      beat: 0,
    })
    const q = trace(body, W, H, v.k, v.angle, v.cx, v.cy, v.pitch)
    for (const [m, sky] of skies.entries())
      book.put(
        m,
        n,
        relief(
          q,
          { ...sky, front: shone(sky) },
          {
            ...lay,
            side: 1,
            dark: () => true,
          },
        ),
      )
  }
  book.save()
}

// 横につながる霧。3枚を奥から順に重ねる。これを hours の順に、時刻ごとの色で縦に続ける。濃さは4段。
{
  const fog = new Uint8Array(W * H * 4 * 3 * hours.length)
  const loop = (x: number, y: number, n: number) => {
    const a = (x / W) * Math.PI * 2
    return cloud2(Math.cos(a) * n + 20, Math.sin(a) * n + 20 + y)
  }
  for (const [n, band] of view.fogs.entries())
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const v = (y - band.row) / (y < band.row ? band.up : band.down)
        if (Math.abs(v) >= 1) continue
        const wisp = smooth(0.36, 0.66, loop(x, y / band.thin, band.lump)),
          k = terrace((1 - v * v) * wisp * band.thick, 5, x, y, 0.7)
        for (const [m, ink] of band.inks.entries())
          fog.set([...ink, Math.round(k * 255)], (((m * 3 + n) * H + y) * W + x) * 4)
      }
  fs.writeFileSync(path.join(out, `outlook-${name}Fog.png`), png(W, H * 3 * hours.length, fog, 4))
}

// 楔の位置。手前の木や丘に隠れる高さまでを、列ごとに記録する。
const marks = Object.entries(targets).map(([id, spot]) => {
  const own = id === name,
    p = id === 'mine' ? view.adit : own ? stake : places[spot],
    { d, l } = place(p),
    // 重なって読めない所だけ、わずかに寄せる。
    [right, down] = id === 'city' || id === 'fortress' ? view.nudge[id] : [0, 0],
    x = Math.round(W / 2 + (l / d) * focal) + right,
    foot = Math.round(rowOf(land.height(p.x, p.y), d)) + down
  const cover = Array.from({ length: 41 }, (_, i) => {
    // 根元だけを隠し、楔の姿は残す。
    for (let y = foot - 5; y < H; y++) if (depth[y * W + x - 20 + i]! < d - 6) return y
    return H
  })
  // すぐ脇の楔は、名札を胴の下の方に重ねる。
  return { id, x, y: own ? Math.round(mix(foot, 0, 0.2)) : foot, cover }
})
fs.writeFileSync(path.join(out, `outlook-${name}.json`), JSON.stringify(marks))
{
  // 1つ5バイトで、位置、都からの遠さ、明るさ。遠くの木の間からは弱く漏れ、遠い筋は霞に薄れる。
  const open = [...glows].filter(([at]) => !thing[at] || depth[at]! > view.cuts[0]),
    bin = Buffer.alloc(open.length * 5)
  for (const [i, [at, g]] of open.entries()) {
    bin.writeUIntLE(at, i * 5, 3)
    bin[i * 5 + 3] = clamp(Math.round(g.far / view.blood.step), 0, 255)
    bin[i * 5 + 4] = Math.round(g.k * (thing[at] ? 0.3 : 1) * mix(1, 0.72, sunk[at]!) * 200)
  }
  fs.writeFileSync(path.join(out, `outlook-${name}.bin`), bin)
}
job.done()
