import { mix } from '../../core/math.ts'
import { bone, cloth, gore, hair, hot, pit, skin, tint, warm } from '../core/ink.ts'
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
import { coat, hull, legParts, part } from './beast-shape.ts'

// 人狼。背筋に沿って裂けた人の皮が肩と腕に残り、下から黒い獣が出ている。
// form.low=1 で四つ足になる。省くと、駆けるときだけ手を突く。
export const unit = 1 / 46
const arm = { upper: 0.38, lower: 0.4, cannon: 0.1 }
const base: Rig = {
  tall: 0.84,
  loin: 0.22,
  half: 0.2,
  skull: 1.32,
  fore: {
    root: [0.27, 0.225, 0.02],
    ...arm,
    pad: 0.035,
    toe: 0.13,
    lean: 0.1,
    sweep: 0.4,
    bend: [-1, 0.35, 0.1],
    glide: 0.2,
  },
  hind: {
    root: [-0.08, 0.115, -0.03],
    upper: 0.44,
    lower: 0.43,
    cannon: 0.27,
    pad: 0.045,
    toe: 0.12,
    lean: 0.2,
    sweep: 0.7,
    bend: [1, 0.3, 0],
    glide: 0.06,
  },
  neck: [0.36, 0, 0.09],
  necks: [0.17, 0.16],
  tail: [-0.15, 0, 0.05],
  tails: [0.17, 0.18, 0.16],
  tread: {
    cycles: [1.5, 2.2, 4.1],
    shifts: [2.2, 4],
    lift: [0.14, 0.13],
    home: homes(0.36, 0.24, -0.34, 0.17),
    loose: 0.18,
  },
}
export const rigOf = (low: number): Rig => ({
  ...base,
  tall: mix(1.2, 0.84, low),
  tread: {
    ...base.tread,
    ...(low < 0.5 && { kind: 'biped' as const, cycles: [1.35, 2.1, 3.2] as const }),
    home: homes(0.36, 0.24, mix(-0.03, -0.34, low), mix(0.18, 0.17, low)),
  },
})
const fur = (seed: number, dark = 0) =>
  coat({ ink: (v) => hair(v), seed, dark, rough: 0.34, slope: 0.3 })
const pale =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 7, seed)
    return v > 0.75 ? tint(0x5c3440, 1, 1) : skin(0.84 + v * 0.3, 1)
  }
