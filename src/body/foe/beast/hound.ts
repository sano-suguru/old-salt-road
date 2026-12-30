import { bone, gore, hair, pit, skin, tint } from '../../core/ink.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  swell,
  within,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Vec } from '../../core/rig.ts'
import { homes, type Parts, type Rig } from './rig.ts'
import { both, coat, hull, legParts, part, patch, paw, spur } from './shape.ts'

// 死んだ猟犬。かじった骨のせいで自分の骨が止まらずに伸び、肋が背から外へ開き、顎が口に収まらない。
const unit = 1 / 52
export const houndRig: Rig = {
  tall: 0.6,
  loin: 0.17,
  half: 0.1,
  fore: {
    root: [0.21, 0.085, -0.1],
    upper: 0.19,
    lower: 0.215,
    cannon: 0.075,
    pad: 0.035,
    toe: 0.06,
    lean: 0.05,
    sweep: 0.5,
    bend: [-1, 0.12, 0],
    glide: 0.25,
  },
  hind: {
    root: [-0.09, 0.07, -0.02],
    upper: 0.215,
    lower: 0.235,
    cannon: 0.155,
    pad: 0.035,
    toe: 0.06,
    lean: 0.12,
    sweep: 0.75,
    bend: [1, 0.2, 0],
    glide: 0.1,
  },
  neck: [0.27, 0, 0.035],
  necks: [0.14, 0.13],
  skull: 1.22,
  tail: [-0.17, 0, 0.03],
  tails: [0.13, 0.13, 0.12],
  tread: {
    cycles: [0.95, 1.35, 2.7],
    shifts: [1.3, 3.2],
    lift: [0.09, 0.075],
    home: homes(0.24, 0.085, -0.31, 0.085),
  },
}
export const grownRig: Rig = { ...houndRig, half: 0.15, skull: 1.42 }
const hide = (seed: number, dark = 0) => coat({ ink: (v) => hair(v), seed, dark, slope: 0.4 })
const skinned = (seed: number) => (x: number, y: number, z: number) =>
  mottle(x, y, z, 9, seed) > 0.72 ? gore(1) : skin(0.8 + mottle(x, y, z, 6, seed) * 0.3, 2)
export const houndTrunk = (lean: number) => ({
  chest: hull([
    [-0.06, 0.082 * lean, 0.066 * lean, -0.005],
    [0.05, 0.115 * lean, 0.082 * lean, -0.03],
    [0.17, 0.14, 0.09, -0.045],
    [0.26, 0.115, 0.075, -0.025],
    [0.335, 0.055, 0.045, 0.01],
  ]),
  loin: hull([
    [-0.2, 0.074, 0.062, 0.004],
    [-0.09, 0.06 * lean, 0.054 * lean, 0.016],
    [0.03, 0.084 * lean, 0.066 * lean, 0],
  ]),
  pelvis: join(
    0.04,
    hull([
      [-0.2, 0.035, 0.035, 0.012],
      [-0.1, 0.078, 0.078, -0.005],
      [0.06, 0.075, 0.064, 0.005],
    ]),
    ball(-0.09, 0.055, -0.03, 0.075, 0.04, 0.07),
    ball(-0.09, -0.055, -0.03, 0.075, 0.04, 0.07),
  ),
})
// 育ちすぎた骨。先ほど白く、古い血が根元に残る。
const grown =
  (seed: number, v = 1.3): Ink =>
  (x, y, z) =>
    bone(v * (0.82 + mottle(x, y, z, 24, seed) * 0.34))
