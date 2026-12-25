import { clamp } from '../../core/math.ts'
import { bone, gore, hair, pit, skin, tint, trim, warm } from '../core/ink.ts'
import { ball, join, limb, mottle, slab, swell, within, type Ink } from '../core/sculpt.ts'
import { rust } from '../dead/rot.ts'
import { horseLegs, horseRig, horseTrunk, neckLow, unit } from './beast-horse.ts'
import { type Parts, type Rig } from './beast-rig.ts'
import { both, coat, hull, lock, part, patch, ribbed } from './beast-shape.ts'

// 首のない軍馬。首は途中で断たれ、鞍に乗り手の腰から下が残る。
export const rig: Rig = { ...horseRig, necks: [0.34], tails: [0.24, 0.26] }
export const key = 'charger'
const pelt = (seed: number, dark = 0) =>
  coat({ ink: (v) => hair(v), seed, dark, rough: 0.12, slope: 0.7 })
export const trunk = horseTrunk(0.93)
const rib = ribbed(0.085, 0.3, 0.55)
const wound = (x: number, y: number, z: number) =>
  Math.max(
    (((x - 0.02) / 0.2) ** 2 +
      ((z + 0.12) / 0.15) ** 2 -
      1 +
      (mottle(x, 0, z, 13, 4) - 0.5) * 0.9) *
      0.1,
    0.05 - y,
  )
// 前脚と後ろ脚の下は黒く、泥で固まる。
const legInk =
  (seed: number): Parameters<typeof horseLegs>[1] =>
  (name, side) => {
    const base = pelt(seed + side)
    if (name === 'upper') return base
    return (x, y, z, d) => {
      const low = name === 'cannon' ? 1 : clamp((-z - 0.08) / 0.16)
      const v = mottle(x, y, z, 10, seed)
      return low + v * 0.5 > 0.85 ? tint(0x2b2629, 0.9 + v * 0.7, 1) : base(x, y, z, d)
    }
  }
const saddle = tint(0x4b3528, 1.1, 3)
// 斜めに断たれた切り口。
const slope = (x: number, y: number, z: number) =>
  x - 0.34 + z * 0.12 - (mottle(y, z, 0, 14, 3) - 0.5) * 0.09
