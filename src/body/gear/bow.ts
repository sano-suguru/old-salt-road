import { once } from '../core/carvings.ts'
import { fur, grain, tint } from '../core/ink.ts'
import { frame } from '../core/rig.ts'
import { ball, join, limb, sculpt, slab } from '../core/sculpt.ts'

const teal = (v: number) => tint(0x14443f, v, 1)
const hide = (v: number) => tint(0x2b201b, v, 1)
const bone = (v: number) => tint(0x8f836b, v, 1)
const gold = (v: number) => tint(0x7a5a26, v, 2)

// 小刀を手に持つ間は、鞘だけを腰に残す。
export const sheathAt = frame(-0.07, 0.185, -0.03, 0, 0.35, -0.1)
export const knifeSheath = (empty: boolean) =>
  once('hunter-sheath' + empty, () =>
    sculpt(
      grain,
      [-0.05, -0.05, -0.32],
      [0.06, 0.05, 0.14],
      [
        { field: limb(0, 0, 0, 0.02, 0, -0.27, 0.027, 0.015), ink: hide(1.7) },
        ...(empty
          ? []
          : [{ field: limb(0, 0, 0.02, -0.01, 0, 0.11, 0.017, 0.019), ink: bone(1.15) }]),
        { field: ball(0, 0, 0.005, 0.034, 0.024, 0.014), ink: gold(1.2) },
      ],
    ),
  )
// 背負う矢筒。矢は別の部品にして、残りの数だけ右肩の上に見せる。
export const quiver = () =>
  once('hunter-quiver', () =>
    sculpt(
      grain,
      [-0.1, -0.11, -0.34],
      [0.1, 0.11, 0.24],
      [
        {
          field: (x, y, z) =>
            Math.max(
              limb(0, 0, -0.27, 0, 0, 0.2, 0.05, 0.066)(x, y, z),
              -limb(0, 0, 0.02, 0, 0, 0.3, 0.04, 0.052)(x, y, z),
            ),
          ink: (x, y, z, d) =>
            z > 0.16 ? fur(1.3, 3)(x, y, z, d) : Math.abs(z + 0.12) < 0.02 ? gold(1) : hide(1.35),
        },
      ],
    ),
  )
export const spare = () =>
  once('hunter-shaft', () =>
    sculpt(
      grain,
      [-0.03, -0.03, -0.3],
      [0.03, 0.03, 0.02],
      [
        {
          field: join(0, limb(0, 0, -0.28, 0, 0, 0, 0.011), limb(0, 0, -0.1, 0, 0, -0.02, 0.021)),
          ink: (_x, _y, z) => (z > -0.115 ? teal(z > -0.06 ? 1.5 : 1.05) : hide(1.8)),
        },
      ],
    ),
  )
// 矢筒の中の矢の先。残りが少なくなると、奥の一本まで減っていく。
export const shafts = (
  [
    [0, 0.005, 0.41],
    [0.03, 0.03, 0.39],
    [-0.032, -0.02, 0.38],
    [-0.028, 0.036, 0.36],
    [0.03, -0.03, 0.35],
  ] as const
).map(([x, y, top]) => frame(x * 1.5, y * 1.5, top, y * -1.6, x * 1.6, 0))

// 弓は握りを原点に、上下の腕木を別の部品にして、引くほど撓ませる。
export const span = 0.72
const bend = (t: number) => 0.015 - 0.17 * t * t + Math.max(0, t - 0.78) * 0.42
export const nockAt = bend(1) - 0.012
export const limbs = (up: boolean, broken = false) =>
  once('hunter-bow' + up + broken, () => {
    const s = up ? 1 : -1
    const end = broken && up ? 0.55 : 1
    return sculpt(
      grain,
      up ? [-0.2, -0.06, -0.03] : [-0.2, -0.06, -0.79],
      up ? [0.09, 0.06, 0.79] : [0.09, 0.06, 0.03],
      [
        {
          field: (x, y, z) => {
            const t = (z * s) / span
            return Math.max(
              -0.02 - t,
              t - end,
              Math.hypot((x - bend(Math.max(0, t))) * 0.9, y) - 0.026 + 0.012 * t,
            )
          },
          ink: (_x, _y, z) => {
            const t = (z * s) / span
            if (t < 0.12) return Math.floor(z * 60 + 100) % 2 ? teal(1.6) : teal(1)
            if (t < 0.15 || Math.abs(t - 0.45) < 0.018 || Math.abs(t - 0.75) < 0.018)
              return gold(1.3)
            return t > 0.77 ? bone(1.5) : tint(0x4a2418, 1.25, 2)
          },
        },
      ],
    )
  })
export const shaft = () =>
  once('hunter-arrow', () =>
    sculpt(
      grain,
      [-0.03, -0.04, -0.04],
      [0.86, 0.04, 0.04],
      [
        { field: limb(0, 0, 0, 0.77, 0, 0, 0.011), ink: hide(2) },
        { field: limb(0.75, 0, 0, 0.84, 0, 0, 0.024, 0.004), ink: bone(1.7) },
        { field: slab(0.06, 0, 0, 0.06, 0.03, 0.0104), ink: teal(1.6) },
        { field: slab(0.06, 0, 0, 0.06, 0.0104, 0.03), ink: teal(1.3) },
      ],
    ),
  )
// 骨の柄の小刀。刃は幅広く、先を反らせる。
export const knife = (broken = false) =>
  once('hunter-knife' + broken, () =>
    sculpt(
      grain,
      [-0.13, -0.06, -0.04],
      [0.38, 0.07, 0.04],
      [
        { field: limb(-0.1, 0, 0, 0.04, 0, 0, 0.0185), ink: bone(1.2) },
        { field: slab(0.05, 0, 0, 0.012, 0.036, 0.02, 0.005), ink: gold(1.3) },
        {
          field: (x, y, z) => {
            const t = (x - 0.05) / (broken ? 0.13 : 0.3)
            const c = 0.022 * Math.max(0, t) ** 2
            return Math.max(
              -t,
              t - 1,
              Math.abs(y - c) - 0.029 * (1 - Math.max(0, t) ** 3),
              Math.abs(z) - 0.012,
            )
          },
          ink: (_x, y) => tint(y > 0.008 ? 0xa2a7ad : 0x5b6068, 1.1, 5),
        },
      ],
    ),
  )
