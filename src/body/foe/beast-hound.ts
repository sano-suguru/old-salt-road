import { bone, gore, hair, hot, pit, skin, tint, warm } from '../core/ink.ts'
import { ball, carved, join, limb, mottle, swell, within, type Layer } from '../core/sculpt.ts'
import { homes, type Parts, type Rig } from './beast-rig.ts'
import { both, coat, hull, legParts, lock, part, patch, paw, ribbed } from './beast-shape.ts'

// 死んだ猟犬。痩せて肋が剥き出し、耳は片方だけ、切れた綱を首から引きずる。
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
const chain = (n: number, from: number, step: number, z: number): Layer => ({
  field: join(
    0,
    ...Array.from({ length: n }, (_, i) =>
      ball(from + i * step, 0, z - Math.abs(i - n / 2) * 0.002, 0.014, 0.013, 0.016),
    ),
  ),
  ink: bone(1.15),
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
// 垂れ耳の付いた細長い頭。片側の頬は骨まで剥がれている。
function skull(seed: number): readonly Layer[] {
  const f = join(
    0.03,
    ball(-0.005, 0, 0.012, 0.072, 0.06, 0.056),
    limb(0.04, 0, 0.012, 0.165, 0, -0.01, 0.043, 0.026),
    limb(0.02, 0.028, 0.038, 0.06, 0.02, 0.03, 0.022, 0.018),
    limb(0.02, -0.028, 0.038, 0.06, -0.02, 0.03, 0.022, 0.018),
  )
  const eyes = [1, -1].map((v) => ball(0.058, 0.04 * v, 0.022, 0.024, 0.018, 0.019))
  const own = hide(seed)
  return [
    {
      field: carved(f, ...eyes),
      ink: (x, y, z, d) => {
        // 鼻面から右の頬まで、皮がなく骨が見える。
        const bare = y > -0.012 - (x - 0.1) * 0.12 && x > 0.0 + mottle(y, z, 0, 20, seed) * 0.03
        if (x > 0.172) return pit
        if (bare) return bone(z > 0.03 ? 1.5 : 1.2)
        return own(x, y, z, d)
      },
    },
    { field: within(join(0, ...eyes), swell(f, -0.006)), ink: (x) => (x > 0.055 ? pit : warm) },
    // 上の牙。
    ...[-0.02, 0.02].map((y) => ({
      field: limb(0.15, y, -0.025, 0.152, y * 1.1, -0.058, 0.0149),
      ink: bone(1.6),
    })),
    { field: limb(0.05, 0, -0.035, 0.12, 0, -0.03, 0.022, 0.016), ink: tint(0x4a1216, 1, 4) },
  ]
}
const jaw: readonly Layer[] = [
  {
    field: join(
      0.014,
      limb(0, 0.028, -0.002, 0.13, 0.012, -0.012, 0.0165, 0.0149),
      limb(0, -0.028, -0.002, 0.13, -0.012, -0.012, 0.0165, 0.0149),
    ),
    ink: (x) => (x > 0.03 ? bone(1.15) : gore(1.4)),
  },
  { field: limb(0.0, 0, 0, 0.1, 0, 0.0, 0.017), ink: (x) => (x < 0.05 ? hot : warm) },
  ...[-0.012, 0.012].map((y) => ({
    field: limb(0.13, y, -0.01, 0.135, y, 0.024, 0.0149),
    ink: bone(1.6),
  })),
]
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
  const rib = ribbed(0.047, 0.35)
  return {
    chest: part(
      `${key}/chest`,
      unit,
      [
        [-0.12, -0.14, -0.22],
        [0.4, 0.14, 0.16],
      ],
      () => [
        {
          field: t.chest,
          ink: (x, y, z, d) =>
            hole(x, y, z) < 0
              ? rib(x, y, z, d)
              : y * flank > 0 && hole(x, y, z) < 0.012
                ? gore(1)
                : ink(x, y, z, d),
        },
        chain(9, -0.05, 0.034, 0.088),
      ],
    ),
    loin: part(
      `${key}/loin`,
      unit,
      [
        [-0.26, -0.1, -0.12],
        [0.08, 0.1, 0.13],
      ],
      () => [{ field: t.loin, ink: hide(seed + 1, 0.1) }, chain(7, -0.2, 0.034, 0.085)],
    ),
    pelvis: part(
      `${key}/pelvis`,
      unit,
      [
        [-0.24, -0.13, -0.14],
        [0.1, 0.13, 0.12],
      ],
      () => [
        { field: t.pelvis, ink: hide(seed + 2) },
        { field: patch(swell(t.pelvis, 0.004), 11, seed + 5, 0.66), ink: skinned(seed) },
        chain(4, -0.08, 0.034, 0.075),
        { field: ball(-0.1, 0.085 * flank, 0.02, 0.03, 0.02, 0.025), ink: bone(1.3) },
      ],
    ),
    necks: [
      part(
        `${key}/neck0`,
        unit,
        [
          [-0.08, -0.12, -0.13],
          [0.22, 0.12, 0.12],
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
        [-0.1, -0.1, -0.09],
        [0.22, 0.1, 0.1],
      ],
      () => skull(seed),
    ),
    jaw: [
      part(
        `${key}/jaw`,
        unit,
        [
          [-0.03, -0.06, -0.05],
          [0.17, 0.06, 0.06],
        ],
        () => jaw,
      ),
      [0.03, 0, -0.035],
    ],
    ...houndLegs(key, (name, side) =>
      name === 'cannon' || (name === 'lower' && side === flank)
        ? (x, y, z) => (mottle(x, y, z, 12, seed) > 0.62 ? gore(1.2) : skin(0.92 + z * 0.5, 2))
        : hide(seed + 6 + side),
    ),
    tails: [0.024, 0.02, 0.0165].map((r, i) =>
      part(
        `${key}/tail${i}`,
        unit,
        [
          [-0.04, -0.05, -0.05],
          [0.18, 0.05, 0.05],
        ],
        () => [
          {
            field: limb(0, 0, 0, 0.13, 0, 0, r, r * 0.8),
            ink: i ? (x) => (Math.floor(x * 42) % 2 ? bone(1.1) : gore(1)) : hide(seed + 9),
          },
        ],
      ),
    ),
  }
}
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
export const rope = lock(
  'hound/rope',
  1 / 48,
  0.2,
  0.017,
  (x, y, z) => tint(0xa88d58, Math.floor((z + y * 1.5) * 34) % 2 ? 1.25 : 0.72),
  4,
  0.0165,
  0.02,
)
export const end = lock(
  'hound/rope-end',
  1 / 48,
  0.22,
  0.026,
  (_x, y, z) =>
    tint(z < -0.1 ? 0xbda877 : 0xa88d58, Math.floor((z + y * 1.5) * 34) % 2 ? 1.25 : 0.72),
  5,
  0.0165,
  0.4,
)

export const coats = [0x48484c, 0x57514a, 0x36383f, 0x6b6860]
const kits = new Map<number, Parts>()
export const kitOf = (v: number) => {
  let k = kits.get(v)
  if (!k) kits.set(v, (k = parts(v)))
  return k
}
