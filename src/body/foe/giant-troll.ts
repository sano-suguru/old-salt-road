import { once } from '../core/carvings.ts'
import { parts, type Build } from '../core/figure.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  swell,
  turned,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import type { Volume } from '../core/volume.ts'
import { gore, molten, pit, plain, ramps, seep, shade, skin, tint } from './giant-ink.ts'
import { crag } from './giant-rock.ts'

// トロールの部品。石の板が体を覆い、膝だけは板が割れて神の血の光が漏れる。
const grain = 1 / 52
const upper = 0.44,
  fore = 0.5,
  thigh = 0.35,
  shin = 0.33
// 岩の肌。板ごとに明るさを変え、上を向く板にだけ苔を載せる。
const stony = (
  field: Field,
  seed: number,
  size = 0.17,
  moss = 0,
  rough = 0.035,
): { rock: Field; ink: Ink } => {
  const { rock, plate } = crag(field, size, seed, rough, 0.017)
  const own: Ink = (x, y, z, d) => {
    // 割れ目は所々だけを黒く落とす。全部を同じ濃さで囲むと、石畳の柄に見える。
    const deep = mottle(x, y, z, 5, seed + 9)
    if (plate.edge < 0.012 && deep > 0.42) return shade(ramps.stone, deep > 0.6 ? 0.12 : 0.26)
    if (moss && field(x, y, z + 0.07) < -0.025 && mottle(x, y, z, 4, seed + 5) > 1 - moss)
      return shade(ramps.moss, 0.45 + plate.id * 0.45)
    const lip = plate.edge < 0.028 && d < 0.02 && deep < 0.5 ? 0.16 : 0
    return skin(0.74 + plate.id * 0.3 + (deep - 0.5) * 0.35 + lip, 1)
  }
  return { rock, ink: own }
}
const stone = (field: Field, seed: number, size?: number, moss?: number, rough?: number): Layer => {
  const { rock, ink } = stony(field, seed, size, moss, rough)
  return { field: rock, ink }
}
function arm(side: number): Volume {
  const big = side > 0 ? 1.18 : 1
  const f = join(
    0.05,
    limb(0, 0, 0, 0, 0, -upper, 0.11 * big, 0.085 * big),
    ball(-0.01, 0.02 * side, 0.03, 0.17 * big, 0.16 * big, 0.17),
  )
  return sculpt(
    grain,
    [-0.25, -0.25, -upper - 0.12],
    [0.25, 0.25, 0.26],
    [stone(f, 11 + side, 0.22, side < 0 ? 0.5 : 0.3)],
  )
}
// 右の前腕は、岩を握ったまま固まって棍棒のようになっている。
function hand(side: number): Volume {
  const n = fore
  const big = side > 0
  const f = big
    ? join(
        0.06,
        limb(0, 0, 0, 0, 0, -n, 0.095, 0.13),
        ball(0.01, 0, -0.3, 0.15, 0.15, 0.2),
        ball(0.03, 0.01, -n - 0.08, 0.2, 0.19, 0.17),
      )
    : join(
        0.05,
        limb(0, 0, 0, 0, 0, -n, 0.08, 0.075),
        ball(0, 0, -0.17, 0.11, 0.105, 0.17),
        slab(0.02, 0, -n - 0.05, 0.055, 0.1, 0.08, 0.04),
      )
  const digits = big
    ? [-0.09, 0.0, 0.09].map((v) => limb(0.14, v, -n - 0.02, 0.17, v * 1.1, -n - 0.17, 0.05, 0.04))
    : [-1, 0, 1].flatMap((v) => [
        limb(0.03, v * 0.068, -n - 0.1, 0.1, v * 0.078, -n - 0.2, 0.042, 0.037),
        limb(0.1, v * 0.078, -n - 0.2, 0.07, v * 0.08, -n - 0.31, 0.037, 0.024),
      ])
  const thumb = limb(0.03, -0.09 * side, -n - 0.02, 0.13, -0.14 * side, -n - 0.13, 0.042, 0.03)
  return sculpt(
    grain,
    [-0.24, -0.26, -n - 0.36],
    [0.28, 0.26, 0.12],
    [
      stone(f, 21 + side, big ? 0.24 : 0.18, 0.25, big ? 0.05 : 0.03),
      stone(join(0.01, ...digits, thumb), 27 + side, 0.12, 0, 0.012),
    ],
  )
}
const thighs = () =>
  sculpt(
    grain,
    [-0.24, -0.24, -thigh - 0.12],
    [0.24, 0.24, 0.2],
    [
      stone(
        join(0.05, limb(0, 0, 0, 0, 0, -thigh, 0.15, 0.1), ball(0, 0, -0.08, 0.175, 0.17, 0.18)),
        31,
        0.22,
      ),
    ],
  )
