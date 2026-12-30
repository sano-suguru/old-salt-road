import { clamp } from '../../../core/math.ts'
import type { Vec } from '../../core/rig.ts'
import { bone, hair, pit, tint } from '../../core/ink.ts'
import {
  ball,
  join,
  limb,
  mottle,
  slab,
  swell,
  within,
  type Field,
  type Ink,
} from '../../core/sculpt.ts'
import { horseLegs, horseRig, horseTrunk, neckLow, unit } from './horse.ts'
import { type Parts, type Rig } from './rig.ts'
import { both, coat, hull, part } from './shape.ts'

// 首のない軍馬。首を断たれた後も体が育ち続け、切り口から骨と腱が枝のように伸びて、
// 馬の頭の形をなぞる。鞍に残った乗り手の腰から下は、馬の背の肉に埋もれている。
export const rig: Rig = { ...horseRig, necks: [0.34], tails: [0.24, 0.26] }
export const key = 'charger'
const pelt = (seed: number, dark = 0) =>
  coat({ ink: (v) => hair(v), seed, dark, rough: 0.12, slope: 0.7 })
export const trunk = horseTrunk(0.93)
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
// 断たれた切り口。治ろうとした肉が、縁で輪のように盛り上がる。
const slope = (x: number, y: number, z: number) =>
  x - 0.31 + z * 0.12 - (mottle(y, z, 0, 14, 3) - 0.5) * 0.07
const stump: Field = hull([
  [-0.14, 0.22, 0.13, -0.05],
  [0.12, 0.18, 0.105, -0.01],
  [0.55, 0.15, 0.095, 0.01],
])
// 乾きかけた肉。
const meat: Ink = (x, y, z) =>
  Math.abs(y) < 0.03 && z < -0.05 ? pit : tint(0x2c1616, 0.6 + mottle(x, y, z, 14, 2) * 0.9, 3)
