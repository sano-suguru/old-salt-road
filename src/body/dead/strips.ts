import { once } from '../core/carvings.ts'
import type { Bobs, Piece, Placed } from '../core/figure.ts'
import { at, scaleOf, square, sub, type Frame, type Vec } from '../core/rig.ts'
import { mottle, sculpt, type Ink } from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import type { Volume } from '../core/volume.ts'
import { grain, tint } from './rot.ts'

// 体から垂れて遅れて揺れる布、髪、紐。
export type Strip = {
  model: () => Volume
  on: 'hips' | 'torso' | 'head'
  from: Vec
  to: Vec
  pull: number
  most: number
}
// 幅のある一枚の布を、先へ細く裂く。裾は引きずった泥で暗い。
function carve(
  key: string,
  ink: Ink | number,
  wide: number,
  long: number,
  seed: number,
  mud: boolean,
) {
  return once(`strip/${key}`, () =>
    sculpt(
      grain,
      [-0.06, -wide - 0.03, -long - 0.04],
      [0.06, wide + 0.03, 0.05],
      [
        {
          field: (x, y, z) => {
            const t = -z / long
            return Math.max(
              -t - 0.12,
              t - 0.62 - mottle(y, 0, 0, 34, seed) * 0.45,
              Math.abs(x + Math.sin(y * 40 + seed) * 0.012) - 0.0135,
              Math.abs(y) - wide * (1 - t * 0.25),
            )
          },
          ink: (x, y, z, d) =>
            mud && z < -long * 0.72 + mottle(y, 0, 0, 20, seed) * 0.12
              ? tint(0x2e221c, 1)
              : typeof ink === 'number'
                ? ink
                : ink(x, y, z, d),
        },
      ],
    ),
  )
}
export type Cloth = {
  on?: Strip['on']
  from: Vec
  to: Vec
  wide: number
  ink: Ink | number
  pull?: number
  most?: number
  mud?: boolean
}
export function strip(key: string, seed: number, c: Cloth): Strip {
  const { on = 'hips', from, to, wide, ink, pull = 60, most = 1.3, mud = on === 'hips' } = c
  const long = Math.hypot(...sub(to, from))
  return {
    model: () => carve(key, ink, wide, long, seed + from[1] * 100, mud),
    on,
    from,
    to,
    pull,
    most,
  }
}
// 布は真下へ垂れようとし、体の傾きには遅れて付いていく。
export const hung =
  (strips: readonly Strip[]) =>
  (p: Placed, bobs: Bobs, dt: number): Piece[] =>
    strips.map((h, i) => {
      const m = p[h.on]
      const size = scaleOf(p.root)
      const lean = Math.max(0, Math.min(1, m[8]! / size))
      const down: Frame = [...m.slice(0, 6), 0, 0, size]
      const seated = square(
        [...m.slice(0, 9).map((v, j) => v + (down[j]! - v) * lean * 0.85), ...at(m, h.from)],
        size,
      )
      const tip = sub(h.to, h.from)
      return [h.model(), trail(bobs, `h${i}`, seated, [0, 0, 0], tip, dt, h.pull, 5, h.most)]
    })
