import { clamp, mix } from '../../../core/math.ts'
import { trait } from '../../../core/rng.ts'
import { crest } from '../../../art/crest.ts'
import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  turned,
  within,
  type Field,
  type Ink,
  type Layer,
  type Ring,
} from '../../core/sculpt.ts'
import { norm, type Vec } from '../../core/rig.ts'
import type { Volume } from '../../core/volume.ts'
import { person, type Lay } from './crowd.ts'
import { molten, pit, plain, ramps, shade, type Ramp } from './ink.ts'

// 沼の会衆の部品。溺れた村人の体を貼り合わせた胴と腕、背に載った礼拝堂の屋根。
// 体が大きくても、貼り付く人は人の大きさのままにする。
const grain = 1 / 26,
  coarse = 1 / 13
const murk: Ink = (x, y, z) => shade(ramps.hair, 0.12 + mottle(x, y, z, 2.6, 2) * 0.4, 3)
const pile = (list: readonly Lay[], cut?: Field): Layer[] => {
  const all = list.flatMap(person)
  if (cut) for (const l of all) l.field = within(l.field, cut)
  return all
}
type Hold = { p: Vec; out: Vec; way: Vec; size: number; look: number }
// 縦の輪の形から、表面の位置と外向きを求める。a は正面から右回り。
const on = (rings: readonly Ring[], a: number, z: number): { p: Vec; out: Vec } => {
  const i = Math.max(0, Math.min(rings.length - 2, rings.findIndex((r) => r[0] > z) - 1))
  const [z0, rx0, ry0, x0 = 0, y0 = 0] = rings[i]!,
    [z1, rx1, ry1, x1 = 0, y1 = 0] = rings[i + 1]!,
    k = clamp((z - z0) / (z1 - z0))
  const rx = mix(rx0, rx1, k),
    ry = mix(ry0, ry1, k)
  return {
    p: [mix(x0, x1, k) + Math.cos(a) * rx, mix(y0, y1, k) + Math.sin(a) * ry, z],
    out: [Math.cos(a) / rx, Math.sin(a) / ry, ((rx0 - rx1) / (z1 - z0) / rx) * 0.8],
  }
}
// 表面へ人を貼る。向きと大きさを一人ずつ変え、同じ姿勢を並べない。
const hold = (rings: readonly Ring[], a: number, z: number, n: number): Hold => {
  const { p, out } = on(rings, a + (trait(n, 3) - 0.5) * 0.4, z + (trait(n, 4) - 0.5) * 0.5),
    spin = (trait(n, 5) - 0.5) * 4.4,
    side = norm([-out[1], out[0], 0])
  return {
    p,
    out,
    way: [side[0] * Math.sin(spin), side[1] * Math.sin(spin), Math.cos(spin)],
    size: 1.45 + trait(n, 6) * 0.4,
    look: Math.floor(trait(n, 7) * looks.length),
  }
}
const looks = [0, 1, 2, 4, 9, 14] as const
export const human = (look: number) =>
  once(`foe/congregation/human${look}`, () =>
    sculpt(
      1 / 32,
      [-0.26, -0.5, -0.76],
      [0.3, 0.5, 0.68],
      person({
        p: [0, 0, 0],
        out: [1, 0, 0],
        way: [0, 0, 1],
        look: looks[look]!,
        hair: look !== 2,
      }),
    ),
  )
// 前へ折れた胴。肩が広く、首の先は前へ出る。
const torso: readonly Ring[] = [
  [-0.6, 1.2, 1.3, 0, 0],
  [0.6, 1.1, 1.2, 0, -0.08],
  [1.8, 1.2, 1.45, -0.35, -0.05],
  [3.0, 1.5, 1.95, -0.4, 0.1],
  [4.0, 1.15, 1.6, 0.25, 0.1],
  [4.7, 0.65, 0.95, 0.9, 0.05],
  [5.1, 0.3, 0.4, 1.05, 0],
]
const hips: readonly Ring[] = [
  [-0.2, 2.35, 1.95, -0.75, 0.1],
  [0.6, 2.05, 1.8, -0.6, 0.05],
  [1.5, 1.4, 1.45, -0.25, 0],
  [2.4, 0.7, 0.8, -0.1, 0],
]
const levels = [0.4, 1.15, 1.9, 2.65, 3.35, 4.05]
const row = (side: number, from: number, to: number) =>
  levels.flatMap((z, i) =>
    [from, to].map((a, j) => hold(torso, side * a, z, 11 + i * 7 + j * 3 + (side > 0 ? 200 : 0))),
  )
// 前と脇の者は一人ずつ身をよじり、背の者は胴と一緒に彫る。
export const clinging = { '-1': row(-1, 0.72, 1.45), '1': row(1, 0.68, 1.5) } as const
const baked = ({ p, out, way, size, look }: Hold): Lay => ({
  p,
  out,
  way,
  size,
  look: looks[look]!,
})
// 引きずる腰の山。
const mound = (): Volume =>
  sculpt(
    coarse,
    [-3.45, -2.3, -0.15],
    [1.9, 2.4, 2.45],
    [
      { field: lathe(hips), ink: murk },
      ...pile(
        [0.3, 0.95, 1.7, 2.4, 3.1, 3.8, 4.5, 5.2, 5.9]
          .map((a, i) => hold(hips, a, 0.5, 400 + i))
          .concat([1.25, 2.7, 4.1, 5.5].map((a, i) => hold(hips, a, 1.4, 431 + i)))
          .map(baked),
      ),
    ],
  )
