import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import { ball, join, limb, mottle, sculpt, type Field } from '../core/sculpt.ts'

const gold = (v: number) => tint(0x7a6038, v, 4)
const dark = (v: number) => tint(0x34302f, v, 3)
const pale = (v: number) => tint(0xc2b9a2, v, 4)

// エルゼの大剣。右手の握りが原点で、切っ先が x の先。刃は y の正の側だけに付く。
export const cleaverTip = 1.07
const edge = (x: number) => {
  // 鍔の先で張り出し、中ほどで一段えぐれ、先へ向けて広がってから斜めに落ちる。
  if (x > 0.81) return 0.13 - (x - 0.81) * 0.75
  if (x > 0.52) return 0.145 - Math.abs(x - 0.56) * 0.07
  return 0.085 + Math.max(0, x - 0.2) * 0.13
}
const spine = (x: number) =>
  x < 0.24 ? 0.105 - Math.abs(x - 0.2) * 0.5 : 0.066 - Math.max(0, x - 0.3) * 0.02
const blade: Field = (x, y, z) =>
  Math.max(0.05 - x, x - cleaverTip, y - edge(x), -y - spine(x), Math.abs(z) - 0.021) * 0.8
export const cleaver = () =>
  once('elsa-cleaver', () => {
    return sculpt(
      grain,
      [-0.31, -0.16, -0.06],
      [1.11, 0.17, 0.06],
      [
        {
          field: limb(-0.25, 0, 0, 0.05, 0, 0, 0.02),
          ink: (x) => tint(0x2c221e, Math.floor((x + 1) * 42) % 2 ? 1.5 : 0.85),
        },
        { field: ball(-0.265, 0, 0, 0.03), ink: gold(1) },
        {
          field: blade,
          ink: (x, y, z) => {
            // 生成りの刃と、煤けた黒い峰を、一本の線で分ける。
            if (y > edge(x) - 0.045 - Math.max(0, x - 0.75) * 0.1) return pale(1.15)
            if (x < 0.42) {
              const curl = Math.abs(Math.sin(x * 26) * 0.032 - y + Math.sin(x * 11) * 0.012 - 0.006)
              if (curl < 0.0115 || y < -spine(x) + 0.02) return gold(1.05)
            }
            return dark(0.85 + mottle(x, y, z, 12, 4) * 0.4)
          },
        },
        {
          field: join(
            0.02,
            limb(0.045, -0.12, 0, 0.05, 0.12, 0, 0.026),
            limb(0.05, 0.12, 0, 0.015, 0.145, 0, 0.018, 0.0149),
            limb(0.05, -0.12, 0, 0.09, -0.135, 0, 0.018, 0.0149),
          ),
          ink: gold(1.2),
        },
      ],
    )
  })
