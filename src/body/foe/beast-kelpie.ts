import { bone, gore, hair, hot, pit, skin, tint, warm } from '../core/ink.ts'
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
import { horseLegs, horseRig, horseTrunk, neckHigh, neckLow, unit } from './beast-horse.ts'
import { type Parts, type Rig } from './beast-rig.ts'
import { both, lock, part, ribbed } from './beast-shape.ts'

// 水馬。普段は濡れた黒馬に見え、正体を現すと頬が首まで裂けて、溺れた人の髪が逆立つ。
export const rig: Rig = { ...horseRig, skull: 1.05, tails: [0.24, 0.26, 0.26], necks: [0.42, 0.42] }
const key = 'kelpie'
// 濡れた皮。背にだけ空の色が細く照り返す。
const wet =
  (seed: number, dark = 0): Ink =>
  (x, y, z) => {
    const v = mottle(x * 0.8, y, z, 6, seed),
      run = mottle(x, y * 1.4, z * 0.25, 20, seed + 2)
    return hair((run > 0.66 ? 1.08 : 0.84) + v * 0.3 - dark, run > 0.66 ? 6 : 4)
  }
const trunk = horseTrunk(0.95)
const rib = ribbed(0.082, 0.3, 0.5, 0x15202a)
const legInk =
  (seed: number) =>
  (name: string, side: number): Ink => {
    const base = wet(seed + side)
    return (x, y, z, d) =>
      name === 'cannon' ? tint(0x1c2226, 0.9 + mottle(x, y, z, 9, seed) * 0.6, 4) : base(x, y, z, d)
  }
const long = join(
  0.04,
  ball(0.02, 0, 0, 0.125, 0.09, 0.115),
  limb(0.1, 0, -0.01, 0.42, 0, -0.045, 0.092, 0.058),
  ball(0.42, 0, -0.045, 0.06, 0.056, 0.058),
)
const eyes = [1, -1].map((v) => ball(0.13, 0.082 * v, 0.035, 0.032, 0.026, 0.026))
const nostril = [1, -1].map((v) => ball(0.45, 0.04 * v, -0.03, 0.02, 0.018, 0.018))
const blaze: Ink = (x, y, z, d) =>
  z > 0.02 - x * 0.12 && Math.abs(y) < 0.03 && x > 0.08 ? skin(1.05, 3) : wet(9)(x, y, z, d)
const calm: Layer[] = [
  { field: carved(long, ...eyes, ...nostril), ink: blaze },
  { field: within(join(0, ...eyes), swell(long, -0.008)), ink: tint(0x0c0f12, 1, 7) },
  { field: within(join(0, ...nostril), swell(long, -0.006)), ink: pit },
]
// 裂けた上顎。長い歯が不揃いに並び、眼の奥が光る。
const fang = (x: number, y: number, z: number, deep: number, up: number): Layer => ({
  field: limb(x, y, z, x + 0.012, y * 0.92, z - deep * up, 0.017, 0.0149),
  ink: bone(1.55),
})
const upper: Field = join(
  0.03,
  ball(0.0, 0, 0.02, 0.12, 0.085, 0.09),
  limb(0.08, 0, 0.012, 0.43, 0, -0.012, 0.075, 0.05),
)
const bared: Layer[] = [
  ...[0.14, 0.2, 0.26, 0.32, 0.38].flatMap((x, i) =>
    [1, -1].map((y) =>
      fang(x, y * (0.062 - x * 0.05), -0.04, 0.06 + ((i * 7 + (y > 0 ? 3 : 0)) % 4) * 0.016, 1),
    ),
  ),
  {
    field: carved(upper, ...eyes, ...nostril),
    ink: (x, y, z, d) =>
      z < -0.028
        ? gore(1.2)
        : x > 0.06 && mottle(x, y, z, 11, 4) > 0.56
          ? bone(1.05)
          : blaze(x, y, z, d),
  },
  { field: within(join(0, ...eyes), swell(upper, -0.004)), ink: hot },
  { field: within(join(0, ...nostril), swell(upper, -0.005)), ink: warm },
  { field: ball(0.0, 0, -0.045, 0.09, 0.062, 0.05), ink: (x) => (x > 0.04 ? hot : warm) },
]
const jaw: Layer[] = [
  ...[0.08, 0.14, 0.2, 0.26, 0.31].flatMap((x, i) =>
    [1, -1].map((y) =>
      fang(x, y * (0.05 - x * 0.05), 0.01, 0.055 + ((i * 5 + (y > 0 ? 2 : 0)) % 3) * 0.018, -1),
    ),
  ),
  {
    field: join(
      0.015,
      limb(0, 0.05, 0, 0.33, 0.018, -0.012, 0.032, 0.022),
      limb(0, -0.05, 0, 0.33, -0.018, -0.012, 0.032, 0.022),
      limb(0.3, 0, -0.012, 0.35, 0, -0.012, 0.026),
    ),
    ink: (x, y, z, d) => (z > 0.008 ? gore(1.3) : wet(12)(x, y, z, d)),
  },
  {
    field: limb(0.0, 0, 0, 0.2, 0, -0.002, 0.035, 0.022),
    ink: (x) => (x < 0.09 ? warm : gore(1.5)),
  },
]
// 閉じた口。穏やかな姿では顎を頭の一部に見せる。
const chin: Layer[] = [
  {
    field: join(
      0.03,
      ball(0.03, 0, -0.01, 0.09, 0.055, 0.06),
      limb(0.06, 0, -0.01, 0.31, 0, -0.002, 0.045, 0.032),
    ),
    ink: wet(13, 0.1),
  },
]
const jawBox = [
  [-0.08, -0.12, -0.12],
  [0.42, 0.12, 0.14],
] as const
const headBox = [
  [-0.16, -0.14, -0.18],
  [0.52, 0.14, 0.17],
] as const
const chestBox = [
  [-0.24, -0.38, -0.46],
  [0.7, 0.38, 0.36],
] as const
// 首の峰から左右へ割れて貼り付いた、水草と髪の塊。
const crested =
  (neck: Field, low: number, seed: number): Field =>
  (x, y, z) =>
    Math.max(
      neck(x, y, z) - 0.045 + mottle(x, y * 2, z * 0.3, 26, seed) * 0.03,
      low -
        0.17 +
        Math.sin(x * 9 + seed) * 0.03 +
        (mottle(x, y, 0, 20, seed) - 0.5) * 0.16 -
        z +
        (y > 0 ? 0 : 0.07),
    )
