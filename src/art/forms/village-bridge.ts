import type { Form } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { box, course, masonry, put, stuff } from '../shapes.ts'
import { bars, join, type Bar } from './relics.ts'
import { poles, rubble, type P } from './village-kit.ts'
import { walkway } from './village-yard.ts'

// 橋の中央からの距離ごとの、歩く面の高さ。
const arch = (x: number) => 0.15 + 0.37 * Math.cos(clamp(x / 3.5, -1, 1) * (Math.PI / 2)) ** 1.4
const vaulted = (x: number) => 0.1 + 0.8 * Math.cos(clamp(x / 4, -1, 1) * (Math.PI / 2)) ** 1.3

// 片側の欄干。
const rail = (s: number): Bar[] => [
  ...[-3.1, -1.05, 1.05, 3.1].map((x, i): Bar => ({
    a: [x, s * 1.32, arch(x) - 0.35],
    b: [x + (i === 2 && s > 0 ? 0.2 : 0), s * 1.34, arch(x) + 0.95],
    w: 0.075,
    h: 0.075,
  })),
  { a: [-3.2, s * 1.33, arch(3.1) + 0.86], b: [-1, s * 1.33, arch(1) + 0.86], w: 0.05, h: 0.055 },
  ...(s < 0
    ? ([
        {
          a: [-1.1, s * 1.33, arch(1) + 0.86],
          b: [1.1, s * 1.33, arch(1) + 0.86],
          w: 0.05,
          h: 0.055,
        },
      ] as Bar[])
    : ([
        // 手前の中央は手すりが折れて垂れている。
        {
          a: [-1.1, s * 1.33, arch(1) + 0.86],
          b: [0.1, s * 1.42, arch(0) + 0.5],
          w: 0.05,
          h: 0.055,
        },
      ] as Bar[])),
  { a: [1, s * 1.33, arch(1) + 0.86], b: [3.2, s * 1.33, arch(3.1) + 0.86], w: 0.05, h: 0.055 },
  {
    a: [-3.1, s * 1.33, arch(3.1) + 0.4],
    b: [-1.05, s * 1.33, arch(1) + 0.42],
    w: 0.035,
    h: 0.045,
  },
  {
    a: [1.05, s * 1.33, arch(1) + 0.42],
    b: [3.1, s * 1.33, arch(3.1) + 0.4],
    w: 0.035,
    h: 0.045,
  },
]
// 木の橋。長さ 7 m（x の向き）、幅 2.6 m。両端の歩く面は z=0.15、中央は 0.5。
export const bridgeWood: Part = (() => {
  const deck = walkway({ x0: -3.5, x1: 3.5, half: 1.28, top: 0, seed: 23 })
  const n = 14
  return {
    lo: [-3.7, -1.7, -1.9],
    hi: [3.7, 1.7, 1.75],
    form: wrap(
      join(
        (x, y, z) => deck(x, y, z - arch(x)),
        bars([...rail(-1), ...rail(1)]),
        poles(
          [-1.7, 1.7].flatMap((x): [P, P, number][] => [
            [[x, -1.35, -1.9], [x * 0.98, -1.12, 0.25], 0.14],
            [[x, 1.35, -1.9], [x * 0.98, 1.12, 0.25], 0.14],
            [[x, -1.3, -1.3], [x, 1.2, 0], 0.08],
            [[x, -1.45, 0.14], [x, 1.45, 0.16], 0.12],
          ]),
        ),
        // 岸に当たる石の受け
        rubble(-3.45, 0, -0.5, 0.26, 1.4, 0.52, 5),
        rubble(3.45, 0, -0.5, 0.26, 1.4, 0.52, 8),
      ),
    ),
    slack: 0.12,
    growth: { moss: 0.46, ivy: 0.05, seed: 15 },
    floors: Array.from({ length: n }, (_, i) => {
      const x = -3.5 + (i + 0.5) * (7 / n)
      return { x, y: 0, w: 7 / n, d: 2.5, z: arch(x), stuff: 'wood' as const }
    }),
    solids: [
      {
        x: 0,
        y: -1.34,
        w: 6.5,
        d: 0.14,
        z0: -0.2,
        z1: 1.35,
        stuff: 'wood',
        look: false,
        open: true,
      },
      {
        x: -2.1,
        y: 1.34,
        w: 2.3,
        d: 0.14,
        z0: -0.2,
        z1: 1.35,
        stuff: 'wood',
        look: false,
        open: true,
      },
      {
        x: 2.15,
        y: 1.34,
        w: 2.2,
        d: 0.14,
        z0: -0.2,
        z1: 1.35,
        stuff: 'wood',
        look: false,
        open: true,
      },
      {
        x: -0.5,
        y: 1.36,
        w: 0.9,
        d: 0.14,
        z0: -0.2,
        z1: 1.2,
        stuff: 'wood',
        look: false,
        open: true,
      },
    ],
  } satisfies Part
})()

