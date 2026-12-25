import { once } from '../core/carvings.ts'
import type { Bobs } from '../core/figure.ts'
import { grain, tint } from '../core/ink.ts'
import { chain, frame, type Frame, type Vec } from '../core/rig.ts'
import { limb, mottle, sculpt, slab, within, type Field } from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'

const red = (v: number) => tint(0x501219, v, 1)
const iron = (v: number) => tint(0x565a61, v, 3)
const gold = (v: number) => tint(0x67502b, v, 2)

// 斧の柄に結んだ赤い布。体の向きに合わせて垂らし、斧の動きに遅れて流す。
const ribbon = (n: number) =>
  once('headsman-ribbon' + n, () => {
    const end = n ? -0.3 : -0.42
    return sculpt(
      grain,
      [-0.05, -0.06, end - 0.03],
      [0.05, 0.06, 0.04],
      [
        {
          field: (x, y, z) =>
            Math.max(
              Math.abs(x - Math.sin(z * 14 + n) * 0.012) - 0.0125,
              Math.abs(y) - 0.017 - Math.max(0, -z) * 0.05,
              z - 0.02,
              end + Math.abs(y) * 1.6 - z,
            ),
          ink: (_x, y) => red(y > 0.008 ? 0.85 : 1.6),
        },
      ],
    )
  })
export function ribbons(root: Frame, knot: Vec, bobs: Bobs, dt: number) {
  return [0, 1].map((n) => {
    const hung = [...chain(root, frame(0, 0, 0, n ? 0.9 : -0.3)).slice(0, 9), ...knot]
    const m = trail(bobs, 'ribbon' + n, hung, [0, 0, 0], [0, 0, -0.35], dt, n ? 110 : 70, 5, 2.6)
    return [ribbon(n), m] as const
  })
}

// 両手で振る斧。右手の握りが原点で、刃先は y の向き。
export const greataxe = (broken = false) =>
  once('headsman-axe' + broken, () => {
    const eye = 0.74,
      deep = 0.35
    // 上の角は短く、下の角は柄に沿って長く垂れる。
    const bit: Field = (x, y, z) => {
      const t = Math.max(0, y / deep)
      return (
        Math.max(
          -y,
          Math.hypot(x - eye + 0.04, y - 0.02) - 0.335,
          x - eye - 0.05 - 0.17 * t * t,
          eye - 0.055 - 0.31 * t ** 1.3 - x,
          Math.abs(z) - 0.022 + 0.012 * t,
        ) * 0.85
      )
    }
    const rim = (x: number, y: number) => Math.hypot(x - eye + 0.04, y - 0.02) > 0.3
    return sculpt(
      grain,
      [-0.57, -0.18, -0.05],
      [1.04, 0.36, 0.05],
      [
        {
          field: limb(-0.5, 0, 0, 0.81, 0, 0, 0.0195),
          ink: (x) =>
            x > -0.42 && x < 0.1
              ? tint(0x40251a, Math.floor(x * 30) % 2 ? 1.35 : 0.85)
              : tint(0x4a3a2c, 1.1),
        },
        { field: limb(-0.52, 0, 0, -0.47, 0, 0, 0.026), ink: iron(1.1) },
        {
          // 壊れた斧は、刃が根元の近くで斜めに折れている。
          field: broken
            ? within(bit, (x, y) => y - 0.09 - (x - 0.74) * 0.5 - Math.sin(x * 60) * 0.014)
            : bit,
          ink: (x, y, z) =>
            rim(x, y)
              ? tint(0x969ba3, 1.15, 6)
              : // 刃に沿って彫った金の線。
                Math.abs(Math.hypot(x - eye + 0.04, y - 0.02) - 0.25) < 0.0115
                ? gold(1.2)
                : mottle(x, y, z, 12, 7) > 0.72
                  ? tint(0x4d2a24, 1, 2)
                  : iron(y < 0.05 ? 0.7 : 0.95),
        },
        { field: slab(eye, 0, 0, 0.055, 0.036, 0.036, 0.012), ink: gold(1.1) },
        { field: limb(eye, -0.03, 0, eye - 0.02, -0.15, 0, 0.032, 0.006), ink: iron(0.95) },
      ],
    )
  })
