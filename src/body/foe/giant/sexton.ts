import { once } from '../../core/carvings.ts'
import { parts, type Build } from '../../core/figure.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  swell,
  within,
  type Field,
  type Layer,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { bones, cords, lit, meat, osseous } from './bone.ts'
import { molten, pit, shade } from './ink.ts'
import { vessels } from './sexton-veins.ts'

// 墓守の部品。白い骨と、その間を満たす暗い筋、神の血の管でできている。
const grain = 1 / 72
const upper = 0.58,
  fore = 0.62,
  thigh = 0.56,
  shin = 0.54
// 太い両端と細い軸を持つ長骨に、腱を沿わせる。
function long(n: number, r: number, seed: number): Layer[] {
  const strap = (a: number, b: number) =>
    join(
      0.01,
      limb(
        Math.cos(a) * r,
        Math.sin(a) * r,
        -0.02,
        Math.cos(b) * r * 1.35,
        Math.sin(b) * r * 1.35,
        -n * 0.45,
        r * 0.42,
        r * 0.62,
      ),
      limb(
        Math.cos(b) * r * 1.35,
        Math.sin(b) * r * 1.35,
        -n * 0.45,
        Math.cos(b) * r * 0.7,
        Math.sin(b) * r * 0.7,
        -n + 0.02,
        r * 0.62,
        r * 0.3,
      ),
    )
  return [
    cords(join(0.01, strap(2.4, 2.9), strap(-2.4, -2.9), strap(1.4, 1.2)), seed + 5),
    bones(
      join(
        0.03,
        limb(0, 0, 0, 0.012, 0, -n, r * 0.72, r * 0.62),
        ball(0, 0, 0, r * 1.25, r * 1.4, r * 1.2),
        ball(0.01, 0, -n, r * 1.05, r * 1.25, r),
      ),
      seed,
      0.44,
    ),
  ]
}
function arm(side: number): Volume {
  // 肩から外へ張り出す刃のような骨が、上半身の輪郭を作る。
  const blade = join(
    0.03,
    limb(-0.02, 0.0, 0.06, -0.07, 0.11 * side, 0.11, 0.09, 0.05),
    // 片方の刃は折れて短く、もう片方は長く反る。
    ...(side < 0
      ? [
          limb(-0.07, -0.11, 0.11, -0.12, -0.22, 0.17, 0.055, 0.03),
          limb(-0.12, -0.22, 0.17, -0.17, -0.27, 0.34, 0.03, 0.0145),
          limb(-0.08, -0.08, 0.12, -0.14, -0.1, 0.27, 0.035, 0.0145),
        ]
      : [limb(-0.07, 0.11, 0.11, -0.1, 0.18, 0.14, 0.052, 0.04)]),
    limb(-0.02, 0.05 * side, 0.02, -0.05, 0.17 * side, 0.08, 0.06, 0.0145),
  )
  return sculpt(
    grain,
    [-0.22, -0.3, -upper - 0.1],
    [0.14, 0.3, 0.38],
    [...long(upper, 0.062, 3 + side), bones(blade, 8 + side, 0.5)],
  )
}
function hand(side: number, grip: boolean): Volume {
  const n = fore
  const spur = limb(-0.05, 0.02 * side, -0.1, -0.15, 0.06 * side, 0.06, 0.04, 0.0145)
  const fingers = [-1.5, -0.5, 0.5, 1.5].flatMap((v): Field[] => {
    const y = v * 0.042
    return grip
      ? [
          limb(0.02, y, -n - 0.1, 0.12, y, -n - 0.16, 0.025, 0.022),
          limb(0.12, y, -n - 0.16, 0.06, y, -n - 0.25, 0.022, 0.0145),
        ]
      : [
          limb(0.01, y, -n - 0.09, 0.06, y * 1.5, -n - 0.23, 0.025, 0.02),
          limb(0.06, y * 1.5, -n - 0.23, 0.045, y * 1.65, -n - 0.36, 0.021, 0.0145),
        ]
  })
  return sculpt(
    grain,
    [-0.18, -0.16, -n - 0.4],
    [0.2, 0.16, 0.12],
    [
      ...long(n, 0.052, 13 + side),
      bones(spur, 16, 0.44),
      cords(ball(0.0, 0, -n - 0.06, 0.04, 0.075, 0.07), 17),
      bones(
        join(
          0.006,
          ...fingers,
          limb(0.02, -0.06 * side, -n - 0.03, 0.09, -0.11 * side, -n - 0.17, 0.026, 0.0145),
        ),
        18,
        0.48,
      ),
    ],
  )
}
const thighs = () =>
  sculpt(
    grain,
    [-0.16, -0.16, -thigh - 0.1],
    [0.16, 0.16, 0.12],
    [
      ...long(thigh, 0.075, 23),
      bones(
        join(
          0.02,
          limb(0.07, 0, -0.06, 0.1, 0, -0.3, 0.05, 0.035),
          limb(0.1, 0, -0.3, 0.07, 0, -0.46, 0.035, 0.0145),
        ),
        24,
        0.44,
      ),
    ],
  )
