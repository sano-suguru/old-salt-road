import { parts, type Bones, type Build } from '../../core/figure.ts'
import { ball, join, limb, sculpt, slab, type Field, type Layer } from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'

// 人型の敵の骨組みと部位の組。部位ごとに重ねる形だけを渡す。関節が原点で、骨は下へ伸びる。
export type Kit = {
  key: string
  // 断面の1画素（体の座標の m）。大きな体では細かくし、画面での細かさを揃える。
  unit: number
  // 彫る箱の大きさの倍率。
  room?: number
  bones: Bones
  torso: () => Layer[]
  pelvis: () => Layer[]
  // 顎を別の部品にする頭は、彫り上げた断面を渡す。
  head: () => Layer[] | Volume
  arm: (side: number) => Layer[]
  hand: (side: number, grip: boolean) => Layer[]
  thigh: (side: number) => Layer[]
  shin: (side: number) => Layer[]
  foot: (side: number) => Layer[]
  trail?: Build['trail']
}
type Size = {
  thigh: number
  shin: number
  upper: number
  fore: number
  // 肩の幅の半分と、左右の肩の高さ。
  wide: number
  tall?: readonly [number, number]
  apart?: number
  neck?: Bones['neck']
  head?: number
}
export const framed = (o: Size): Bones => ({
  hip: o.thigh + o.shin + 0.065,
  ankle: 0.065,
  apart: o.apart ?? 0.09,
  thigh: o.thigh,
  shin: o.shin,
  waist: 0.11,
  neck: o.neck ?? [0, 0, 0.42],
  head: o.head ?? 1,
  shoulders: [
    [0, -o.wide, o.tall?.[0] ?? 0.34],
    [0, o.wide, o.tall?.[1] ?? 0.34],
  ],
  upper: o.upper,
  fore: o.fore,
  flow: 0,
})
const made = new Map<string, Build>()
export function bodied(key: string, make: () => Omit<Kit, 'key'>): Build {
  let out = made.get(key)
  if (!out) made.set(key, (out = compose({ key: `foe/${key}`, ...make() })))
  return out
}
function compose(o: Kit): Build {
  const { bones, unit, room = 1 } = o
  const box = (layers: Layer[], wide: number, low: number, high: number): Volume =>
    sculpt(unit, [-wide * room, -wide * room, low - 0.03], [wide * room, wide * room, high], layers)
  return {
    bones,
    parts: parts(o.key, {
      torso: () => box(o.torso(), 0.42, -0.24, 0.66),
      pelvis: () => box(o.pelvis(), 0.32, -0.34, 0.2),
      head: () => {
        const head = o.head()
        return Array.isArray(head) ? box(head, 0.3, -0.3, 0.6) : head
      },
      arm: (side) => box(o.arm(side), 0.22, -bones.upper - 0.1, 0.22),
      hand: (side, grip) => box(o.hand(side, grip), 0.19, -bones.fore - 0.3, 0.12),
      thigh: (side) => box(o.thigh(side), 0.2, -bones.thigh - 0.12, 0.16),
      shin: (side) => box(o.shin(side), 0.17, -bones.shin - 0.06, 0.14),
      foot: (side) => box(o.foot(side), 0.22, -0.1, 0.12),
    }),
    trail: o.trail ?? (() => []),
  }
}
// 先へ細くなる手足。中ほどの膨らみで筋を見せる。
export const shaft = (n: number, top: number, end: number, belly = 0, back = 0): Field =>
  join(
    0.03,
    limb(0, 0, 0, -0.004, 0, -n, top, end),
    ...(belly ? [ball(back, 0, -n * 0.34, belly, belly, n * 0.3)] : []),
  )
// 掌と指。long は指の長さ、thick は太さの倍率。
export function mitt(n: number, side: number, grip: boolean, long = 0.11, thick = 1) {
  const w = 0.02 * thick,
    r = Math.max(0.0149, 0.0135 * thick)
  const palm = slab(0.004, 0, -n - 0.035, 0.018 * thick, 0.035 * thick, 0.042, 0.015)
  const fingers = join(
    0.004,
    ...[-1.5, -0.5, 0.5, 1.5].map((v, i) => {
      const y = v * w
      if (grip)
        return join(
          0,
          limb(0.006, y, -n - 0.06, 0.05 * thick, y, -n - 0.076, r),
          limb(0.05 * thick, y, -n - 0.076, 0.048 * thick, y, -n - 0.03, r),
        )
      const reach = long * (i === 0 || i === 3 ? 0.84 : 1)
      return join(
        0,
        limb(0.006, y, -n - 0.065, 0.034, y * 1.4, -n - 0.065 - reach * 0.5, r),
        limb(
          0.034,
          y * 1.4,
          -n - 0.065 - reach * 0.5,
          0.016,
          y * 1.6,
          -n - 0.065 - reach,
          r,
          r * 0.8,
        ),
      )
    }),
    limb(
      0.01,
      -0.03 * side * thick,
      -n - 0.02,
      0.05,
      -0.055 * side * thick,
      -n - 0.03 - long * 0.5,
      r,
    ),
  )
  return { palm, fingers }
}
export const soleOf = (r = 1): Field =>
  join(
    0.02,
    limb(-0.045, 0, -0.04, 0.1, 0, -0.045, 0.03 * r, 0.024 * r),
    limb(0, 0, 0.02, 0, 0, -0.03, 0.03 * r),
  )
