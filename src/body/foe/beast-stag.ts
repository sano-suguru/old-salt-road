import { cloth, hair, hot, pit, tint, trim, warm } from '../core/ink.ts'
import type { Vec } from '../core/rig.ts'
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
} from '../core/sculpt.ts'
import { hoof } from './beast-horse.ts'
import { homes, type Parts, type Rig } from './beast-rig.ts'
import { both, coat, hull, legParts, lock, part } from './beast-shape.ts'

// 角の獣。角は骨の枝のように広がり、付け根から神の血が登る。胸の毛には苔が付く。
const unit = 1 / 44
export const rig: Rig = {
  tall: 1.06,
  loin: 0.24,
  half: 0.2,
  skull: 1.12,
  fore: {
    root: [0.33, 0.13, -0.17],
    upper: 0.25,
    lower: 0.35,
    cannon: 0.27,
    pad: 0.1,
    toe: 0.085,
    lean: 0,
    sweep: 0.42,
    bend: [-1, 0.08, 0],
    glide: 0.22,
  },
  hind: {
    root: [-0.13, 0.12, -0.05],
    upper: 0.32,
    lower: 0.36,
    cannon: 0.33,
    pad: 0.1,
    toe: 0.085,
    lean: 0.1,
    sweep: 0.62,
    bend: [1, 0.16, 0],
    glide: 0.08,
  },
  neck: [0.4, 0, 0.09],
  necks: [0.27, 0.27],
  tail: [-0.28, 0, 0.1],
  tails: [0.14],
  tread: {
    cycles: [1.45, 2.3, 4.8],
    shifts: [1.8, 4],
    lift: [0.16, 0.13],
    home: homes(0.31, 0.12, -0.49, 0.12),
    loose: 0.18,
  },
}
const pelt = (seed: number, dark = 0) =>
  coat({ ink: (v) => hair(v), seed, dark, rough: 0.12, slope: 0.7 })
const shag =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x * 0.9 + z * 0.4, y, z * 0.35, 26, seed)
    // 苔は塊で付く。
    if (mottle(x, y, z, 7, seed + 1) > 0.68) return tint(0x5a6636, 0.7 + v * 0.8)
    return trim(v > 0.62 ? 1.3 : v < 0.32 ? 0.55 : 0.9)
  }
export const chest = join(
  0.07,
  hull([
    [-0.12, 0.2, 0.165, -0.02],
    [0.06, 0.225, 0.18, -0.035],
    [0.24, 0.235, 0.165, -0.04],
    [0.38, 0.17, 0.13, -0.01],
    [0.47, 0.09, 0.08, 0.02],
  ]),
  limb(0.1, 0, 0.16, 0.3, 0, 0.17, 0.055, 0.07),
)
const rump = join(
  0.06,
  hull([
    [-0.31, 0.08, 0.085, 0.03],
    [-0.15, 0.17, 0.155, 0],
    [0.08, 0.165, 0.145, 0.02],
  ]),
  ball(-0.14, 0.08, -0.02, 0.15, 0.09, 0.15),
  ball(-0.14, -0.08, -0.02, 0.15, 0.09, 0.15),
)
const legInk =
  (seed: number) =>
  (name: string, side: number): Ink => {
    const base = pelt(seed + side)
    return (x, y, z, d) =>
      name === 'cannon' || (name === 'lower' && z < -0.16)
        ? tint(0x33282a, 0.8 + mottle(x, y, z, 9, seed) * 0.7, 1)
        : base(x, y, z, d)
  }
const foot = (side: number) =>
  hoof(legInk(4)('cannon', side)).map((l) => ({
    ink: l.ink,
    field: (
      (f: Field): Field =>
      (x, y, z) =>
        f(x / 0.78, y / 0.78, z / 0.78) * 0.78
    )(l.field),
  }))
