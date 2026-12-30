import { bone, gore, hair, pit, skin, tint, warm } from '../../core/ink.ts'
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
import { homes, type Parts, type Rig } from './rig.ts'
import { both, coat, hull, legParts, part, paw, spur } from './shape.ts'

// 死んだ猟犬。かじった骨のせいで自分の骨が止まらずに伸び、片方の脇腹を肋が破っている。
// 小さく映っても犬だと分かるよう、変えるのは脇腹だけにする。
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
const hide = (seed: number, dark = 0) => coat({ ink: (v) => hair(v), seed, dark, slope: 0.4 })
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
// 鼻面の毛は抜け、暗い体の中で頭の向きが分かる。
function skull(seed: number): readonly Layer[] {
  const f = join(
    0.03,
    ball(-0.005, 0, 0.012, 0.074, 0.062, 0.058),
    limb(0.04, 0, 0.014, 0.17, 0, -0.006, 0.044, 0.028),
    limb(0.02, 0.03, 0.038, 0.06, 0.022, 0.032, 0.022, 0.018),
    limb(0.02, -0.03, 0.038, 0.06, -0.022, 0.032, 0.022, 0.018),
  )
  const eyes = [1, -1].map((v) => ball(0.062, 0.042 * v, 0.026, 0.024, 0.019, 0.02))
  const own = hide(seed)
  return [
    { field: ball(0.192, 0, 0.004, 0.02, 0.022, 0.018), ink: tint(0x120e12, 1, 5) },
    {
      field: carved(f, ...eyes),
      ink: (x, y, z, d) =>
        x > 0.085 + mottle(y, z, 0, 20, seed) * 0.03
          ? skin(0.95 + mottle(x, y, z, 12, seed) * 0.25, 2)
          : own(x, y, z, d),
    },
    { field: within(join(0, ...eyes), swell(f, -0.006)), ink: (x) => (x > 0.066 ? pit : warm) },
    ...[-0.022, 0.022].map((y) => ({
      field: limb(0.15, y, -0.025, 0.152, y * 1.1, -0.06, 0.0155, 0.0149),
      ink: bone(1.55),
    })),
    { field: limb(0.05, 0, -0.035, 0.12, 0, -0.03, 0.022, 0.016), ink: tint(0x35141a, 1, 4) },
  ]
}
const jaw = (seed: number): readonly Layer[] => [
  {
    field: join(
      0.012,
      limb(0, 0.03, -0.002, 0.14, 0.014, -0.012, 0.019, 0.017),
      limb(0, -0.03, -0.002, 0.14, -0.014, -0.012, 0.019, 0.017),
    ),
    ink: hide(seed + 8, 0.1),
  },
  { field: limb(0, 0, 0.002, 0.11, 0, 0.002, 0.018), ink: tint(0x5a2226, 1.1, 5) },
  ...[-0.014, 0.014].map((y) => ({
    field: limb(0.134, y, -0.01, 0.138, y, 0.026, 0.0149),
    ink: bone(1.55),
  })),
]
// 脇腹を破った肋。胸の横で外へ反り、脚と背の線には重ねない。原点は背の真ん中で、右側の形を書く。
const cage: readonly Layer[] = [0.19, 0.095, 0].map((x, i) => {
  const long = [0.92, 1.08, 0.9][i]!
  return {
    field: spur(
      [
        [x, 0.045, -0.02],
        [x - 0.008, 0.13 * long, -0.02],
        [x - 0.024, 0.195 * long, -0.075],
        [x - 0.04, 0.185 * long, -0.15 * long],
      ],
      0.027,
      0.0165,
    ),
    ink: (px, y, z, d) => (y < 0.085 ? gore(1) : grown(i, 1.15)(px, y, z, d)),
  }
})
const parts = (v: number): Parts => {
  const seed = 11 + v * 7,
    key = `hound/${v}`
  const t = houndTrunk(0.92)
  // 肋の見える裂け目は、体型ごとに反対の脇へ開く。
  const flank = v ? 1 : -1
  const hole = (x: number, y: number, z: number) =>
    Math.max(
      ((x - 0.09) / 0.15) ** 2 +
        ((z + 0.045) / 0.095) ** 2 -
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
        [0.4, 0.14, 0.16],
      ],
      () => [
        // 肋が抜けた脇は、皮がへこんで暗く開く。
        {
          field: carved(t.chest, (x, y, z) => hole(x, y, z) + 0.004),
          ink: (x, y, z, d) => {
            const h = hole(x, y, z)
            return y * flank < 0
              ? ink(x, y, z, d)
              : h < 0.008
                ? pit
                : h < 0.016
                  ? gore(1.1)
                  : ink(x, y, z, d)
          },
        },
      ],
    ),
    loin: part(
      `${key}/loin`,
      unit,
      [
        [-0.28, -0.1, -0.12],
        [0.08, 0.1, 0.13],
      ],
      () => [{ field: t.loin, ink: hide(seed + 1, 0.1) }],
    ),
    pelvis: part(
      `${key}/pelvis`,
      unit,
      [
        [-0.24, -0.16, -0.14],
        [0.1, 0.16, 0.13],
      ],
      () => [{ field: t.pelvis, ink: hide(seed + 2) }],
    ),
    necks: [
      part(
        `${key}/neck0`,
        unit,
        [
          [-0.1, -0.12, -0.13],
          [0.22, 0.12, 0.13],
        ],
        () => [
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
        [-0.12, -0.1, -0.1],
        [0.23, 0.1, 0.1],
      ],
      () => skull(seed),
    ),
    jaw: [
      part(
        `${key}/jaw`,
        unit,
        [
          [-0.03, -0.07, -0.06],
          [0.18, 0.07, 0.06],
        ],
        () => jaw(seed),
      ),
      [0.03, 0, -0.035],
    ],
    ...houndLegs(key, (name, side) =>
      name === 'cannon'
        ? (x, y, z) => skin(0.9 + mottle(x, y, z, 12, seed) * 0.2, 2)
        : hide(seed + 6 + side),
    ),
    tails: [0.024, 0.021, 0.018].map((r, i) =>
      part(
        `${key}/tail${i}`,
        unit,
        [
          [-0.04, -0.05, -0.05],
          [0.18, 0.05, 0.05],
        ],
        () => [{ field: limb(0, 0, 0, 0.13, 0, 0, r, r * 0.85), ink: hide(seed + 9 + i) }],
      ),
    ),
  }
}
export const ribs = both(
  'hound/ribs',
  unit,
  [
    [-0.1, 0, -0.2],
    [0.25, 0.25, 0.05],
  ],
  () => cage,
)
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

export const coats = [0x333339, 0x3b3532, 0x2d3139, 0x403c38]
const kits = new Map<number, Parts>()
export const kitOf = (v: number) => {
  let k = kits.get(v)
  if (!k) kits.set(v, (k = parts(v)))
  return k
}