// 胸から腹へ裂けた傷。split ではここから左右に分かれる。
const wound = ball(1.0, 0.03, 2.35, 0.95, 0.44, 1.35)
const half = (side: -1 | 1) => (): Volume => {
  const whole = join(
    0.35,
    lathe(torso),
    ball(0.15, side * 1.65, 3.55, 0.75, 0.7, 0.75),
    ball(-0.75, side * (side > 0 ? 0.9 : 0.5), 3.5, 0.75, 0.8, 0.7),
  )
  const torn: Field = (x, y, z) =>
    0.03 -
    (x < 0 ? 0.24 : 0) -
    y * side +
    0.13 * Math.sin(z * 4.3 + x * 2) +
    0.05 * Math.sin(z * 11)
  const body = carved(within(whole, torn), wound)
  return sculpt(
    coarse,
    [-2.2, side < 0 ? -2.5 : -0.45, -0.7],
    [1.85, side < 0 ? 0.45 : 2.5, 5.25],
    [
      {
        field: body,
        ink: (x, y, z, d) =>
          Math.min(wound(x, y, z), 0.2 - torn(x, y, z)) < 0.14 && y * side < 0.8 && x > -0.5
            ? shade(ramps.sinew, 0.02 + mottle(x, y, z, 3, 9) * 0.35, 5)
            : murk(x, y, z, d),
      },
      ...pile(row(side, 2.2, 2.85).map(baked), torn),
    ],
  )
}
// 縒り合わせた体でできた腕。原点は付け根、骨は -z へ伸びる。
const twist =
  (long: number, r0: number, r1: number, seed: number, end: Layer[] = []) =>
  (): Volume => {
    const core = limb(0, 0, 0, 0, 0, -long, r0 * 0.8, r1 * 0.8)
    const list: Lay[] = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = i * 2.3 + seed,
        z = -long * (0.06 + i * 0.165),
        r = r0 + (r1 - r0) * (0.06 + i * 0.165)
      return {
        p: [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, z],
        out: [Math.cos(a), Math.sin(a), 0],
        way: [-Math.sin(a) * 0.45, Math.cos(a) * 0.45, i % 3 ? -1 : 1],
        look: seed * 5 + i * 3 + 1,
        size: 1.5,
        hair: i % 2 === 0,
      }
    })
    return sculpt(
      1 / 16,
      [-0.98, -0.98, -long - 0.65],
      [0.98, 0.98, 0.6],
      [{ field: core, ink: murk }, ...pile(list), ...end],
    )
  }
export const arms = { upper: 3.3, fore: 3.7 }
const upper = twist(arms.upper, 0.62, 0.46, 2)
const fore = twist(arms.fore, 0.46, 0.4, 5, [
  {
    field: ball(0.05, 0, -arms.fore - 0.1, 0.5, 0.6, 0.42),
    ink: plain(ramps.drowned, 6, 0.45, 0.5, 3, 3),
  },
])
const slope: Field = (x, y, z) => {
  const sag = 0.18 * Math.cos(x * 1.9 + 0.3)
  return Math.max(
    Math.abs(z - 0.82 + sag + Math.abs(y) * 1.12) * 0.67 - 0.05,
    Math.abs(x) - 0.92,
    Math.abs(y) - 0.8,
  )
}
const gable: Field = (x, y, z) =>
  Math.max(Math.abs(x + 0.78) - 0.06, z - 0.7 + Math.abs(y) * 1.12, -z - 0.15)
const roofing: Ramp = [0x0e1016, 0x2f343d, 0x666c70]
const shingle: Ink = (x, y, z) => {
  const course = Math.floor((z + 2) / 0.115),
    f = (z + 2) / 0.115 - course
  if (f < 0.2) return shade(roofing, 0.12)
  const cell = Math.floor(x / 0.17 + (course % 2) * 0.5)
  const v = mottle(cell * 1.7, course * 2.3, y > 0 ? 1 : 5, 1, 5)
  if (mottle(x, y, z, 2.4, 8) > 0.62) return shade(ramps.moss, 0.08 + v * 0.3)
  return shade(roofing, 0.06 + v * 0.42, 1)
}
// 軒と妻の縁は、板が抜けて不揃いに欠けている。
const tattered: Field = (x, y, z) =>
  0.03 + mottle(x, y, z, 3.4, 12) * 0.5 - Math.max(Math.abs(x) - 0.6, Math.abs(y) - 0.42)
