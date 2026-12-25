import { mottle } from '../core/sculpt.ts'
import { tint } from '../core/ink.ts'
import { ball, join, limb, type Field, type Ink, type Layer } from '../core/sculpt.ts'
import type { LimbParts, Rig } from './beast-rig.ts'
import { homes } from './beast-rig.ts'
import { hull, legParts, type LegSpec } from './beast-shape.ts'

// 馬の体。軍馬と水馬で寸法と胴の形を共有する。
export const unit = 1 / 40
export const horseRig: Rig = {
  tall: 1.27,
  loin: 0.3,
  half: 0.27,
  fore: {
    root: [0.4, 0.17, -0.22],
    upper: 0.3,
    lower: 0.43,
    cannon: 0.28,
    pad: 0.13,
    toe: 0.11,
    lean: 0,
    sweep: 0.42,
    bend: [-1, 0.08, 0],
    glide: 0.2,
  },
  hind: {
    root: [-0.16, 0.15, -0.08],
    upper: 0.4,
    lower: 0.43,
    cannon: 0.37,
    pad: 0.13,
    toe: 0.11,
    lean: 0.1,
    sweep: 0.62,
    bend: [1, 0.16, 0],
    glide: 0.08,
  },
  neck: [0.47, 0, 0.1],
  necks: [0.4, 0.38],
  tail: [-0.33, 0, 0.13],
  tails: [0.26, 0.28, 0.26],
  tread: {
    cycles: [1.75, 2.7, 5.4],
    shifts: [2, 4.4],
    lift: [0.17, 0.14],
    home: homes(0.37, 0.17, -0.6, 0.17),
    loose: 0.2,
  },
}
// 腹の深さと胸の幅は lean で痩せさせる。
export const horseTrunk = (lean = 1) => ({
  chest: join(
    0.09,
    hull([
      [-0.14, 0.28 * lean, 0.25 * lean, -0.03],
      [0.08, 0.31, 0.27 * lean, -0.05],
      [0.3, 0.32, 0.24, -0.06],
      [0.46, 0.24, 0.18, -0.03],
      [0.58, 0.12, 0.1, 0],
    ]),
    // 鬐甲と胸前。
    limb(0.14, 0, 0.22, 0.36, 0, 0.22, 0.07, 0.08),
    ball(0.46, 0.09, -0.12, 0.12, 0.09, 0.14),
    ball(0.46, -0.09, -0.12, 0.12, 0.09, 0.14),
  ),
  loin: hull([
    [-0.36, 0.23, 0.2, 0.02],
    [-0.15, 0.21 * lean, 0.2 * lean, 0.03],
    [0.1, 0.27 * lean, 0.24 * lean, -0.01],
  ]),
  pelvis: join(
    0.09,
    hull([
      [-0.4, 0.1, 0.1, 0.05],
      [-0.2, 0.23, 0.2, 0],
      [0.1, 0.23, 0.2, 0.02],
    ]),
    ball(-0.18, 0.11, -0.02, 0.2, 0.12, 0.2),
    ball(-0.18, -0.11, -0.02, 0.2, 0.12, 0.2),
  ),
})
export const neckLow: Field = hull([
  [-0.14, 0.22, 0.13, -0.05],
  [0.1, 0.18, 0.1, -0.015],
  [0.42, 0.135, 0.075, 0],
])
export const neckHigh: Field = hull([
  [-0.05, 0.138, 0.077, 0],
  [0.2, 0.115, 0.066, 0.01],
  [0.42, 0.1, 0.062, 0.01],
])
export const hoof = (hair: Ink, horn = 0x2a2426): Layer[] => [
  {
    field: join(
      0.02,
      limb(0, 0, 0.02, 0.055, 0, -0.07, 0.042, 0.042),
      ball(-0.03, 0, -0.01, 0.036, 0.034, 0.04),
    ),
    ink: hair,
  },
  {
    field: hoofShape,
    ink: (x, y, z) => tint(horn, z > -0.085 ? 1.7 : 0.9 + mottle(x, y, z, 12, 3) * 0.4, 2),
  },
]
const hoofShape: Field = (x, y, z) => {
  const r = 0.056 - (z + 0.06) * 0.3
  return Math.max(Math.hypot(x - 0.068 + (z + 0.07) * 0.35, y) - r, z + 0.065, -0.132 - z)
}
// 筋の張った腿と、骨と腱だけの管。sturdy で太さを変える。
export function horseLegs(
  key: string,
  ink: LegSpec['ink'],
  o: { sturdy?: number; horn?: number; more?: LegSpec['more']; size?: number } = {},
): { fore: LimbParts; hind: LimbParts } {
  const { sturdy: q = 1, horn, more } = o
  const foot = (side: number) => hoof(ink('cannon', side), horn)
  return {
    fore: legParts({
      key: `${key}/fore`,
      unit,
      upper: [
        [-0.12, 0.12, 0.05, -0.03],
        [0.03, 0.15, 0.075, -0.01],
        [0.2, 0.12, 0.075, -0.015],
        [0.3, 0.085, 0.06],
      ],
      lower: [
        [0, 0.088 * q, 0.065 * q, -0.01],
        [0.12, 0.076 * q, 0.06 * q],
        [0.32, 0.046 * q, 0.042 * q],
        [0.43, 0.052 * q, 0.047 * q, 0.006],
      ],
      cannon: [
        [0, 0.05 * q, 0.046 * q],
        [0.08, 0.034 * q, 0.03 * q],
        [0.22, 0.034 * q, 0.031 * q],
        [0.28, 0.046 * q, 0.04 * q, -0.006],
      ],
      foot,
      ink,
      ...(more && { more }),
    }),
    hind: legParts({
      key: `${key}/hind`,
      unit,
      upper: [
        [-0.08, 0.17, 0.075, -0.03],
        [0.1, 0.2, 0.1, -0.035],
        [0.28, 0.14, 0.09, -0.02],
        [0.4, 0.09, 0.066],
      ],
      lower: [
        [0, 0.098 * q, 0.07 * q],
        [0.12, 0.09 * q, 0.064 * q, -0.03],
        [0.32, 0.046 * q, 0.04 * q, -0.014],
        [0.43, 0.056 * q, 0.044 * q, -0.024],
      ],
      cannon: [
        [0, 0.062 * q, 0.044 * q, -0.018],
        [0.1, 0.04 * q, 0.034 * q, -0.004],
        [0.3, 0.036 * q, 0.032 * q],
        [0.37, 0.047 * q, 0.041 * q, -0.006],
      ],
      foot,
      ink,
      ...(more && { more }),
    }),
  }
}
