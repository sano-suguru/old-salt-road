import { once } from '../core/carvings.ts'
import { grain, tint } from '../core/ink.ts'
import { join, limb, mottle, sculpt, slab, within, type Field, type Ink } from '../core/sculpt.ts'

// 弩。引き金の握りが原点、x が先。弦は引いた深さに合わせて別に渡す。
const wood: Ink = (x, y, z) => tint(0x4a3022, 0.9 + mottle(x * 0.25, y, z, 60, 3) * 0.4, 1)
const iron = (v: number) => tint(0x565a61, v, 4)
const brass = (v: number) => tint(0x7a5c2a, v, 3)
// 弓の先の位置。弦を掛ける。
export const prod = { x: 0.4, tip: [0.27, 0.36] } as const
const bend = (t: number) => prod.x - (prod.x - prod.tip[0]) * t * t
export const crossbow = (broken = false) =>
  once('crossbow' + broken, () => {
    const arc: Field = (x, y, z) => {
      const t = Math.abs(y) / prod.tip[1]
      const cut = broken && y > 0 ? 0.45 : 1
      return Math.max(
        t - cut,
        Math.hypot((x - bend(Math.min(1, t))) * 0.85, z - 0.01) - 0.028 + 0.012 * t,
      )
    }
    return sculpt(
      grain,
      [-0.36, -0.4, -0.18],
      [0.56, 0.4, 0.1],
      [
        // 台尻は肩に当たる所を高く残し、頬の下をえぐる。
        {
          field: join(
            0.02,
            slab(0.1, 0, 0, 0.34, 0.025, 0.03, 0.012),
            limb(-0.2, 0, -0.005, -0.31, 0, -0.045, 0.028, 0.03),
            slab(-0.32, 0, -0.045, 0.022, 0.024, 0.062, 0.012),
          ),
          ink: wood,
        },
        // 矢を載せる溝の両脇は骨で張る。
        {
          field: within(slab(0.17, 0, 0.034, 0.25, 0.019, 0.0125), (_x, y) => 0.007 - Math.abs(y)),
          ink: tint(0x9c9076, 1),
        },
        { field: slab(-0.02, 0, 0.032, 0.026, 0.022, 0.02, 0.006), ink: iron(1.2) },
        { field: arc, ink: (_x, y) => (Math.abs(y) > 0.33 ? brass(1.2) : iron(1.35)) },
        {
          field: slab(prod.x, 0, 0.005, 0.03, 0.045, 0.036, 0.01),
          ink: (x, y, z) => tint(0x7d7361, Math.sin((y + z) * 170 + x * 60) > 0 ? 1.05 : 0.65),
        },
        // 足を掛けて弦を引くための輪。
        {
          field: (x, y, z) =>
            Math.hypot(Math.hypot((x - prod.x - 0.07) * 0.9, y) - 0.05, z) - 0.0135,
          ink: iron(1),
        },
        { field: limb(0.0, 0, -0.03, 0.05, 0, -0.1, 0.0149), ink: iron(1) },
        { field: limb(-0.05, 0, -0.035, -0.12, 0, -0.1, 0.0149), ink: iron(0.85) },
      ],
    )
  })
