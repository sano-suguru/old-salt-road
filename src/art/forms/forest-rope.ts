import type { Form } from '../bake.ts'
import { chance, cloud } from '../grain.ts'
import { wrap, type Part, type Solid } from '../part.ts'
import { egg, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { braid, mane } from './hair-ties.ts'
import { lashing, limb, rags, sag, type Joint } from './limb.ts'
import { cords, join } from './relics.ts'
import { upheave } from './upheave.ts'
import type { P } from './village-kit.ts'

// 髪を綱に撚る仕事場。西の骨の柱に束を掛けて櫛で梳き、三本を一本へ撚りながら東の柱へ渡す。
// 綱は人の頭より高く張る。原点は西の柱の間で、+x が東。
export const ropeLong = 11.4
const flesh = { look: false, stuff: 'flesh' } as const
const post = (x: number, y: number, z1 = 2.6): Solid => ({
  x,
  y,
  w: 0.7,
  d: 0.7,
  z0: 0,
  z1,
  ...flesh,
})
const side = (s: number, seed: number): Form =>
  limb({
    path: [
      [0.3, s * 2.4, -0.7, 0.36],
      [0.12, s * 2.3, 0.7, 0.28],
      [-0.25, s * 2.1, 2.6, 0.2],
      [-0.2, s * 1.8, 4.3, 0.17],
      [0.35, s * 1.35, 5.5, 0.1],
      [1, s * 0.95, 6, 0.03],
    ],
    seed,
    bands: [3.1],
    mud: 1,
  })
const beam = (z: number, wide: number, r: number, seed: number, x = -0.22): Form =>
  limb({
    path: [
      [x, -wide, z - 0.1, r],
      [x, 0, z + 0.08, r * 0.8],
      [x, wide, z - 0.06, r],
    ],
    seed,
    mud: 0,
  })
const locks = [-1.25, -0.05, 1.2] as const
export const ropeRack: Part = {
  lo: [-1.3, -3.4, -0.6],
  hi: [2, 3.4, 6.2],
  form: wrap(
    join(
      side(-1, 4),
      side(1, 7),
      beam(4.35, 2.3, 0.15, 5),
      beam(1.55, 2.5, 0.12, 9, 0.1),
      ...[-1, 1].flatMap((s) => [
        lashing([-0.22, s * 1.85, 4.3], 0.22, 0.17),
        lashing([0.02, s * 2.24, 1.5], 0.29, 0.17),
      ]),
      ...locks.map((y, i) =>
        mane({
          x: -0.22,
          y,
          z0: 0.35 + 0.35 * i,
          z1: 4.35,
          r: 0.36,
          seed: i + 3,
          tie: 3.3,
          count: 13,
        }),
      ),
      ...locks.map((y) => lashing([-0.22, y, 4.36], 0.2, 0.2, [0, 1, 0])),
      // 横木に植えた骨の櫛。二本は折れている。
      (x, y, z) => {
        if (Math.abs(y) > 2.2 || z < 1.2 || z > 2.8 || Math.abs(x) > 1) return
        const i = Math.round(y / 0.17)
        if (Math.abs(i) > 11) return
        const long = chance(i, 1, 6) < 0.16 ? 0.25 : 0.78 + 0.12 * chance(i, 2, 6)
        put(
          rod(x, y, z, [0.12, i * 0.17, 1.6], [0.3, i * 0.17, 1.6 + long], 0.034, 0.014),
          stuff.tint,
          tone.bone,
          0.62 + 0.2 * chance(i, 3, 6),
          1,
        )
      },
      // 梳き落とした髪の山。
      (x, y, z) => {
        const u = x - 0.5,
          v = y - 0.3,
          lump = 0.3 * cloud(x * 2.4, y * 2.4, 3)
        put((egg(u, v, z, 0.85, 1.5, 0.32) - lump * 0.4) * 0.7, stuff.hair, x * 2 + y, z * 3, 0.3)
      },
      (x, y, z) => knotted(x - 0.06, y - 2.27, z - 2, 0.28, 0.6, 5, true),
      (x, y, z) => knotted(x - 0.06, y + 2.27, z - 1.9, 0.28, 0.45, 8),
      upheave({ x: 0.22, y: -2.38, rx: 0.4, ry: 0.4, reach: 0.65, high: 0.3, seed: 3 }),
      upheave({ x: 0.22, y: 2.38, rx: 0.4, ry: 0.4, reach: 0.65, high: 0.3, seed: 6 }),
    ),
  ),
  // 落ちた髪には苔を付けない。
  growth: { moss: 0.35, seed: 6, shelter: (x, y, z) => Math.abs(y) < 1.95 && z < 4.6 },
  slack: 0.14,
  solids: [
    post(0.1, -2.3),
    post(0.1, 2.3),
    { x: 0.05, y: 0, w: 1, d: 4, z0: 0, z1: 1.8, ...flesh },
  ],
}
// 綱の端を受ける東の柱。撚り上がった綱の輪が掛けてある。原点は綱の着く真下。
export const ropeFoot: Part = {
  lo: [-1.2, -2.2, -0.6],
  hi: [1.3, 2.2, 4],
  form: wrap(
    join(
      ...[-1, 1].map((s) =>
        limb({
          path: [
            [0.35, s * 1.55, -0.7, 0.32],
            [0.2, s * 1.45, 0.6, 0.25],
            [0, s * 1.25, 2.2, 0.18],
            [0.05, s * 1.1, 3, 0.15],
            [0.5, s * 0.95, 3.7, 0.04],
          ] satisfies Joint[],
          seed: 5 + s,
          mud: 0.9,
        }),
      ),
      beam(2.72, 1.6, 0.13, 3, 0),
      ...[-1, 1].map((s) => lashing([0, s * 1.18, 2.7], 0.22, 0.17)),
      // 仕上がった綱の束。
      ...[-0.72, 0.72].map((y, i): Form =>
        cords(
          Array.from({ length: 5 }, (_, k) => {
            const a = 0.24 + 0.05 * k,
              low = 1.15 + 0.12 * chance(k, i, 4)
            return {
              path: Array.from({ length: 13 }, (_unused, n): P => {
                const t = (n / 12) * Math.PI * 2
                return [
                  0.05 * (k - 2) + a * 0.35 * Math.sin(t),
                  y + a * 0.62 * Math.sin(t) + 0.03 * k,
                  2.86 - low * (0.5 - 0.5 * Math.cos(t)),
                ]
              }),
              r: 0.055,
              stuff: stuff.hair,
              s: 0.25 + 0.1 * k,
            }
          }),
          0.02,
        ),
      ),
      (x, y, z) => knotted(x - 0.12, y - 1.36, z - 1.35, 0.25, 0.55, 3, false),
      upheave({ x: 0.3, y: -1.52, rx: 0.36, ry: 0.36, reach: 0.55, high: 0.26, seed: 5 }),
      upheave({ x: 0.3, y: 1.52, rx: 0.36, ry: 0.36, reach: 0.55, high: 0.26, seed: 8 }),
    ),
  ),
  growth: { moss: 0.35, seed: 3 },
  slack: 0.12,
  solids: [post(0.2, -1.42), post(0.2, 1.42)],
}
// 渡した綱。pull が 1 で張り、撚りが進む。三本の束は、溝を付けた骨の駒で一本に合わさる。
export const ropeSpan = (pull: number): Part => {
  const meet: P = [4.5, 0, 2.95 - 0.34 * (1 - pull)],
    end: P = [ropeLong, 0, 2.92],
    line = sag(meet, end, 0.3 - 0.24 * pull, 6)
  return {
    lo: [-0.5, -1.6, 1.6],
    hi: [ropeLong + 0.3, 1.6, 3.8],
    form: wrap(
      join(
        cords(
          locks.map((y, i) => ({
            path: sag(
              [-0.15, y, 3.3],
              [meet[0] - 0.1, 0.09 * (i - 1), meet[2]],
              0.32 - 0.2 * pull,
              7,
            ),
            r: 0.15,
            end: 0.075,
            stuff: stuff.hair,
            s: 0.2 + 0.25 * i,
          })),
          0.02,
        ),
        (x, y, z) => {
          const u = x - meet[0],
            v = z - meet[2],
            a = Math.atan2(v, y)
          put(
            (Math.hypot(u * 0.62, y, v) - 0.2 + 0.05 * Math.max(0, Math.cos(a * 3 + 0.4 + pull))) *
              0.85,
            stuff.tint,
            tone.bone,
            0.6 + 0.12 * Math.sin(u * 14),
            1,
          )
        },
        braid(line, 0.13, 1 + pull * 2.2, 1.4),
        rags(line.slice(1), 0.9, 4, 0.75),
      ),
    ),
    growth: { moss: 0, shelter: () => true },
    slack: 0.15,
  }
}
// 綱の端に吊って撚りを締める石。印の代わりに、使った者の手形が削ってある。吊り元は z=2.9。
export const ropeStone: Part = {
  lo: [-0.6, -0.6, 0.2],
  hi: [0.6, 0.6, 3.1],
  form: wrap(
    join(
      braid(
        [
          [0, 0, 2.95],
          [0, 0, 1.5],
        ],
        0.12,
        2,
      ),
      lashing([0, 0, 2.86], 0.16, 0.13, [0, 1, 0]),
      (x, y, z) => {
        const h = z - 1
        put(
          (Math.hypot(x, y * 1.25, h * 0.8) - 0.42 + 0.14 * (cloud(x * 2, y * 2, h * 2) - 0.5)) *
            0.85,
          stuff.crag,
          1,
          0.55,
        )
      },
      lashing([0, 0, 1], 0.39, 0.07),
      lashing([0, 0, 1], 0.4, 0.07, [1, 0, 0]),
      (x, y, z) => knotted(x, y, z - 1.62, 0.15, 0.45, 6, true),
    ),
  ),
  growth: { moss: 0.3 },
}
