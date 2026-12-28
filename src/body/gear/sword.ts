import { crest } from '../../art/crest.ts'
import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import type { Vec } from '../core/rig.ts'
import { ball, carved, limb, mottle, sculpt, type Field } from '../core/sculpt.ts'

const red = (v: number, gloss = 0) => tint(0x5e161c, v, gloss)
const clamp = (v: number) => Math.max(0, Math.min(1, v))

const steel = (v: number) => tint(0x83888f, v, 5)
const blade =
  (half: number, thick: number, broken: boolean): Field =>
  (x, y, z) => {
    const t = clamp((x - 0.08) / 0.84)
    const w = half * (1 - t * 0.28) * Math.min(1, (0.94 - x) / 0.14)
    return (
      Math.max(0.08 - x, x - (broken ? 0.46 + y * 3 : 0.94), Math.abs(y) - w, Math.abs(z) - thick) *
      0.8
    )
  }
// 片手で振れる幅広の剣。握りが原点、切っ先がxの先。
// 鞘に納めている間は柄だけを描く。刃は鞘より太く、はみ出して見えるため。
export const sword = (bare = true, broken = false) =>
  once('sword' + bare + broken, () => {
    return sculpt(
      grain,
      [-0.2, -0.2, -0.06],
      [0.98, 0.2, 0.06],
      [
        {
          field: limb(-0.12, 0, 0, 0.07, 0, 0, 0.018),
          ink: (x) => tint(0x4d1a1c, Math.floor(x * 45) % 2 ? 1.2 : 0.7),
        },
        { field: ball(-0.145, 0, 0, 0.032), ink: tint(0x7a5c2a, 1.2, 5) },
        ...(bare
          ? [
              { field: blade(0.034, 0.016, broken), ink: steel(1) },
              { field: blade(0.012, 0.022, broken), ink: steel(0.6) },
            ]
          : []),
        { field: limb(0.075, -0.13, 0, 0.075, 0.13, 0, 0.02), ink: tint(0x7a5c2a, 1.1, 5) },
      ],
    )
  })
const oval = (y: number, z: number) => Math.hypot(y / 0.235, z / 0.37)
const dome: Field = (x, y, z) => {
  const q = oval(y, z)
  return Math.max((q - 1) * 0.235, Math.abs(x - 0.075 + q * q * 0.075) - 0.024) * 0.9
}
// 縦に長い楕円の盾。白地に赤い国の印、鋼の縁と中央の鋲。
export const shield = (broken = false) =>
  once('shield' + broken, () => {
    return sculpt(
      grain,
      [-0.08, -0.27, -0.4],
      [0.17, 0.27, 0.4],
      [
        {
          field: broken ? carved(dome, limb(0, 0.05, 0.44, 0, 0.27, 0.04, 0.15)) : dome,
          ink: (x, y, z) => {
            if (x < 0.055 - oval(y, z) ** 2 * 0.075) return tint(0x3a281c, 0.9)
            if (oval(y, z) > 0.86) return tint(0x5a5f68, 1.05, 3)
            if (crest(y, z - 0.07, 0.115, 0.2) < 0) return red(1.35)
            return tint(0x85878a, 0.9 + mottle(x, y, z, 11, 3) * 0.22)
          },
        },
        { field: ball(0.09, 0, 0.05, 0.035, 0.045, 0.045), ink: tint(0x7a5c2a, 1.1, 5) },
        { field: limb(-0.03, 0, -0.08, -0.03, 0, 0.08, 0.014), ink: tint(0x3d2c20, 1) },
      ],
    )
  })

// 鞘は左の腰に斜めに下げる。hips は腰の部品からの位置。
export const scabbardAt = { at: [0.09, -0.2, 0.06] as Vec, blade: [-0.56, -0.16, -0.81] as Vec }
export const scabbard = () =>
  once('scabbard', () =>
    sculpt(
      grain,
      [0.02, -0.07, -0.05],
      [1.02, 0.07, 0.05],
      [
        {
          field: (x, y, z) => limb(0.08, 0, 0, 0.96, 0, 0, 0.041, 0.026)(x, y, z * 1.5),
          ink: (x) =>
            x < 0.14 || x > 0.9
              ? tint(0x7a5c2a, 1.05, 5)
              : Math.abs(x - 0.32) < 0.018
                ? tint(0x7a5c2a, 0.9, 5)
                : tint(0x4d1a1c, 1),
        },
      ],
    ),
  )
