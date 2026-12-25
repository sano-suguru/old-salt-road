import { gore, hair, hot, pit, skin, tint, warm } from '../core/ink.ts'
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
import { homes, type Parts, type Rig } from './beast-rig.ts'
import { hull, legParts, lock, part, paw } from './beast-shape.ts'
import { birdWing, fanned, furled, plume } from './wing-bird.ts'

// 人面の鳥。烏の体に、長い髪を垂らした青白い人の顔が付く。
const unit = 1 / 48
export const rig: Rig = {
  tall: 0.8,
  loin: 0.12,
  half: 0.17,
  skull: 1.28,
  hind: {
    root: [-0.06, 0.1, -0.06],
    upper: 0.2,
    lower: 0.26,
    cannon: 0.25,
    pad: 0.035,
    toe: 0.13,
    lean: 0.35,
    sweep: 0.6,
    bend: [1, 0.2, 0],
  },
  neck: [0.27, 0, 0.03],
  necks: [0.11, 0.1],
  tail: [-0.14, 0, 0.02],
  tails: [0.42],
  tread: {
    cycles: [0.8, 1.2, 1.8],
    shifts: [1.2, 3],
    lift: [0.1, 0.14],
    home: homes(0.1, 0.1, 0.02, 0.12),
    kind: 'biped',
    loose: 0.12,
  },
}
export const chest = join(
  0.06,
  hull([
    [-0.1, 0.15, 0.14, -0.01],
    [0.05, 0.175, 0.155, -0.035],
    [0.17, 0.165, 0.15, -0.04],
    [0.28, 0.095, 0.1, 0],
    [0.34, 0.05, 0.055, 0.02],
  ]),
)
const pale =
  (seed: number): Ink =>
  (x, y, z) =>
    skin(0.92 + (mottle(x, y, z, 8, seed) - 0.5) * 0.35, 1)
// 人の頭。目は黒く落ち、口は耳の下まで裂ける。
const face: Field = join(
  0.03,
  ball(0, 0, 0.055, 0.092, 0.076, 0.095),
  ball(0.05, 0, 0.0, 0.05, 0.05, 0.062),
)
const eyes = [1, -1].map((v) => ball(0.082, 0.034 * v, 0.05, 0.03, 0.021, 0.024))
const maw = ball(0.092, 0, -0.018, 0.045, 0.036, 0.024)
const cap: Field = (x, y, z) =>
  Math.max(
    ball(-0.016, 0, 0.062, 0.1, 0.09, 0.104)(x, y, z),
    x - 0.055 + Math.max(0, 0.07 - z) * 1.2 + Math.abs(y) * -0.25,
  )
const key = 'harpy'
const scaled: Ink = (x, y, z) =>
  tint(0x3b3633, 0.75 + (Math.floor(z * 60) % 2) * 0.35 + mottle(x, y, z, 9, 2) * 0.2, 1)