const skull = join(
  0.03,
  ball(0, 0, 0.0, 0.085, 0.07, 0.075),
  limb(0.05, 0, -0.005, 0.25, 0, -0.035, 0.057, 0.036),
)
const eyes = [1, -1].map((v) => ball(0.075, 0.056 * v, 0.022, 0.027, 0.022, 0.022))
// 片側の角。主幹が外へ弧を描き、骨のこぶから枝が上へ伸びる。
type Tine = readonly [from: Vec, to: Vec, thick: number, thin: number]
const beam: readonly Vec[] = [
  [0, 0, 0],
  [-0.09, 0.13, 0.12],
  [-0.14, 0.3, 0.27],
  [-0.08, 0.44, 0.45],
  [0.03, 0.5, 0.64],
  [0.08, 0.46, 0.82],
]
const tines = (v: number): Tine[] => [
  [[0.0, 0.03, 0.03], [0.2, 0.09, 0.1], 0.028, 0.022],
  [[0.2, 0.09, 0.1], [0.3, 0.08, 0.25], 0.022, 0.02],
  [beam[1]!, [0.09, 0.2, 0.27], 0.03, 0.022],
  [[0.09, 0.2, 0.27], [0.17, 0.17, 0.46], 0.022, 0.02],
  [beam[2]!, [-0.32, 0.38, 0.44], 0.031, 0.022],
  [[-0.32, 0.38, 0.44], [-0.36, 0.33, 0.66], 0.022, 0.02],
  [beam[2]!, [-0.05, 0.24, 0.58], 0.022, 0.02],
  [beam[3]!, [-0.18, 0.58, 0.68], 0.026, 0.021],
  [[-0.18, 0.58, 0.68], [-0.2, 0.55, 0.88], 0.021, 0.02],
  ...(v
    ? ([
        [beam[3]!, [0.1, 0.62, 0.55], 0.024, 0.02],
        [[0.1, 0.62, 0.55], [0.18, 0.64, 0.74], 0.021, 0.02],
      ] as const)
    : []),
  [beam[4]!, [0.17, 0.6, 0.8], 0.02, 0.02],
]
const antler = (v: number) => {
  const main = join(
    0.012,
    ...beam
      .slice(1)
      .map((b, i) => limb(...beam[i]!, ...b, 0.044 - i * 0.0055, 0.0385 - i * 0.0055)),
  )
  const all = join(
    0.016,
    main,
    ...tines(v).map(([a, b, r, q]) => limb(...a, ...b, r, q)),
    ...beam.slice(1, 5).map((b, i) => ball(...b, 0.046 - i * 0.005)),
  )
  return both(
    `stag/antler${v}`,
    unit,
    [
      [-0.44, -0.06, -0.06],
      [0.38, 0.74, 1.0],
    ],
    () => [
      {
        field: all,
        ink: (x, y, z) => {
          // 神の血は幹の割れ目だけを登り、先へ行くほど途切れる。
          const crack = Math.abs(Math.sin(z * 15 + y * 9 + mottle(x, y, z, 9, 3) * 4))
          const near = main(x, y, z) < -0.002
          if (near && z < 0.56 && crack < 0.34 - z * 0.42) return z < 0.24 ? hot : warm
          const old = mottle(x, y, z, 8, 5)
          if (old > 0.7 && z < 0.5) return tint(0x5a6636, 0.9)
          return tint(0xcabd9f, 0.72 + z * 0.42 + (old - 0.5) * 0.35, 1)
        },
      },
    ],
  )
}
export const antlers = [antler(0), antler(1)]
const key = 'stag'
export const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.2, -0.26, -0.32],
      [0.56, 0.26, 0.3],
    ],
    () => [
      {
        field: within(
          join(0.05, swell(chest, 0.012), ball(0.4, 0, -0.1, 0.12, 0.1, 0.16)),
          (x, _y, z) => 0.29 - x + z * 0.5,
        ),
        ink: shag(3),
      },
      { field: chest, ink: pelt(4) },
    ],
  ),
  loin: part(
    `${key}/loin`,
    unit,
    [
      [-0.36, -0.22, -0.24],
      [0.14, 0.22, 0.26],
    ],
    () => [
      {
        field: hull([
          [-0.28, 0.16, 0.145, 0.02],
          [-0.12, 0.15, 0.135, 0.03],
          [0.08, 0.195, 0.16, -0.01],
        ]),
        ink: pelt(5),
      },
    ],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.38, -0.24, -0.24],
      [0.14, 0.24, 0.24],
    ],
    () => [
      {
        field: rump,
        ink: (x, y, z, d) => (x < -0.235 + Math.abs(z) * 0.15 ? cloth(1.1) : pelt(6)(x, y, z, d)),
      },
    ],
  ),
  necks: [
    part(
      `${key}/neck0`,
      unit,
      [
        [-0.16, -0.18, -0.32],
        [0.36, 0.18, 0.2],
      ],
      () => [
        {
          field: (x, y, z) =>
            join(
              0.04,
              hull([
                [-0.12, 0.17, 0.12, -0.03],
                [0.12, 0.13, 0.095, -0.01],
                [0.31, 0.1, 0.075],
              ]),
              limb(-0.02, 0, -0.14, 0.24, 0, -0.1, 0.09, 0.06),
            )(x, y, z) +
            (mottle(x, y, z * 0.4, 26, 8) - 0.5) * 0.03,
          ink: shag(8),
        },
      ],
    ),
    part(
      `${key}/neck1`,
      unit,
      [
        [-0.08, -0.13, -0.2],
        [0.34, 0.13, 0.14],
      ],
      () => [
        {
          field: hull([
            [-0.04, 0.105, 0.078, -0.01],
            [0.14, 0.082, 0.064],
            [0.3, 0.07, 0.056],
          ]),
          ink: (x, y, z, d) =>
            z < -0.02 - x * 0.1 && x < 0.2 ? shag(9)(x, y, z, d) : pelt(9)(x, y, z, d),
        },
      ],
    ),
  ],
  head: part(
    `${key}/head`,
    unit,
    [
      [-0.12, -0.12, -0.12],
      [0.34, 0.12, 0.12],
    ],
    () => [
      { field: ball(0.275, 0, -0.026, 0.024, 0.03, 0.026), ink: tint(0x1b171a, 1.2, 4) },
      // 額から鼻筋の皮がなく、白い頭骨が見える。
      {
        field: carved(skull, ...eyes),
        ink: (x, y, z, d) =>
          z > 0.012 - x * 0.12 && Math.abs(y) < 0.052
            ? tint(0xcabd9f, 1.05, 1)
            : pelt(10)(x, y, z, d),
      },
      {
        field: within(join(0, ...eyes), swell(skull, -0.01)),
        ink: (x) => (x < 0.084 ? warm : pit),
      },
    ],
  ),
  jaw: [
    part(
      `${key}/jaw`,
      unit,
      [
        [-0.04, -0.07, -0.07],
        [0.26, 0.07, 0.05],
      ],
      () => [
        { field: join(0.02, limb(0, 0, -0.01, 0.17, 0, -0.012, 0.036, 0.024)), ink: pelt(12, 0.1) },
        { field: limb(0.02, 0, 0.022, 0.15, 0, 0.012, 0.016), ink: (x) => (x < 0.07 ? hot : warm) },
      ],
    ),
    [0.05, 0, -0.055],
  ],
  fore: legParts({
    key: `${key}/fore`,
    unit,
    upper: [
      [-0.1, 0.1, 0.045, -0.02],
      [0.03, 0.12, 0.06],
      [0.16, 0.09, 0.06, -0.01],
      [0.25, 0.06, 0.045],
    ],
    lower: [
      [0, 0.062, 0.05],
      [0.1, 0.052, 0.042],
      [0.27, 0.029, 0.027],
      [0.35, 0.035, 0.032],
    ],
    cannon: [
      [0, 0.034, 0.031],
      [0.07, 0.023, 0.022],
      [0.21, 0.023, 0.022],
      [0.27, 0.031, 0.028],
    ],
    foot,
    ink: legInk(3),
  }),
  hind: legParts({
    key: `${key}/hind`,
    unit,
    upper: [
      [-0.06, 0.13, 0.06, -0.02],
      [0.08, 0.155, 0.078, -0.025],
      [0.22, 0.11, 0.07, -0.01],
      [0.32, 0.066, 0.05],
    ],
    lower: [
      [0, 0.07, 0.05],
      [0.1, 0.065, 0.046, -0.02],
      [0.27, 0.031, 0.027, -0.01],
      [0.36, 0.04, 0.032, -0.016],
    ],
    cannon: [
      [0, 0.043, 0.032, -0.012],
      [0.08, 0.027, 0.024],
      [0.27, 0.024, 0.023],
      [0.33, 0.032, 0.029],
    ],
    foot,
    ink: legInk(5),
  }),
  tails: [
    part(
      `${key}/tail`,
      unit,
      [
        [-0.06, -0.07, -0.07],
        [0.2, 0.07, 0.07],
      ],
      () => [
        {
          field: limb(0, 0, 0, 0.12, 0, 0, 0.045, 0.028),
          ink: (_x, _y, z) => (z > 0.0 ? cloth(1.1) : hair(0.8)),
        },
      ],
    ),
  ],
}
export const ear = both(
  `${key}/ear`,
  unit,
  [
    [-0.06, -0.05, -0.2],
    [0.06, 0.05, 0.04],
  ],
  () => [
    {
      field: (x, y, z) =>
        Math.max((x / 0.042) ** 2 + ((z + 0.085) / 0.095) ** 2 - 1, (Math.abs(y) - 0.0165) * 30) *
        0.03,
      ink: hair(0.8),
    },
  ],
)
export const moss = lock(
  `${key}/moss`,
  unit,
  0.34,
  0.045,
  (x, y, z) => tint(z < -0.2 ? 0x7a8448 : 0x4d5a30, 0.7 + mottle(x, y, z * 0.3, 40, 2) * 0.8),
  6,
  0.0165,
  0.6,
)