// 膝の皿は砕け、割れ目の奥に光が見える。
function shins(): Volume {
  const f = join(
    0.04,
    limb(0, 0, 0, -0.01, 0, -shin, 0.1, 0.095),
    ball(-0.03, 0, -0.17, 0.12, 0.12, 0.15),
  )
  const cap = ball(0.06, 0, 0.0, 0.1, 0.115, 0.115)
  const cracks = join(
    0,
    limb(0.17, -0.07, 0.09, 0.15, 0.01, 0, 0.032),
    limb(0.15, 0.01, 0, 0.16, 0.09, -0.04, 0.03),
    limb(0.15, 0.01, 0, 0.16, -0.05, -0.1, 0.026),
  )
  return sculpt(
    grain,
    [-0.2, -0.2, -shin - 0.1],
    [0.22, 0.2, 0.16],
    [
      stone(f, 41, 0.2),
      { field: swell(cap, -0.02), ink: molten(0.7) },
      { ...stone(carved(cap, cracks), 43, 0.1, 0, 0.02) },
      { field: within(cracks, swell(cap, -0.012)), ink: seep(cracks, 0.02) },
    ],
  )
}
const foot = () => {
  const f = join(
    0.05,
    limb(-0.09, 0, -0.03, 0.13, 0, -0.045, 0.09, 0.08),
    ...[-1, 0, 1].map((v) => limb(0.13, v * 0.07, -0.05, 0.23, v * 0.09, -0.065, 0.043, 0.035)),
  )
  return sculpt(grain, [-0.22, -0.18, -0.12], [0.3, 0.18, 0.1], [stone(f, 51, 0.12, 0, 0.02)])
}
function pelvis(): Volume {
  const f = lathe([
    [-0.18, 0.15, 0.19],
    [0, 0.2, 0.25],
    [0.18, 0.19, 0.23],
  ])
  return sculpt(
    grain,
    [-0.3, -0.34, -0.26],
    [0.32, 0.34, 0.24],
    [
      stone(f, 61, 0.24),
      {
        // 通りがかりの馬車から奪った馬具の革が、腰に食い込んでいる。
        field: within(
          swell(f, 0.035),
          (_x, y, z) => Math.abs(z - 0.02 + y * 0.35 + 0.02 * Math.sin(y * 9)) - 0.035,
        ),
        ink: (x, y, z) => shade(ramps.wood, 0.5 + mottle(x, y, z, 6, 4) * 0.4, 3),
      },
      { field: ball(0.21, 0.06, 0, 0.03, 0.05, 0.05), ink: shade(ramps.iron, 0.8, 6) },
    ],
  )
}
function torso(): Volume {
  // 背は瘤のように盛り上がり、頭は胸の前へ落ち込む。
  const f = join(
    0.1,
    lathe([
      [-0.1, 0.19, 0.23],
      [0.12, 0.24, 0.27, 0.02],
      [0.36, 0.25, 0.33],
      [0.56, 0.2, 0.3, -0.04],
      [0.68, 0.1, 0.17, -0.06],
    ]),
    ball(-0.13, 0.04, 0.46, 0.25, 0.32, 0.25),
    limb(0, -0.34, 0.46, 0, 0.36, 0.46, 0.13, 0.17),
  )
  const slit = join(
    0,
    limb(0.3, 0.13, 0.36, 0.3, 0.02, 0.18, 0.032, 0.026),
    limb(0.3, 0.02, 0.18, 0.28, 0.06, 0.02, 0.026, 0.016),
    limb(0.3, 0.05, 0.22, 0.3, -0.09, 0.26, 0.022, 0.0149),
  )
  const body = carved(f, slit)
  return sculpt(
    grain,
    [-0.46, -0.58, -0.16],
    [0.38, 0.6, 0.8],
    [
      stone(body, 71, 0.27, 0.62, 0.06),
      { field: within(slit, swell(f, -0.02)), ink: seep(slit, 0.03) },
    ],
  )
}
function head(): Volume {
  // 岩棚のような額の下に、横へ割れた口がある。
  const brow = slab(0.05, 0, 0.215, 0.13, 0.15, 0.06, 0.05)
  const f = join(
    0.05,
    ball(0.0, 0, 0.16, 0.17, 0.16, 0.16),
    brow,
    slab(0.1, 0.01, 0.0, 0.13, 0.13, 0.055, 0.04),
    limb(-0.05, 0, -0.04, 0, 0, 0.1, 0.12),
  )
  const maw = join(
    0.01,
    slab(0.17, 0.0, 0.07, 0.14, 0.12, 0.028, 0.02),
    turned(slab(0.18, 0.09, 0.09, 0.1, 0.05, 0.03, 0.02), [0.18, 0.09, 0.09], 0, 0.5),
  )
  const eyes = join(
    0,
    ball(0.17, -0.07, 0.15, 0.06, 0.04, 0.032),
    ball(0.175, 0.066, 0.145, 0.06, 0.046, 0.036),
  )
  const teeth = [-0.05, 0.0, 0.05].map((v) => limb(0.19, v, 0.11, 0.2, v, 0.07, 0.024, 0.0149))
  return sculpt(
    grain,
    [-0.22, -0.22, -0.18],
    [0.3, 0.22, 0.36],
    [
      stone(carved(f, maw, eyes), 81, 0.17, 0.45, 0.03),
      { field: within(maw, swell(f, -0.02)), ink: (x) => (x < 0.09 ? molten(0.8) : pit) },
      { field: within(eyes, swell(f, -0.012)), ink: pit },
      // 下顎から上へ反った牙。片方は折れている。
      {
        field: limb(0.18, 0.1, 0.02, 0.22, 0.125, 0.14, 0.032, 0.0149),
        ink: shade(ramps.ivory, 0.6),
      },
      {
        field: limb(0.18, -0.1, 0.02, 0.21, -0.12, 0.07, 0.032, 0.026),
        ink: shade(ramps.ivory, 0.5),
      },
      ...teeth.map((field) => ({ field, ink: shade(ramps.ivory, 0.45) })),
    ],
  )
}
export const trollBuild: Build = {
  bones: {
    hip: thigh + shin + 0.06,
    ankle: 0.12,
    apart: 0.17,
    thigh,
    shin,
    waist: 0.14,
    neck: [0.25, 0, 0.52],
    head: 1.28,
    shoulders: [
      [0.0, -0.4, 0.44],
      [0.0, 0.42, 0.42],
    ],
    upper,
    fore,
    flow: 0,
  },
  parts: parts(
    'foe/troll',
    { pelvis, torso, head, arm, hand, thigh: thighs, shin: shins, foot },
    true,
  ),
  trail: () => [],
}
// 砕けた膝。骨の代わりに、割れた石と血の光が残る。
export const snapped = () =>
  once('foe/troll/snap', () =>
    sculpt(
      grain,
      [-0.14, -0.14, -0.16],
      [0.14, 0.14, 0.1],
      [
        stone(limb(0, 0, 0.04, 0, 0, -0.03, 0.1, 0.08), 91, 0.09, 0, 0.05),
        { field: limb(0, 0, 0, 0, 0, -0.09, 0.05, 0.02), ink: (_x, _y, z) => molten(-z * 9) },
        { field: ball(0, 0, -0.03, 0.075, 0.075, 0.04), ink: gore(1.4) },
      ],
    ),
  )
