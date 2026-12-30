import type { Form } from '../bake.ts'
import { cloud, step } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { lashing, limb, rags, sag, type Joint } from './limb.ts'
import { curve, join } from './relics.ts'
import { sinew } from './sinew.ts'
import { upheave } from './upheave.ts'
import { duct, sac } from './veins.ts'
import type { P } from './village-kit.ts'

// 島の各地から来た管が、広間の壁を抜け、骨の門に吊られて心臓へ入る。
// 原点は心臓の中央の床で、+x が管の来る方。
// 墓守が心臓の囲いとの間を通れるように、柱は壁の側へ寄せる。
const stand = 17
const crown = 5.2
const way: P[] = curve(
  [
    [20.9, 0.2, 0.6],
    [19.7, 0.1, 2.9],
    [18.4, 0, 4.3],
    [stand, 0, 4.65],
    [14, 0, 4.6],
    [11, 0.05, 5.1],
    [9, 0, 6.7],
    [7, 0, 7.3],
    [4.9, 0, 6.9],
  ],
  4,
)
const main = (old: boolean, seed: number): Part => {
  const line = sag([stand, 0, crown + 0.2], [8.2, 0, 7.5], 0.25)
  return {
    lo: [4.6, -2.2, -0.5],
    hi: [21.3, 2.2, 8],
    form: wrap(
      join(
        duct({
          path: way,
          r: 0.5,
          end: 0.34,
          seed,
          pale: old ? 0.3 : 0.2,
          ...(old
            ? { rings: [2.2, 4.6, 5.6, 8.4, 12.8] }
            : { clamps: [1.7, 3.3, 4.8, 5.5, 8, 10.4, 12.8] }),
        }),
        ...[-1, 1].map((s) =>
          limb({
            path: [
              [stand + 0.2, s * 1.65, -0.6, 0.32],
              [stand + 0.1, s * 1.6, 0.8, 0.26],
              [stand, s * 1.3, 2.9, 0.2],
              [stand, s * 0.7, 4.7, 0.17],
              [stand - 0.1, s * 0.2, crown + 0.5, 0.13],
              [stand - 0.5, s * -0.35, crown + 1.1, 0.03],
            ] satisfies Joint[],
            seed: seed + s,
            raw: !old,
            bands: old ? [2.2, 4.4] : [],
            mud: 0.7,
          }),
        ),
        lashing([stand, 0, crown + 0.22], 0.3, 0.24, [0, 1, 0]),
        ...[-0.22, 0.22].map((y) =>
          sinew(
            [
              [stand + y, y, crown + 0.25],
              [stand + y, y * 2.3, 4.7],
              [stand + y, y, 4.16],
              [stand + y, -y, 4.16],
            ],
            0.05,
            seed,
          ),
        ),
        sinew(line, 0.055, seed + 2),
        rags(line, 0.7, seed, 0.9),
        (x, y, z) => knotted(x - stand, y - 1.5, z - 1.7, 0.27, 0.7, seed, !old),
        ...[-1, 1].map((s) =>
          upheave({
            x: stand + 0.2,
            y: s * 1.65,
            rx: 0.36,
            ry: 0.36,
            reach: 0.5,
            high: 0.24,
            seed: seed + s + 2,
          }),
        ),
        // 古い管の下には、澄んだ血を受ける薄い骨の水盤がある。
        ...(old
          ? [
              ((x, y, z) => {
                const u = x - stand,
                  l = Math.hypot(u, y),
                  deep = 0.72 + 0.3 * step(0.2, 0.74, l),
                  a = Math.atan2(y, u)
                put(
                  Math.max(Math.abs(z - deep) - 0.06, l - 0.78) * 0.8,
                  stuff.tint,
                  l > 0.7 ? tone.wax : tone.bone,
                  0.62 + 0.1 * Math.sin(a * 16),
                  1,
                )
                put(
                  Math.max(Math.abs(z - 0.88) - 0.04, l - 0.6),
                  stuff.tint,
                  cloud(u * 5, y * 5, 2) > 0.55 ? special.spark : special.flare,
                  0,
                  1,
                )
                put(
                  Math.max(
                    l - 0.16 - 0.16 * step(0.4, 0, z) - 0.1 * step(0.5, 0.75, z),
                    z - 0.72,
                    -z - 0.3,
                  ),
                  stuff.tint,
                  tone.bone,
                  0.5 + 0.12 * Math.sin(a * 8),
                  1,
                )
              }) satisfies Form,
            ]
          : []),
      ),
    ),
    growth: { moss: 0 },
    slack: 0.14,
    solids: [
      ...[-1, 1].map((s) => ({
        x: stand + 0.1,
        y: s * 1.6,
        w: 0.6,
        d: 0.6,
        z0: 0,
        z1: 3,
        look: false,
        stuff: 'flesh' as const,
      })),
      ...(old
        ? [{ x: stand, y: 0, w: 1.3, d: 1.3, z0: 0, z1: 1, look: false, stuff: 'flesh' as const }]
        : []),
    ],
    glows: [
      // 管の途中の袋の光。
      { x: 13.8, y: 1.2, z: 2.8, kind: 'blood', power: 1.1, reach: 9, flame: 0 },
      ...(old
        ? [{ x: stand, y: 0, z: 1.5, kind: 'blood' as const, power: 1, reach: 6, flame: 0 }]
        : []),
    ],
  }
}
export const heartMainOld = main(true, 4)
export const heartMainNew = main(false, 9)
// 管の途中の袋。血が通るたびにふくらむ。原点は袋の下端。
export const heartSac = (clear: boolean): Part => ({
  lo: [-0.8, -0.8, -0.1],
  hi: [0.8, 0.8, 1.7],
  form: wrap((x, y, z) => sac(x, y, z - 0.68, 0.56, clear, clear ? 2 : 5)),
  growth: { moss: 0 },
  slack: 0.1,
})
