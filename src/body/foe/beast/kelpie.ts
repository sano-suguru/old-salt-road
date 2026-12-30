import { clamp, mix } from '../../../core/math.ts'
import { bone, gore, hair, hot, pit, skin, tint, warm } from '../../core/ink.ts'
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
} from '../../core/sculpt.ts'
import { horseLegs, horseRig, horseTrunk, neckHigh, neckLow, unit } from './horse.ts'
import { type Parts, type Rig } from './rig.ts'
import { both, lock, part } from './shape.ts'

// 水馬。神の血を飲んだ馬。普段は濡れた黒馬に見え、喉から胸、脇腹へ続く傷も細い筋に閉じている。
// 正体を現すと傷が開き、皮が左右へ張り、下顎が二つに割れて、奥に血が光る。
export const rig: Rig = { ...horseRig, skull: 1.05, tails: [0.24, 0.26, 0.26], necks: [0.42, 0.42] }
const key = 'kelpie'
// 濡れた黒い皮。背にだけ空の色が細く照り返す。
const wet =
  (seed: number, dark = 0): Ink =>
  (x, y, z) => {
    const v = mottle(x * 0.8, y, z, 6, seed),
      run = mottle(x, y * 1.4, z * 0.25, 20, seed + 2)
    return hair((run > 0.76 ? 1 : 0.76) + v * 0.25 - dark, run > 0.76 ? 4 : 1)
  }
const trunk = horseTrunk(0.95)
const scar = tint(0x521f10, 1, 4)
const lip: Ink = (x, y, z) => gore(1.05 + mottle(x, y, z, 12, 4) * 0.7)
// 傷の奥の血。倒れると光らなくなる。
type Blood = { core: number; edge: number }
const alight: Blood = { core: hot, edge: warm },
  spent: Blood = { core: tint(0x33180f, 1, 4), edge: tint(0x220f0c, 1, 4) }
// 傷の奥は芯ほど明るく、裂け残った筋が暗く渡る。
const opened = (field: Field, cleft: Field, ink: Ink, { core, edge }: Blood): Layer[] => [
  {
    field: carved(field, cleft),
    ink: (x, y, z, d) => (cleft(x, y, z) < 0.022 ? lip : ink)(x, y, z, d),
  },
  {
    field: within(swell(cleft, 0.03), swell(field, -0.045)),
    ink: (x, y, z) =>
      mottle(x * 1.4, y * 0.5, z, 11, 6) > 0.7 ? gore(1.2) : cleft(x, y, z) < -0.02 ? core : edge,
  },
]
// 閉じた傷は、1画素の筋だけを残す。
const sealed =
  (line: Field, ink: Ink): Ink =>
  (x, y, z, d) =>
    d < 0.03 && line(x, y, z) < 0 ? scar : ink(x, y, z, d)
// 喉の傷。首の座標で、正中を前から割る。
const throat: Field = (x, y, z) =>
  Math.max(Math.abs(y) - 0.024 - Math.max(0, -z) * 0.42 - Math.sin(x * 21) * 0.006, z - 0.015)
const throatLine: Field = (_x, y, z) => Math.max(Math.abs(y) - 0.016, z + 0.02)
// 胸前の傷。上は喉へ、下は腹へ続く。
const breast: Field = (x, y, z) =>
  Math.max(Math.abs(y) - 0.035 - Math.max(0, x - 0.3) * 0.5, Math.abs(z + 0.12) - 0.32, 0.27 - x)
const breastLine: Field = (x, y, z) => Math.max(Math.abs(y) - 0.016, 0.3 - x, z - 0.12)
// 脇腹の傷。肩の後ろから腰まで、後ろほど高い。
const rise = (x: number) => -0.1 - x * 0.24 + Math.sin(x * 13) * 0.014
const flank: Field = (x, y, z) => {
  const t = (x + 0.04) / 0.42
  const half = 0.15 * Math.sqrt(Math.max(0, 1 - t * t)) + (mottle(x, 0, z, 13, 8) - 0.5) * 0.1
  return Math.max(Math.abs(z - rise(x)) - half, 0.07 - Math.abs(y))
}
const flankLine: Field = (x, y, z) =>
  Math.max(Math.abs(z - rise(x)) - 0.015, 0.07 - Math.abs(y), Math.abs(x + 0.04) - 0.4)
// 腰の座標で見た脇腹。
const behind =
  (f: Field): Field =>
  (x, y, z) =>
    f(x - rig.loin, y, z)
// 開いた脇腹を、太い肋が斜めに渡る。
const ribs = (field: Field): Layer => ({
  field: (x, y, z) => {
    const d = field(x, y, z)
    const bar = Math.min(...[-0.22, -0.03, 0.17].map((v) => Math.abs(x - v + z * 0.5 + z * z * 2)))
    return Math.max(d + 0.012, -d - 0.06, bar - 0.022, flank(x, y, z) - 0.03)
  },
  ink: bone(1.1),
})
const legInk =
  (seed: number) =>
  (name: string, side: number): Ink => {
    const base = wet(seed + side)
    return (x, y, z, d) =>
      name === 'cannon' ? tint(0x15181c, 0.9 + mottle(x, y, z, 9, seed) * 0.5, 3) : base(x, y, z, d)
  }