const meatInk: Ink = (x, y, z) => {
  const r = Math.hypot(y, z * 0.7 - 0.02)
  return r < 0.022
    ? warm
    : r < 0.045
      ? bone(1.5)
      : Math.abs(y) < 0.03 && z < -0.05
        ? pit
        : gore(1.5 - r * 3)
}
export const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.24, -0.38, -0.46],
      [0.7, 0.38, 0.42],
    ],
    () => [
      {
        field: trunk.chest,
        ink: (x, y, z, d) =>
          wound(x, y, z) < 0
            ? rib(x, y, z, d)
            : y > 0.05 && wound(x, y, z) < 0.012
              ? gore(1)
              : pelt(3)(x, y, z, d),
      },
      // 胸前に渡した革帯と、錆びた飾り金具。
      {
        field: within(
          swell(trunk.chest, 0.02),
          (x, _y, z) => Math.abs(z + 0.1 + (x - 0.4) * 0.35) - 0.026 + (x < 0.22 ? 1 : 0),
        ),
        ink: (x, y) =>
          Math.abs(y) < 0.05 ? tint(0x8a6a3a, 1.1, 6) : tint(0x3f2618, x > 0.5 ? 1.3 : 1.1, 3),
      },
      {
        field: within(swell(trunk.chest, 0.02), (x) => Math.abs(x - 0.1) - 0.032),
        ink: tint(0x3f2618, 1.1, 3),
      },
    ],
  ),
  loin: part(
    `${key}/loin`,
    unit,
    [
      [-0.44, -0.3, -0.34],
      [0.18, 0.3, 0.36],
    ],
    () => [{ field: trunk.loin, ink: pelt(5, 0.06) }],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.48, -0.3, -0.32],
      [0.18, 0.3, 0.32],
    ],
    () => [
      {
        field: patch(swell(trunk.pelvis, 0.006), 6, 9, 0.7),
        ink: (x, y, z) => skin(0.7 + mottle(x, y, z, 8, 2) * 0.4, 2),
      },
      { field: trunk.pelvis, ink: pelt(7) },
      // 腰から剥がれて見える腸骨の角。
      { field: ball(0.02, 0.15, 0.17, 0.06, 0.04, 0.045), ink: bone(1.3) },
    ],
  ),
  necks: [
    part(
      `${key}/neck`,
      unit,
      [
        [-0.2, -0.2, -0.32],
        [0.62, 0.2, 0.36],
      ],
      () => {
        const long = hull([
          [-0.14, 0.22, 0.13, -0.05],
          [0.12, 0.175, 0.1, -0.01],
          [0.55, 0.13, 0.08, 0.01],
        ])
        return [
          {
            field: within(swell(long, -0.02), (x, y, z) => slope(x, y, z) - 0.02),
            ink: (x, y, z, d) =>
              slope(x, y, z) > -0.03 ? meatInk(x, y, z, d) : pelt(9)(x, y, z, d),
          },
          { field: within(long, slope), ink: pelt(9) },
          // 短く刈った鬣が切り口の手前まで立つ。
          {
            field: within(
              (x, y, z) =>
                Math.max(
                  Math.abs(y) - 0.02,
                  z - 0.27 + x * 0.16 - (mottle(x, 0, 0, 26, 2) - 0.5) * 0.12,
                  0.08 - z,
                ),
              (x, y, z) => Math.max(slope(x, y, z) + 0.03, -x - 0.12),
            ),
            ink: tint(0x221e24, 1.2),
          },
          {
            field: limb(0.28, 0, 0.03, 0.375, 0.0, 0.032, 0.036, 0.03),
            ink: (x) => (x > 0.36 ? warm : bone(1.3)),
          },
          {
            field: within(swell(neckLow, 0.02), (x, _y, z) => Math.abs(x - 0.2 - z * 0.3) - 0.028),
            ink: tint(0x3f2618, 1.2, 3),
          },
        ]
      },
    ),
  ],
  head: part(
    `${key}/none`,
    unit,
    [
      [-0.05, -0.05, -0.05],
      [0.05, 0.05, 0.05],
    ],
    () => [{ field: ball(0, 0, 0, 0.03), ink: gore(1) }],
  ),
  ...horseLegs(key, legInk(11), {
    more: (name, side, field) =>
      name === 'lower' && side > 0
        ? [
            {
              field: within(
                swell(field, 0.006),
                (_x, y, z) => Math.abs(z + 0.2) - 0.1 + Math.max(0, -y) * 3,
              ),
              ink: (x, y, z) =>
                Math.abs(x) < 0.025 ? bone(1.3) : gore(1 + mottle(x, y, z, 9, 1) * 0.4),
            },
          ]
        : [],
  }),
  tails: [
    [0.07, 0.085],
    [0.085, 0.03],
  ].map(([a, b], i) =>
    part(
      `${key}/tail${i}`,
      unit,
      [
        [-0.1, -0.13, -0.13],
        [0.4, 0.13, 0.13],
      ],
      () => [
        {
          field: (x, y, z) =>
            limb(0, 0, 0, 0.27, 0, 0, a! * 0.8, b)(x, y, z) +
            (mottle(x * 0.2, y, z, 34, 5) - 0.4) * 0.05,
          ink: (x, y, z) => tint(0x262129, 0.7 + mottle(x * 0.2, y, z, 30, 6) * 1.1, 1),
        },
      ],
    ),
  ),
}
// 鞍と、裂けた鎖帷子の裾から下だけの乗り手。
export const seat = part(
  `${key}/seat`,
  unit,
  [
    [-0.36, -0.36, -0.3],
    [0.36, 0.36, 0.5],
  ],
  () => {
    const shell = within(swell(trunk.chest, 0.045), (x, _y, z) =>
      Math.max(Math.abs(x + 0.02) - 0.24, 0.06 - z - Math.abs(x) * 0.1),
    )
    const hips = join(
      0.05,
      ball(0, 0, 0.34, 0.13, 0.17, 0.12),
      limb(0, 0, 0.36, -0.02, 0.01, 0.45, 0.115, 0.1),
    )
    return [
      { field: limb(-0.02, 0.01, 0.44, -0.05, 0.02, 0.55, 0.026, 0.02), ink: bone(1.4) },
      {
        field: within(hips, (x, y, z) => z - 0.44 - (mottle(x, y, 0, 18, 6) - 0.5) * 0.09),
        ink: (x, y, z) =>
          z > 0.405 && Math.hypot(x, y) < 0.085
            ? gore(1.4)
            : tint(0x5c5e64, Math.floor((z + x * 0.2) * 46) % 2 ? 1.15 : 0.6, 5),
      },
      {
        field: within(swell(hips, 0.016), (_x, _y, z) => Math.abs(z - 0.38) - 0.022),
        ink: tint(0x4a2c1a, 1.3, 3),
      },
      // 前橋と後橋。
      {
        field: join(
          0.02,
          limb(0.2, -0.13, 0.24, 0.23, 0, 0.42, 0.04),
          limb(0.23, 0, 0.42, 0.2, 0.13, 0.24, 0.04),
        ),
        ink: saddle,
      },
      {
        field: join(
          0.02,
          limb(-0.2, -0.17, 0.22, -0.25, -0.05, 0.42, 0.04),
          limb(-0.25, -0.05, 0.42, -0.25, 0.05, 0.42, 0.04),
          limb(-0.25, 0.05, 0.42, -0.2, 0.17, 0.22, 0.04),
        ),
        ink: saddle,
      },
      {
        field: shell,
        ink: (x, y, z) => (z < 0.1 ? trim(0.8) : trim(0.85 + mottle(x, y, z, 7, 2) * 0.4)),
      },
    ]
  },
)
const steel = rust(4)
export const thigh = both(
  `${key}/thigh`,
  unit,
  [
    [-0.12, -0.14, -0.56],
    [0.18, 0.14, 0.12],
  ],
  () => [
    {
      field: join(
        0.03,
        limb(0, 0, 0, 0.02, 0, -0.4, 0.1, 0.075),
        ball(0.035, 0, -0.42, 0.08, 0.08, 0.075),
      ),
      ink: (x, y, z, d) =>
        z > -0.12 ? tint(0x5c5e64, Math.floor(z * 46) % 2 ? 1.1 : 0.6, 5) : steel(x, y, z, d),
    },
    { field: ball(0.09, 0.02, -0.42, 0.035, 0.06, 0.05), ink: tint(0x9a9a98, 1.1, 7) },
  ],
)
export const shin = both(
  `${key}/shin`,
  unit,
  [
    [-0.2, -0.12, -0.6],
    [0.28, 0.12, 0.1],
  ],
  () => [
    {
      field: join(
        0.02,
        limb(0, 0, 0, -0.01, 0, -0.4, 0.066, 0.046),
        ball(-0.025, 0, -0.13, 0.06, 0.065, 0.12),
      ),
      ink: steel,
    },
    {
      field: join(
        0.02,
        limb(-0.05, 0, -0.43, 0.14, 0, -0.45, 0.045, 0.035),
        limb(0.14, 0, -0.45, 0.22, 0, -0.455, 0.03, 0.015),
      ),
      ink: (x, y, z, d) => (Math.floor(x * 30) % 3 === 0 ? tint(0x2a2628, 1) : steel(x, y, z, d)),
    },
    {
      field: join(0, limb(-0.06, 0, -0.42, -0.15, 0, -0.4, 0.015), ball(-0.16, 0, -0.4, 0.028)),
      ink: tint(0x8a6a3a, 1.2, 6),
    },
    // 鐙。
    { field: slab(0.05, 0, -0.49, 0.03, 0.065, 0.016), ink: tint(0x2f2b2c, 1.4, 5) },
  ],
)
const reinInk = tint(0x3a2417, 1.3, 3)
export const rein = lock(`${key}/rein`, unit, 0.27, 0.02, reinInk, 3, 0.0165, 0.02)