const tangle =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x * 1.2 + z * 0.3, y, z * 0.25, 34, seed)
    return v > 0.56 ? tint(0x46542f, 0.6 + v * 0.6, 3) : tint(0x17171c, 0.7 + v * 1.1, 4)
  }
const partsOf = (bare: boolean): Parts => ({
  chest: part(`${key}/chest${bare}`, unit, chestBox, () => [
    {
      field: trunk.chest,
      ink: bare
        ? (x, y, z, d) => {
            const hole =
              ((x - 0.06) / 0.22) ** 2 +
              ((z + 0.1) / 0.17) ** 2 +
              (mottle(x, 0, z, 11, 4) - 0.5) * 0.9
            return hole < 1 && Math.abs(y) > 0.05 ? rib(x, y, z, d) : wet(3)(x, y, z, d)
          }
        : wet(3),
    },
  ]),
  loin: part(
    `${key}/loin`,
    unit,
    [
      [-0.44, -0.3, -0.34],
      [0.18, 0.3, 0.36],
    ],
    () => [{ field: trunk.loin, ink: wet(4, 0.05) }],
  ),
  pelvis: part(
    `${key}/pelvis`,
    unit,
    [
      [-0.48, -0.3, -0.32],
      [0.18, 0.3, 0.32],
    ],
    () => [{ field: trunk.pelvis, ink: wet(5) }],
  ),
  necks: [
    part(
      `${key}/neck0`,
      unit,
      [
        [-0.2, -0.2, -0.34],
        [0.52, 0.2, 0.26],
      ],
      () => [
        { field: crested(neckLow, 0.17, 3), ink: tangle(3) },
        { field: neckLow, ink: wet(6) },
      ],
    ),
    part(
      `${key}/neck1${bare}`,
      unit,
      [
        [-0.12, -0.16, -0.2],
        [0.52, 0.16, 0.2],
      ],
      () => [
        {
          field: neckHigh,
          // 裂け目は喉から首の半ばまで続く。
          ink: bare
            ? (x, y, z, d) =>
                z < -0.045 + (x - 0.3) * 0.25 && x > 0.12
                  ? mottle(x, y, z, 14, 5) > 0.45
                    ? gore(1.4)
                    : warm
                  : wet(7)(x, y, z, d)
            : wet(7),
        },
      ],
    ),
  ],
  head: part(`${key}/head${bare}`, unit, headBox, () => (bare ? bared : calm)),
  jaw: [part(`${key}/jaw${bare}`, unit, jawBox, () => (bare ? jaw : chin)), [0.06, 0, -0.075]],
  ...horseLegs(key, legInk(8), { horn: 0x3b4238 }),
  tails: [0.07, 0.085, 0.07].map((r, i) =>
    part(
      `${key}/tail${i}`,
      unit,
      [
        [-0.1, -0.14, -0.14],
        [0.38, 0.14, 0.14],
      ],
      () => [
        {
          field: (x, y, z) =>
            limb(0, 0, 0, 0.26, 0, 0, r, r * (i < 2 ? 1.1 : 0.35))(x, y, z) +
            (mottle(x * 0.2, y, z, 30, 5) - 0.4) * 0.07,
          ink: (x, y, z) =>
            mottle(x * 0.15, y, z, 24, 6) > 0.6
              ? tint(0x4a5e34, 1.1, 3)
              : tint(0x15171c, 0.8 + mottle(x * 0.2, y, z, 40, 7), 4),
        },
      ],
    ),
  ),
})
export const whole = partsOf(false),
  torn = partsOf(true)
const weed: Ink = (x, y, z) =>
  tint(z < -0.3 ? 0x5c6638 : 0x3a4829, 0.5 + mottle(x, y, z * 0.2, 44, 2) * 0.95, 3)
const drowned: Ink = (x, y, z) => tint(0x17161c, 0.7 + mottle(x, y, z * 0.15, 50, 3) * 1.4, 5)
export const manes = [
  lock(`${key}/mane0`, unit, 0.5, 0.075, weed, 3, 0.02, 0.6),
  lock(`${key}/mane1`, unit, 0.6, 0.06, drowned, 4, 0.02, 0.5),
  lock(`${key}/mane2`, unit, 0.42, 0.07, weed, 5, 0.02, 0.6),
]
export const ear = both(
  `${key}/ear`,
  unit,
  [
    [-0.06, -0.05, -0.18],
    [0.06, 0.05, 0.04],
  ],
  () => [
    {
      field: (x, y, z) =>
        Math.max(Math.abs(x) - 0.034 - z * 0.16, -0.14 - z, z - 0.02, Math.abs(y) - 0.02),
      ink: hair(0.8, 3),
    },
  ],
)