const long = join(
  0.04,
  ball(0.02, 0, 0, 0.125, 0.09, 0.115),
  limb(0.1, 0, -0.01, 0.42, 0, -0.045, 0.092, 0.058),
  ball(0.42, 0, -0.045, 0.06, 0.056, 0.058),
)
const eyes = [1, -1].map((v) => ball(0.13, 0.082 * v, 0.035, 0.032, 0.026, 0.026))
const nostril = [1, -1].map((v) => ball(0.45, 0.04 * v, -0.03, 0.02, 0.018, 0.018))
// 額の星と、鼻先まで届かない細い白。
const blaze: Ink = (x, y, z, d) =>
  z > 0.02 - x * 0.12 && Math.abs(y) < 0.034 - Math.abs(x - 0.13) * 0.16 && x > 0.06 && x < 0.3
    ? skin(0.95, 2)
    : wet(9)(x, y, z, d)
const calm: Layer[] = [
  { field: carved(long, ...eyes, ...nostril), ink: blaze },
  { field: within(join(0, ...eyes), swell(long, -0.008)), ink: tint(0x0c0f12, 1, 7) },
  { field: within(join(0, ...nostril), swell(long, -0.006)), ink: pit },
]
// 裂けた上顎。長い歯が不揃いに並び、眼の奥が光る。
const fang = (x: number, y: number, z: number, deep: number, up: number): Layer => ({
  field: limb(x, y, z, x + 0.012, y * 0.92, z - deep * up, 0.019, 0.0149),
  ink: bone(1.55),
})
const upper: Field = join(
  0.03,
  ball(0.0, 0, 0.02, 0.12, 0.085, 0.09),
  limb(0.08, 0, 0.012, 0.43, 0, -0.012, 0.075, 0.05),
)
const bared = ({ core, edge }: Blood): Layer[] => [
  ...[0.16, 0.24, 0.32, 0.4].flatMap((x, i) =>
    [1, -1].map((y) =>
      fang(x, y * (0.062 - x * 0.05), -0.04, 0.06 + ((i * 7 + (y > 0 ? 3 : 0)) % 4) * 0.018, 1),
    ),
  ),
  {
    field: carved(upper, ...eyes, ...nostril),
    ink: (x, y, z, d) => (z < -0.028 ? lip(x, y, z, d) : blaze(x, y, z, d)),
  },
  { field: within(join(0, ...eyes), swell(upper, -0.004)), ink: core },
  { field: within(join(0, ...nostril), swell(upper, -0.005)), ink: edge },
  { field: ball(0.02, 0, -0.045, 0.12, 0.062, 0.05), ink: core },
]
// 縦に割れた下顎の片側。
export const mandible = both(
  `${key}/mandible`,
  unit,
  [
    [-0.08, -0.08, -0.08],
    [0.44, 0.08, 0.16],
  ],
  () => [
    ...[0.12, 0.2, 0.28, 0.36].map((x, i) => fang(x, 0, 0.01, 0.06 + ((i * 5) % 3) * 0.02, -1)),
    {
      field: join(
        0.015,
        limb(0, 0.012, 0, 0.36, -0.012, -0.004, 0.044, 0.026),
        ball(0.02, 0.01, 0.01, 0.06, 0.035, 0.055),
      ),
      ink: (x, y, z, d) => (y < -0.004 || z > 0.02 ? lip : wet(12))(x, y, z, d),
    },
  ],
)
const bend = (y: number) => -1.1 * y * y
// 傷の縁から左右へ張る皮。x が傷に沿い、y が外、-z が内側の面。折れた肋が縁から突き出す。
const curtain = (name: string, tall: number, low: number, high: number, spikes: number) => {
  const edge = (x: number) => {
    const t = clamp(x / tall)
    return mix(low, high, t) * (0.72 + 0.3 * Math.sin(Math.PI * t) + mottle(x, 0, 0, 15, 7) * 0.2)
  }
  return both(
    `${key}/${name}`,
    unit,
    [
      [-0.06, -0.06, -0.24],
      [tall + 0.12, Math.max(low, high) + 0.2, 0.06],
    ],
    () => [
      ...Array.from({ length: spikes }, (_, i): Layer => {
        const x = tall * ((i + 0.5) / spikes) - 0.04,
          y = edge(x) + 0.09
        return {
          field: join(
            0.01,
            limb(x, 0, -0.012, x + 0.03, y * 0.6, bend(y * 0.6) - 0.02, 0.03, 0.026),
            limb(
              x + 0.03,
              y * 0.6,
              bend(y * 0.6) - 0.02,
              x + 0.1,
              y,
              bend(y) - 0.02,
              0.026,
              0.0149,
            ),
          ),
          ink: (_x, v) => bone(0.75 + v * 1.6),
        }
      }),
      {
        field: (x, y, z) =>
          Math.max(
            Math.abs(z - bend(y)) - 0.021,
            y - edge(x),
            -y - 0.02,
            -x - 0.03,
            x - tall - 0.03,
          ),
        ink: (x, y, z, d) =>
          z > bend(y) + 0.004
            ? wet(14)(x, y, z, d)
            : y < 0.07 + mottle(x, 0, 0, 18, 3) * 0.06
              ? tint(0x6e2e12, 1, 4)
              : lip(x, y, z, d),
      },
    ],
  )
}
export const curtains = [
  curtain('breast', 0.46, 0.12, 0.3, 2),
  curtain('throat', 0.42, 0.3, 0.27, 2),
  curtain('gullet', 0.34, 0.25, 0.1, 1),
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
// 首の峰から左右へ割れて貼り付いた、濡れたたてがみの根元。
const crested =
  (neck: Field, low: number, seed: number): Field =>
  (x, y, z) =>
    Math.max(
      neck(x, y, z) - 0.04 + mottle(x, y * 2, z * 0.3, 26, seed) * 0.03,
      low - 0.12 + (mottle(x, y, 0, 12, seed) - 0.5) * 0.12 - z + (y > 0 ? 0 : 0.05),
    )
const strand =
  (seed: number, weed = 2): Ink =>
  (x, y, z) => {
    const v = mottle(x * 1.2 + z * 0.3, y, z * 0.2, 30, seed)
    return v > weed ? tint(0x3c4630, 0.7 + v * 0.4, 2) : tint(0x121217, 0.7 + v * 1.0, 2)
  }
// blood がなければ傷を閉じた姿。
const partsOf = (state: string, blood?: Blood): Parts => ({
  chest: part(`${key}/chest${state}`, unit, chestBox, () =>
    blood
      ? [ribs(trunk.chest), ...opened(trunk.chest, join(0, breast, flank), wet(3), blood)]
      : [{ field: trunk.chest, ink: sealed(join(0, breastLine, flankLine), wet(3)) }],
  ),
  loin: part(
    `${key}/loin${state}`,
    unit,
    [
      [-0.44, -0.3, -0.34],
      [0.18, 0.3, 0.36],
    ],
    () =>
      blood
        ? [ribs(trunk.loin), ...opened(trunk.loin, flank, wet(4, 0.05), blood)]
        : [{ field: trunk.loin, ink: sealed(flankLine, wet(4, 0.05)) }],
  ),
  pelvis: part(
    `${key}/pelvis${state}`,
    unit,
    [
      [-0.48, -0.3, -0.32],
      [0.18, 0.3, 0.32],
    ],
    () =>
      blood
        ? opened(trunk.pelvis, behind(flank), wet(5), blood)
        : [{ field: trunk.pelvis, ink: sealed(behind(flankLine), wet(5)) }],
  ),
  necks: [
    part(
      `${key}/neck0${state}`,
      unit,
      [
        [-0.2, -0.2, -0.34],
        [0.52, 0.2, 0.26],
      ],
      () => [
        { field: crested(neckLow, 0.17, 3), ink: strand(3) },
        ...(blood
          ? opened(neckLow, throat, wet(6), blood)
          : [{ field: neckLow, ink: sealed(throatLine, wet(6)) }]),
      ],
    ),
    part(
      `${key}/neck1${state}`,
      unit,
      [
        [-0.12, -0.16, -0.2],
        [0.52, 0.16, 0.24],
      ],
      () => [
        { field: crested(neckHigh, 0.15, 5), ink: strand(5) },
        ...(blood
          ? opened(neckHigh, throat, wet(7), blood)
          : [{ field: neckHigh, ink: sealed(throatLine, wet(7)) }]),
      ],
    ),
  ],
  head: part(`${key}/head${state}`, unit, headBox, () => (blood ? bared(blood) : calm)),
  ...(blood ? {} : { jaw: [part(`${key}/chin`, unit, jawBox, () => chin), [0.06, 0, -0.075]] }),
  ...horseLegs(key, legInk(8), { horn: 0x24261f }),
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
          ink: strand(6 + i),
        },
      ],
    ),
  ),
})
export const whole = partsOf('whole'),
  torn = partsOf('torn', alight),
  slain = partsOf('slain', spent)
const drowned = strand(4),
  weed = strand(2, 0.6)
export const manes = [
  lock(`${key}/mane0`, unit, 0.52, 0.08, weed, 3, 0.022, 0.6),
  lock(`${key}/mane1`, unit, 0.6, 0.075, drowned, 4, 0.022, 0.5),
  lock(`${key}/mane2`, unit, 0.46, 0.08, drowned, 5, 0.022, 0.6),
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