const wood = (seed: number): Ink => plain(ramps.wood, seed, 0.55, 0.6, 9)
const rim: Field = (x, y, z) => {
  const r = Math.sqrt(x * x + z * z) - 0.31
  return Math.max(Math.abs(r) - 0.036, Math.abs(y) - 0.034)
}
// 体に食い込んだ持ち物。どれも根元が原点で、+z へ突き出す。
const wheel = () => {
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4
    return limb(0, 0, 0, Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3, 0.02)
  }).filter((_, i) => i !== 1)
  return sculpt(
    grain,
    [-0.36, -0.08, -0.36],
    [0.36, 0.08, 0.36],
    [
      { field: carved(rim, ball(0.16, 0, 0.3, 0.1)), ink: wood(3) },
      { field: join(0, ...spokes), ink: wood(5) },
      { field: ball(0, 0, 0, 0.065, 0.07, 0.065), ink: shade(ramps.iron, 0.6, 5) },
    ],
  )
}
const pike = () =>
  sculpt(
    grain,
    [-0.2, -0.05, -0.12],
    [0.12, 0.05, 1.02],
    [
      { field: limb(0, 0, -0.1, 0, 0, 0.84, 0.02), ink: wood(7) },
      { field: limb(0, 0, 0.84, 0, 0, 1.0, 0.035, 0.0149), ink: shade(ramps.iron, 0.85, 6) },
      {
        // 裂けた小旗。
        field: within(
          slab(-0.09, 0, 0.68, 0.09, 0.013, 0.09),
          (x, _y, z) => -x * 0.5 - 0.08 - (z - 0.62) * 0.4,
        ),
        ink: (_x, _y, z) => tint(0x7a1c20, z > 0.7 ? 1.15 : 0.8),
      },
    ],
  )
