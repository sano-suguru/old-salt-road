import { mix } from '../../../core/math.ts'
import { bone, cloth, gore, hair, hot, pit, skin, tint, trim, warm } from '../../core/ink.ts'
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
  type Ring,
} from '../../core/sculpt.ts'
import type { Vec } from '../../core/rig.ts'
import { homes, type Parts, type Rig } from './rig.ts'
import { both, coat, hull, legParts, part, shank, spur } from './shape.ts'

// 人狼。肉を食べた人。片方の肩だけが人の皮を破って膨れ、食べた相手の腕がそこから生える。
// form.low=1 で四つ足になる。省くと、駆けるときだけ手を突く。
export const unit = 1 / 46
const arm = { upper: 0.38, lower: 0.4, cannon: 0.1 }
const base: Rig = {
  tall: 0.84,
  loin: 0.22,
  half: 0.27,
  skull: 1.42,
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
  coat({ ink: (v) => hair(v), seed, dark, rough: 0.55, slope: 0.3 })
// 房になって毛羽立つ毛。
const shag = (field: Field, seed: number, long = 0.05): Layer => ({
  field: (x, y, z) => {
    const tuft = mottle(x * 1.2, y * 1.2, z * 0.45, 26, seed)
    return field(x, y, z) - Math.max(0, tuft - 0.45) * long * 2
  },
  ink: fur(seed),
})
const pale =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 7, seed)
    return v > 0.75 ? tint(0x4d3532, 1, 1) : skin(0.84 + v * 0.3, 1)
  }
// 裂けた皮の縁は暗く、少し浮く。
const hide = (field: Field, edge: Field, seed: number, lift = 0.014): Layer => ({
  field: within(swell(field, lift), edge),
  ink: (x, y, z, d) => (edge(x, y, z) > -0.012 ? gore(1.05) : pale(seed)(x, y, z, d)),
})
// 皮のない肉。grain の向きに長い束が走り、所々に白い筋膜が残る。
const meat =
  (seed: number, [gx, gy, gz]: Vec): Ink =>
  (x, y, z, d) => {
    const run = (x * gx + y * gy + z * gz) * 0.82
    const flow = mottle(x - gx * run, y - gy * run, z - gz * run, 21, seed)
    const fat = mottle(x, y, z, 6, seed + 2)
    if (fat > 0.68 && flow > 0.5) return tint(0x7d6a57, 0.8 + flow * 0.4, 1)
    const strand = flow > 0.6 ? 1.3 : flow < 0.38 ? 0.5 : 0.9
    return tint(0x3b2421, (d > 0.04 ? 0.7 : 1) * strand, 1)
  }
const down: Vec = [0, 0, 1]
const trunk = join(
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
// 膨れた肩。束を浅くつなぎ、間の溝を残す。
const hump = (f: number): Field =>
  join(
    0.02,
    limb(0.38, 0.04 * f, 0.15, 0.2, 0.15 * f, 0.26, 0.09, 0.145),
    limb(0.33, 0.13 * f, 0.08, 0.2, 0.31 * f, 0.08, 0.09, 0.12),
    limb(0.0, 0.06 * f, 0.15, 0.13, 0.2 * f, 0.22, 0.075, 0.125),
    limb(-0.04, 0.12 * f, 0.03, 0.12, 0.28 * f, 0.04, 0.06, 0.1),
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
  ink: (x, y, z) => tint(0x0f0d12, 0.75 + mottle(x - z * 0.6, y, 0, 34, seed) * 0.9, 1),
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
  (r: number, long: number, claw: number, own: Ink = pale(8)) =>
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
      ink: (x, y, z, d) => (x > long * 0.7 ? tint(0x2a2226, 1.1, 2) : own(x, y, z, d)),
    },
    ...[-1.2, -0.3, 0.5, 1.2].map((v) => ({
      field: limb(long, v * r * 1.7, -0.01, long + claw, v * r * 2, -0.03, 0.019, 0.0149),
      ink: bone(1.25),
    })),
  ]
