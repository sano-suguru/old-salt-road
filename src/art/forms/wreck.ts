import type { Form } from '../bake.ts'
import { chance, cloud, fract, grain } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { hull, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { limb, rags } from './limb.ts'
import { bars, curve, join } from './relics.ts'
import { sinew } from './sinew.ts'
import { near, type P } from './village-kit.ts'

// 施設が崩れた時に飛び散り、そのまま残る破片。原点は破片の下の地面。
const { plank, timber } = stuff
const bit = (r: number, tall: number, form: Form): Part => ({
  lo: [-r, -r, -0.25],
  hi: [r, r, tall],
  form: wrap(form),
  growth: { moss: 0, shelter: () => true },
  slack: 0.1,
})
// 縄が切れて端から裂けた床板。
export const wreckFloor = bit(
  1.3,
  0.8,
  join(
    bars([
      { a: [-0.95, -0.42, 0.03], b: [0.5, -0.3, 0.09], w: 0.12, h: 0.03, stuff: plank },
      { a: [-0.72, -0.13, 0.05], b: [0.92, -0.02, 0.22], w: 0.12, h: 0.03, stuff: plank },
      { a: [-0.5, 0.2, 0.04], b: [0.3, 0.18, 0.13], w: 0.11, h: 0.03, stuff: plank },
      { a: [0.42, 0.62, 0.02], b: [1.02, 0.36, 0.05], w: 0.1, h: 0.03, stuff: plank },
      // 板を渡していた桁。折れて片端が立つ。
      { a: [-0.52, -0.66, 0.06], b: [-0.3, 0.5, 0.2], w: 0.07, h: 0.07, stuff: timber },
      { a: [0.42, -0.74, 0.02], b: [0.3, 0.3, 0.5], w: 0.07, h: 0.07, stuff: timber },
    ]),
  ),
)
// 横木が綱でつながったまま外れた手すり。
const loose = curve(
  [
    [-0.98, 0.3, 0.1],
    [-0.5, 0.62, 0.03],
    [0.1, 0.4, 0.03],
    [0.55, 0.72, 0.03],
  ],
  3,
)
export const wreckRail = bit(
  1.4,
  0.9,
  join(
    bars([
      { a: [-1.15, -0.2, 0.08], b: [0.35, 0.1, 0.34], w: 0.055, h: 0.055, stuff: timber },
      { a: [0.42, 0.02, 0.12], b: [1.15, -0.36, 0.04], w: 0.055, h: 0.055, stuff: timber },
      { a: [-0.98, 0.42, 0.04], b: [-0.8, -0.62, 0.12], w: 0.06, h: 0.06, stuff: timber },
      { a: [0.3, -0.42, 0.02], b: [0.22, 0.34, 0.74], w: 0.06, h: 0.06, stuff: timber },
    ]),
    sinew(loose, 0.035, 4),
    rags(loose, 0.4, 6, 0.22),
  ),
)
// 濡れ皮を張った盾板。真ん中で裂け、片側がめくれて立つ。
export const wreckShield = bit(1.3, 1, (x, y, z) => {
  for (const s of [-1, 1]) {
    // 割れ目を境に、二枚を違う傾きで置く。
    const u = x - s * 0.52,
      up = s > 0 ? 0.3 + 0.52 * u : 0.07 - 0.03 * u,
      split = 0.5 - 0.16 * (grain(y * 5, s, 3) - 0.5) - Math.abs(u),
      row = fract((y + 2) / 0.23),
      id = Math.floor((y + 2) / 0.23),
      high = 0.74 - 0.18 * chance(id, s + 3, 5),
      board = Math.max(Math.abs(z - up) - 0.035, -split, Math.abs(y + 0.1 * s) - high)
    put(
      Math.max(board, 0.04 - Math.abs(row - 0.5) * 0.23 - 0.115 + 0.08) * 0.8,
      plank,
      u,
      y,
      chance(id, s + 1, 8),
    )
    const skin = cloud(u * 2.2, y * 2.2, s + 6)
    put(
      Math.max(
        Math.abs(z - up - 0.06 - 0.03 * Math.sin(y * 9)) - 0.03,
        -split + 0.03,
        Math.abs(y + 0.1 * s) - high + 0.05,
        (skin - 0.56) * 0.8,
      ) * 0.8,
      stuff.tint,
      skin > 0.46 ? tone.clay : tone.hay,
      0.2 + 0.5 * skin,
      1,
    )
  }
})
// 引きちぎれた綱。端がほどけて広がる。
const torn: readonly P[] = curve(
  [
    [-1.2, 0.3, 0.08],
    [-0.7, -0.3, 0.1],
    [0, -0.1, 0.12],
    [0.3, 0.42, 0.1],
    [0.8, 0.34, 0.14],
    [1.02, -0.1, 0.3],
  ],
  3,
)
export const wreckCord = bit(
  1.6,
  0.7,
  join(
    sinew(torn, 0.095, 7),
    ...[-0.5, -0.05, 0.4].map((k, i) =>
      sinew(
        curve(
          [
            [1.02, -0.1, 0.3],
            [1.14 + 0.1 * i, -0.32 + k * 0.3, 0.3 + 0.1 * i],
            [1.3 - 0.12 * i, -0.62 + k * 0.7, 0.06 + 0.12 * i],
          ],
          3,
        ),
        0.035,
        i,
      ),
    ),
    ...[-0.3, 0.2].map((k, i) =>
      sinew(
        curve(
          [
            [-1.2, 0.3, 0.08],
            [-1.36, 0.42 + k, 0.1],
            [-1.3, 0.7 + k, 0.03],
          ],
          3,
        ),
        0.035,
        i + 5,
      ),
    ),
    rags(torn, 0.7, 3, 0.3),
  ),
)
// 真ん中で折れた骨。泥に沈み、二つの割れ口が食い違う。
export const wreckBone = bit(
  1.7,
  0.9,
  join(
    limb({
      path: [
        [-1.4, -0.35, -0.12, 0.2],
        [-0.8, -0.16, 0.08, 0.2],
        [-0.05, -0.06, 0.3, 0.19],
      ],
      seed: 11,
      raw: true,
      mud: 0.3,
      snap: 'both',
    }),
    limb({
      path: [
        [0.1, 0.34, 0.12, 0.19],
        [0.7, 0.12, 0.05, 0.18],
        [1.35, -0.3, -0.1, 0.15],
      ],
      seed: 12,
      raw: true,
      mud: 0.3,
      snap: 'both',
    }),
  ),
)
// 手のひらから腕ほどの骨と木の欠片。
export const wreckChips = bit(
  1.2,
  0.5,
  join(
    ...(
      [
        [-0.7, 0.3, 0.6, 0.34],
        [0.15, -0.5, 2, 0.26],
        [0.62, 0.36, 2.8, 0.4],
        [-0.3, -0.35, 4, 0.2],
      ] as const
    ).map(([x, y, a, l], i) =>
      limb({
        path: [
          [x, y, 0.02, 0.085],
          [x + l * Math.cos(a), y + l * Math.sin(a), 0.1, 0.06],
        ],
        seed: i + 20,
        raw: true,
        mud: 0,
        snap: 'both',
      }),
    ),
    bars([
      { a: [-0.1, 0.5, 0.03], b: [0.3, 0.72, 0.1], w: 0.05, h: 0.025, stuff: plank },
      { a: [-0.85, -0.3, 0.03], b: [-0.6, -0.72, 0.05], w: 0.045, h: 0.025, stuff: plank },
      { a: [0.7, -0.2, 0.02], b: [0.96, 0.02, 0.16], w: 0.04, h: 0.03, stuff: timber },
    ]),
    ...(
      [
        [0.05, 0.12, 0.13],
        [-0.45, 0.62, 0.1],
        [0.42, -0.72, 0.12],
      ] as const
    ).map(([x, y, r], i): Form => {
      const rock = hull(r, r * 0.8, r * 0.7, i + 3, 7)
      return near([x - 0.4, y - 0.4, -0.2], [x + 0.4, y + 0.4, 0.5], (px, py, pz) =>
        put(rock(px - x, py - y, pz - 0.04), stuff.earth, 0, 0, 0.5),
      )
    }),
  ),
)
export const wreck = {
  wreckFloor,
  wreckRail,
  wreckShield,
  wreckCord,
  wreckBone,
  wreckChips,
} as const