const vault: Form = (x, y, z) => {
  const ax = Math.abs(x),
    top = vaulted(x),
    wide = 1.62 + 0.12 * (ax / 4) ** 2
  const body = Math.max(ax - 4, Math.abs(y) - wide, z - top, -1.95 - z)
  const under = Math.hypot(x, (z + 1.75) * 1.06) - 2.15
  const side = Math.abs(y) - wide > -0.12
  // 弓形の輪石
  const a = Math.atan2(z + 1.75, x),
    ring = under < 0.42
  const bump = side
    ? ring
      ? fract((a * 13) / Math.PI) < 0.08
        ? 0.04
        : (chance(Math.floor((a * 13) / Math.PI), 1, 4) - 0.5) * 0.03
      : masonry(x + (y > 0 ? 0 : 5), z, 0.3, 0.56, 19)
    : 0
  const joint = fract((a * 13) / Math.PI) < 0.08
  if (side)
    put(
      Math.max(body + bump, -under),
      ring ? stuff.dressed : stuff.stone,
      x,
      z,
      ring ? (joint ? -1 : 0.3 + 0.5 * chance(Math.floor((a * 13) / Math.PI), 2, 4)) : course.id,
    )
  else {
    const row = Math.floor(x / 0.5),
      k = y / 0.62 + 0.5 * (row & 1),
      id = chance(row, Math.floor(k), 9),
      seam = fract(x / 0.5) < 0.09 || fract(k) < 0.08
    const worn = Math.abs(y) < 0.7 ? 0.02 : 0
    put(
      Math.max(body + (z > top - 0.3 ? worn + id * 0.025 : 0), -under),
      stuff.stone,
      x,
      y,
      z > top - 0.3 && seam ? -1 : 0.14 + 0.6 * id,
    )
  }
  // 胸壁。手前は途中で川へ落ちている。
  for (const s of [-1, 1]) {
    const o = y - s * (wide - 0.16),
      gone = s > 0 ? clamp(0.9 - Math.abs(x - 1.1), 0, 1) * 1.3 : 0,
      high = top + 0.72 + (cloud(x * 0.9, s * 3, 1) - 0.5) * 0.2 - gone
    const wall = Math.max(Math.abs(o) - 0.17, z - high, top - 0.2 - z, ax - 4)
    if (wall < 0.5) put(wall + masonry(x + s, z - top, 0.24, 0.5, 23), stuff.stone, x, z, course.id)
    if (gone < 0.05)
      put(
        Math.max(Math.abs(o) - 0.23, Math.abs(z - top - 0.75) - 0.065, ax - 4),
        stuff.dressed,
        x,
        y,
        fract(x / 0.8) < 0.05 ? -1 : 0.3 + 0.5 * chance(Math.floor(x / 0.8), s, 2),
      )
    // 端の親柱
    const p = box(ax - 3.86, o, z - 0.35, 0.26, 0.28, 0.95)
    if (p < 0.4) put(p + masonry(x + y, z, 0.3, 0.5, 31), stuff.stone, x, z, course.id)
    put(
      Math.max(Math.abs(ax - 3.86) + Math.abs(o) - 0.44 + Math.max(0, z - 1.35) * 1.2, 1.28 - z) *
        0.7,
      stuff.dressed,
      x,
      z,
      0.6,
    )
  }
}
// 石の橋。長さ 8 m、歩く幅 2.6 m。両端の歩く面は z=0.1、中央は 0.9。
export const bridgeStone: Part = (() => {
  const n = 16
  return {
    lo: [-4.25, -2.1, -1.95],
    hi: [4.25, 2.1, 1.9],
    form: wrap(vault),
    growth: { moss: 0.6, ivy: 0.19, seed: 16 },
    floors: Array.from({ length: n }, (_, i) => {
      const x = -4 + (i + 0.5) * (8 / n)
      return { x, y: 0, w: 8 / n, d: 2.8, z: vaulted(x), stuff: 'stone' as const }
    }),
    solids: [
      { x: 0, y: -1.5, w: 8, d: 0.4, z0: -1.9, z1: 1.55, look: false },
      { x: -1.95, y: 1.5, w: 4.1, d: 0.4, z0: -1.9, z1: 1.55, look: false },
      { x: 3.05, y: 1.5, w: 1.9, d: 0.4, z0: -1.9, z1: 1.35, look: false },
      ...[-2.95, 2.95].flatMap((x) => [{ x, y: 0, w: 2, d: 3, z0: -1.95, z1: 0, look: false }]),
    ],
  }
})()

