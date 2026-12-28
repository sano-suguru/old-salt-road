import type { Form } from '../bake.ts'
import { chance, cloud } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { dye, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { curve, join } from './relics.ts'
import { sinew } from './sinew.ts'
import { upheave } from './upheave.ts'
import { coil, sac, vessel } from './veins.ts'

// 塔から家々へ血を送る管。曲がった骨を柱にし、腱の綱で管を吊る。
type P = readonly [number, number, number]
// 柱と柱の間の長さと、管を吊る高さ。
export const spanLong = 8
const high = 5.1
const sag = (x: number, low: number) => low * 4 * (x / spanLong) * (1 - x / spanLong)
const line = (z: number, low: number, n: number): P[] =>
  Array.from({ length: n + 1 }, (_, i): P => {
    const x = (i / n) * spanLong
    return [x, 0.05 * Math.sin(x * 1.3), z - sag(x, low)]
  })
// 綱から下がる祈りの布。
const strips =
  (at: (x: number) => number, n: number, seed: number): Form =>
  (x, y, z) => {
    const k = Math.round(((x - 0.6) / (spanLong - 1.2)) * n)
    for (const i of [k - 1, k, k + 1]) {
      if (i < 0 || i > n || chance(i, 1, seed) < 0.42) continue
      const x0 = 0.6 + (i / n) * (spanLong - 1.2) + 0.2 * (chance(i, 2, seed) - 0.5),
        h = at(x0) - z,
        long = 0.6 + 0.9 * chance(i, 3, seed),
        u = x - x0 - 0.04 * Math.sin(h * 5 + i)
      if (h < -0.6 || h > long + 0.6) continue
      dye(
        Math.max(
          Math.abs(u) - 0.1 + 0.03 * h * chance(Math.floor(h / 0.08), i, 4),
          Math.abs(y - 0.05 * Math.sin(h * 6 + i * 2)) - 0.026,
          h - long,
          -h - 0.03,
        ) * 0.8,
        chance(i, 5, seed) < 0.22 ? tone.russet : tone.linen,
        0.5 + 0.3 * chance(i, 6, seed) - 0.16 * h,
        0.24,
      )
    }
  }
const span = (seed: number): Part => ({
  lo: [-0.2, -0.35, high - 1.9],
  hi: [spanLong + 0.2, 0.35, high + 0.4],
  form: wrap(
    join(
      sinew(line(high + 0.2, 0.34, 14), 0.045, seed),
      vessel({
        path: line(high - 0.12, 0.62, 18),
        r: 0.085,
        seed,
        tie: seed % 2 ? 'nail' : 'band',
      }),
      // 管を綱へ吊る輪。
      (x, y, z) => {
        const i = Math.round(x / 0.8),
          x0 = i * 0.8
        if (i < 1 || x0 > spanLong - 0.4 || z < high - 1.2) return
        put(
          rod(
            x,
            y,
            z,
            [x0, 0.05 * Math.sin(x0 * 1.3), high + 0.2 - sag(x0, 0.34)],
            [x0 + 0.05, 0.05 * Math.sin(x0 * 1.3), high - 0.2 - sag(x0, 0.62)],
            0.022,
          ),
          stuff.tint,
          tone.bone,
          0.42,
          1,
        )
      },
      strips((x) => high + 0.2 - sag(x, 0.34), 13, seed),
    ),
  ),
  slack: 0.08,
})
export const pipeSpanA = span(3)
export const pipeSpanB = span(8)
// 血が来なくなって久しい線。管は干からびて途中で切れ、綱だけが向こうの柱へ届く。
const withered = (path: readonly P[], seed: number): Form => {
  const [x0 = 0, x1 = 0] = [path[0]?.[0], path.at(-1)?.[0]]
  return (x, y, z) => {
    if (x < x0 - 0.5 || x > x1 + 0.6 || Math.abs(y) > 0.7) return
    let best = 1e9,
      at = 0
    for (let i = 1; i < path.length; i++) {
      const d = rod(x, y, z, path[i - 1]!, path[i]!, 0, 0)
      if (d < best) {
        best = d
        at = i
      }
    }
    // しぼんだ壁に縦のしわが寄る。
    const fold = Math.sin(at * 2.1 + seed) * 0.012 + 0.014 * Math.sin(Math.atan2(y, z) * 5 + at)
    dye(best - 0.055 - fold, tone.earth, 0.34 + 0.3 * cloud(x * 2, z * 2, seed), 0.3)
  }
}
export const pipeSpanDry: Part = {
  lo: [-0.2, -0.4, 0.4],
  hi: [spanLong + 0.2, 0.4, high + 0.4],
  form: wrap(
    join(
      sinew(line(high + 0.2, 0.75, 14), 0.04, 5),
      withered(
        [
          [0, 0, high - 0.12],
          [0.9, 0.03, high - 0.42],
          [1.8, -0.02, high - 0.6],
          [2.5, 0.04, high - 0.86],
          [2.86, 0.02, high - 1.6],
          [2.94, -0.05, high - 2.7],
          [3.06, 0.02, high - 3.5],
        ],
        3,
      ),
      withered(
        [
          [6.5, 0, high - 1.7],
          [6.7, 0.04, high - 0.9],
          [7.2, 0, high - 0.36],
          [spanLong, 0, high - 0.12],
        ],
        6,
      ),
      strips((x) => high + 0.2 - sag(x, 0.75), 11, 12),
    ),
  ),
  slack: 0.08,
}
// 地面から立ち、先で内へ曲がる骨。
const wide = (t: number) => 0.21 - 0.15 * t ** 1.4
const bone = (seed: number): Form => {
  const path = curve(
    [
      [0.18, 0, -0.7],
      [0.1, 0, 0.8],
      [-0.1, 0.02, 2.6],
      [-0.12, 0, 4.2],
      [0.02, 0, 5.2],
      [0.3, 0, 5.85],
      [0.75, 0, 6.05],
    ],
    3,
  )
  return (x, y, z) => {
    let best = 1e9,
      at = 0
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!,
        b = path[i]!
      const d = rod(x, y, z, a, b, wide((i - 1) / path.length), wide(i / path.length))
      if (d < best) {
        best = d
        at = i / path.length
      }
    }
    if (best > 0.6) return
    const ring = Math.abs(z - 1.7) < 0.11 || Math.abs(z - 4.7) < 0.13
    put(
      best - (ring ? 0.035 : 0) - 0.02 * Math.sin(z * 2.6 + seed),
      stuff.tint,
      ring ? tone.wax : tone.bone,
      ring
        ? 0.36
        : 0.62 + 0.28 * (cloud(z, x * 3, seed) - 0.5) - 0.3 * Math.max(0, 0.5 - z) - at * 0.1,
      1,
    )
  }
}
const post = (end: boolean): Part => ({
  lo: [-1.15, -1.15, -0.5],
  hi: [1.15, 1.15, 6.4],
  form: wrap(
    join(
      bone(end ? 7 : 4),
      upheave({
        x: 0.12,
        rx: 0.24,
        ry: 0.24,
        reach: 0.5,
        high: 0.24,
        seed: end ? 5 : 2,
        paved: true,
      }),
      // 綱を掛けた結び目と、鉤。
      sinew(
        [
          [0, 0, high + 0.2],
          [0.3, 0, 5.8],
          [0.02, 0.24, high + 0.1],
          [-0.22, 0, high + 0.32],
          [0, -0.24, high],
          [0.24, 0, high + 0.2],
        ],
        0.05,
        4,
      ),
      (x, y, z) => {
        knotted(x + 0.02, y, z - 1.35, 0.22, 0.6, end ? 6 : 3, !end)
      },
      ...(end
        ? [
            // 管は柱に巻いて下り、袋になる。
            vessel({
              path: [...coil(0.27, 2.7, high - 0.1, 1.6, 0.9)].toReversed(),
              r: 0.075,
              end: 0.05,
              seed: 5,
              tie: 'nail',
            }),
            ((x, y, z) => sac(x + 0.1, y - 0.42, z - 2.3, 0.22, false, 4)) satisfies Form,
          ]
        : [
            vessel({
              path: [
                [-0.5, 0, high - 0.14],
                [0, 0.24, high - 0.1],
                [0.5, 0, high - 0.14],
              ],
              r: 0.1,
              seed: 2,
            }),
          ]),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.1 },
  solids: [{ x: 0.05, y: 0, w: 0.44, d: 0.44, z0: 0, z1: 5, look: false, stuff: 'flesh' }],
  ...(end && {
    glows: [{ x: -0.1, y: 0.5, z: 2.3, kind: 'blood', power: 1.25, reach: 8.5, flame: 0 } as const],
  }),
})
export const pipePost = post(false)
export const pipeEnd = post(true)