// 折れ線に沿って細る枝。
type Branch = readonly [thick: number, thin: number, points: readonly Vec[]]
const grown = ([thick, thin, points]: Branch): Field => {
  const n = points.length - 1,
    r = (i: number) => thick + ((thin - thick) * i) / n
  return join(0.012, ...points.slice(1).map((b, i) => limb(...points[i]!, ...b, r(i), r(i + 1))))
}
const across = ([thick, thin, points]: Branch): Branch => [
  thick,
  thin,
  points.map(([x, y, z]): Vec => [x, -y, z]),
]
const pair = (b: Branch): Branch[] => [b, across(b)]
// 切り口から先の、頭の代わり。座標は首の先から前へ x。中は空のまま、額から鼻筋、眼の穴、両の顎をなぞる。
const brow: Branch = [
  0.062,
  0.036,
  [
    [-0.03, 0, 0.02],
    [0.02, 0, 0.14],
    [0.16, 0, 0.18],
    [0.42, 0, 0.08],
    [0.64, 0, -0.06],
  ],
]
const cheek: Branch = [
  0.052,
  0.03,
  [
    [-0.03, 0.04, -0.04],
    [0.1, 0.13, -0.15],
    [0.3, 0.1, -0.22],
    [0.54, 0.04, -0.2],
  ],
]
const orbit: Branch = [
  0.038,
  0.034,
  [
    [0.12, 0.03, 0.17],
    [0.27, 0.115, 0.07],
    [0.22, 0.125, -0.17],
  ],
]
const stub: Branch = [
  0.045,
  0.02,
  [
    [0.0, 0.03, 0.13],
    [-0.07, 0.08, 0.22],
    [-0.05, 0.1, 0.3],
  ],
]
const strings: Branch[] = [
  [
    0.026,
    0.022,
    [
      [0.4, 0, 0.08],
      [0.38, 0.09, -0.2],
    ],
  ],
  [
    0.026,
    0.022,
    [
      [0.53, 0, 0.0],
      [0.47, -0.05, -0.2],
    ],
  ],
  [
    0.04,
    0.026,
    [
      [-0.12, 0.09, -0.1],
      [0.1, 0.12, -0.13],
    ],
  ],
]
const growths: readonly (readonly [bones: Branch[], sinews: Branch[]])[] = [
  // 馬の頭に近く育ったもの。
  [[brow, ...pair(cheek), ...pair(orbit), ...pair(stub)], strings],
  // 片側の顎がなく、額から前へ逸れて伸びたもの。
  [
    [
      brow,
      cheek,
      ...pair(orbit),
      stub,
      [
        0.055,
        0.02,
        [
          [0.12, -0.01, 0.17],
          [0.26, -0.08, 0.3],
          [0.48, -0.1, 0.34],
          [0.7, -0.05, 0.28],
        ],
      ],
      [
        0.036,
        0.02,
        [
          [0.26, -0.08, 0.3],
          [0.28, -0.17, 0.43],
          [0.42, -0.2, 0.52],
        ],
      ],
    ],
    [
      strings[0]!,
      [
        0.034,
        0.022,
        [
          [0.02, -0.07, 0.0],
          [0.12, -0.1, -0.2],
          [0.08, -0.1, -0.38],
        ],
      ],
    ],
  ],
  // 途中で割れ、鼻先が二つできたもの。
  [
    [
      ...pair([
        0.058,
        0.034,
        [
          [-0.03, 0.01, 0],
          [0.0, 0.03, 0.14],
          [0.14, 0.08, 0.17],
          [0.36, 0.19, 0.07],
          [0.56, 0.25, -0.08],
        ],
      ]),
      ...pair([
        0.05,
        0.028,
        [
          [-0.03, 0.04, -0.04],
          [0.1, 0.13, -0.14],
          [0.28, 0.21, -0.21],
          [0.48, 0.25, -0.22],
        ],
      ]),
      ...pair([
        0.036,
        0.032,
        [
          [0.14, 0.08, 0.17],
          [0.24, 0.22, 0.04],
          [0.2, 0.17, -0.17],
        ],
      ]),
    ],
    [
      [
        0.03,
        0.024,
        [
          [0.2, 0.11, 0.14],
          [0.24, 0, 0.04],
          [0.2, -0.11, 0.14],
        ],
      ],
      [
        0.026,
        0.022,
        [
          [0.4, 0.2, 0.05],
          [0.36, 0.23, -0.2],
        ],
      ],
      [
        0.04,
        0.026,
        [
          [-0.12, -0.09, -0.1],
          [0.1, -0.12, -0.13],
        ],
      ],
    ],
  ],
]
const boxed = [
  [-0.2, -0.32, -0.44],
  [0.76, 0.32, 0.6],
] as const
export const heads = growths.map(([bones, sinews], i) => {
  const flesh = join(0.03, ball(-0.03, 0, 0.0, 0.07, 0.075, 0.1), ...sinews.map(grown))
  const branches = join(0.014, ...bones.map(grown))
  return part(`${key}/head${i}`, unit, boxed, () => [
    { field: flesh, ink: meat },
    {
      field: branches,
      // 根元はまだ生で赤く、先ほど乾いて白い。
      ink: (x, y, z) => {
        const far = Math.hypot(x, y, z) + (mottle(x, y, z, 12, 5) - 0.5) * 0.12
        return far < 0.11
          ? tint(0x3a201b, 1, 2)
          : bone((far < 0.2 ? 0.3 : 0.42) + Math.min(0.45, far * 0.6) + z * 0.5)
      },
    },
  ])
})
export const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.24, -0.38, -0.46],
      [0.7, 0.38, 0.42],
    ],
    () => [
      { field: trunk.chest, ink: pelt(3) },
      // 胸前に渡した革帯と、錆びた飾り金具。
      {
        field: within(
          swell(trunk.chest, 0.02),
          (x, _y, z) => Math.abs(z + 0.1 + (x - 0.4) * 0.35) - 0.026 + (x < 0.22 ? 1 : 0),
        ),
        ink: (x, y) =>
          Math.abs(y) < 0.05 ? tint(0x8a6a3a, 1.1, 6) : tint(0x2a1a13, x > 0.5 ? 1.3 : 1.1, 2),
      },
      {
        field: within(swell(trunk.chest, 0.02), (x) => Math.abs(x - 0.1) - 0.032),
        ink: tint(0x2a1a13, 1.1, 2),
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
    () => [{ field: trunk.pelvis, ink: pelt(7) }],
  ),
  necks: [
    part(
      `${key}/neck`,
      unit,
      [
        [-0.2, -0.2, -0.32],
        [0.62, 0.2, 0.36],
      ],
      () => [
        {
          field: within(swell(stump, 0.022), (x, y, z) => Math.abs(slope(x, y, z) + 0.012) - 0.034),
          ink: (x, y, z) => tint(0x2c1b19, 0.6 + mottle(x, y, z, 12, 7) * 0.6, 3),
        },
        {
          field: within(stump, slope),
          ink: (x, y, z, d) => (slope(x, y, z) > -0.04 ? meat : pelt(9))(x, y, z, d),
        },
        // 短く刈った鬣が切り口の手前まで立つ。
        {
          field: within(
            (x, y, z) =>
              Math.max(
                Math.abs(y) - 0.02,
                z - 0.27 + x * 0.16 - (mottle(x, 0, 0, 26, 2) - 0.5) * 0.12,
                0.08 - z,
              ),
            (x, y, z) => Math.max(slope(x, y, z) + 0.05, -x - 0.12),
          ),
          ink: tint(0x221e24, 1.2),
        },
        {
          field: within(swell(neckLow, 0.02), (x, _y, z) => Math.abs(x - 0.12 - z * 0.3) - 0.028),
          ink: tint(0x2a1a13, 1.2, 2),
        },
      ],
    ),
  ],
  head: heads[0]!,
  ...horseLegs(key, legInk(11)),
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
// 鞍ごと背の肉に呑まれた、乗り手の腰。肉の根が腰帯まで這い上がり、切り口の縁まで覆う。
const mail: Ink = (x, y, z) => tint(0x1f2126, 0.7 + mottle(x, y, z, 24, 3) * 0.8, 2)
export const knee: Vec = [0.25, 0.3, 0.02]
export const seat = part(
  `${key}/seat`,
  unit,
  [
    [-0.4, -0.42, -0.3],
    [0.46, 0.42, 0.7],
  ],
  () => {
    const hips = join(
      0.05,
      ball(0, 0, 0.35, 0.13, 0.17, 0.13),
      limb(0, 0, 0.38, 0.0, 0.0, 0.5, 0.115, 0.1),
    )
    // 腿の上を渡って巻き付く肉。
    const band: Branch = [
      0.05,
      0.036,
      [
        [-0.04, 0.24, 0.12],
        [0.1, 0.33, 0.19],
        [0.22, 0.32, 0.26],
        [0.28, 0.2, 0.24],
      ],
    ]
    const roots = join(
      0.07,
      within(swell(trunk.chest, 0.035), (x, y, z) =>
        Math.max(0.12 - z + Math.abs(x) * 0.2, Math.hypot(x * 0.9, y) - 0.3),
      ),
      ...[1, -1].flatMap((v) => [
        limb(0.2, 0.05 * v, 0.24, 0.09, 0.08 * v, 0.45, 0.06, 0.028),
        limb(-0.22, 0.07 * v, 0.22, -0.1, 0.08 * v, 0.47, 0.07, 0.03),
        limb(-0.12, 0.2 * v, 0.14, -0.02, 0.17 * v, 0.4, 0.06, 0.026),
        // 腿を内と後ろから抱え込む。
        limb(0.0, 0.17 * v, 0.25, knee[0] - 0.09, (knee[1] - 0.05) * v, knee[2], 0.085, 0.06),
      ]),
      ...pair(band).map(grown),
      limb(-0.3, 0, 0.2, -0.13, -0.01, 0.42, 0.07, 0.03),
    )
    return [
      {
        field: limb(0, 0, 0.44, -0.02, 0.01, 0.53, 0.042, 0.03),
        ink: bone(0.6),
      },
      {
        field: within(swell(hips, 0.018), (_x, _y, z) => Math.abs(z - 0.42) - 0.024),
        ink: tint(0x2e1c14, 1.2, 2),
      },
      {
        field: roots,
        ink: (x, y, z, d) =>
          z > 0.3 + mottle(x, y, 0, 12, 4) * 0.12
            ? tint(0x2c1b19, 0.45 + mottle(x, y, z, 11, 6) * 0.6, 2)
            : pelt(13)(x, y, z, d),
      },
      {
        field: within(hips, (x, y, z) => z - 0.48 - (mottle(x, y, 0, 18, 6) - 0.5) * 0.07),
        ink: (x, y, z, d) =>
          z > 0.44 && Math.hypot(x, y) < 0.085 ? meat(x, y, z, d) : mail(x, y, z, d),
      },
    ]
  },
)
const iron: Ink = (x, y, z) => {
  const v = mottle(x, y, z, 9, 4)
  return v > 0.68 ? tint(0x33201a, 0.8 + v * 0.4, 1) : tint(0x2c2e35, 0.75 + v * 0.5, 3)
}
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
      ink: (x, y, z, d) => (z > -0.12 ? mail : iron)(x, y, z, d),
    },
    { field: ball(0.09, 0.02, -0.42, 0.035, 0.06, 0.05), ink: tint(0x35353a, 1, 4) },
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
      ink: iron,
    },
    {
      field: join(
        0.02,
        limb(-0.05, 0, -0.43, 0.14, 0, -0.45, 0.045, 0.035),
        limb(0.14, 0, -0.45, 0.22, 0, -0.455, 0.03, 0.015),
      ),
      ink: iron,
    },
    {
      field: join(0, limb(-0.06, 0, -0.42, -0.15, 0, -0.4, 0.015), ball(-0.16, 0, -0.4, 0.028)),
      ink: tint(0x8a6a3a, 1.2, 6),
    },
    // 鐙。
    { field: slab(0.05, 0, -0.49, 0.03, 0.065, 0.016), ink: tint(0x2f2b2c, 1.4, 5) },
  ],
)
