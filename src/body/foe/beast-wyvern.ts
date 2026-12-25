import { clamp } from '../../core/math.ts'
import { bone, gore, hot, skin, tint, warm } from '../core/ink.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import { homes, type Parts, type Rig } from './beast-rig.ts'
import { hull, legParts, part } from './beast-shape.ts'

// 飛竜。前脚が翼になり、地上では畳んだ翼の手首を突いて四つん這いで歩く。
// 肉が落ちて骨が浮き、膜は破れ、喉の奥だけが燃えている。
export const unit = 1 / 28
export const rig: Rig = {
  tall: 1.12,
  loin: 0.32,
  half: 0.3,
  skull: 1.35,
  // 地上で突く翼。根元から手首までを前脚として解く。
  fore: {
    root: [0.34, 0.3, 0.12],
    upper: 0.78,
    lower: 1.02,
    cannon: 0.05,
    pad: 0.07,
    toe: 0.1,
    lean: 0,
    sweep: 0,
    bend: [-0.75, 0.75, 0.75],
    glide: 0.15,
  },
  hind: {
    root: [-0.08, 0.2, -0.04],
    upper: 0.56,
    lower: 0.56,
    cannon: 0.34,
    pad: 0.06,
    toe: 0.26,
    lean: 0.35,
    sweep: 0.7,
    bend: [1, 0.4, 0],
  },
  neck: [0.54, 0, 0.1],
  necks: [0.27, 0.26, 0.25, 0.24, 0.22],
  tail: [-0.26, 0, 0.03],
  tails: [0.46, 0.46, 0.46, 0.46, 0.44],
  tread: {
    cycles: [1.7, 2.6, 4.6],
    shifts: [1.7, 4.2],
    lift: [0.2, 0.18],
    home: homes(0.72, 0.62, -0.3, 0.32),
    loose: 0.25,
  },
}
export const key = 'wyvern'
// 灰色の皮。背は暗く、腹は白く、鱗は大きな束の陰で見せる。
export const hide =
  (seed: number, slope = 0.9): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 4, seed),
      s = mottle(x * 0.7, y, z, 13, seed + 2)
    if (v > 0.76) return tint(0x574540, 0.75 + s * 0.5, 2)
    const scale = s > 0.66 ? 0.18 : s < 0.32 ? -0.2 : 0
    return skin(clamp(0.88 - z * slope, 0.55, 1.2) + scale + (v - 0.5) * 0.25, 2)
  }
const spike = (x: number, z: number, high: number, r = 0.035): Layer => ({
  field: limb(x, 0, z, x - high * 0.6, 0, z + high, r, 0.02),
  ink: bone(0.95),
})
const trunk = join(
  0.08,
  hull([
    [-0.3, 0.2, 0.17, 0.02],
    [-0.05, 0.27, 0.25, -0.04],
    [0.22, 0.31, 0.31, -0.05],
    [0.42, 0.24, 0.24, 0.02],
    [0.58, 0.13, 0.13, 0.08],
  ]),
  // 翼を打つ胸の筋と、背の竜骨。
  ball(0.28, 0.2, 0.06, 0.22, 0.16, 0.17),
  ball(0.28, -0.2, 0.06, 0.22, 0.16, 0.17),
  limb(0.0, 0, -0.26, 0.4, 0, -0.29, 0.07, 0.06),
)
// 肋の間がこけて、右の脇は皮が破れている。
const wound: Field = ball(0.02, 0.29, -0.06, 0.24, 0.14, 0.17)
const ribs =
  (seed: number): Ink =>
  (x, y, z, d) => {
    const u = (x * 1 + z * 0.35 + 5) / 0.115,
      f = u - Math.floor(u)
    if (wound(x, y, z) < 0) return f < 0.42 ? bone(1.05) : f > 0.86 ? warm : gore(0.9)
    if (x < 0.24 && z < 0.1 && Math.abs(y) > 0.1) return f < 0.3 ? skin(1.2, 2) : skin(0.62, 1)
    return hide(seed)(x, y, z, d)
  }
