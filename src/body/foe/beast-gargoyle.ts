import { pit, tint, warm } from '../core/ink.ts'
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

// 石像の怪物。form.stone=1 では、個体ごとに違う姿勢の彫像として少しも動かない。
// 起きている間だけ、割れ目の奥で神の血が光る。倒すと砕けて瓦礫になる。
export const unit = 1 / 40
export const rig: Rig = {
  tall: 0.62,
  loin: 0.16,
  half: 0.18,
  skull: 1.15,
  fore: {
    root: [0.22, 0.2, 0.02],
    upper: 0.3,
    lower: 0.32,
    cannon: 0.08,
    pad: 0.04,
    toe: 0.12,
    lean: 0.1,
    sweep: 0.4,
    bend: [-1, 0.5, 0.1],
    glide: 0.15,
  },
  hind: {
    root: [-0.06, 0.12, -0.03],
    upper: 0.33,
    lower: 0.31,
    cannon: 0.2,
    pad: 0.04,
    toe: 0.13,
    lean: 0.3,
    sweep: 0.7,
    bend: [1, 0.55, 0],
  },
  neck: [0.31, 0, 0.09],
  necks: [0.12],
  tail: [-0.13, 0, 0.02],
  tails: [0.2, 0.2, 0.2],
  tread: {
    cycles: [1.0, 1.7, 3.2],
    shifts: [1.3, 2.8],
    lift: [0.1, 0.09],
    home: homes(0.36, 0.22, -0.2, 0.2),
    loose: 0.16,
  },
}
export const key = 'gargoyle'
// 灰色の石。上を向いた面は雨で白く洗われ、下は煤け、苔は塊で付く。
export const rock =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 6, seed),
      run = mottle(x, y * 1.6, z * 0.22, 15, seed + 2)
    if (v > 0.73) return tint(0x5f6644, 0.75 + run * 0.5)
    return tint(0x807f7a, (run > 0.66 ? 1.22 : run < 0.3 ? 0.68 : 0.92) + (v - 0.5) * 0.4)
  }
// 起きているとき、割れ目から光が漏れる。
const cracked =
  (seed: number, awake: boolean, most = 0.05): Ink =>
  (x, y, z, d) => {
    const c = Math.abs(
      Math.sin(x * 9 + z * 7 + mottle(x, y, z, 7, seed) * 7) +
        Math.sin(y * 12 - z * 5 + seed) * 0.35,
    )
    if (c < most && mottle(x, y, z, 4, seed + 4) > 0.42) return awake ? warm : tint(0x2b2a2c, 1)
    return rock(seed)(x, y, z, d)
  }
export const chest = join(
  0.05,
  hull([
    [-0.1, 0.14, 0.14, -0.01],
    [0.05, 0.175, 0.18, -0.02],
    [0.2, 0.185, 0.2, 0],
    [0.32, 0.1, 0.12, 0.04],
    [0.38, 0.06, 0.07, 0.06],
  ]),
  ball(0.22, 0.17, 0.04, 0.11, 0.09, 0.11),
  ball(0.22, -0.17, 0.04, 0.11, 0.09, 0.11),
)
const skull = join(
  0.025,
  ball(0, 0, 0.02, 0.1, 0.095, 0.085),
  limb(0.05, 0, 0.0, 0.17, 0, -0.01, 0.068, 0.052),
  limb(0.07, -0.07, 0.055, 0.07, 0.07, 0.055, 0.034),
  ball(0.21, 0, 0.012, 0.03, 0.042, 0.03),
)
const eyes = [1, -1].map((v) => ball(0.1, 0.05 * v, 0.022, 0.03, 0.025, 0.021))
const horn = (s: number): Field =>
  join(
    0.01,
    limb(-0.02, 0.05 * s, 0.08, -0.11, 0.1 * s, 0.17, 0.035, 0.028),
    limb(-0.11, 0.1 * s, 0.17, -0.1, 0.13 * s, 0.27, 0.028, 0.018),
  )
const claws =
  (toe: number, r: number) =>
  (side: number): Layer[] => [
    {
      field: join(
        0.012,
        ball(0, 0, 0, r * 1.5, r * 1.6, r * 1.2),
        ...[-1, 0, 1].flatMap((v) => [
          limb(0, v * r, 0, toe * 0.62, v * r * 1.9, 0.004, r * 0.85, r * 0.8),
          limb(toe * 0.62, v * r * 1.9, 0.004, toe * 1.15, v * r * 2.2, -0.03, r * 0.7, 0.0155),
        ]),
      ),
      ink: rock(8 + side),
    },
  ]