// 裂けた皮の縁は赤く、少し浮く。
const hide = (field: Field, edge: Field, seed: number, lift = 0.014): Layer => ({
  field: within(swell(field, lift), edge),
  ink: (x, y, z, d) => (edge(x, y, z) > -0.012 ? gore(1.25) : pale(seed)(x, y, z, d)),
})
export const chest = join(
  0.07,
  hull([
    [-0.1, 0.14, 0.15, -0.01],
    [0.06, 0.19, 0.2, -0.03],
    [0.22, 0.21, 0.215, -0.02],
    [0.36, 0.13, 0.15, 0.03],
    [0.43, 0.07, 0.08, 0.05],
  ]),
  ball(0.24, 0.17, 0.05, 0.13, 0.1, 0.13),
  ball(0.24, -0.17, 0.05, 0.13, 0.1, 0.13),
  // 首の後ろの瘤。
  ball(0.24, 0, 0.14, 0.17, 0.12, 0.1),
)
// 後ろへ倒れた毛束。高さも幅も揃えない。
const spike = (x: number, seed: number) => {
  const u = x * 17 + mottle(x, 0, 0, 9, seed) * 1.6,
    n = Math.floor(u)
  return 0.02 + (0.06 + 0.1 * mottle(n, 0, 0, 1.37, seed)) * (1 - (u - n)) ** 0.8
}
const bristle = (top: (x: number) => number, from: number, to: number, seed: number): Layer => ({
  field: (x, y, z) =>
    Math.max(
      Math.abs(y) - 0.03 + (z - top(x)) * 0.12,
      z - top(x) - spike(x + z * 0.7, seed),
      top(x) - 0.05 - z,
      from - x,
      x - to,
    ),
  ink: (x, y, z) => tint(0x1d1a20, 0.75 + mottle(x - z * 0.6, y, 0, 34, seed) * 0.9, 1),
})
const skull = join(
  0.03,
  ball(-0.005, 0, 0.012, 0.09, 0.08, 0.072),
  limb(0.05, 0, 0.008, 0.215, 0, -0.014, 0.05, 0.031),
  limb(0.03, 0.036, 0.045, 0.09, 0.024, 0.036, 0.026, 0.02),
  limb(0.03, -0.036, 0.045, 0.09, -0.024, 0.036, 0.026, 0.02),
)
const eyes = [1, -1].map((v) => ball(0.082, 0.048 * v, 0.022, 0.027, 0.021, 0.02))
export const key = 'wolf'
const hand =
  (r: number, long: number, claw: number) =>
  (side: number): readonly Layer[] => [
    {
      field: join(
        0.02,
        ball(0.0, 0, 0, r * 1.2, r * 1.5, r),
        ...[-1.2, -0.3, 0.5, 1.2].map((v) =>
          limb(0.01, v * r, -0.004, long, v * r * 1.7, -0.012, r * 0.62, r * 0.5),
        ),
        limb(-0.01, -r * side, 0, 0.05, -r * 2.1 * side, -0.01, r * 0.6, r * 0.5),
      ),
      ink: (x, y, z, d) => (x > long * 0.7 ? tint(0x2a2226, 1.1, 2) : pale(8)(x, y, z, d)),
    },
    ...[-1.2, -0.3, 0.5, 1.2].map((v) => ({
      field: limb(long, v * r * 1.7, -0.01, long + claw, v * r * 2, -0.03, 0.019, 0.0149),
      ink: bone(1.25),
    })),
  ]
const legInk =
  (seed: number): Parameters<typeof legParts>[0]['ink'] =>
  (name, side) =>
    name === 'cannon'
      ? (x, y, z) => tint(0x2a2428, 0.9 + mottle(x, y, z, 9, seed) * 0.6, 1)
      : fur(seed + side)
