import { once } from '../../core/carvings.ts'
import type { Vec } from '../../core/rig.ts'
import {
  ball,
  join,
  limb,
  mottle,
  sculpt,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { molten, ramps, shade } from './ink.ts'

// 弔いの鐘の骨。手足の骨は原点から -z へ伸び、肋骨は背骨に付く所を原点にして前へ回る。
export const span = { upper: 4.3, fore: 4.9, thigh: 3.2, shin: 3.7 }
// 土の下にあった骨。泥の染みを大きなむらで残し、欠けた所に中の筋がのぞく。
const old =
  (seed: number, base = 0.5): Ink =>
  (x, y, z) => {
    const soil = mottle(x, y, z, 0.9, seed),
      wear = mottle(x, y, z, 3.4, seed + 2)
    if (soil > 0.62) return shade(ramps.wood, 0.3 + wear * 0.4)
    if (wear > 0.8) return shade(ramps.sinew, 0.2 + soil * 0.2, 4)
    return shade(ramps.ivory, base + (wear - 0.5) * 0.4 - Math.max(0, soil - 0.5) * 0.9, 2)
  }
const cord =
  (seed: number): Ink =>
  (x, y, z) =>
    shade(ramps.sinew, 0.12 + mottle(x, y, z, 5, seed) * 0.5, 5)
// 点をつないだ骨。太さは点ごとに決め、表面を大きくうねらせる。
const course = (k: number, seed: number, p: readonly Vec[], r: readonly number[]): Field => {
  const f = join(k, ...p.slice(1).map((b, i) => limb(...p[i]!, ...b, r[i]!, r[i + 1])))
  return (x, y, z) => f(x, y, z) - (mottle(x, y, z, 2.2, seed) - 0.5) * 0.07
}
const forward: readonly Vec[] = [
  [0, 0, 0],
  [-0.4, 0.8, 0.28],
  [-0.1, 1.9, 0.2],
  [1.0, 2.55, -0.25],
  [2.3, 2.45, -0.85],
  [3.3, 1.75, -1.35],
  [3.75, 0.8, -1.6],
]
const girth = [0.24, 0.21, 0.25, 0.24, 0.2, 0.16, 0.06]
// 左右で欠け方が違うので、裏返さずに別々に彫る。
const rib = (side: 1 | -1) => (): Volume =>
  sculpt(
    1 / 17,
    [-0.75, side > 0 ? -0.35 : -2.95, -1.85],
    [3.95, side > 0 ? 2.95 : 0.35, 0.62],
    [
      {
        field: course(
          0.16,
          side + 5,
          forward.map(([x, y, z], i): Vec => [x - (side > 0 ? 0 : i * 0.05), y * side, z]),
          girth.map((r, i) => (side > 0 ? r : r * (i > 4 ? 1.25 : 0.94))),
        ),
        ink: old(side + 11),
      },
    ],
  )
const stub = (): Volume =>
  sculpt(
    1 / 17,
    [-0.75, -2.3, -0.4],
    [0.7, 0.35, 0.62],
    [
      {
        field: within(
          course(
            0.16,
            9,
            forward.slice(0, 4).map(([x, y, z]): Vec => [x, -y, z]),
            girth,
          ),
          // 斜めに割れて尖った端。
          (x, y) => (-y - 1.75 + (mottle(x * 3, y, 0, 4, 3) - 0.5) * 0.7 + x * 0.4) * 0.7,
        ),
        ink: old(15),
      },
    ],
  )
// 背骨の節。後ろへ折れた棘が出る。
const spine = (): Volume =>
  sculpt(
    1 / 18,
    [-1.05, -0.62, -0.55],
    [0.5, 0.62, 0.6],
    [
      { field: limb(0, 0, -0.5, 0.02, 0, 0.55, 0.2), ink: cord(3) },
      {
        field: join(
          0.08,
          ball(0, 0, 0, 0.38, 0.42, 0.34),
          limb(-0.2, 0, 0.02, -0.92, 0.06, -0.3, 0.17, 0.08),
          limb(-0.1, 0.2, 0.05, -0.28, 0.56, 0.14, 0.13, 0.08),
          limb(-0.1, -0.2, 0.05, -0.34, -0.54, 0.05, 0.13, 0.09),
        ),
        ink: old(19, 0.42),
      },
    ],
  )
const hips = (): Volume =>
  sculpt(
    1 / 15,
    [-2.3, -2.1, -0.75],
    [1.4, 2.1, 1.75],
    [
      {
        // 骨盤の内に張った筋。
        field: (x, y, z) =>
          Math.max(
            Math.hypot((x + 0.4) / 1.35, y / 1.3) - 1,
            Math.abs(z - 0.05 - 0.22 * Math.hypot(x + 0.4, y)) - 0.1,
          ) * 0.8,
        ink: cord(5),
      },
      {
        field: join(
          0.14,
          course(
            0.16,
            4,
            [
              [-1.85, 0, 0.55],
              [-1.35, 1.15, 1.15],
              [-0.2, 1.75, 1.1],
              [0.6, 1.4, 0.2],
              [1.0, 0.45, -0.25],
            ],
            [0.34, 0.36, 0.3, 0.3, 0.16],
          ),
          course(
            0.16,
            7,
            [
              [-1.85, 0, 0.55],
              [-1.45, -1.1, 0.95],
              [-0.35, -1.7, 0.8],
              [0.5, -1.45, 0.1],
              [1.05, -0.35, -0.3],
            ],
            [0.34, 0.33, 0.3, 0.3, 0.2],
          ),
          ball(0, 1.45, 0.2, 0.42, 0.34, 0.42),
          ball(0, -1.45, 0.2, 0.42, 0.34, 0.42),
        ),
        ink: old(23, 0.42),
      },
    ],
  )
// 前後の節が太く、間が細く反った長い骨。
const shank =
  (long: number, thin: number, seed: number, bow: number): (() => Volume) =>
  () => {
    const w = thin * 2.5
    return sculpt(
      1 / 18,
      [-w - 0.1, -w - 0.1, -long - 0.4],
      [w + 0.1 + bow, w + 0.1, 0.42],
      [
        {
          field: course(
            0.12,
            seed,
            [
              [0, 0, 0],
              [bow * 0.8, 0.03, -long * 0.3],
              [bow, 0, -long * 0.6],
              [0, 0, -long],
            ],
            [thin * 1.35, thin, thin * 0.88, thin * 1.15],
          ),
          ink: old(seed + 30),
        },
        {
          field: join(
            0.1,
            ball(0, thin * 0.8, 0.04, thin * 1.35, thin * 1.1, thin * 1.4),
            ball(0.04, -thin * 0.8, -0.06, thin * 1.3, thin * 1.15, thin * 1.2),
            ball(0.03, thin * 0.6, -long, thin * 1.3, thin, thin * 1.2),
            ball(0, -thin * 0.7, -long + 0.05, thin * 1.35, thin, thin * 1.3),
          ),
          ink: old(seed + 31, 0.42),
        },
        // 骨に沿って張った筋。関節の所で骨を離れる。
        {
          field: join(
            0.02,
            limb(-thin * 1.2, 0.05, 0.05, -thin * 1.3, 0, -long * 0.45, 0.08, 0.055),
            limb(-thin * 1.3, 0, -long * 0.45, -thin, -0.04, -long, 0.055, 0.075),
          ),
          ink: cord(seed),
        },
      ],
    )
  }
const claw = (seed: number): Volume =>
  sculpt(
    1 / 20,
    [-0.24, -0.24, -1.12],
    [0.3, 0.24, 0.2],
    [
      {
        field: join(
          0.05,
          limb(0, 0, 0, 0.06, 0, -0.55, 0.13, 0.085),
          limb(0.06, 0, -0.55, 0, 0, -1.0, 0.1, 0.07),
          ball(0, 0, 0, 0.16, 0.16, 0.14),
        ),
        ink: old(seed),
      },
    ],
  )
// 足。前へ三本、後ろへ一本の指が開く。
const foot = (): Volume =>
  sculpt(
    1 / 18,
    [-1.1, -1.15, -0.42],
    [1.6, 1.15, 0.36],
    [
      {
        field: join(
          0.09,
          ball(0, 0, 0, 0.32, 0.34, 0.28),
          ...(
            [
              [1.45, -0.9, 0.12],
              [1.52, 0.1, 0.15],
              [1.15, 0.98, 0.12],
              [-0.95, 0.16, 0.12],
            ] as const
          ).flatMap(([x, y, r]) => [
            limb(0, 0, 0, x * 0.5, y * 0.5, 0.1, 0.2, r + 0.03),
            limb(x * 0.5, y * 0.5, 0.1, x, y, -0.32, r + 0.02, 0.05),
          ]),
        ),
        ink: old(41, 0.42),
      },
    ],
  )
const palm = (): Volume =>
  sculpt(
    1 / 18,
    [-0.45, -0.8, -0.8],
    [0.45, 0.8, 0.3],
    [
      {
        field: join(
          0.07,
          ball(0, 0, 0, 0.3, 0.32, 0.25),
          ...[-0.44, 0, 0.44].map((y) => limb(0, y * 0.4, -0.05, 0.08, y, -0.66, 0.15, 0.13)),
        ),
        ink: old(45, 0.42),
      },
    ],
  )
// 骨の間に残った筋と、土から引き抜いた根。
const root = (): Volume =>
  sculpt(
    1 / 18,
    [-0.7, -0.7, -1.9],
    [0.7, 0.7, 0.3],
    [0, 1, 2, 3, 4].map((i): Layer => {
      const a = i * 1.9,
        long = 0.8 + 0.95 * Math.abs(Math.sin(i * 2.3)),
        [c, s] = [Math.cos(a), Math.sin(a)]
      return {
        field: join(
          0.05,
          limb(c * 0.4, s * 0.4, 0.2, c * 0.3 + 0.1, s * 0.36, -long * 0.5, 0.14, 0.08),
          limb(c * 0.3 + 0.1, s * 0.36, -long * 0.5, c * 0.36, s * 0.3, -long, 0.08, 0.03),
        ),
        ink: (x, y, z) =>
          shade(i % 2 ? ramps.sinew : ramps.wood, 0.25 + mottle(x, y, z, 5, i) * 0.4, 3),
      }
    }),
  )
// 背骨の根元に溜まった血。heat は光の強さ（0〜2）。
export const marrow = (heat: number) =>
  once(`foe/knell/marrow${heat}`, () =>
    sculpt(
      1 / 12,
      [-1.7, -1.1, -0.35],
      [0.8, 1.1, 0.35],
      [
        {
          field: (x, y, z) =>
            Math.max(
              Math.hypot((x + 0.45) / 1.15, y) - 0.78 + (mottle(x, y, 0, 1.6, 3) - 0.5) * 0.7,
              Math.abs(z) - 0.1,
            ),
          ink: (x, y) => {
            const r = Math.hypot((x + 0.45) / 1.15, y) + (mottle(x, y, 0, 2, 6) - 0.5) * 0.6
            const on = [0, 0.4, 0.75][heat]!
            return r < on ? molten(r / on) : shade(ramps.sinew, 0, 5)
          },
        },
      ],
    ),
  )
const forms = {
  left: rib(-1),
  right: rib(1),
  stub,
  spine,
  hips,
  upper: shank(span.upper, 0.2, 3, 0.22),
  fore: shank(span.fore, 0.17, 7, 0.14),
  thigh: shank(span.thigh, 0.24, 13, 0.2),
  shin: shank(span.shin, 0.18, 17, 0.12),
  foot,
  palm,
  finger: () => claw(47),
  root,
}
export type Rib = 'left' | 'right' | 'stub'
export const pillar = (name: keyof typeof forms) => once(`foe/knell/${name}`, forms[name])