// 傾いた礼拝堂の屋根。破れた板の間から梁が見え、棟に曲がった国の印が残る。
const roof = (): Volume => {
  const gone = join(
    0.05,
    ball(0.62, 0.45, 0.35, 0.36, 0.4, 0.4),
    ball(-0.35, -0.5, 0.3, 0.3, 0.26, 0.4),
    ball(0.95, -0.2, 0.7, 0.24, 0.3, 0.3),
    ball(-0.6, 0.6, 0.1, 0.24, 0.3, 0.3),
  )
  const rafters = [-0.75, -0.25, 0.25, 0.75].flatMap((x) => [
    limb(x, 0, 0.72, x, 0.76, -0.1, 0.05),
    limb(x, 0, 0.72, x, -0.76, -0.1, 0.05),
  ])
  return sculpt(
    1 / 30,
    [-1.05, -0.95, -0.3],
    [1.05, 0.95, 1.75],
    [
      ...rafters.map((field) => ({ field, ink: plain(ramps.wood, 4, 0.3, 0.4, 8) })),
      {
        field: carved(gable, ball(-0.8, 0, 0.18, 0.2, 0.14, 0.2)),
        ink: (_x, y, z) => shade(ramps.wood, Math.sin(y * 34) > 0.75 ? 0.15 : 0.55 + z * 0.2),
      },
      { field: carved(slope, gone, tattered), ink: shingle },
      { field: limb(-0.95, 0, 0.8, 0.8, 0, 0.76, 0.06), ink: shade(roofing, 0.42) },
      // 棟の印は、水の重みで曲がった。
      {
        field: join(
          0.01,
          limb(-0.72, 0, 0.8, -0.76, 0, 1.0, 0.036),
          within(
            (_x, y, z) => crest(y - (z - 1.3) * 0.12, z - 1.32, 0.2, 0.16),
            (x, _y, z) => Math.abs(x + 0.72 + (z - 0.8) * 0.12) - 0.045,
          ),
        ),
        ink: shade(ramps.rust, 0.16, 4),
      },
    ],
  )
}
// 垂れた水草と網。付け根が原点で -z へ垂れる。
const weed = (long: number, seed: number) => (): Volume =>
  sculpt(
    1 / 30,
    [-0.2, -0.26, -long - 0.06],
    [0.2, 0.26, 0.08],
    [
      {
        field: join(
          0.02,
          ...[-0.13, -0.03, 0.08, 0.16].map((y, i) =>
            limb(
              0,
              y * 0.5,
              0,
              0.06 * Math.sin(i * 2 + seed),
              y * 1.25,
              -long * (0.55 + 0.45 * ((i * 0.37 + seed * 0.3) % 1)),
              0.05,
              0.02,
            ),
          ),
        ),
        ink: (x, y, z) =>
          shade(
            seed % 2 ? ramps.moss : ramps.hair,
            0.36 + mottle(x, y * 3, z * 0.5, 9, seed) * 0.5,
            4,
          ),
      },
    ],
  )
const beam = (): Volume =>
  sculpt(
    grain,
    [-0.14, -0.14, -0.3],
    [0.14, 0.14, 1.65],
    [
      {
        field: turned(slab(0, 0, 0.65, 0.085, 0.085, 0.92, 0.03), [0, 0, 0], 0, 0, 0.3),
        ink: (x, y, z) =>
          z > 1.4 - mottle(x, y, 0, 18, 3) * 0.4 && Math.abs(x) + Math.abs(y) > 0.09
            ? 0
            : shade(
                z > 0.75 && z < 0.95 ? ramps.moss : ramps.wood,
                0.2 + mottle(x, y, z, 7, 9) * 0.3,
              ),
      },
    ],
  )
// 胸の裂け目の奥で光る血。村人の肋骨が格子のように覆う。
const hearth = (): Volume => {
  const f = join(0.12, ball(0, 0, 0, 0.36, 0.3, 0.62), ball(0.05, 0.08, -0.5, 0.26, 0.24, 0.4))
  // 折れた肋骨が、長さも傾きも違って残る。
  const bars = [
    limb(0.26, -0.4, 0.5, 0.42, -0.02, 0.28, 0.05, 0.02),
    limb(0.3, -0.42, 0.12, 0.44, -0.14, -0.04, 0.055, 0.02),
    limb(0.3, 0.4, 0.3, 0.46, 0.02, 0.06, 0.055, 0.02),
    limb(0.24, 0.4, -0.3, 0.4, 0.12, -0.5, 0.05, 0.02),
  ]
  return sculpt(
    grain,
    [-0.4, -0.42, -0.95],
    [0.56, 0.42, 0.7],
    [
      {
        field: f,
        ink: (x, y, z) => {
          const v = mottle(x, y, z, 5, 41)
          return v > 0.66 ? pit : molten(Math.hypot(y * 2.2, z * 1.1) + v * 0.5)
        },
      },
      ...bars.map((field) => ({ field, ink: shade(ramps.ivory, 0.62) })),
    ],
  )
}
const forms = {
  mound,
  hearth,
  halfL: half(-1),
  halfR: half(1),
  upper,
  fore,
  roof,
  weed: weed(1.25, 1),
  net: weed(0.95, 4),
  beam,
}
export const wreck = (name: keyof typeof forms) => once(`foe/congregation/${name}`, forms[name])