const shins = () =>
  sculpt(
    grain,
    [-0.16, -0.14, -shin - 0.1],
    [0.2, 0.14, 0.24],
    [
      ...long(shin, 0.062, 33),
      // 膝から上へ伸びる刃と、脛の稜。
      bones(
        join(
          0.02,
          limb(0.07, 0, 0.0, 0.12, 0, 0.1, 0.055, 0.035),
          limb(0.12, 0, 0.1, 0.13, 0, 0.21, 0.035, 0.0145),
          limb(0.07, 0, 0, 0.055, 0, -0.42, 0.045, 0.0145),
        ),
        34,
        0.48,
      ),
    ],
  )
const foot = () =>
  sculpt(
    grain,
    [-0.18, -0.15, -0.08],
    [0.34, 0.15, 0.1],
    [
      bones(
        join(
          0.02,
          limb(0, 0, 0.0, 0.12, 0, -0.025, 0.055, 0.042),
          limb(-0.02, 0, -0.01, -0.14, 0, -0.045, 0.04, 0.02),
          ...[-1, 0, 1].map((v) =>
            limb(
              0.11,
              v * 0.03,
              -0.03,
              0.29 - Math.abs(v) * 0.03,
              v * 0.085,
              -0.045,
              0.032,
              0.0145,
            ),
          ),
        ),
        43,
        0.4,
      ),
    ],
  )
const wing = (s: number) =>
  join(
    0.03,
    ball(-0.02, 0.13 * s, 0.05, 0.07, 0.11, 0.09),
    limb(-0.02, 0.2 * s, 0.08, -0.04, 0.26 * s, 0.2, 0.045, 0.0145),
  )
// 前後に垂れる膜は、神官の帯のように膝まで届く。
const cloth =
  (x0: number, dir: number): Field =>
  (x, y, z) => {
    const d = -z
    const w = 0.115 - d * 0.03 + 0.02 * Math.sin(d * 9)
    const fold = 0.016 * Math.sin(y * 42 + d * 4)
    const torn = 0.5 + 0.12 * Math.sin(y * 31 + 1) + 0.05 * Math.sin(y * 77)
    return Math.max(
      Math.abs(x - x0 - dir * d * 0.12 - fold) - 0.0145,
      Math.abs(y) - w,
      z - 0.02,
      d - torn,
    )
  }
