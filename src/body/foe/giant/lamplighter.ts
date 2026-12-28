import { once } from '../../core/carvings.ts'
import { parts, type Build } from '../../core/figure.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  type Field,
  type Ink,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { molten, pit, ramps, type Ramp } from './ink.ts'
import { bald, hide, layer, rough, weave } from './skin.ts'

// 点灯夫の部品。役人の長衣の背を、灯りの管が破って入っている。
const grain = 0.03,
  fine = 4
const upper = 0.56,
  fore = 0.6,
  thigh = 0.62,
  shin = 0.6
const wool: Ramp = [0x0e0d15, 0x2c2b36, 0x5e5a60]
const fur: Ramp = [0x1d1715, 0x5f5040, 0xa8967a]
const skin: Ramp = [0x221b22, 0x8d8375, 0xe6dcc6]
const sore: Ramp = [0x1f1016, 0x673c38, 0xa1705c]
const felt: Ramp = [0x120c10, 0x3d2a29, 0x76594c]
const badge: Ramp = [0x14110f, 0x5e4c30, 0xb39a62]
const robe = (seed: number, holes = 0, base = 0.42) => weave(wool, seed, base, holes, fine)
const flesh = (seed: number, base = 0.62) => hide(skin, sore, seed, base, fine)
const tube = hide(ramps.tube, ramps.sinew, 7, 0.45, fine)
// 所々で皮が薄くなり、中の血が透ける管。
const soaked: Ink = (x, y, z, d) =>
  mottle(x, y, z * 0.6, 7, 56) > 0.7 ? molten(0.75) : tube(x, y, z, d)
// 裾と袖口。下へ行くほど広がり、縁が不揃いに裂ける。
function arm(side: number): Volume {
  const sleeve = join(
    0.05,
    ball(-0.01, 0, 0.01, 0.13, 0.13, 0.12),
    limb(0, 0, 0, 0.0, 0.01 * side, -upper, 0.105, 0.12),
  )
  if (side < 0) {
    // 左の袖は肩で裂け、背から来た管が腕に食い込んでいる。
    const wound = join(
      0.02,
      limb(-0.08, 0.02, 0.06, -0.07, -0.07, -0.18, 0.05, 0.042),
      limb(-0.07, -0.07, -0.18, 0.05, -0.07, -0.34, 0.042, 0.036),
      limb(0.05, -0.07, -0.34, 0.06, 0.04, -upper, 0.036, 0.026),
      limb(-0.05, 0.07, 0.02, 0.05, 0.08, -0.2, 0.036, 0.022),
    )
    return sculpt(
      grain,
      [-0.22, -0.22, -upper - 0.12],
      [0.22, 0.22, 0.18],
      [
        layer(rough(limb(0, 0, 0, 0, 0, -upper, 0.075, 0.055), 12, 0.03, fine), flesh(14, 0.55)),
        { field: wound, ink: soaked },
        layer(
          (x, y, z) =>
            Math.max(
              Math.abs(Math.hypot(x, y) - 0.115 - 0.05 * Math.max(0, -z)) - 0.03,
              -z - 0.1 - 0.2 * mottle(x * 1.6, y * 1.6, 0, 6, 15),
              z - 0.13,
            ),
          robe(16),
        ),
      ],
    )
  }
  return sculpt(
    grain,
    [-0.2, -0.2, -upper - 0.16],
    [0.2, 0.2, 0.16],
    [layer(rough(sleeve, 11 + side, 0.05, fine), robe(13 + side))],
  )
}
function hand(side: number, grip: boolean): Volume {
  const n = fore
  const cuff: Field = (x, y, z) => {
    const d = -z / n,
      r = 0.1 + 0.11 * d ** 2,
      drop = x + 0.06 * d
    return Math.max(
      Math.abs(Math.hypot(drop, y) - r) - 0.03,
      z - 0.05,
      -z - 0.36 - 0.16 * mottle(x * 1.4, y * 1.4, 0, 6, 21 + side),
    )
  }
  const fingers = [-1.5, -0.5, 0.5, 1.5].flatMap((v): Field[] => {
    const y = v * 0.042
    return grip
      ? [
          limb(0.01, y, -n - 0.08, 0.1, y, -n - 0.13, 0.028, 0.026),
          limb(0.1, y, -n - 0.13, 0.05, y, -n - 0.2, 0.026, 0.018),
        ]
      : [
          limb(0.01, y, -n - 0.09, 0.05, y * 1.5, -n - 0.22, 0.028, 0.023),
          limb(0.05, y * 1.5, -n - 0.22, 0.03, y * 1.7, -n - 0.36, 0.023, 0.013),
        ]
  })
  return sculpt(
    0.027,
    [-0.3, -0.26, -n - 0.42],
    [0.24, 0.26, 0.12],
    [
      layer(rough(limb(0, 0, 0, 0, 0, -n, 0.075, 0.042), 23, 0.02, fine), flesh(24, 0.5)),
      layer(
        join(
          0.015,
          ball(0, 0, -n - 0.05, 0.05, 0.085, 0.075),
          ...fingers,
          limb(0.02, -0.06 * side, -n - 0.02, 0.09, -0.1 * side, -n - 0.13, 0.03, 0.018),
        ),
        flesh(25, 0.72),
      ),
      layer(rough(cuff, 26, 0.03, fine), robe(27 + side, 0.1, 0.48)),
    ],
  )
}
const leg = (n: number, a: number, b: number, seed: number) => (): Volume =>
  sculpt(
    grain,
    [-0.16, -0.16, -n - 0.1],
    [0.16, 0.16, 0.12],
    [
      layer(
        rough(
          join(0.03, limb(0, 0, 0, 0, 0, -n, a, b), ball(0.02, 0, -n, 0.06, 0.06, 0.07)),
          seed,
          0.03,
          fine,
        ),
        flesh(seed, 0.4),
      ),
    ],
  )
