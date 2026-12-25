import { once } from '../core/carvings.ts'
import type { Placed } from '../core/figure.ts'
import { blood, grain, tint } from '../core/ink.ts'
import { at, pointing, type Vec } from '../core/rig.ts'
import { ball, join, limb, mottle, sculpt, slab } from '../core/sculpt.ts'
import type { Dress, Volumes } from '../core/volume.ts'

// 飲み食いの品、櫂、縄。どれも握りが原点。
const brass = (v: number) => tint(0x7a5a26, v, 3)
// 口は +x。傾けると中身が口の側へ寄って見える。
export const flask = () =>
  once('flask', () =>
    sculpt(
      grain,
      [-0.12, -0.06, -0.06],
      [0.12, 0.06, 0.06],
      [
        { field: ball(-0.035, 0, 0, 0.066, 0.045, 0.045), ink: blood },
        { field: limb(0.02, 0, 0, 0.065, 0, 0, 0.021, 0.018), ink: brass(1.2) },
        { field: limb(0.07, 0, 0, 0.08, 0, 0, 0.026), ink: brass(1.5) },
      ],
    ),
  )
export const bread = () =>
  once('bread', () =>
    sculpt(
      grain,
      [-0.1, -0.08, -0.06],
      [0.13, 0.08, 0.06],
      [
        {
          field: join(
            0.02,
            ball(0, 0, 0, 0.09, 0.062, 0.045),
            ball(0.07, 0.01, 0, 0.045, 0.052, 0.038),
          ),
          ink: (x, y, z) =>
            x > 0.07
              ? tint(0xb59c70, 0.8 + mottle(x, y, z, 60, 2) * 0.5)
              : tint(0x8a5f34, 0.8 + mottle(x, y, z, 24, 4) * 0.5),
        },
      ],
    ),
  )
export const stone = () =>
  once('stone', () =>
    sculpt(
      grain,
      [-0.06, -0.06, -0.06],
      [0.06, 0.06, 0.06],
      [
        {
          field: (x, y, z) =>
            ball(0, 0, 0, 0.046, 0.04, 0.038)(x, y, z) - mottle(x, y, z, 24, 1) * 0.012,
          ink: (x, y, z) => tint(0x6a6660, 0.75 + mottle(x, y, z, 30, 2) * 0.5),
        },
      ],
    ),
  )
// 櫂。水へ入る羽根は x の先。
export const oar = () =>
  once('oar', () =>
    sculpt(
      grain,
      [-0.16, -0.1, -0.05],
      [1.95, 0.1, 0.05],
      [
        {
          field: join(
            0.02,
            limb(-0.12, 0, 0, 1.45, 0, 0, 0.022, 0.024),
            slab(1.68, 0, 0, 0.24, 0.068, 0.014, 0.012),
          ),
          ink: (x, y, z) =>
            tint(
              x > 1.42 ? 0x4b4034 : 0x5f4a35,
              0.8 + mottle(x * 0.2, y, z, 60, 3) * 0.45,
              x > 1.5 ? 3 : 1,
            ),
        },
        {
          field: limb(0.42, 0, 0, 0.56, 0, 0, 0.03),
          ink: (x) => tint(0x40251a, Math.floor(x * 48) % 2 ? 1.2 : 0.8),
        },
      ],
    ),
  )
// 1 mの弦と縄。長さは行列で伸び縮みさせる。
const string = () =>
  once('string', () =>
    sculpt(
      grain,
      [0, -grain / 2, -grain / 2],
      [1, grain / 2, grain / 2],
      [{ field: limb(0, 0, 0, 1, 0, 0, 0.0149), ink: tint(0x8c8064, 1) }],
    ),
  )
const twine = () =>
  once('twine', () =>
    sculpt(
      grain,
      [0, -grain, -grain],
      [1, grain, grain],
      [
        {
          field: limb(0, 0, 0, 1, 0, 0, 0.018),
          ink: (x) => tint(0x6a5a40, Math.floor(x * 30) % 2 ? 1.15 : 0.75),
        },
      ],
    ),
  )
export function cord(out: Volumes, from: Vec, to: Vec, dress?: Dress, thick = false) {
  const d: Vec = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const n = Math.hypot(...d)
  if (n < 1e-4) return
  const m = pointing(from, d)
  for (let i = 0; i < 3; i++) m[i]! *= n
  out.put(thick ? twine() : string(), m, dress)
}
// 両手から舟の縁を支点にして外へ出る櫂。
export function oars(out: Volumes, p: Placed, hands: readonly [Vec, Vec], dress: Dress) {
  hands.forEach((hand, i) => {
    const s = i ? 1 : -1
    const lock = at(p.root, [0.34, 0.68 * s, 0.5])
    const d: Vec = [lock[0] - hand[0], lock[1] - hand[1], lock[2] - hand[2]]
    out.put(oar(), pointing(hand, d, [0, 0, 1], p.size), dress)
  })
}