function pelvis(): Volume {
  return sculpt(
    grain,
    [-0.26, -0.3, -0.7],
    [0.26, 0.3, 0.26],
    [
      cords(
        join(
          0.04,
          ball(0, 0, 0.04, 0.09, 0.15, 0.1),
          limb(-0.03, 0, 0.05, -0.03, 0, 0.22, 0.07, 0.06),
        ),
        51,
      ),
      {
        field: join(0, cloth(0.1, 1), cloth(-0.12, -1)),
        ink: (x, y, z) => {
          const v = Math.sin(y * 42 - z * 4)
          const line = Math.abs(y - 0.04 * Math.sin(z * 8)) < 0.012 && x > 0
          return line
            ? molten(0.5 - z * 0.8)
            : shade(meat, 0.3 + v * 0.1 + mottle(x, y, z, 5, 53) * 0.25, 4)
        },
      },
      bones(
        join(
          0.03,
          wing(-1),
          wing(1),
          ball(0.09, 0, 0.02, 0.035, 0.06, 0.09),
          limb(-0.05, 0, 0, -0.05, 0, 0.24, 0.045),
        ),
        52,
        0.42,
      ),
    ],
  )
}
// 肋骨は上へ向かって広く、下へ向かって絞る。前の中央で左右に分かれる。
const ring = (z: number) => {
  const t = Math.min(1, Math.max(0, z / 0.5))
  return [0.13 + 0.085 * Math.sin(t * 2.5 + 0.2), 0.12 + 0.13 * Math.sin(t * 2.2 + 0.1)] as const
}
const levels = [0.1, 0.18, 0.26, 0.34, 0.42]
function torso(): Volume {
  const back = levels.flatMap((z) =>
    [-1, 1].map((s) => {
      const [a, b] = ring(z)
      return join(
        0.008,
        limb(-0.12, 0, z + 0.05, -a * 0.75, b * 0.75 * s, z + 0.06, 0.026, 0.024),
        limb(-a * 0.75, b * 0.75 * s, z + 0.06, -0.01, b * s, z + 0.02, 0.024, 0.024),
      )
    }),
  )
  const spine = Array.from({ length: 6 }, (_, i) =>
    join(
      0.01,
      ball(-0.12, 0, i * 0.1, 0.045, 0.055, 0.04),
      limb(-0.14, 0, i * 0.1, -0.24, 0, i * 0.1 - 0.03, 0.028, 0.0145),
    ),
  )
  return sculpt(
    grain,
    [-0.3, -0.34, -0.08],
    [0.26, 0.34, 0.66],
    [
      cords(
        join(
          0.03,
          limb(-0.08, 0, -0.03, -0.09, 0, 0.5, 0.06, 0.07),
          limb(-0.05, -0.28, 0.48, -0.05, 0.28, 0.48, 0.055, 0.055),
          limb(-0.05, 0, 0.46, 0.0, 0, 0.6, 0.075, 0.05),
          limb(-0.04, 0.05, 0, -0.03, 0.12, 0.13, 0.04, 0.03),
          limb(-0.04, -0.05, 0, -0.03, -0.12, 0.13, 0.04, 0.03),
        ),
        61,
      ),
      bones(join(0, ...back), 62, 0.34),
      bones(join(0, ...spine), 63, 0.42),
      bones(
        join(
          0.03,
          limb(0.1, 0.03, 0.5, 0.0, 0.31, 0.53, 0.032, 0.05),
          limb(0.1, -0.03, 0.5, 0.0, -0.31, 0.53, 0.032, 0.05),
          limb(0.02, 0, 0.5, 0.0, 0, 0.6, 0.05, 0.04),
        ),
        64,
        0.48,
      ),
    ],
  )
}
// 開閉する前側の肋骨。蝶番は体の脇にあり、そこが原点になる。
export const hinge = 0.225
const gate = (side: number) => (): Volume => {
  const ribs = levels.map((z, i) => {
    const [a, b] = ring(z)
    // 折れて短い肋骨を混ぜ、左右をそろえない。
    const kept = (side < 0 ? [1, 0.45, 1, 0.8, 1] : [0.7, 1, 1, 0.3, 1])[i]!
    return join(
      0.008,
      limb(
        0,
        (b - hinge) * side,
        z + 0.02,
        a * 0.72,
        (b * 0.72 - hinge) * side,
        z - 0.02,
        0.027,
        0.025,
      ),
      limb(
        a * 0.72,
        (b * 0.72 - hinge) * side,
        z - 0.02,
        a * (0.72 + 0.28 * kept),
        (b * 0.72 * (1 - kept) + 0.035 * kept - hinge) * side,
        z - 0.02 - 0.015 * kept,
        0.025,
        0.024,
      ),
    )
  })
  const plate = limb(
    0.165,
    (0.03 - hinge) * side,
    0.06,
    0.2,
    (0.03 - hinge) * side,
    0.44,
    0.018,
    0.034,
  )
  return sculpt(
    grain,
    [-0.05, side > 0 ? -0.24 : -0.07, 0.0],
    [0.26, side > 0 ? 0.07 : 0.24, 0.5],
    [bones(join(0.006, ...ribs, plate), 71, 0.46)],
  )
}
const seam: Field = (x, y, z) => Math.max(Math.abs(y - 0.008 * Math.sin(z * 40)) - 0.009, 0.05 - x)
// 目鼻を彫らない長い面。額から顎へ一本の割れ目が通る。cracked では片側が欠けて中の光が見える。
const visage = (cracked: boolean) => (): Volume => {
  const skull = join(
    0.03,
    ball(-0.05, 0, 0.18, 0.12, 0.1, 0.13),
    limb(-0.05, 0, 0, -0.03, 0, 0.12, 0.05, 0.07),
  )
  const mask = join(
    0.02,
    ball(0.035, 0, 0.19, 0.085, 0.098, 0.15),
    limb(0.075, 0, 0.12, 0.085, 0, -0.01, 0.06, 0.022),
    // 額の両脇から後ろへ伸びる稜。
    limb(0.02, 0.07, 0.27, -0.1, 0.12, 0.42, 0.035, 0.0145),
    limb(0.02, -0.07, 0.27, -0.03, -0.09, 0.33, 0.035, 0.026),
    limb(0.05, 0.0, 0.31, -0.03, 0.01, 0.4, 0.03, 0.0145),
  )
  const sockets = join(
    0.0,
    limb(0.135, 0.028, 0.2, 0.11, 0.075, 0.225, 0.017, 0.0145),
    limb(0.135, -0.028, 0.2, 0.11, -0.075, 0.225, 0.017, 0.0145),
  )
  const loss = join(
    0.02,
    ball(0.12, 0.09, 0.12, 0.09, 0.07, 0.09),
    limb(0.1, 0.06, 0.13, 0.12, 0.0, 0.25, 0.03, 0.0145),
  )
  const cut = cracked ? carved(mask, sockets, loss) : carved(mask, sockets)
  return sculpt(
    1 / 80,
    [-0.2, -0.16, -0.06],
    [0.17, 0.16, 0.46],
    [
      cords(skull, 81),
      ...(cracked ? [lit(within(swell(mask, -0.018), swell(loss, 0.02)), 0.3)] : []),
      {
        field: cut,
        ink: (x, y, z, d) =>
          seam(x, y, z) < 0 && z > 0.13 ? molten(0.6) : osseous(82, 0.7)(x, y, z, d),
      },
      { field: within(sockets, swell(mask, -0.006)), ink: cracked ? molten(0.2) : pit },
    ],
  )
}
const pieces = { gate0: gate(-1), gate1: gate(1), ...vessels }
export const organ = (name: keyof typeof pieces) => once(`foe/sexton/${name}`, pieces[name])
const shape = parts(
  'foe/sexton',
  { pelvis, torso, head: visage(false), arm, hand, thigh: thighs, shin: shins, foot },
  true,
)
export const sextonBuild = (cracked: boolean): Build => (cracked ? broken : whole)
const whole: Build = {
  bones: {
    hip: thigh + shin + 0.05,
    ankle: 0.07,
    apart: 0.13,
    thigh,
    shin,
    waist: 0.2,
    neck: [0.05, 0, 0.6],
    head: 1.08,
    shoulders: [
      [-0.03, -0.31, 0.5],
      [-0.03, 0.31, 0.5],
    ],
    upper,
    fore,
    flow: 0.6,
  },
  parts: shape,
  trail: () => [],
}
// 三段階目は面だけを替え、ほかの部位は同じ断面を使う。
const broken: Build = {
  ...whole,
  parts: parts('foe/sexton/broken', {
    pelvis: () => shape.pelvis,
    torso: () => shape.torso,
    head: visage(true),
    arm: (side) => shape.arms[side < 0 ? 0 : 1],
    hand: (side, grip) => (grip ? shape.grip : shape.open)[side < 0 ? 0 : 1],
    thigh: () => shape.thighs[0],
    shin: () => shape.shins[0],
    foot: () => shape.feet[0],
  }),
}