const skull = join(
  0.03,
  ball(-0.02, 0, 0.03, 0.13, 0.115, 0.1),
  limb(0.04, 0, 0.02, 0.4, 0, -0.03, 0.085, 0.05),
  limb(0.06, 0.07, 0.07, -0.08, 0.1, 0.08, 0.04, 0.03),
  limb(0.06, -0.07, 0.07, -0.08, -0.1, 0.08, 0.04, 0.03),
  ball(0.41, 0, -0.005, 0.045, 0.05, 0.04),
)
const eyes = [1, -1].map((v) => ball(0.09, 0.083 * v, 0.045, 0.045, 0.03, 0.026))
const horn = (s: number): Field =>
  join(
    0.01,
    limb(-0.08, 0.08 * s, 0.09, -0.28, 0.14 * s, 0.17, 0.04, 0.032),
    limb(-0.28, 0.14 * s, 0.17, -0.44, 0.13 * s, 0.13, 0.032, 0.02),
  )
const teeth = (s: number, z: number, dz: number): Layer[] =>
  [0.16, 0.25, 0.35].map((x) => ({
    field: limb(x, 0.05 * s, z, x + 0.005, 0.052 * s, z + dz, 0.02, 0.019),
    ink: bone(1.3),
  }))
const claws = (toe: number, r: number): Layer[] => [
  {
    field: (x, y, z) =>
      Math.min(
        ...[-1, 0, 1].map((v) =>
          limb(toe * 0.72, v * toe * 0.42, 0, toe * 1.12, v * toe * 0.55, -0.045, r, 0.02)(x, y, z),
        ),
      ),
    ink: bone(0.8),
  },
  {
    field: join(
      0.02,
      ball(0, 0, 0, r * 1.7),
      ...[-1, 0, 1].map((v) => limb(0, 0, 0, toe * 0.75, v * toe * 0.43, 0, r * 1.1, r)),
      limb(0, 0, 0, -toe * 0.55, 0, -0.02, r, 0.02),
    ),
    ink: hide(9),
  },
]
const neckOf = (i: number, long: number, a: number, b: number) =>
  part(
    `${key}/neck${i}`,
    unit,
    [
      [-0.12, -a - 0.05, -a - 0.06],
      [long + 0.1, a + 0.05, a + 0.2],
    ],
    () => [
      spike(long * 0.55, a * 0.8, 0.11 - i * 0.012, 0.032),
      {
        field: join(
          0.03,
          limb(0, 0, 0, long, 0, 0, a * 0.86, b * 0.86),
          // 首の骨の節が皮を押し上げる。
          ball(long * 0.5, 0, a * 0.35, long * 0.34, a * 0.62, a * 0.72),
        ),
        ink: (x, y, z, d) =>
          z < -a * 0.42 && Math.abs(y) < a * 0.6
            ? skin((x * 14 + 20) % 1 < 0.35 ? 0.8 : 1.2, 1)
            : hide(20 + i, 1.4)(x, y, z, d),
      },
    ],
  )