// 傷んだ床板。家の床に開けた穴へはめる。1.6 m 四方で、上の面が z=0。
const rotten = (split: boolean): Part => {
  const half = 0.8
  return {
    lo: [-half, -half, -0.3],
    hi: [half, half, 0.12],
    form: wrap((x, y, z) => {
      const k = Math.floor((y + half) / 0.23),
        id = chance(k, 3, 71),
        v = y + half - (k + 0.5) * 0.23
      // 板は1枚ずつ、違う深さでたわむ。割れた後は、真ん中が折れて下がる。
      const sag = (0.025 + 0.05 * id) * (1 - (x / half) ** 2),
        broken = split && id > 0.3,
        at = (chance(k, 5, 71) - 0.5) * 0.9,
        gap = 0.02 + 0.05 * cloud(y * 9, k, 3),
        top = -sag - (broken ? 0.16 * Math.max(0, 1 - Math.abs(x - at) / 0.5) : 0),
        end = Math.abs(x) - half + 0.02 + (id > 0.8 ? 0.22 : 0)
      put(
        Math.max(
          Math.abs(z - top + 0.022) - 0.022,
          Math.abs(v) - 0.1,
          end,
          broken ? gap - Math.abs(x - at - v * 0.5) : -1,
        ),
        stuff.plank,
        x,
        y,
        Math.abs(v) > 0.085 ? -1 : id * 0.5 + (broken && Math.abs(x - at) < 0.16 ? 0.5 : 0),
      )
      for (const u of [-0.5, 0.42])
        put(
          Math.max(Math.abs(x - u) - 0.05, Math.abs(z + 0.17) - 0.05, Math.abs(y) - half),
          stuff.timber,
          y,
          z,
          0.3,
        )
    }),
    growth: { moss: 0.3, seed: 19 },
    floors: [{ x: 0, y: 0, w: 1.6, d: 1.6, z: 0, stuff: 'wood' }],
  }
}
export const boardsRotten = rotten(false)
export const boardsSplit = rotten(true)
// 落ちた木の橋。両岸に短い端が残り、折れた桁が水へ垂れる。
export const bridgeFallen: Part = (() => {
  const ends = [
    walkway({ x0: -3.5, x1: -2.5, half: 1.28, top: 0, seed: 23 }),
    walkway({ x0: 2.7, x1: 3.5, half: 1.28, top: 0, seed: 23 }),
  ]
  return {
    lo: [-3.7, -1.9, -1.9],
    hi: [3.7, 1.9, 1.4],
    form: wrap(
      join(
        (x, y, z) => {
          for (const f of ends) f(x, y, z - arch(x))
        },
        bars([
          { a: [-2.6, -0.95, 0.2], b: [-0.7, -0.7, -1.3], w: 0.09, h: 0.09 },
          { a: [-2.6, 0.9, 0.2], b: [-1.3, 1.2, -1.1], w: 0.09, h: 0.09 },
          { a: [2.8, 0.95, 0.2], b: [0.9, 0.5, -1.4], w: 0.09, h: 0.09 },
          { a: [0.4, -1.4, -0.9], b: [2.1, 0.7, -1.05], w: 0.13, h: 0.03 },
          { a: [-1.5, 1.1, -1], b: [0.3, -0.4, -0.95], w: 0.13, h: 0.03 },
          { a: [-3.1, -1.32, -0.2], b: [-3.1, -1.34, 1.05], w: 0.075, h: 0.075 },
          { a: [3.1, 1.32, -0.2], b: [3.2, 1.4, 0.95], w: 0.075, h: 0.075 },
          { a: [-3.1, -1.33, 0.9], b: [-1.7, -1.6, -0.1], w: 0.05, h: 0.055 },
        ]),
        poles([
          [[-1.7, -1.35, -1.9], [-1.62, -1.2, -0.5], 0.14],
          [[-1.7, 1.35, -1.9], [-1.4, 1.5, -0.7], 0.14],
          [[1.7, -1.35, -1.9], [1.9, -1.1, -0.35], 0.14],
          [[1.7, 1.35, -1.9], [1.7, 1.1, 0.1], 0.14],
        ]),
        rubble(-3.45, 0, -0.5, 0.26, 1.4, 0.52, 5),
        rubble(3.45, 0, -0.5, 0.26, 1.4, 0.52, 8),
      ),
    ),
    slack: 0.12,
    growth: { moss: 0.46, ivy: 0.05, seed: 15 },
    floors: [
      { x: -3, y: 0, w: 1, d: 2.5, z: arch(3), stuff: 'wood' },
      { x: 3.1, y: 0, w: 0.8, d: 2.5, z: arch(3.1), stuff: 'wood' },
    ],
  }
})()