const targe = () => {
  const f = within(ball(0, 0, -0.12, 0.23, 0.23, 0.2), (_x, _y, z) => 0.0 - z)
  return sculpt(
    grain,
    [-0.26, -0.26, -0.04],
    [0.26, 0.26, 0.14],
    [
      {
        field: carved(f, ball(0.2, 0.14, 0.05, 0.09)),
        ink: (x, y) => {
          const r = Math.sqrt(x * x + y * y)
          if (r > 0.17) return shade(ramps.iron, 0.65, 6)
          return Math.abs(Math.atan2(y, x)) < 1.57 ? tint(0x8a2a22, 1) : tint(0x9a8a62, 0.95)
        },
      },
      { field: ball(0, 0, 0.07, 0.05), ink: shade(ramps.iron, 0.9, 6) },
    ],
  )
}
const lamp = () =>
  sculpt(
    grain,
    [-0.09, -0.09, -0.34],
    [0.09, 0.09, 0.04],
    [
      { field: limb(0, 0, 0.02, 0, 0, -0.14, 0.0149), ink: shade(ramps.iron, 0.55, 5) },
      { field: slab(0, 0, -0.16, 0.065, 0.065, 0.02), ink: shade(ramps.iron, 0.75, 5) },
      { field: slab(0, 0, -0.23, 0.045, 0.045, 0.06), ink: tint(0x27304c, 1, 7) },
      { field: slab(0, 0, -0.31, 0.065, 0.065, 0.02), ink: shade(ramps.iron, 0.5, 5) },
    ],
  )
const goods = { wheel, pike, targe, lamp }
export const trophy = (name: keyof typeof goods) => once(`foe/troll/${name}`, goods[name])
export type Trophy = keyof typeof goods
