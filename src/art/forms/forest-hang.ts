import { build, dwelling, join, move, type Bit, type Shape } from '../bits.ts'
import { clamp } from '../grain.ts'
import type { House } from '../house.ts'
import type { Part } from '../part.ts'
import { put, rod, stuff } from '../shapes.ts'
import { lamp } from './fittings.ts'
import { braid, mane } from './hair-ties.ts'
import {
  deck,
  floorOf,
  net,
  pent,
  poles,
  ropes,
  wraps,
  type Deck,
  type P,
  type Pole,
} from './timberwork.ts'

// 床の面を z=0 に揃えるため、床下を空けた家を作ってから下げる。
const air = 1
const hut = (h: House, tilt = 0): Bit => {
  const raw = dwelling({ ...h, lift: air })
  // 杭の上の家と違い、床下に柱はない。
  const form: Shape = (x, y, z) => {
    if (z < air - 0.3) put(air - 0.25 - z, stuff.dark)
    else raw.form(x, y, z)
  }
  const b = move({ ...raw, form }, 0, 0, -air, 0, tilt)
  return { ...b, solids: (b.solids ?? []).filter((q) => q.z1 > 0.5) }
}
// 床を支える梁と裏の板。下からも見える。
function cradle(long: number, deep: number, seed: number, over = 0.7): Shape {
  const list: Pole[] = [-0.72, 0, 0.72].flatMap((t, i): Pole[] => [
    {
      a: [-long - over, t * deep, -0.42],
      b: [long + over, t * deep, -0.4],
      r: i === 1 ? 0.12 : 0.14,
      bow: 0.03,
    },
  ])
  for (const t of [-0.8, -0.05, 0.75])
    list.push({
      a: [t * long, -deep - 0.35, -0.62],
      b: [t * long + 0.05, deep + 0.35, -0.64],
      r: 0.105,
    })
  return join(
    poles(list, seed),
    deck({
      x0: -long,
      x1: long,
      y0: -deep,
      y1: deep,
      z: -0.2,
      along: 'x',
      wide: 0.34,
      seed,
      rag: 0.12,
      gone: [5],
    }),
    wraps(
      [-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => ({
          p: [sx * 0.78 * long, sy * 0.72 * deep, -0.52] as P,
          r: 0.17,
          h: 0.3,
        })),
      ),
    ),
  )
}
// 床下へ吊った袋と、下へ伸びた髪の房。
export const below = (
  list: readonly (readonly [number, number, number, number])[],
  seed: number,
): Shape =>
  join(
    ...list.map(([x, y, drop, r], i): Shape => {
      if (!r) return mane({ x, y, z0: -0.5 - drop, z1: -0.45, r: 0.14, seed: seed + i, count: 6 })
      const cord = ropes([{ a: [x, y, -0.5], b: [x, y, -0.5 - drop], r: 0.035 }])
      return (px, py, pz) => {
        cord(px, py, pz)
        const z = pz + 0.5 + drop + r,
          l = Math.hypot(px - x, py - y),
          neck =
            r *
            (1.05 -
              0.55 * clamp((z / r + 0.3) / 1.3) +
              0.06 * Math.sin(Math.atan2(py - y, px - x) * 6))
        if (Math.hypot(l, z) > r * 1.6 + 0.4) return
        put(
          Math.max(
            l - neck * Math.sqrt(Math.max(0.03, 1 - (Math.min(0, z) / r) ** 2)),
            z - r,
            -z - r,
          ) * 0.7,
          stuff.skin,
          px,
          z,
        )
        put(Math.max(Math.abs(l - neck) - 0.04, Math.abs(z - r * 0.7) - 0.05), stuff.rope, z, px)
      }
    }),
  )