const foot = (): Volume =>
  sculpt(
    grain,
    [-0.14, -0.13, -0.1],
    [0.34, 0.13, 0.1],
    [
      layer(
        join(
          0.03,
          limb(-0.07, 0, -0.04, 0.12, 0, -0.03, 0.05, 0.055),
          ...[-1.2, -0.3, 0.7].map((v) =>
            limb(0.1, v * 0.035, -0.03, 0.27 - Math.abs(v) * 0.03, v * 0.06, -0.055, 0.03, 0.018),
          ),
        ),
        flesh(31, 0.5),
      ),
    ],
  )
const skirt: Field = (x, y, z) => {
  const d = -z,
    a = Math.atan2(y, x + 0.02),
    r = 0.2 + 0.17 * d + 0.028 * Math.sin(a * 7 + 1.5 * d) + 0.02 * Math.sin(a * 12 - 2)
  const low =
    0.84 +
    0.2 * Math.sin(a + 2.2) +
    0.1 * Math.sin(a * 9) +
    0.36 * (mottle(x * 2, y * 2, 0, 4, 41) - 0.5)
  const front = Math.abs(a - 0.12) < 0.1 + 0.32 * d ? 0.06 : -1
  return Math.max(Math.abs(Math.hypot(x + 0.03 * d, y * 0.9) - r) - 0.032, z - 0.12, d - low, front)
}
// 膝下まで届く長衣。前が開き、片側だけ長く引きずる。
function pelvis(): Volume {
  return sculpt(
    grain,
    [-0.55, -0.55, -1.2],
    [0.55, 0.55, 0.32],
    [
      layer(
        rough(
          lathe([
            [-0.14, 0.17, 0.2],
            [0.05, 0.18, 0.21],
            [0.28, 0.16, 0.2],
          ]),
          42,
          0.05,
          fine,
        ),
        robe(43),
      ),
      layer(skirt, robe(44, 0.2)),
      // 帯と、下げた鍵。
      layer(
        (x, y, z) =>
          Math.abs(Math.hypot(x, y * 0.86) - 0.2) -
          0.03 +
          Math.max(0, Math.abs(z - 0.1 - 0.12 * y) - 0.04),
        weave(ramps.wood, 45, 0.45, 0, fine),
      ),
      layer(
        join(
          0.01,
          limb(0.17, 0.13, 0.08, 0.24, 0.17, -0.2, 0.018, 0.018),
          limb(0.24, 0.17, -0.2, 0.26, 0.15, -0.42, 0.035, 0.024),
          limb(0.23, 0.2, -0.2, 0.22, 0.25, -0.36, 0.034, 0.022),
        ),
        bald(badge, 46, 0.5, fine),
      ),
    ],
  )
}
// 管が入る背の瘤。ここから灯りへつながる。
export const root = [-0.48, 0.03, 0.47] as const
const collar: Field = (x, y, z) => {
  const q = z - 0.5 - 0.28 * Math.max(-0.4, -x) + 0.1 * Math.abs(y)
  return (
    Math.hypot(Math.hypot(x + 0.03, y * 0.82) - 0.17, q) - 0.075 - 0.03 * mottle(x, y, z, 14, 51)
  )
}
// 役職の鎖と札。
const chain: Field = (x, y, z) => {
  const drop = 0.44 - 0.2 * (1 - (Math.abs(y) / 0.2) ** 1.6)
  return x < 0.05 || Math.abs(y) > 0.21
    ? 9
    : Math.hypot(Math.max(0, Math.abs(x - 0.18) - 0.035), z - drop) -
        0.024 -
        0.012 * Math.sin(y * 90)
}
function torso(): Volume {
  const trunk = join(
    0.09,
    lathe([
      [-0.04, 0.17, 0.2, 0, 0],
      [0.22, 0.2, 0.25, -0.03, 0],
      [0.45, 0.17, 0.29, -0.06, 0],
      [0.6, 0.09, 0.13, 0, 0],
    ]),
    ball(-0.2, 0.03, 0.42, 0.2, 0.23, 0.21),
  )
  const veins = join(
    0.03,
    ball(-0.4, 0.03, 0.45, 0.12, 0.12, 0.12),
    ...(
      [
        [-0.4, 0.05, 0.46, -0.26, 0.26, 0.46, 0.055],
        [-0.26, 0.26, 0.46, 0.02, 0.33, 0.42, 0.045],
        [-0.4, 0, 0.44, -0.26, -0.22, 0.4, 0.06],
        [-0.26, -0.22, 0.4, -0.04, -0.32, 0.46, 0.056],
        [-0.4, 0.05, 0.38, -0.29, 0.14, 0.08, 0.05],
        [-0.29, 0.14, 0.08, -0.21, 0.2, -0.1, 0.04],
        [-0.4, 0, 0.38, -0.28, -0.1, 0.1, 0.046],
        [-0.38, 0.02, 0.52, -0.12, -0.04, 0.7, 0.056],
      ] as const
    ).map(([a, b, c, d, e, f, r]) => limb(a, b, c, d, e, f, r, r * 0.62)),
  )
  return sculpt(
    grain,
    [-0.58, -0.44, -0.18],
    [0.32, 0.44, 0.8],
    [
      layer(rough(trunk, 52, 0.06, fine), robe(53, 0, 0.44)),
      layer(collar, weave(fur, 54, 0.56, 0, fine)),
      {
        field: veins,
        ink: soaked,
      },
      layer(chain, bald(badge, 57, 0.6, fine)),
      layer(limb(0.19, 0, 0.24, 0.21, 0.01, 0.15, 0.055, 0.05), bald(badge, 58, 0.7, fine)),
    ],
  )
}
const roll: Field = (x, y, z) => {
  const q = z - 0.31 + 0.18 * y - 0.5 * x
  return (
    Math.hypot(Math.hypot(x + 0.05, y) - 0.108, q) - 0.042 - 0.03 * (mottle(x, y, z, 8, 61) - 0.5)
  )
}
// 頬のこけた長い顔。目は閉じたまま垢で塞がり、口だけが開いている。布の帽子が片側へ崩れる。
function head(): Volume {
  const skull = join(
    0.04,
    ball(-0.02, 0, 0.2, 0.13, 0.115, 0.14),
    limb(0.05, 0, 0.14, 0.08, 0.005, 0.0, 0.085, 0.045),
    limb(0.1, 0, 0.2, 0.165, 0.005, 0.12, 0.022, 0.028),
    limb(0.06, 0.055, 0.14, 0.03, 0.085, 0.17, 0.035, 0.03),
    limb(0.06, -0.055, 0.14, 0.03, -0.085, 0.17, 0.035, 0.03),
    limb(-0.03, 0, 0.1, -0.05, 0, -0.1, 0.07, 0.075),
  )
  const face = carved(
    skull,
    ball(0.125, 0.052, 0.19, 0.03, 0.034, 0.026),
    ball(0.125, -0.052, 0.185, 0.03, 0.036, 0.03),
    ball(0.125, 0.0, 0.035, 0.05, 0.03, 0.045),
  )
  const drape = join(
    0.05,
    ball(-0.06, 0.03, 0.33, 0.11, 0.11, 0.06),
    limb(-0.03, 0.12, 0.33, -0.07, 0.23, 0.2, 0.075, 0.06),
    limb(-0.07, 0.23, 0.2, -0.09, 0.25, -0.06, 0.06, 0.03),
  )
  return sculpt(
    0.025,
    [-0.25, -0.24, -0.2],
    [0.24, 0.34, 0.48],
    [
      layer(
        (x, y, z) => Math.max(skull(x, y, z) + 0.018, 0.04 - x),
        () => pit,
      ),
      layer(face, bald(skin, 62, 0.86, fine)),
      layer(roll, weave(felt, 63, 0.5, 0, fine)),
      layer(rough(drape, 64, 0.04, fine), weave(felt, 65, 0.42, 0, fine)),
      layer(ball(0.13, -0.05, 0.31, 0.03, 0.045, 0.045), bald(badge, 66, 0.75, fine)),
    ],
  )
}
export const lighterBuild: Build = {
  bones: {
    hip: thigh + shin + 0.05,
    ankle: 0.09,
    apart: 0.12,
    thigh,
    shin,
    waist: 0.22,
    neck: [0.09, 0, 0.62],
    head: 1.34,
    shoulders: [
      [-0.03, -0.27, 0.48],
      [-0.03, 0.27, 0.5],
    ],
    upper,
    fore,
    flow: 0.85,
  },
  parts: parts(
    'foe/lamplighter',
    {
      pelvis,
      torso,
      head,
      arm,
      hand,
      thigh: leg(thigh, 0.08, 0.055, 33),
      shin: leg(shin, 0.06, 0.04, 35),
      foot,
    },
    true,
  ),
  trail: () => [],
}
// 点灯の棒。握りが原点で、+z が先。先の鉤に袋を下げる。
export const crook = [0.4, 0, 2.02] as const
const pole = (): Volume =>
  sculpt(
    0.03,
    [-0.12, -0.12, -1.25],
    [0.52, 0.12, 2.4],
    [
      layer(
        rough(
          join(
            0.02,
            limb(0, 0, -1.2, 0.02, 0.01, 0.4, 0.034, 0.036),
            limb(0.02, 0.01, 0.4, 0, 0, 2.05, 0.036, 0.03),
          ),
          71,
          0.02,
          fine,
        ),
        weave(ramps.wood, 72, 0.62, 0, fine),
      ),
      layer(
        join(
          0.02,
          limb(0, 0, 1.75, 0, 0, 2.12, 0.05, 0.042),
          limb(0, 0, 2.1, 0.1, 0, 2.3, 0.036, 0.034),
          limb(0.1, 0, 2.3, 0.28, 0, 2.32, 0.034, 0.03),
          limb(0.28, 0, 2.32, 0.4, 0, 2.18, 0.03, 0.026),
          limb(0.4, 0, 2.18, 0.4, 0, 2.02, 0.026, 0.02),
          limb(0, 0, 2.05, -0.09, 0.01, 2.28, 0.03, 0.017),
        ),
        bald(ramps.ivory, 73, 0.6, fine),
      ),
      ...[-0.9, 0.7, 1.4].map((z) =>
        layer(
          limb(0, 0, z - 0.03, 0, 0, z + 0.04, 0.052, 0.05),
          weave(ramps.rust, 74, 0.5, 0, fine),
        ),
      ),
    ],
  )