// 背骨から突き出た棘。高さと向きを揃えない。[前後, 高さ, 後ろへの倒れ, 横への倒れ]
type Thorn = readonly [x: number, high: number, back: number, side: number]
const thorns = (list: readonly Thorn[], top: number, seed: number): Layer => ({
  field: join(
    0,
    ...list.map(([x, high, back, side]) =>
      spur(
        [
          [x, 0, top - 0.03],
          [x - back * 0.35, side * 0.4, top + high * 0.55],
          [x - back, side, top + high],
        ],
        0.03,
        0.017,
      ),
    ),
  ),
  ink: (x, y, z, d) =>
    z < top - 0.012 ? gore(0.9) : grown(seed, 0.95 + (z - top) * 4)(x, y, z, d),
})
export const houndLegs = (
  key: string,
  ink: Parameters<typeof legParts>[0]['ink'],
  more?: Parameters<typeof legParts>[0]['more'],
) => ({
  fore: legParts({
    key: `${key}/fore`,
    unit,
    upper: [
      [-0.07, 0.05, 0.03, -0.02],
      [0.02, 0.06, 0.036, 0],
      [0.11, 0.045, 0.034, -0.01],
      [0.19, 0.03, 0.026],
    ],
    lower: [
      [0, 0.032, 0.027, -0.006],
      [0.06, 0.028, 0.025],
      [0.16, 0.0185, 0.018],
      [0.215, 0.023, 0.022],
    ],
    cannon: [
      [0, 0.0225, 0.022],
      [0.05, 0.018, 0.02],
      [0.075, 0.021, 0.023],
    ],
    foot: () =>
      paw(0.035, 0.055, 0.025, (x, y, z) => skin(0.62 + mottle(x, y, z, 9, 2) * 0.2), 0.03),
    ink,
    ...(more && { more }),
  }),
  hind: legParts({
    key: `${key}/hind`,
    unit,
    upper: [
      [-0.04, 0.06, 0.035, -0.01],
      [0.05, 0.078, 0.042, -0.015],
      [0.14, 0.054, 0.038, -0.008],
      [0.215, 0.033, 0.028],
    ],
    lower: [
      [0, 0.036, 0.03],
      [0.07, 0.034, 0.026, -0.014],
      [0.17, 0.018, 0.017, -0.004],
      [0.235, 0.022, 0.02, -0.01],
    ],
    cannon: [
      [0, 0.026, 0.021, -0.008],
      [0.05, 0.018, 0.018],
      [0.12, 0.0165, 0.018],
      [0.155, 0.02, 0.022],
    ],
    foot: () =>
      paw(0.035, 0.055, 0.025, (x, y, z) => skin(0.62 + mottle(x, y, z, 9, 2) * 0.2), 0.03),
    ink,
    ...(more && { more }),
  }),
})
// 目から先は皮が残らず、育った牙が顔からはみ出す。
function skull(seed: number, flank: number): readonly Layer[] {
  const f = join(
    0.03,
    ball(-0.005, 0, 0.012, 0.074, 0.062, 0.058),
    limb(0.04, 0, 0.016, 0.175, 0, 0.014, 0.041, 0.025),
    limb(0.02, 0.03, 0.04, 0.06, 0.022, 0.034, 0.024, 0.02),
    limb(0.02, -0.03, 0.04, 0.06, -0.022, 0.034, 0.024, 0.02),
  )
  const eyes = [1, -1].map((v) => ball(0.082, 0.044 * v, 0.036, 0.034, 0.027, 0.03))
  const own = hide(seed, 0.1)
  return [
    // 頭の頂きから後ろへ伸びた稜。
    {
      field: spur(
        [
          [0.0, 0, 0.055],
          [-0.06, 0.008 * flank, 0.084],
          [-0.13, 0.022 * flank, 0.078],
        ],
        0.026,
        0.0155,
      ),
      ink: grown(seed),
    },
    {
      field: carved(f, ...eyes, ball(0.185, 0, 0.034, 0.03, 0.015, 0.017)),
      ink: (x, y, z, d) =>
        x > 0.012 + mottle(y, z, 0, 20, seed) * 0.04
          ? grown(seed + 1, z > 0.02 ? 1.45 : 1.2)(x, y, z, d)
          : own(x, y, z, d),
    },
    { field: within(join(0, ...eyes), swell(f, -0.006)), ink: pit },
    ...[-1, 1].map((y) => ({
      field: spur(
        [
          [0.145, y * 0.024, 0.0],
          [0.17, y * 0.032, -0.045],
          [0.158, y * 0.034, y === flank ? -0.115 : -0.075],
        ],
        0.02,
        0.0149,
      ),
      ink: bone(1.55),
    })),
    { field: limb(0.04, 0, -0.03, 0.11, 0, -0.022, 0.024, 0.017), ink: tint(0x35141a, 1, 4) },
  ]
}
// 下顎は鼻先より長く、牙が上顎の外を通って伸びる。閉じても口は塞がらない。
const jaw = (flank: number): readonly Layer[] => [
  {
    field: join(
      0.014,
      limb(0, 0.036, -0.004, 0.18, 0.024, -0.075, 0.021, 0.02),
      limb(0, -0.036, -0.004, 0.18, -0.024, -0.075, 0.021, 0.02),
      limb(0.17, 0, -0.074, 0.225, 0, -0.068, 0.024, 0.021),
    ),
    ink: (x, y, z, d) => (x > 0.02 ? grown(4, 1.25)(x, y, z, d) : gore(1.3)),
  },
  {
    field: join(
      0,
      ...[-1, 1].map((y) =>
        spur(
          [
            [0.205, y * 0.024, -0.065],
            [0.25, y * 0.05, -0.02],
            [0.235, y * 0.06, y === flank ? 0.06 : 0.015],
          ],
          0.022,
          0.015,
        ),
      ),
      ...[0.09, 0.135].flatMap((x) =>
        [-1, 1].map((y) => limb(x, y * 0.03, -0.045, x + 0.008, y * 0.036, -0.004, 0.0165, 0.0149)),
      ),
    ),
    ink: bone(1.55),
  },
  { field: limb(0, 0, 0, 0.13, 0, -0.045, 0.02), ink: tint(0x35141a, 1.1, 5) },
]
// 皮の外へ出た肋。片側は胸から外れて上へ開き、もう片側は体を抱えたまま二回り大きく育つ。
// 付け根を軸に、息と動作で開閉する。原点は背の真ん中で、右側の形を書く。
const cage = (v: number, side: number): readonly Layer[] => {
  // 体型ごとに、上へ開く側を入れ替える。
  const open = side === (v ? 1 : -1)
  // [付け根の前後, 先の前後, 長さ]
  const bars: readonly (readonly [number, number, number])[] = open
    ? [
        [0.25, 0.36, 0.8],
        [0.165, 0.18, 1.14],
        [0.08, -0.02, 1],
        [0.0, -0.2, 0.84],
      ]
    : [
        [0.25, 0.31, 0.92],
        [0.16, 0.16, 1.1],
        [0.06, 0.0, 1],
        [-0.03, -0.14, 0.72],
      ]
  return bars.map(([x, to, long], i) => {
    const bend = (t: number, y: number, z: number): Vec => [x + (to - x) * t, y * long, z * long]
    return {
      field: spur(
        open
          ? [
              [x, 0.02, 0],
              bend(0.15, 0.15, 0.05),
              bend(0.45, 0.28, 0.17),
              bend(0.8, 0.31, 0.33),
              bend(1, 0.2, 0.47),
            ]
          : [
              [x, 0.02, 0],
              bend(0.2, 0.13, 0.055),
              bend(0.5, 0.235, 0),
              bend(0.8, 0.265, -0.12),
              // 1本は途中で折れている。
              ...(i === 2 ? [] : [bend(1, 0.2, -0.24)]),
            ],
        0.036,
        0.0165,
      ),
      // 根元は古く黄ばみ、先ほど新しく白い。
      ink: (px, y, z, d) => {
        const far = Math.hypot(y, z) / (0.5 * long)
        return far < 0.1 ? gore(0.9) : grown(i + v * 5, 0.8 + 0.7 * Math.min(1, far))(px, y, z, d)
      },
    }
  })
}
const parts = (v: number): Parts => {
  const seed = 11 + v * 7,
    key = `hound/${v}`
  const t = houndTrunk(0.92)
  // 肋の見える裂け目は、体型ごとに反対の脇へ開く。
  const flank = v ? 1 : -1
  const hole = (x: number, y: number, z: number) =>
    Math.max(
      ((x - 0.1) / 0.13) ** 2 +
        ((z + 0.05) / 0.085) ** 2 -
        1 -
        (mottle(x, 0, z, 22, seed) - 0.5) * 0.7,
      -y * flank,
    ) * 0.05
  const ink = hide(seed)
  return {
    chest: part(
      `${key}/chest`,
      unit,
      [
        [-0.12, -0.14, -0.22],
        [0.4, 0.14, 0.24],
      ],
      () => [
        // 肋が抜けた脇は、皮がへこんで暗く開く。
        {
          field: carved(t.chest, (x, y, z) => hole(x, y, z) + 0.004),
          ink: (x, y, z, d) => {
            const h = hole(x, y, z)
            return h < 0.008 ? pit : h < 0.016 ? gore(1.1) : ink(x, y, z, d)
          },
        },
        thorns(
          [
            [0.29, 0.11, 0.05, 0.01],
            [0.1, 0.05, 0.05, -0.01],
          ],
          0.055,
          seed,
        ),
      ],
    ),
    loin: part(
      `${key}/loin`,
      unit,
      [
        [-0.28, -0.1, -0.12],
        [0.08, 0.1, 0.26],
      ],
      () => [
        { field: t.loin, ink: hide(seed + 1, 0.1) },
        thorns(
          [
            [-0.03, 0.15, 0.08, -0.015],
            [-0.13, 0.085, 0.05, 0.02],
          ],
          0.065,
          seed + 1,
        ),
      ],
    ),
    pelvis: part(
      `${key}/pelvis`,
      unit,
      [
        [-0.24, -0.16, -0.14],
        [0.1, 0.16, 0.22],
      ],
      () => [
        // 腰骨も片側だけ皮を破る。
        {
          field: spur(
            [
              [-0.02, 0.05 * flank, 0.03],
              [-0.08, 0.09 * flank, 0.09],
              [-0.15, 0.1 * flank, 0.13],
            ],
            0.034,
            0.018,
          ),
          ink: grown(seed + 2),
        },
        { field: t.pelvis, ink: hide(seed + 2) },
        { field: patch(swell(t.pelvis, 0.004), 11, seed + 5, 0.66), ink: skinned(seed) },
      ],
    ),
    necks: [
      part(
        `${key}/neck0`,
        unit,
        [
          [-0.1, -0.12, -0.13],
          [0.22, 0.12, 0.2],
        ],
        () => [
          thorns([[0.0, 0.07, 0.05, 0]], 0.05, seed + 3),
          {
            field: hull([
              [-0.05, 0.088, 0.062, -0.02],
              [0.06, 0.07, 0.054, -0.008],
              [0.17, 0.056, 0.05],
            ]),
            ink: hide(seed + 3),
          },
          // 首輪。
          {
            field: within(
              hull([
                [0.05, 0.088, 0.072, -0.008],
                [0.11, 0.08, 0.07],
              ]),
              (x) => Math.abs(x - 0.085) - 0.02,
            ),
            ink: tint(0x4a3020, 1.2, 3),
          },
        ],
      ),
      part(
        `${key}/neck1`,
        unit,
        [
          [-0.06, -0.1, -0.1],
          [0.19, 0.1, 0.1],
        ],
        () => [
          {
            field: hull([
              [-0.04, 0.055, 0.05],
              [0.15, 0.048, 0.046, 0.005],
            ]),
            ink: (x, y, z, d) =>
              z < -0.012 && Math.abs(y) < 0.03 ? gore(1.2) : hide(seed + 4)(x, y, z, d),
          },
        ],
      ),
    ],
    head: part(
      `${key}/head`,
      unit,
      [
        [-0.15, -0.1, -0.15],
        [0.22, 0.1, 0.13],
      ],
      () => skull(seed, flank),
    ),
    jaw: [
      part(
        `${key}/jaw`,
        unit,
        [
          [-0.03, -0.09, -0.12],
          [0.29, 0.09, 0.1],
        ],
        () => jaw(flank),
      ),
      [0.03, 0, -0.035],
    ],
    ...houndLegs(key, (name, side) =>
      name === 'cannon' || (name === 'lower' && side === flank)
        ? (x, y, z) => (mottle(x, y, z, 12, seed) > 0.62 ? gore(1.2) : skin(0.92 + z * 0.5, 2))
        : hide(seed + 6 + side),
    ),
    // 皮の付いた根元の先に、節の太った尾の骨が続く。
    tails: [0.024, 0.0165, 0.0155].map((r, i) =>
      part(
        `${key}/tail${i}`,
        unit,
        [
          [-0.04, -0.06, -0.06],
          [0.2, 0.06, 0.08],
        ],
        () => [
          {
            field: join(
              0.01,
              limb(0, 0, 0, 0.13, 0, 0, r, r * 0.8),
              ...(i
                ? [
                    ball(0.03, 0, 0.004, 0.022, 0.026, 0.03),
                    ball(0.1, 0, 0.004, 0.02, 0.022, 0.027),
                  ]
                : []),
              ...(i === 2
                ? [
                    spur(
                      [
                        [0.12, 0, 0],
                        [0.165, 0, 0.02],
                        [0.18, 0, 0.055],
                      ],
                      0.022,
                      0.0149,
                    ),
                  ]
                : []),
            ),
            ink: i ? grown(seed + i, 1.05 + i * 0.1) : hide(seed + 9),
          },
        ],
      ),
    ),
  }
}
const cages = [0, 1].map((v) =>
  both(
    `hound/cage${v}`,
    unit,
    [
      [-0.26, -0.02, -0.32],
      [0.4, 0.42, 0.6],
    ],
    (side) => cage(v, side),
  ),
)
export const cagesOf = (v: number) => cages[v]!
export const flap = both(
  'hound/ear',
  unit,
  [
    [-0.09, -0.05, -0.2],
    [0.1, 0.05, 0.05],
  ],
  () => [
    {
      field: (x, y, z) =>
        Math.max(
          ((x - 0.004) / (0.052 - z * 0.14)) ** 2 + ((z + 0.075) / 0.1) ** 2 - 1,
          (Math.abs(y) - 0.0145) * 30,
        ) * 0.02,
      ink: hide(3, 0.3),
    },
  ],
)

export const coats = [0x1a181c, 0x261d17, 0x15171b, 0x2f2822]
const kits = new Map<number, Parts>()
export const kitOf = (v: number) => {
  let k = kits.get(v)
  if (!k) kits.set(v, (k = parts(v)))
  return k
}