const thick = [0.15, 0.13, 0.115, 0.105, 0.1, 0.09]
const girth = [0.14, 0.115, 0.09, 0.07, 0.052, 0.04]
export const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.42, -0.42, -0.42],
      [0.68, 0.42, 0.44],
    ],
    () => [
      spike(-0.14, 0.18, 0.12),
      spike(0.08, 0.23, 0.14),
      spike(0.3, 0.24, 0.13),
      { field: carved(trunk, swell(wound, -0.05)), ink: ribs(3) },
      { field: within(swell(wound, -0.03), swell(trunk, -0.04)), ink: gore(0.7) },
    ],
  ),
  loin: part(
    `${key}/loin`,
    unit,
    [
      [-0.42, -0.26, -0.26],
      [0.14, 0.26, 0.34],
    ],
    () => [
      spike(-0.1, 0.13, 0.12),
      {
        field: hull([
          [-0.36, 0.17, 0.16, 0.01],
          [-0.14, 0.13, 0.13, 0.03],
          [0.08, 0.17, 0.16, 0.01],
        ]),
        ink: hide(5),
      },
    ],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.42, -0.34, -0.3],
      [0.18, 0.34, 0.32],
    ],
    () => [
      spike(-0.12, 0.13, 0.11),
      {
        field: join(
          0.06,
          hull([
            [-0.34, 0.11, 0.11, 0.03],
            [-0.12, 0.17, 0.17, 0.01],
            [0.12, 0.17, 0.165, 0.01],
          ]),
          ball(-0.09, 0.17, -0.02, 0.19, 0.12, 0.17),
          ball(-0.09, -0.17, -0.02, 0.19, 0.12, 0.17),
        ),
        ink: hide(6),
      },
    ],
  ),
  necks: rig.necks.map((long, i) => neckOf(i, long, thick[i]!, thick[i + 1]!)),
  head: part(
    `${key}/head`,
    unit,
    [
      [-0.5, -0.22, -0.16],
      [0.5, 0.22, 0.26],
    ],
    () => [
      { field: horn(1), ink: (x) => bone(0.75 - x * 0.7) },
      { field: horn(-1), ink: (x) => bone(0.75 - x * 0.7) },
      ...teeth(1, -0.05, -0.055),
      ...teeth(-1, -0.05, -0.055),
      {
        field: carved(skull, ...eyes),
        // 鼻先の皮が剥げて、頭の骨が出る。
        ink: (x, y, z, d) =>
          x > 0.14 + mottle(x, y, z, 12, 4) * 0.16 && z > -0.03
            ? bone(1.1 + (mottle(x, y, z, 14, 3) - 0.5) * 0.4)
            : hide(7, 1.6)(x, y, z, d),
      },
      { field: within(join(0, ...eyes), swell(skull, -0.008)), ink: warm },
      { field: ball(0.1, 0, -0.06, 0.12, 0.05, 0.03), ink: hot },
    ],
  ),
  jaw: [
    part(
      `${key}/jaw`,
      unit,
      [
        [-0.06, -0.13, -0.12],
        [0.44, 0.13, 0.1],
      ],
      () => [
        ...teeth(1, 0, 0.05),
        ...teeth(-1, 0.0, 0.05),
        {
          field: join(
            0.03,
            limb(0, 0.065, 0, 0.36, 0.035, -0.02, 0.036, 0.03),
            limb(0, -0.065, 0, 0.36, -0.035, -0.02, 0.036, 0.03),
            limb(0.36, 0.035, -0.02, 0.36, -0.035, -0.02, 0.034),
          ),
          ink: hide(8),
        },
        { field: ball(0.12, 0, -0.012, 0.17, 0.05, 0.026), ink: (x) => (x < 0.14 ? hot : warm) },
      ],
    ),
    [0.0, 0, -0.055],
  ],
  hind: legParts({
    key: `${key}/hind`,
    unit,
    upper: [
      [-0.05, 0.19, 0.13],
      [0.16, 0.18, 0.13],
      [0.56, 0.09, 0.085],
    ],
    lower: [
      [0, 0.1, 0.09],
      [0.16, 0.1, 0.085, -0.03],
      [0.56, 0.05, 0.05],
    ],
    cannon: [
      [0, 0.065, 0.055, -0.015],
      [0.17, 0.05, 0.048],
      [0.34, 0.056, 0.056],
    ],
    foot: () => claws(0.26, 0.04),
    ink: (_n, side) => hide(11 + side, 0.1),
  }),
  tails: rig.tails.map((long, i) =>
    part(
      `${key}/tail${i}`,
      unit,
      [
        [-0.1, -0.2, -0.17],
        [long + (i === 4 ? 0.3 : 0.1), 0.2, 0.24],
      ],
      () => [
        ...(i < 4 ? [spike(long * 0.5, girth[i]! * 0.75, 0.1 - i * 0.012, 0.03)] : []),
        // 尾の先は、骨が露出した鉤になる。
        ...(i === 4
          ? [1, -1].map((s) => ({
              field: limb(long - 0.05, 0, 0, long + 0.12, 0.13 * s, 0.03, 0.034, 0.02),
              ink: bone(1),
            }))
          : []),
        ...(i === 4
          ? [{ field: limb(long, 0, 0, long + 0.26, 0, -0.02, 0.036, 0.02), ink: bone(1) }]
          : []),
        {
          field: limb(0, 0, 0, long, 0, 0, girth[i]!, girth[i + 1]),
          ink:
            i === 3
              ? (x, y, z, d) => (x > 0.3 ? bone(1) : hide(30, 1.6)(x, y, z, d))
              : hide(30 + i, 1.6),
        },
      ],
    ),
  ),
}