// 軒先の灯り。縄で吊る。
const light = (x: number, y: number, z: number, up: number): Bit => ({
  form: (px, py, pz) => {
    lamp(px - x, py - y, pz - z)
    put(rod(px, py, pz, [x, y, z + 0.38], [x, y, z + up], 0.022), stuff.rope, pz)
  },
  glows: [{ x, y, z: z + 0.15, kind: 'candle', power: 1, reach: 5 }],
})
const rail = (a: P, b: P): Bit => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  return {
    form: join(
      poles([
        { a: [a[0], a[1], a[2] - 0.35], b: [a[0], a[1], a[2] + 1.02], r: 0.06 },
        { a: [b[0], b[1], b[2] - 0.35], b: [b[0], b[1], b[2] + 1.05], r: 0.06 },
      ]),
      ropes([
        { a: [a[0], a[1], a[2] + 0.92], b: [b[0], b[1], b[2] + 0.94], r: 0.042, sag: 0.09 },
        { a: [a[0], a[1], a[2] + 0.5], b: [b[0], b[1], b[2] + 0.5], r: 0.035, sag: 0.06 },
      ]),
    ),
    solids: [
      {
        x: (a[0] + b[0]) / 2,
        y: (a[1] + b[1]) / 2,
        w: l,
        d: 0.1,
        z0: Math.min(a[2], b[2]),
        z1: Math.max(a[2], b[2]) + 0.95,
        turn: Math.atan2(b[1] - a[1], b[0] - a[0]),
        look: false,
        open: true,
        stuff: 'wood',
      },
    ],
  }
}
const porch = (o: Deck, seed = 3): Bit => {
  const long = o.along === 'x'
  return {
    form: join(
      deck(o),
      poles(
        long
          ? [0.18, 0.82].map((t): Pole => {
              const y = o.y0 + (o.y1 - o.y0) * t
              return { a: [o.x0 - 0.15, y, o.z - 0.17], b: [o.x1 + 0.15, y, o.z - 0.17], r: 0.09 }
            })
          : [0.18, 0.82].map((t): Pole => {
              const x = o.x0 + (o.x1 - o.x0) * t
              return { a: [x, o.y0 - 0.15, o.z - 0.17], b: [x, o.y1 + 0.15, o.z - 0.17], r: 0.09 }
            }),
        seed,
      ),
    ),
    floors: [floorOf(o)],
  }
}

// 妻の側の一組の綱。
const sling = (s: number) =>
  join(
    ...[-1, 1].map((t) =>
      braid(
        [
          [s * 3.45, t * 1.55, -0.62],
          [s * 3.42, t * 1.45, 1.6],
          [s * 3.36, t * 0.72, 4],
          [s * 3.3, t * 0.1, 5.75],
        ],
        0.13,
        t + 2,
      ),
    ),
    mane({ x: s * 3.3, y: 0, z0: 3.7, z1: 8.4, r: 0.46, seed: s + 4, tie: 5.75 }),
    poles([{ a: [s * 3.45, -1.75, -0.55], b: [s * 3.45, 1.75, -0.55], r: 0.13 }]),
  )