const partsOf = (awake: boolean): Parts => {
  const k = `${key}/${awake ? 'awake' : 'stone'}`
  return {
    chest: part(
      `${k}/chest`,
      unit,
      [
        [-0.2, -0.32, -0.26],
        [0.46, 0.32, 0.26],
      ],
      () => [
        ...[0.0, 0.1, 0.2].map((x) => ({
          field: limb(x, 0, 0.14, x - 0.05, 0, 0.215, 0.035, 0.018),
          ink: rock(2),
        })),
        // 肋を模した深い彫り。
        {
          field: chest,
          ink: (x, y, z, d) =>
            z < 0.02 && x < 0.2 && Math.abs(y) > 0.05 && (x * 1 + 3 - z * 0.3) % 0.075 < 0.024
              ? tint(0x3a393a, 1)
              : cracked(3, awake, 0.08)(x, y, z, d),
        },
      ],
    ),
    loin: part(
      `${key}/loin`,
      unit,
      [
        [-0.24, -0.18, -0.18],
        [0.12, 0.18, 0.2],
      ],
      () => [
        {
          field: hull([
            [-0.2, 0.12, 0.125],
            [-0.06, 0.1, 0.105, 0.01],
            [0.1, 0.135, 0.14, 0],
          ]),
          ink: rock(4),
        },
      ],
    ),
    pelvis: part(
      `${key}/pelvis`,
      unit,
      [
        [-0.22, -0.22, -0.2],
        [0.14, 0.22, 0.18],
      ],
      () => [
        {
          field: join(
            0.05,
            hull([
              [-0.16, 0.05, 0.06, 0.01],
              [-0.05, 0.12, 0.14],
              [0.1, 0.115, 0.125, 0],
            ]),
            ball(-0.05, 0.09, -0.03, 0.11, 0.08, 0.1),
            ball(-0.05, -0.09, -0.03, 0.11, 0.08, 0.1),
          ),
          ink: rock(5),
        },
      ],
    ),
    necks: [
      part(
        `${key}/neck`,
        unit,
        [
          [-0.1, -0.15, -0.15],
          [0.2, 0.15, 0.16],
        ],
        () => [
          {
            field: hull([
              [-0.08, 0.13, 0.125],
              [0.05, 0.1, 0.095],
              [0.14, 0.085, 0.085],
            ]),
            ink: rock(6),
          },
        ],
      ),
    ],
    head: part(
      `${k}/head`,
      unit,
      [
        [-0.16, -0.2, -0.1],
        [0.27, 0.2, 0.32],
      ],
      () => [
        ...[1, -1].flatMap((s): Layer[] => [
          { field: horn(s), ink: rock(9) },
          {
            field: (x, y, z) =>
              Math.max(
                ball(-0.03, 0.12 * s, 0.035, 0.035, 0.075, 0.045)(x, y, z),
                z - 0.07 - Math.abs(y) * 0.12,
              ),
            ink: rock(10),
          },
          {
            field: limb(0.15, 0.036 * s, -0.035, 0.158, 0.038 * s, -0.085, 0.019, 0.0149),
            ink: tint(0xa19e94, 1.1),
          },
        ]),
        {
          field: carved(skull, ...eyes),
          ink: (x, y, z, d) =>
            Math.abs(Math.sin(x * 60)) < 0.4 && x > 0.1 && z > 0.03
              ? tint(0x4a4948, 1)
              : cracked(7, awake, 0.05)(x, y, z, d),
        },
        { field: within(join(0, ...eyes), swell(skull, -0.006)), ink: awake ? warm : pit },
        { field: ball(0.05, 0, -0.05, 0.05, 0.04, 0.025), ink: awake ? warm : pit },
      ],
    ),
    jaw: [
      part(
        `${k}/jaw`,
        unit,
        [
          [-0.05, -0.1, -0.08],
          [0.2, 0.1, 0.08],
        ],
        () => [
          ...[1, -1].map((s) => ({
            field: limb(0.12, 0.04 * s, 0, 0.125, 0.044 * s, 0.05, 0.018, 0.0149),
            ink: tint(0xa19e94, 1.1),
          })),
          {
            field: join(
              0.02,
              limb(0, 0.055, -0.005, 0.13, 0.036, -0.016, 0.03, 0.028),
              limb(0, -0.055, -0.005, 0.13, -0.036, -0.016, 0.03, 0.028),
              limb(0.13, -0.036, -0.016, 0.13, 0.036, -0.016, 0.03),
            ),
            ink: rock(11),
          },
          { field: limb(0.02, 0, 0, 0.12, 0, -0.004, 0.022), ink: awake ? warm : rock(12) },
        ],
      ),
      [0.02, 0, -0.045],
    ],
    fore: legParts({
      key: `${key}/fore`,
      unit,
      upper: [
        [-0.03, 0.08, 0.075],
        [0.12, 0.078, 0.07],
        [0.3, 0.052, 0.05],
      ],
      lower: [
        [0, 0.06, 0.056],
        [0.1, 0.064, 0.058],
        [0.32, 0.042, 0.042],
      ],
      cannon: [
        [0, 0.042, 0.042],
        [0.08, 0.04, 0.046],
      ],
      foot: claws(0.12, 0.03),
      ink: (_n, side) => rock(12 + side),
    }),
    hind: legParts({
      key: `${key}/hind`,
      unit,
      upper: [
        [-0.03, 0.11, 0.08],
        [0.1, 0.115, 0.085],
        [0.33, 0.062, 0.058],
      ],
      lower: [
        [0, 0.068, 0.06],
        [0.1, 0.068, 0.056, -0.018],
        [0.31, 0.042, 0.04],
      ],
      cannon: [
        [0, 0.05, 0.042, -0.012],
        [0.2, 0.038, 0.042],
      ],
      foot: claws(0.13, 0.032),
      ink: (_n, side) => rock(14 + side),
    }),
    tails: [0.05, 0.038, 0.028].map((r, i) =>
      part(
        `${key}/tail${i}`,
        unit,
        [
          [-0.06, -0.12, -0.1],
          [0.34, 0.12, 0.1],
        ],
        () => [
          { field: limb(0, 0, 0, 0.2, 0, 0, r, r * 0.78), ink: rock(16) },
          ...(i === 2
            ? [
                {
                  field: (x: number, y: number, z: number) =>
                    Math.max(Math.abs(y) - (0.3 - x) * 0.7, 0.17 - x, Math.abs(z) - 0.024, x - 0.3),
                  ink: rock(17),
                },
              ]
            : []),
        ],
      ),
    ),
  }
}
export const awakened = partsOf(true),
  asleep = partsOf(false)