// 前腕の皮は手袋のようにめくれ、手首に溜まる。
const lean = legParts({
  key: `${key}/lean`,
  unit,
  upper: [
    [-0.05, 0.085, 0.075],
    [0.06, 0.075, 0.07, -0.01],
    [0.24, 0.055, 0.05],
    [0.38, 0.046, 0.043],
  ],
  lower: [
    [0, 0.05, 0.047],
    [0.1, 0.053, 0.048, 0.005],
    [0.28, 0.036, 0.035],
    [0.4, 0.032, 0.034],
  ],
  cannon: [
    [0, 0.034, 0.038],
    [0.1, 0.032, 0.044],
  ],
  foot: hand(0.032, 0.13, 0.065),
  ink: (name, side) => (name === 'upper' ? pale(5) : fur(3 + side)),
  more: (name, side, f) =>
    name === 'lower'
      ? [hide(f, (x, y, z) => z + 0.18 + (mottle(x, y, 0, 13, 6 + side) - 0.5) * 0.2, 6, 0.014)]
      : [],
})
// 膨れた側の腕。肉が皮を裂き、手まで倍に育つ。
const swollen = legParts({
  key: `${key}/swollen`,
  unit,
  upper: [
    [-0.05, 0.14, 0.12],
    [0.08, 0.16, 0.14, 0.01],
    [0.24, 0.125, 0.105, -0.01],
    [0.38, 0.075, 0.07],
  ],
  lower: [
    [0, 0.085, 0.08],
    [0.1, 0.12, 0.105, 0.015],
    [0.26, 0.09, 0.08],
    [0.4, 0.058, 0.06],
  ],
  cannon: [
    [0, 0.058, 0.06],
    [0.1, 0.05, 0.075],
  ],
  foot: hand(0.05, 0.16, 0.1, fur(4)),
  ink: (name, side) => (name === 'upper' ? meat(6 + side, down) : fur(3 + side)),
  more: (name, side, f) =>
    name === 'lower'
      ? [
          shag(f, 11 + side),
          {
            field: within(
              swell(f, 0.03),
              (x, y, z) => -0.13 - z + (mottle(x, y, 0, 13, 6 + side) - 0.5) * 0.16,
            ),
            ink: meat(9, down),
          },
        ]
      : [],
})
// ズボンの生地。縦のしわを深くし、毛並みと見分ける。
const worn = (x: number, y: number, z: number) => {
  const fold = mottle(x * 1.4, y * 1.4, z * 0.35, 17, 8)
  return cloth(fold > 0.6 ? 1.2 : fold < 0.42 ? 0.35 : 0.75)
}
const hind = legParts({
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
  ink: (name, side) =>
    name === 'cannon'
      ? (x, y, z) => tint(0x1a1518, 0.9 + mottle(x, y, z, 9, 5) * 0.6, 1)
      : fur(5 + side),
  more: (name, side, f) =>
    name === 'cannon'
      ? []
      : [
          shag(f, 14 + side),
          ...(name === 'upper'
            ? [
                {
                  field: within(
                    swell(f, 0.02),
                    (x, y, z) =>
                      -(side > 0 ? 0.38 : 0.2) - z + (mottle(x, y, 0, 15, 7) - 0.5) * 0.24,
                  ),
                  ink: worn,
                },
              ]
            : []),
        ],
})
const tails = [0.05, 0.062, 0.05].map((r, i) =>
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
          (mottle(x * 0.3, y, z, 32, 5) - 0.4) * 0.09,
        ink: fur(13, 0.1),
      },
    ],
  ),
)
const shared: Omit<Parts, 'chest' | 'fore'> = {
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
      const hips = join(
        0.05,
        hull([
          [-0.18, 0.05, 0.06, 0.02],
          [-0.07, 0.105, 0.125],
          [0.1, 0.105, 0.115, 0.01],
        ]),
        ball(-0.05, 0.085, -0.03, 0.085, 0.065, 0.09),
        ball(-0.05, -0.085, -0.03, 0.085, 0.065, 0.09),
      )
      return [
        // 腰に残った、人だった頃のズボン。
        {
          field: within(swell(hips, 0.018), (x, y, z) =>
            Math.max(
              x - 0.05,
              -0.02 - x + (mottle(y, z, 0, 11, 3) - 0.5) * 0.26,
              x < 0 ? (0.4 - mottle(x, y, z, 10, 12)) * 0.2 : -1,
            ),
          ),
          ink: (x, y, z) => (x > 0.01 ? tint(0x3b2415, 1.2, 3) : worn(x, y, z)),
        },
        shag(hips, 7),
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
      {
        field: ball(0.24, 0, 0.0, 0.024, 0.023, 0.02),
        ink: tint(0x120e12, 1, 6),
      },
      {
        field: carved(skull, ...eyes),
        ink: (x, y, z, d) =>
          z < -0.022 && x > 0.05
            ? gore(1.2)
            : x > 0.12 && z > 0.012
              ? tint(0x4a403c, 0.9 + mottle(x, y, z, 9, 2) * 0.4, 1)
              : fur(10)(x, y, z, d),
      },
      {
        field: within(join(0, ...eyes), swell(skull, -0.004)),
        ink: (x) => (x > 0.09 ? hot : pit),
      },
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
  hind,
  tails,
}
// v ごとに、膨れる肩を左右で入れ替える。
const kit = (v: number): Parts => {
  const f = v ? -1 : 1
  const pair = <T>(of: (o: typeof lean) => readonly [T, T]): readonly [T, T] => [
    of(f < 0 ? swollen : lean)[0],
    of(f > 0 ? swollen : lean)[1],
  ]
  return {
    ...shared,
    chest: part(
      `${key}/chest${v}`,
      unit,
      [
        [-0.2, -0.46, -0.3],
        [0.52, 0.46, 0.46],
      ],
      () => [
        { field: hump(f), ink: meat(3, [-0.55, 0.83 * f, 0]) },
        bristle((x) => 0.17 + 0.09 * Math.exp(-(((x - 0.24) / 0.16) ** 2)), -0.1, 0.42, 3),
        // 膨れた側の皮は、胸と脇にだけ残る。
        hide(
          trunk,
          (x, y, z) =>
            Math.max(
              0.06 - Math.abs(y) + (mottle(x, z, 0, 14, 5) - 0.5) * 0.14,
              0.05 - x + (mottle(z, y, 0, 12, 6) - 0.5) * 0.2,
              y * f > 0 ? z + 0.06 + (mottle(x, y, 0, 12, 7) - 0.5) * 0.12 : -1,
            ),
          4,
        ),
        { field: trunk, ink: fur(5) },
      ],
    ),
    fore: {
      upper: pair((o) => o.upper),
      lower: pair((o) => o.lower),
      cannon: pair((o) => o.cannon),
      foot: pair((o) => o.foot),
    },
  }
}
export const kits = [kit(0), kit(1)] as const
// 肩から生えた、他人の腕。腕ごとに肌の色を替えて使う。
const waxen =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 8, seed)
    return v > 0.74 ? skin(0.62, 1) : skin(0.86 + v * 0.28, 1)
  }