// 妻の両側を二本の束で吊った家。橋は手前の縁 y=3.55、x=-1.4〜-0.1 へ付ける。
export function hangA(): Part {
  const long = 2.7,
    deep = 2.15
  return build(
    [-4.3, -2.9, -2.4],
    [4.3, 3.9, 8.5],
    [
      hut({
        long,
        deep,
        floors: 1,
        tall: 2.55,
        pitch: 0.8,
        sag: 0.3,
        seed: 7,
        base: 'plank',
        upper: 'plank',
        roof: 'shingle',
        plan: [{ cut: 'x', at: 0.65, door: -0.55, wide: 1.15, a: '居間', b: '二人の寝床' }],
        openings: [
          { side: 0, u: -0.75, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
          { side: 0, u: 1.7, z: 1, w: 0.85, h: 0.8, fit: 'open' },
          { side: 1, u: 0.2, z: 1, w: 0.85, h: 0.85, fit: 'open' },
          { side: 2, u: -0.8, z: 1, w: 0.8, h: 0.8, fit: 'open' },
        ],
      }),
      {
        form: join(
          cradle(long, deep, 4),
          sling(-1),
          sling(1),
          below(
            [
              [-1.4, 0.6, 0.9, 0.3],
              [0.2, -0.9, 0.5, 0.24],
              [1.5, 0.9, 1.4, 0],
              [-0.5, 1.4, 1, 0],
              [2.2, -1.1, 1.6, 0],
            ],
            5,
          ),
        ),
      },
      porch({ x0: -2.35, x1: 0.75, y0: 2.1, y1: 3.55, z: 0.02, along: 'x', seed: 9 }),
      rail([-2.28, 2.45, 0], [-2.28, 3.45, 0]),
      rail([-2.28, 3.45, 0], [-1.5, 3.45, 0]),
      rail([0, 3.45, 0], [0.68, 3.45, 0]),
      rail([0.68, 3.45, 0], [0.68, 2.45, 0]),
      light(0.35, 2.7, 1.55, 1),
    ],
    { moss: 0.35, ivy: 0.12, russet: true, seed: 7 },
  )
}

// 四隅を四本の束で吊った、細く高い2階建て。橋は右の縁 x=3.4、y=-0.65〜0.65 へ付ける。
export function hangB(): Part {
  const w = 2,
    top = 9.3
  const corner = (sx: number, sy: number, i: number) => {
    const x = sx * 2.55,
      y = sy * 2.65
    return join(
      braid(
        [
          [x, y, -0.7],
          [x, y * 1.02, 2.4],
          [x * 0.98, y * 1.01, 5.4],
        ],
        0.12,
        i,
      ),
      mane({
        x: x * 0.98,
        y: y * 1.01,
        z0: 3.4,
        z1: top,
        r: 0.34,
        seed: i * 3 + 2,
        tie: 5.3,
        count: 11,
      }),
    )
  }
  return build(
    [-3.4, -3.5, -2.2],
    [3.9, 3.5, 9.4],
    [
      hut({
        long: w,
        deep: 2.05,
        floors: 2,
        tall: 2.5,
        pitch: 0.98,
        sag: 0.1,
        lean: 0.03,
        seed: 19,
        base: 'log',
        upper: 'plank',
        roof: 'thatch',
        plan: ['煮炊きの部屋', '寝床と見張り窓'],
        flights: [{ floor: 0, x: 0.4, y: -1.3, turn: 2, run: 0.9, wide: 0.9, ladder: true }],
        openings: [
          { side: 3, u: 0, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
          { side: 0, u: -0.3, z: 1, w: 0.9, h: 0.85, fit: 'open' },
          { side: 0, u: 0.4, z: 3.4, w: 1.3, h: 0.95, fit: 'open' },
          { side: 2, u: 0.5, z: 3.5, w: 0.8, h: 0.8, fit: 'open' },
          { side: 1, u: 0.8, z: 1.1, w: 0.6, h: 0.7, fit: 'boarded' },
        ],
      }),
      {
        form: join(
          cradle(w, 2.05, 8, 0.75),
          ...[
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ].map(([a, b], i) => corner(a!, b!, i)),
          poles([
            { a: [-2.55, -2.95, -0.62], b: [-2.55, 2.95, -0.62], r: 0.13 },
            { a: [2.55, -2.95, -0.62], b: [2.55, 2.95, -0.62], r: 0.13 },
          ]),
          below(
            [
              [-1, 0.8, 0.6, 0.27],
              [0.9, 1.1, 1.2, 0],
              [-0.4, -1.1, 1.3, 0],
              [1, -0.7, 0.9, 0.22],
            ],
            21,
          ),
          // 窓から干した皮。
          net({
            a: [-1.5, 2.3, 4.7],
            b: [-0.35, 2.3, 4.6],
            drop: 1.5,
            sag: 0.1,
            mesh: 0.2,
            seed: 4,
          }),
          poles([
            { a: [-1.65, 2.3, 4.72], b: [-0.2, 2.3, 4.62], r: 0.045 },
            { a: [-1.4, 1.95, 4.75], b: [-1.4, 2.4, 4.68], r: 0.045 },
            { a: [-0.45, 1.95, 4.68], b: [-0.45, 2.4, 4.62], r: 0.045 },
          ]),
        ),
      },
      porch({ x0: 1.95, x1: 3.4, y0: -1.3, y1: 1.35, z: 0.02, along: 'y', seed: 5 }),
      rail([3.3, -0.75, 0], [3.3, -1.25, 0]),
      rail([3.3, 1.28, 0], [3.3, 0.75, 0]),
      rail([2.35, 1.28, 0], [3.3, 1.28, 0]),
      rail([2.35, -1.25, 0], [3.3, -1.25, 0]),
      light(2.5, 0.9, 1.6, 0.95),
    ],
    { moss: 0.3, ivy: 0.1, russet: true, seed: 19 },
  )
}

// 太い束の途中へ縛り付けた家。束は裏 (0.7, -2.75) を上下に通る。
// 台が手前と左を回り、橋は左の縁 x=-4.35、y=1.35〜2.65 へ付ける。
export function hangC(): Part {
  const long = 2.95,
    deep = 1.85,
    bx = 0.7,
    by = -2.75
  const trunk: Shape = join(
    mane({ x: bx, y: by, z0: -2.8, z1: 8.6, r: 0.78, seed: 9, count: 15 }),
    wraps([
      { p: [bx, by, -0.45], r: 0.72, h: 0.42 },
      { p: [bx, by, 2.35], r: 0.8, h: 0.34 },
      { p: [bx, by, 5.4], r: 0.84, h: 0.4 },
    ]),
  )
  const slings: readonly (readonly [number, number])[] = [
    [-3.35, 2.2],
    [3.4, 2.2],
    [-3.35, -1.8],
    [3.4, -1.8],
  ]
  return build(
    [-4.75, -4.1, -3],
    [4.2, 3.4, 8.7],
    [
      hut({
        long,
        deep,
        floors: 1,
        tall: 2.6,
        pitch: 0.58,
        sag: 0.22,
        seed: 31,
        base: 'plank',
        upper: 'plank',
        roof: 'turf',
        plan: [{ cut: 'x', at: -0.6, door: 0.7, wide: 1.15, a: '縄を綯う部屋', b: '居間' }],
        openings: [
          { side: 0, u: -1.8, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
          { side: 0, u: 0.25, z: 1, w: 1, h: 0.85, fit: 'open' },
          { side: 0, u: 2, z: 1, w: 0.8, h: 0.8, fit: 'boarded' },
          { side: 3, u: 0.2, z: 1, w: 0.9, h: 0.85, fit: 'open' },
          { side: 1, u: -0.6, z: 1, w: 0.75, h: 0.8, fit: 'open' },
        ],
      }),
      {
        form: join(
          trunk,
          cradle(long, deep, 14, 0.6),
          // 梁の端から束の上へ引いた綱。屋根の外を通す。
          ...slings.map(([x, y], i) =>
            braid(
              [
                [x, y, -0.5],
                [x * 1.02, y > 0 ? y * 1.02 : y, 2.6],
                [bx + (x - bx) * 0.62, by + (y - by) * 0.62, 4.7],
                [bx + (x > 0 ? 0.4 : -0.4), by + 0.3, 6.6],
              ],
              0.105,
              i + 3,
            ),
          ),
          below(
            [
              [-1.9, 0.6, 1.1, 0.28],
              [1.9, 0.8, 1.3, 0],
              [2.3, -0.9, 0.5, 0.25],
              [-0.9, 1.2, 0.8, 0],
            ],
            33,
          ),
        ),
        solids: [{ x: bx, y: by, w: 1.4, d: 1.4, z0: -2.5, z1: 8, stuff: 'soft' }],
      },
      porch({
        x0: -4.35,
        x1: 0.9,
        y0: 1.8,
        y1: 3.1,
        z: 0.02,
        along: 'x',
        seed: 8,
        short: [13],
        gone: [19],
      }),
      porch({ x0: -4.35, x1: -3, y0: -0.6, y1: 1.85, z: 0.02, along: 'y', seed: 12 }),
      rail([-4.25, 3, 0], [-2.2, 3, 0]),
      rail([-2.2, 3, 0], [0.85, 3, 0]),
      rail([0.85, 3, 0], [0.85, 2.05, 0]),
      rail([-4.25, 0.9, 0], [-4.25, -0.5, 0]),
      rail([-4.25, -0.5, 0], [-3.1, -0.5, 0]),
      light(-0.6, 2.45, 1.65, 0.9),
    ],
    { moss: 0.35, ivy: 0.14, grass: 0.12, russet: true, seed: 31 },
  )
}

// 綱が1本切れて傾いた家。右奥が崩れ、皮を張って塞いである。橋は左の縁 x=-3.6、y=-0.35〜0.95。
export function hangD(): Part {
  const long = 2.25,
    deep = 2.1,
    tilt = -0.11
  const body = move(
    {
      ...hut({
        long,
        deep,
        floors: 1,
        tall: 2.6,
        pitch: 0.7,
        sag: 0.2,
        seed: 43,
        base: 'plank',
        upper: 'plank',
        roof: 'shingle',
        plan: ['捨てられた部屋'],
        ruin: [[2.3, -1.7, 3.1, 1.35]],
        openings: [
          { side: 1, u: 0.3, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
          { side: 0, u: 0.5, z: 1, w: 1.1, h: 0.9, fit: 'open' },
          { side: 2, u: -1, z: 1, w: 0.75, h: 0.75, fit: 'boarded' },
        ],
      }),
    },
    0,
    0,
    long * tilt,
    0,
    tilt,
  )
  const under = move(
    {
      form: join(
        cradle(long, deep, 24),
        below(
          [
            [-1, 0.8, 0.7, 0.26],
            [0.9, 1, 1.5, 0],
            [1.4, -0.9, 1.7, 0],
            [-0.3, -1, 1.1, 0],
          ],
          41,
        ),
        // 穴へ掛けた皮。
        pent({
          x0: 0.7,
          x1: 2.75,
          y0: -0.35,
          z0: 4.05,
          y1: -2.35,
          z1: 2.55,
          cover: 'hide',
          seed: 4,
          holes: [[1.2, 1.9, 0.35]],
        }),
      ),
    },
    0,
    0,
    long * tilt,
    0,
    tilt,
  )
  const line = (x: number, y: number, seed: number, top: P): Shape =>
    braid(
      [
        [x, y, long * tilt + x * tilt - 0.6],
        [x * 1.01, y * 1.03, 2.5],
        [x * 0.98, y * 0.98, 4.6],
        top,
      ],
      0.125,
      seed,
    )
  return build(
    [-3.9, -3.2, -2.9],
    [3.7, 3.3, 8.2],
    [
      body,
      under,
      {
        form: join(
          line(-2.85, 2.55, 2, [-2.2, 1.7, 6.4]),
          line(-2.85, -2.55, 5, [-2.2, -1.5, 6.4]),
          line(2.9, 2.6, 8, [2, 1.7, 6.4]),
          mane({ x: -2.2, y: 1.65, z0: 4.2, z1: 8.1, r: 0.36, seed: 3, tie: 6.2, count: 10 }),
          mane({ x: -2.2, y: -1.5, z0: 4.4, z1: 8.1, r: 0.36, seed: 8, tie: 6.2, count: 10 }),
          mane({ x: 2, y: 1.7, z0: 4, z1: 8.1, r: 0.38, seed: 12, tie: 6.2, count: 10 }),
          // 切れた1本。ほどけて垂れる。
          mane({ x: 2.3, y: -2.1, z0: 3.9, z1: 8.1, r: 0.36, seed: 17, count: 12 }),
          mane({ x: 2.95, y: -2.5, z0: -2.7, z1: -0.75, r: 0.2, seed: 27, count: 8 }),
          poles([
            { a: [-2.85, -2.9, -0.55], b: [-2.85, 2.9, -0.55], r: 0.13 },
            { a: [2.9, -2.8, -1.12], b: [2.9, 2.9, -1.14], r: 0.13 },
          ]),
        ),
      },
      porch({ x0: -3.6, x1: -2.2, y0: -1, y1: 1.5, z: 0, along: 'y', seed: 6, short: [7] }),
      rail([-3.5, 1.42, 0], [-2.6, 1.42, 0]),
      rail([-3.5, -0.92, 0], [-2.6, -0.92, 0]),
      rail([-3.5, -0.92, 0], [-3.5, -0.42, 0]),
    ],
    { moss: 0.45, ivy: 0.16, russet: true, seed: 43 },
  )
}