export const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.2, -0.34, -0.3],
      [0.5, 0.34, 0.42],
    ],
    () => [
      bristle((x) => 0.17 + 0.09 * Math.exp(-(((x - 0.24) / 0.16) ** 2)), -0.1, 0.42, 3),
      // 片側の脇腹は肋まで裂ける。
      {
        field: within(
          chest,
          (x, y, z) =>
            (((x - 0.05) / 0.12) ** 2 + ((z + 0.04) / 0.11) ** 2 - 1) * 0.08 + (y > 0.08 ? 0 : 1),
        ),
        ink: (x, _y, z) => ((x * 1 + z * 0.35 + 2) % 0.055 < 0.028 ? bone(1.2) : gore(0.9)),
      },
      hide(
        chest,
        (x, y, z) =>
          Math.max(
            0.06 - Math.abs(y) + (mottle(x, z, 0, 14, 5) - 0.5) * 0.14,
            0.05 - x + (mottle(z, y, 0, 12, 6) - 0.5) * 0.2,
          ),
        4,
      ),
      { field: chest, ink: fur(5) },
    ],
  ),
  loin: part(
    `${key}/loin`,
    unit,
    [
      [-0.3, -0.22, -0.2],
      [0.14, 0.22, 0.24],
    ],
    () => [
      bristle(() => 0.115, -0.3, 0.1, 7),
      {
        field: hull([
          [-0.26, 0.12, 0.13, 0.01],
          [-0.1, 0.1, 0.115, 0.02],
          [0.1, 0.14, 0.155, 0],
        ]),
        ink: fur(6, 0.08),
      },
    ],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.26, -0.24, -0.24],
      [0.14, 0.24, 0.2],
    ],
    () => {
      const f = join(
        0.05,
        hull([
          [-0.18, 0.05, 0.06, 0.02],
          [-0.07, 0.105, 0.125],
          [0.1, 0.105, 0.115, 0.01],
        ]),
        ball(-0.06, 0.085, -0.03, 0.1, 0.075, 0.1),
        ball(-0.06, -0.085, -0.03, 0.1, 0.075, 0.1),
      )
      return [
        // 腰に残った、人だった頃のズボン。
        {
          field: within(swell(f, 0.018), (x, y, z) =>
            Math.max(x - 0.05, -0.02 - x + (mottle(y, z, 0, 11, 3) - 0.5) * 0.26),
          ),
          ink: (x, y, z) =>
            x > 0.01 ? tint(0x3b2415, 1.2, 3) : cloth(0.7 + mottle(x * 2, y, z, 9, 4) * 0.5),
        },
        { field: f, ink: fur(7) },
      ]
    },
  ),
  necks: [
    part(
      `${key}/neck0`,
      unit,
      [
        [-0.14, -0.2, -0.24],
        [0.26, 0.2, 0.26],
      ],
      () => [
        bristle((x) => 0.13 - x * 0.1, -0.1, 0.22, 8),
        {
          field: hull([
            [-0.1, 0.15, 0.13, -0.02],
            [0.06, 0.135, 0.115, -0.01],
            [0.2, 0.1, 0.09],
          ]),
          ink: fur(8),
        },
      ],
    ),
    part(
      `${key}/neck1`,
      unit,
      [
        [-0.08, -0.15, -0.17],
        [0.24, 0.15, 0.2],
      ],
      () => [
        bristle((x) => 0.1 - x * 0.12, -0.05, 0.16, 9),
        {
          field: hull([
            [-0.05, 0.105, 0.095],
            [0.18, 0.08, 0.08, 0.005],
          ]),
          ink: fur(9, 0.05),
        },
      ],
    ),
  ],
  head: part(
    `${key}/head`,
    unit,
    [
      [-0.12, -0.13, -0.12],
      [0.29, 0.13, 0.14],
    ],
    () => [
      ...[0.13, 0.17, 0.205].flatMap((x, i) =>
        [1, -1].map((y) => ({
          field: limb(
            x,
            y * (0.034 - i * 0.004),
            -0.03,
            x + 0.006,
            y * 0.032,
            i === 2 ? -0.082 : -0.062,
            0.0165,
            0.0149,
          ),
          ink: bone(1.6),
        })),
      ),
      { field: ball(0.24, 0, 0.0, 0.024, 0.023, 0.02), ink: tint(0x120e12, 1, 6) },
      {
        field: carved(skull, ...eyes),
        ink: (x, y, z, d) =>
          z < -0.022 && x > 0.05
            ? gore(1.2)
            : x > 0.12 && z > 0.012
              ? tint(0x4a4448, 0.9 + mottle(x, y, z, 9, 2) * 0.4, 1)
              : fur(10)(x, y, z, d),
      },
      { field: within(join(0, ...eyes), swell(skull, -0.004)), ink: (x) => (x > 0.09 ? hot : pit) },
      { field: ball(0.03, 0, -0.045, 0.05, 0.04, 0.03), ink: warm },
    ],
  ),
  jaw: [
    part(
      `${key}/jaw`,
      unit,
      [
        [-0.06, -0.09, -0.08],
        [0.24, 0.09, 0.1],
      ],
      () => [
        ...[0.09, 0.13, 0.168].flatMap((x, i) =>
          [1, -1].map((y) => ({
            field: limb(
              x,
              y * 0.028,
              0.0,
              x + 0.006,
              y * 0.028,
              i === 2 ? 0.058 : 0.04,
              0.0165,
              0.0149,
            ),
            ink: bone(1.6),
          })),
        ),
        {
          field: join(
            0.02,
            limb(0, 0.036, -0.006, 0.17, 0.016, -0.014, 0.027, 0.021),
            limb(0, -0.036, -0.006, 0.17, -0.016, -0.014, 0.027, 0.021),
            limb(0.15, 0, -0.014, 0.18, 0, -0.012, 0.024),
          ),
          ink: (x, y, z, d) => (z > 0.002 ? gore(1.3) : fur(12)(x, y, z, d)),
        },
        {
          field: limb(0.02, 0, 0.004, 0.13, 0, 0.006, 0.02),
          ink: (x) => (x < 0.06 ? warm : tint(0x7a2a2a, 1.1, 5)),
        },
      ],
    ),
    [0.02, 0, -0.045],
  ],
  fore: legParts({
    key: `${key}/fore`,
    unit,
    upper: [
      [-0.05, 0.1, 0.085],
      [0.06, 0.1, 0.09, -0.01],
      [0.24, 0.075, 0.065],
      [0.38, 0.055, 0.05],
    ],
    lower: [
      [0, 0.06, 0.055],
      [0.1, 0.07, 0.062, 0.005],
      [0.28, 0.046, 0.044],
      [0.4, 0.038, 0.04],
    ],
    cannon: [
      [0, 0.04, 0.044],
      [0.1, 0.036, 0.05],
    ],
    foot: hand(0.034, 0.12, 0.075),
    ink: legInk(3),
    more: (name, side, f) =>
      name === 'upper'
        ? [hide(f, (x, y, z) => -0.27 - z + (mottle(x, y, 0, 13, 4 + side) - 0.5) * 0.24, 5, 0.012)]
        : name === 'lower'
          ? // 前腕の皮は手袋のようにめくれ、手首に溜まる。
            [
              hide(
                f,
                (x, y, z) =>
                  z + (side > 0 ? 0.24 : 0.12) + (mottle(x, y, 0, 13, 6 + side) - 0.5) * 0.2,
                6,
                0.014,
              ),
            ]
          : [],
  }),
  hind: legParts({
    key: `${key}/hind`,
    unit,
    upper: [
      [-0.04, 0.11, 0.08, -0.01],
      [0.1, 0.13, 0.09, -0.01],
      [0.3, 0.085, 0.07],
      [0.44, 0.062, 0.055],
    ],
    lower: [
      [0, 0.068, 0.058],
      [0.12, 0.066, 0.055, -0.02],
      [0.32, 0.035, 0.034, -0.008],
      [0.43, 0.043, 0.038, -0.016],
    ],
    cannon: [
      [0, 0.048, 0.04, -0.012],
      [0.08, 0.034, 0.033],
      [0.21, 0.033, 0.034],
      [0.27, 0.038, 0.044],
    ],
    foot: hand(0.036, 0.11, 0.05),
    ink: legInk(5),
    more: (name, side, f) =>
      name === 'upper'
        ? [
            {
              field: within(
                swell(f, 0.02),
                (x, y, z) => -(side > 0 ? 0.36 : 0.25) - z + (mottle(x, y, 0, 15, 7) - 0.5) * 0.16,
              ),
              ink: (x: number, y: number, z: number) =>
                cloth(0.6 + mottle(x, y, z * 0.4, 14, 8) * 0.7),
            },
          ]
        : [],
  }),
  tails: [0.05, 0.062, 0.05].map((r, i) =>
    part(
      `${key}/tail${i}`,
      unit,
      [
        [-0.08, -0.1, -0.1],
        [0.28, 0.1, 0.1],
      ],
      () => [
        {
          field: (x, y, z) =>
            limb(0, 0, 0, 0.17, 0, 0, r, r * (i < 2 ? 1.1 : 0.4))(x, y, z) +
            (mottle(x * 0.3, y, z, 32, 5) - 0.4) * 0.05,
          ink: fur(13, 0.1),
        },
      ],
    ),
  ),
}