const claws = (toe: number) => () => paw(0.035, toe * 0.8, 0.026, scaled, 0.055, 0.5)
export const parts: Parts = {
  chest: part(
    `${key}/chest`,
    unit,
    [
      [-0.18, -0.24, -0.28],
      [0.4, 0.24, 0.22],
    ],
    () => [
      // 胸の中央は羽が抜け、人の胸骨が浮く。
      {
        field: within(swell(chest, 0.006), (x, y, z) =>
          Math.max(Math.abs(y) - 0.055 + x * 0.05, z + 0.03, 0.08 - x),
        ),
        ink: (x, y) =>
          Math.abs(y) < 0.014 ? skin(1.15) : Math.floor(x * 32) % 2 ? skin(0.95) : gore(1.3),
      },
      {
        field: join(
          0.02,
          chest,
          (x, y, z) =>
            hull([
              [0.16, 0.18, 0.165, -0.03],
              [0.27, 0.135, 0.14, 0.01],
              [0.31, 0.07, 0.08, 0.02],
            ])(x, y, z) +
            (mottle(Math.atan2(y, z), x, 0, 7, 3) - 0.5) * 0.06,
        ),
        ink: plume(3),
      },
    ],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.26, -0.2, -0.22],
      [0.16, 0.2, 0.2],
    ],
    () => [
      {
        field: join(
          0.04,
          hull([
            [-0.2, 0.05, 0.06, 0],
            [-0.05, 0.125, 0.13, -0.01],
            [0.12, 0.145, 0.135, -0.01],
          ]),
          ball(-0.05, 0.09, -0.08, 0.09, 0.06, 0.09),
          ball(-0.05, -0.09, -0.08, 0.09, 0.06, 0.09),
        ),
        ink: plume(4),
      },
    ],
  ),
  necks: [
    part(
      `${key}/neck0`,
      unit,
      [
        [-0.08, -0.12, -0.12],
        [0.18, 0.12, 0.12],
      ],
      () => [
        // 襟のように逆立った羽。
        {
          field: (x, y, z) =>
            Math.max(
              hull([
                [-0.06, 0.12, 0.11],
                [0.09, 0.075, 0.07],
              ])(x, y, z) +
                (mottle(Math.atan2(y, z) * 2, 0, 0, 5, 6) - 0.5) * 0.05,
              x - 0.06 - mottle(Math.atan2(y, z) * 2, 0, 0, 6, 5) * 0.06,
            ),
          ink: plume(5),
        },
        { field: limb(0, 0, 0, 0.13, 0, 0, 0.05, 0.043), ink: pale(3) },
      ],
    ),
    part(
      `${key}/neck1`,
      unit,
      [
        [-0.06, -0.08, -0.08],
        [0.16, 0.08, 0.08],
      ],
      () => [
        {
          field: join(
            0.01,
            limb(0, 0, 0, 0.12, 0, 0, 0.041, 0.04),
            limb(0, 0.028, -0.02, 0.11, 0.02, -0.02, 0.018),
            limb(0, -0.028, -0.02, 0.11, -0.02, -0.02, 0.018),
          ),
          ink: pale(4),
        },
      ],
    ),
  ],
  head: part(
    `${key}/head`,
    unit,
    [
      [-0.14, -0.13, -0.1],
      [0.16, 0.13, 0.19],
    ],
    () => [
      {
        field: cap,
        ink: (x, y, z) => tint(0x16131a, 0.7 + mottle(x * 0.4, y, z * 0.4, 40, 2) * 1.2, 3),
      },
      { field: limb(0.085, 0, 0.045, 0.106, 0, 0.018, 0.0155, 0.017), ink: skin(1.2) },
      {
        field: carved(face, ...eyes, maw),
        ink: (x, y, z, d) =>
          maw(x, y, z) < 0.014 && z > -0.03
            ? gore(1.3)
            : Math.abs(y) > 0.026 && Math.abs(y) < 0.046 && z < 0.03 && z > -0.03 && x > 0.05
              ? tint(0x3b2a34, 1.2, 2)
              : pale(5)(x, y, z, d),
      },
      {
        field: within(join(0, ...eyes), swell(face, -0.006)),
        ink: (x) => (x < 0.074 ? warm : pit),
      },
      { field: within(maw, swell(face, -0.006)), ink: (x) => (x < 0.078 ? hot : pit) },
    ],
  ),
  jaw: [
    part(
      `${key}/jaw`,
      unit,
      [
        [-0.03, -0.07, -0.07],
        [0.12, 0.07, 0.04],
      ],
      () => [
        {
          field: join(
            0.012,
            limb(0, 0.045, 0, 0.068, 0.02, -0.022, 0.018, 0.018),
            limb(0, -0.045, 0, 0.068, -0.02, -0.022, 0.018, 0.018),
            limb(0.068, 0.02, -0.022, 0.068, -0.02, -0.022, 0.02),
          ),
          ink: pale(6),
        },
        {
          field: ball(0.035, 0, -0.008, 0.045, 0.034, 0.02),
          ink: (x) => (x < 0.04 ? hot : gore(1.4)),
        },
      ],
    ),
    [0.01, 0, -0.025],
  ],
  hind: legParts({
    key: `${key}/hind`,
    unit,
    upper: [
      [-0.02, 0.09, 0.07],
      [0.08, 0.09, 0.068, -0.01],
      [0.2, 0.05, 0.045],
    ],
    lower: [
      [0, 0.055, 0.05],
      [0.1, 0.045, 0.042],
      [0.2, 0.022, 0.022],
      [0.26, 0.022, 0.024],
    ],
    cannon: [
      [0, 0.024, 0.024],
      [0.12, 0.018, 0.018],
      [0.25, 0.022, 0.022],
    ],
    foot: claws(0.13),
    ink: (name, side) =>
      name === 'upper'
        ? plume(7 + side)
        : name === 'lower'
          ? (x, y, z, d) => (z > -0.13 ? plume(8)(x, y, z, d) : scaled(x, y, z, d))
          : scaled,
  }),
  tails: [fanned(key, unit, 0.46, 0.04, 5, 0.075, hair, 3)],
}
export const wing = birdWing(
  key,
  unit,
  { upper: 0.34, fore: 0.46, tip: 0.84, chord: 0.5, bone: 0.045, vane: 0.043 },
  [0.17, 0.12, 0.07],
  hair,
  hair,
  [4],
)
export const folded = furled(key, unit, 0.64, 0.25, 0.042)
export const strands = [
  lock(
    `${key}/hair0`,
    unit,
    0.34,
    0.045,
    (x, y, z) => tint(0x16131a, 0.6 + mottle(x, y, z * 0.2, 50, 3) * 1.5, 4),
    2,
    0.018,
    0.5,
  ),
  lock(
    `${key}/hair1`,
    unit,
    0.26,
    0.035,
    (x, y, z) => tint(0x1b171e, 0.6 + mottle(x, y, z * 0.2, 50, 4) * 1.5, 4),
    5,
    0.018,
    0.5,
  ),
]