export const strayLong = [0.27, 0.26] as const
const segment = (name: string, rings: readonly Ring[], more: (f: Field) => readonly Layer[]) =>
  part(
    `${key}/stray-${name}`,
    unit,
    [
      [-0.12, -0.12, -0.36],
      [0.12, 0.12, 0.1],
    ],
    () => {
      const [first, end] = [rings[0]!, rings.at(-1)!]
      const f = join(
        0.012,
        shank(rings),
        ball(0, 0, -first[0], first[1]),
        ball(0, 0, -end[0], end[1]),
      )
      return [...more(f), { field: f, ink: waxen(rings.length) }]
    },
  )
const upperRings: readonly Ring[] = [
  [0, 0.058, 0.056],
  [0.1, 0.06, 0.054, 0.008],
  [0.27, 0.044, 0.042],
]
const sleeve = (f: Field): Layer => ({
  field: within(swell(f, 0.022), (x, y, z) => -0.2 - z + (mottle(x, y, 0, 18, 3) - 0.5) * 0.14),
  ink: (x, y, z) => trim(0.75 + mottle(x, y, z * 0.4, 16, 4) * 0.5),
})
// 生え際は、肉に埋まって赤黒い。
const root = (f: Field): Layer => ({
  field: within(swell(f, 0.012), (x, y, z) => -0.05 - z + (mottle(x, y, 0, 18, 5) - 0.5) * 0.08),
  ink: meat(5, down),
})
export const strayUpper = [
  segment('bare', upperRings, (f) => [root(f)]),
  segment('sleeve', upperRings, (f) => [sleeve(f)]),
] as const
export const strayLower = segment(
  'lower',
  [
    [0, 0.046, 0.045],
    [0.07, 0.052, 0.046, 0.006],
    [0.2, 0.034, 0.033],
    [0.26, 0.031, 0.034],
  ],
  () => [],
)
// 指を開いて曲げた、つかみかけの手。手首が原点で、指は下へ、手のひらは前を向く。
export const strayHand = both(
  `${key}/stray-hand`,
  unit,
  [
    [-0.06, -0.16, -0.27],
    [0.16, 0.16, 0.06],
  ],
  (side) => [
    {
      field: join(
        0.014,
        ball(0, 0, -0.055, 0.03, 0.052, 0.06),
        ...[-1.5, -0.5, 0.5, 1.5].map((u) =>
          spur(
            [
              [0, u * 0.026, -0.09],
              [0.004, u * 0.054, -0.165],
              [0.045, u * 0.066, -0.23 + Math.abs(u) * 0.016],
            ],
            0.02,
            0.0155,
          ),
        ),
        spur(
          [
            [0.01, -0.035 * side, -0.04],
            [0.03, -0.095 * side, -0.07],
            [0.07, -0.115 * side, -0.115],
          ],
          0.021,
          0.0155,
        ),
      ),
      ink: (x, y, z, d) => (x > 0.032 && z < -0.19 ? tint(0x3a2c2c, 1, 2) : waxen(2)(x, y, z, d)),
    },
  ],
)