// 血を溜めた袋。口を縛った紐が原点。
const bag = (): Volume => {
  const f = join(0.04, ball(0, 0, -0.26, 0.13, 0.12, 0.17), limb(0, 0, 0, 0, 0, -0.16, 0.03, 0.06))
  const nails = join(
    0.01,
    ...[0.3, 1.6, 2.9, 4.2, 5.4].flatMap((a) => {
      const c = Math.cos(a),
        n = Math.sin(a)
      return [
        limb(0.03 * c, 0.03 * n, -0.04, 0.14 * c, 0.13 * n, -0.17, 0.02, 0.018),
        limb(0.14 * c, 0.13 * n, -0.17, 0.11 * c, 0.1 * n, -0.36, 0.018, 0.01),
      ]
    }),
  )
  return sculpt(
    0.026,
    [-0.18, -0.18, -0.48],
    [0.18, 0.18, 0.05],
    [
      {
        field: rough(f, 81, 0.03, fine),
        ink: (x, y, z) =>
          molten(0.2 + (mottle(x, y, z, 8, 82) - 0.35) * 1.3 + (z > -0.13 ? 0.5 : 0)),
      },
      layer(nails, bald(ramps.ivory, 83, 0.62, fine)),
    ],
  )
}
// 灯りへ続く管の一節。長さ1で +z へ伸びる。wet は血が通っている節。
const hose = (wet: boolean) => (): Volume =>
  sculpt(
    0.03,
    [-0.11, -0.13, -0.04],
    [0.13, 0.12, 1.04],
    [
      {
        field: rough(
          join(
            0.02,
            limb(0, 0, 0, 0.02, 0.01, 0.5, 0.044, 0.056),
            limb(0.02, 0.01, 0.5, 0, 0, 1, 0.056, 0.044),
            // 細い管が巻き付いている。
            limb(0.07, 0, 0, -0.05, 0.05, 0.33, 0.026, 0.028),
            limb(-0.05, 0.05, 0.33, 0, -0.07, 0.66, 0.028, 0.028),
            limb(0, -0.07, 0.66, 0.07, 0, 1, 0.028, 0.026),
          ),
          91,
          0.025,
          fine,
        ),
        ink: (x, y, z, d) =>
          wet && mottle(x, y, z * 0.5, 7, 92) > 0.66 ? molten(0.75) : tube(x, y, z, d),
      },
    ],
  )
const made = { pole, bag, wet: hose(true), dry: hose(false) }
export const gear = (name: keyof typeof made) => once(`foe/lamplighter/${name}`, made[name])
