import { build, join, move, type Bit, type Shape } from '../bits.ts'
import { chance, clamp, fract } from '../grain.ts'
import type { Part, Solid } from '../part.ts'
import { box, put, stuff } from '../shapes.ts'
import { gutter, leg, ore, pile, type Lump } from './mine.ts'
import { track } from './mine-stone.ts'
import {
  beam,
  boards,
  deck,
  floorOf,
  poles,
  ropes,
  steps,
  wraps,
  type P,
  type Pole,
} from './timberwork.ts'

const half = Math.PI / 2
const post = (x: number, y: number, z1: number, w = 0.28, z0 = 0): Solid => ({
  x,
  y,
  w,
  d: w,
  z0,
  z1,
  stuff: 'wood',
  look: false,
})

// 坑木の枠。通路は y の向き。内側の幅 wide、高さ 2.4 m。1.5 m ごとに並べる。
function frame(wide: number, seed: number, middle: boolean): Part {
  const w = wide / 2,
    tall = 2.4,
    lean = 0.05
  const beams: Pole[] = [
    { a: [-w - 0.16, 0.02, -0.4], b: [-w - 0.02 + lean, 0, tall], r: 0.16, t: 0.145 },
    { a: [w + 0.16, -0.02, -0.4], b: [w + 0.1, 0.03, tall - 0.04], r: 0.15, t: 0.14 },
    {
      a: [-w - 0.42, 0, tall + 0.16],
      b: [w + 0.42, 0.02, tall + 0.12],
      r: 0.17,
      t: 0.155,
      bow: 0.04,
    },
    { a: [-w - 0.1, 0.05, 1.72], b: [-w + 0.62, 0.05, tall + 0.05], r: 0.085 },
    { a: [w + 0.1, 0.05, 1.8], b: [w - 0.55, 0.05, tall + 0.02], r: 0.08 },
  ]
  if (middle)
    beams.push(
      // 折れかけた梁に添えた支え。
      { a: [w * 0.34, 0.1, -0.4], b: [w * 0.26, 0.06, tall], r: 0.14, t: 0.13 },
      { a: [-w * 0.7, 0, tall + 0.42], b: [w * 0.9, 0, tall + 0.4], r: 0.13 },
    )
  const top = middle ? tall + 0.54 : tall + 0.32
  return build(
    [-w - 0.7, -0.75, -0.4],
    [w + 0.7, 0.75, tall + 0.85],
    [
      {
        form: join(
          poles(beams, seed),
          wraps([
            { p: [-w + 0.02, 0, tall + 0.12], u: [1, 0, 0], r: 0.18, h: 0.26 },
            { p: [w + 0.06, 0, tall - 0.12], r: 0.17, h: 0.16 },
          ]),
          // 天井を受ける矢板。長さと抜けを揃えない。
          deck({
            x0: -w - 0.2,
            x1: w + 0.2,
            y0: -0.66,
            y1: 0.66,
            z: top + 0.06,
            along: 'x',
            wide: 0.36,
            rag: 0.34,
            seed,
            gone: middle ? [1, 6] : [4],
          }),
          // 噛ませた楔。
          beam(-w - 0.2, -0.13, tall - 0.03, -w + 0.16, 0.13, tall + 0.04, stuff.plank, 0.9),
          ore([
            { x: w + 0.32, y: 0.34, z: 0.02, r: 0.2, seed: seed + 3 },
            { x: -w - 0.34, y: -0.3, z: 0, r: 0.24, seed: seed + 5 },
          ]),
        ),
        solids: [
          post(-w - 0.09, 0, tall),
          post(w + 0.12, 0, tall),
          { x: 0, y: 0, w: wide + 0.8, d: 0.34, z0: tall, z1: top, stuff: 'wood', look: false },
          ...(middle ? [post(w * 0.3, 0.08, tall)] : []),
        ],
      },
    ],
    { moss: 0.12, seed },
  )
}
export const propFrame = () => frame(2.4, 4, false)
export const propFrameWide = () => frame(4.2, 9, true)

// 太い支柱。縄を掛けて引くと倒れる。高さ 2.75 m。
export function propPost(): Part {
  return build(
    [-0.75, -0.75, -0.4],
    [0.75, 0.75, 2.95],
    [
      {
        form: join(
          poles([
            { a: [0.02, 0, -0.4], b: [-0.02, 0.02, 2.4], r: 0.27, t: 0.23, s: 0.5 },
            { a: [0.3, 0.12, -0.3], b: [0.12, 0.06, 1.5], r: 0.09 },
          ]),
          beam(-0.52, -0.2, 2.4, 0.5, 0.2, 2.58, stuff.timber, 0.8),
          beam(-0.38, -0.3, 2.58, 0.36, 0.3, 2.72, stuff.plank, 0.4),
          beam(-0.42, -0.4, -0.2, 0.42, 0.4, 0.06, stuff.plank, 0.7),
          wraps([
            { p: [0, 0, 1.35], r: 0.27, h: 0.34 },
            { p: [0.12, 0.05, 1.42], r: 0.12, h: 0.12 },
          ]),
          ropes([
            { a: [0.1, 0.29, 1.3], b: [0.22, 0.36, 0.35], r: 0.04, sag: 0.05 },
            { a: [0.22, 0.36, 0.35], b: [0.34, 0.42, 0.05], r: 0.055 },
          ]),
          // 重みで裂けた縦の割れ目。
          (x, y, z) => {
            if (z < 1.6 || z > 2.35 || y < 0) return
            put(
              Math.max(
                Math.abs(x - 0.05 - 0.04 * Math.sin(z * 9)) - 0.022,
                Math.abs(y - 0.24) - 0.035,
              ),
              stuff.dark,
            )
          },
        ),
        solids: [{ ...post(0, 0, 2.7, 0.5), look: false }],
      },
    ],
    { moss: 0.1, seed: 6 },
  )
}
// 倒れた支柱と落ちた岩。通路を幅 2.8 m で塞ぐ。
export function propFallen(): Part {
  const big: Lump[] = [
    { x: -0.7, y: -0.15, z: 0.35, r: 0.62, seed: 3 },
    { x: 0.35, y: -0.3, z: 0.45, r: 0.7, seed: 8 },
    { x: 1.05, y: 0.1, z: 0.2, r: 0.5, seed: 13 },
    { x: -0.1, y: 0.15, z: 0.95, r: 0.45, seed: 17 },
    { x: -1.25, y: 0.1, z: 0.1, r: 0.42, seed: 21 },
  ]
  return build(
    [-2, -1.3, -0.4],
    [2, 1.5, 1.95],
    [
      {
        form: join(
          ore(big),
          ore(pile(0, 0.15, 1.5, 0.95, 0.4, 26, 7)),
          poles([
            { a: [-1.55, 0.62, 0.25], b: [0.3, 0.35, 1.1], r: 0.24, t: 0.23, s: 0.5 },
            { a: [0.42, 0.45, 0.82], b: [1.6, 0.85, 0.2], r: 0.23, t: 0.24, s: 0.5 },
            { a: [-0.5, -0.5, 0.6], b: [0.25, -0.35, 1.65], r: 0.1 },
          ]),
          // 折れ口のささくれ。
          poles(
            [0, 1, 2, 3, 4].map((i) => {
              const a = i * 1.25
              return {
                a: [0.25, 0.36 + Math.cos(a) * 0.12, 1.08 + Math.sin(a) * 0.12] as P,
                b: [
                  0.5 + 0.14 * chance(i, 1, 3),
                  0.34 + Math.cos(a) * 0.15,
                  1.18 + Math.sin(a) * 0.15,
                ] as P,
                r: 0.06,
                t: 0.012,
                stuff: stuff.wood,
                s: 0.9,
              }
            }),
          ),
          wraps([{ p: [-0.72, 0.5, 0.63], u: [1.85, -0.27, 0.85], r: 0.25, h: 0.3 }]),
          beam(0.6, 0.6, 0.02, 1.7, 0.95, 0.14, stuff.plank, 0.6),
        ),
        solids: [{ x: 0, y: 0, w: 2.9, d: 1.3, z0: -0.3, z1: 1.25, stuff: 'stone' }],
      },
    ],
    { moss: 0.1, seed: 5 },
  )
}

// 足場。台の上面 z=2.4。A は 3.6×1.9 m、右端（x=1.8）が橋へ、左へ階段が下りる（下り口 x=-4.9）。
const high = 2.4
export function scaffoldA(): Part {
  const top = {
    x0: -1.8,
    x1: 1.8,
    y0: -0.95,
    y1: 0.95,
    z: high,
    along: 'x',
    seed: 6,
    short: [9],
    rag: 0.3,
  } as const
  const legs = [-1.6, 0.05, 1.6].flatMap((x) => [
    leg(x, -0.78, x > 1 ? 3.7 : 3.45),
    leg(x, 0.78, high - 0.05),
  ])
  return build(
    [-5.1, -1.4, -0.6],
    [2.2, 1.4, 3.9],
    [
      steps({
        x: -4.9,
        y: 0,
        turn: 0,
        run: 3.15,
        z0: 0,
        z1: high,
        wide: 1.1,
        seed: 4,
        rail: true,
        gone: [7],
      }),
      {
        form: join(
          deck(top),
          poles([
            ...legs,
            { a: [-1.9, 0.78, high - 0.17], b: [1.95, 0.78, high - 0.15], r: 0.09 },
            { a: [-1.9, -0.78, high - 0.17], b: [1.95, -0.78, high - 0.15], r: 0.09 },
            { a: [-1.62, 0.86, 0.25], b: [0.05, 0.86, high - 0.3], r: 0.06 },
            { a: [1.62, 0.86, 0.35], b: [0.1, 0.86, high - 0.35], r: 0.06 },
            { a: [-1.6, -0.86, high - 0.35], b: [0.05, -0.86, 0.3], r: 0.06 },
            { a: [1.6, -0.7, 1.1], b: [1.6, 0.7, 1.25], r: 0.06 },
            { a: [-1.7, -0.8, 3.32], b: [1.75, -0.8, 3.4], r: 0.055, bow: 0.05 },
          ]),
          wraps([
            { p: [-1.6, 0.78, high - 0.16], r: 0.13 },
            { p: [1.6, 0.78, high - 0.16], r: 0.13 },
            { p: [0.05, 0.78, high - 0.16], r: 0.13, h: 0.26 },
            { p: [1.6, -0.79, 3.38], r: 0.12, h: 0.16 },
            { p: [0.05, -0.79, 3.36], r: 0.12, h: 0.16 },
          ]),
          ropes([{ a: [1.6, 0.86, high - 0.2], b: [1.62, 0.9, 0.9], r: 0.035 }]),
        ),
        floors: [floorOf(top)],
        solids: [
          {
            x: 0,
            y: -0.82,
            w: 3.6,
            d: 0.12,
            z0: high,
            z1: high + 0.95,
            look: false,
            open: true,
            stuff: 'wood',
          },
          ...[-1.6, 0.05, 1.6].flatMap((x) => [
            post(x, -0.78, high - 0.1, 0.22),
            post(x, 0.78, high - 0.1, 0.22),
          ]),
        ],
      },
    ],
    { moss: 0.12, seed: 8 },
  )
}
// B は 2.8×2.8 m の高い足場。手前（y=1.95）に沿って階段が上がり、梯子で見張り台 z=4.7 へ続く。
export function scaffoldB(): Part {
  const top = {
      x0: -1.4,
      x1: 1.4,
      y0: -1.4,
      y1: 1.4,
      z: high,
      along: 'y',
      seed: 14,
      gone: [2],
      rag: 0.26,
    } as const,
    perch = {
      x0: -1.35,
      x1: 0.35,
      y0: -1.4,
      y1: -0.05,
      z: 4.7,
      along: 'x',
      seed: 9,
      rag: 0.18,
    } as const,
    // 階段の上の端と台をつなぐ踊り場。
    turn = {
      x0: -1.4,
      x1: -0.3,
      y0: 1.35,
      y1: 2.45,
      z: high,
      along: 'y',
      seed: 3,
      rag: 0.08,
    } as const
  const sheet = {
    a: [1.42, -1.3],
    b: [1.42, 0.35],
    z0: high - 0.1,
    z1: high + 1.5,
    z2: high + 1.1,
    seed: 3,
    rag: 0.3,
    gone: [4],
  } as const
  return build(
    [-1.9, -1.9, -0.6],
    [3.2, 2.7, 6.2],
    [
      steps({
        x: 2.95,
        y: 1.9,
        turn: Math.PI,
        run: 3.2,
        z0: 0,
        z1: high,
        wide: 1.05,
        seed: 12,
        rail: false,
        gone: [3],
      }),
      {
        form: join(
          deck(top),
          deck(perch),
          deck(turn),
          boards(sheet),
          poles([
            leg(-1.25, -1.25, 6.05, 0.13),
            leg(0.25, -1.25, 5.8, 0.12),
            leg(1.25, -1.25, 4),
            leg(1.25, 1.25, high - 0.05, 0.12),
            leg(-1.25, 1.25, 3.6, 0.12),
            leg(-1.25, -0.12, 5.7),
            leg(0.25, -0.12, 4.6),
            leg(-1.3, 2.35, 3.5),
            leg(-0.35, 2.35, high - 0.05, 0.1),
            { a: [-1.5, 1.25, high - 0.16], b: [1.5, 1.25, high - 0.16], r: 0.095 },
            { a: [-1.5, -1.25, high - 0.16], b: [1.5, -1.25, high - 0.16], r: 0.095 },
            { a: [-1.35, 0, high - 0.15], b: [1.35, 0, high - 0.17], r: 0.08 },
            { a: [-1.5, -1.25, 4.54], b: [0.5, -1.25, 4.54], r: 0.08 },
            { a: [-1.5, -0.12, 4.54], b: [0.5, -0.12, 4.54], r: 0.08 },
            { a: [-1.4, 2.35, high - 0.15], b: [-0.2, 2.35, high - 0.15], r: 0.08 },
            { a: [-1.33, 1.35, 0.2], b: [1.2, 1.35, high - 0.3], r: 0.065 },
            { a: [1.33, -1.2, 0.3], b: [1.33, 1.2, high - 0.35], r: 0.065 },
            { a: [-1.33, 1.2, 0.3], b: [-1.33, -1.2, high - 0.35], r: 0.065 },
            { a: [-1.33, -1.2, 5.55], b: [-1.33, -0.1, 5.5], r: 0.05 },
            { a: [-1.3, -1.32, 5.55], b: [0.3, -1.32, 5.5], r: 0.05 },
            { a: [-1.33, 1.3, 3.35], b: [-1.33, 2.4, 3.3], r: 0.05 },
            { a: [-1.33, -0.1, 3.4], b: [-1.33, 1.3, 3.35], r: 0.05 },
          ]),
          wraps([
            { p: [-1.25, 1.25, high - 0.16], r: 0.14, h: 0.26 },
            { p: [1.25, 1.25, high - 0.16], r: 0.14, h: 0.26 },
            { p: [-1.25, -0.12, 4.54], r: 0.13 },
            { p: [0.25, -0.12, 4.54], r: 0.13 },
            { p: [-1.3, 2.35, high - 0.15], r: 0.13 },
          ]),
          rungs(0.75, -0.3, high, 2.75, 0.1),
          ropes([{ a: [1.3, -1.25, 3.9], b: [1.3, 0.4, 3.2], r: 0.035, sag: 0.2 }]),
          ore(pile(-0.4, -0.6, 0.6, 0.4, 0.32, 10, 11)),
        ),
        floors: [floorOf(top), floorOf(perch), floorOf(turn)],
        climbs: [{ x: 0.75, y: -0.3, z0: high, z1: 4.7, turn: Math.PI }],
        solids: [
          { x: 1.42, y: -0.45, w: 0.14, d: 1.65, z0: high, z1: high + 1.2, stuff: 'wood' },
          {
            x: -1.33,
            y: 0.5,
            w: 0.12,
            d: 3.8,
            z0: high,
            z1: high + 0.95,
            look: false,
            open: true,
            stuff: 'wood',
          },
          {
            x: -0.5,
            y: -1.32,
            w: 1.7,
            d: 0.12,
            z0: 4.7,
            z1: 5.6,
            look: false,
            open: true,
            stuff: 'wood',
          },
          {
            x: -1.33,
            y: -0.7,
            w: 0.12,
            d: 1.2,
            z0: 4.7,
            z1: 5.6,
            look: false,
            open: true,
            stuff: 'wood',
          },
          ...(
            [
              [-1.25, -1.25],
              [0.25, -1.25],
              [1.25, -1.25],
              [1.25, 1.25],
              [-1.25, 1.25],
              [-0.35, 2.35],
            ] as const
          ).map(([x, y]) => post(x, y, high - 0.1, 0.24)),
        ],
      },
    ],
    { moss: 0.12, seed: 15 },
  )
}
// 梯子。x の側へ立て掛け、-x を向いて登る。
const rungs =
  (x0: number, y0: number, z0: number, tall: number, lean = 0): Shape =>
  (x, y, z) => {
    const h = z - z0,
      p = x - x0 + lean * h,
      q = y - y0
    const far = Math.max(Math.abs(p) - 0.1, Math.abs(q) - 0.35, -h, h - tall)
    if (far > 0.4) {
      put(far, stuff.timber)
      return
    }
    put(box(p, Math.abs(q) - 0.27, h - tall / 2, 0.045, 0.04, tall / 2), stuff.timber, h, q, 1)
    const i = Math.floor(h / 0.29),
      e = (fract(h / 0.29) - 0.5) * 0.29 - q * (chance(i, 4, 4) - 0.5) * 0.1
    if (i !== 3)
      put(
        Math.max(Math.hypot(p, e) - 0.036, Math.abs(q) - 0.31, -h, h - tall),
        stuff.wood,
        q,
        h,
        0.5 + 0.5 * chance(i, 1, 4),
      )
  }

// 板の橋。x の向きに 5 m、上面 z=2.4、幅 1.3 m。両端 x=±2.5 が足場の台へ付く。
export function scaffoldBridge(): Part {
  const top = {
    x0: -2.5,
    x1: 2.5,
    y0: -0.65,
    y1: 0.65,
    z: high,
    along: 'x',
    seed: 21,
    gone: [12],
    short: [6],
    rag: 0.2,
  } as const
  return build(
    [-2.7, -1.1, 1.2],
    [2.7, 1.1, 3.7],
    [
      {
        form: join(
          deck(top),
          poles([
            { a: [-2.6, 0.48, high - 0.16], b: [2.6, 0.48, high - 0.15], r: 0.1, bow: 0.03 },
            { a: [-2.6, -0.48, high - 0.15], b: [2.6, -0.48, high - 0.16], r: 0.105 },
            ...[-2.35, -0.2, 2.35].map((x): Pole => ({
              a: [x, -0.62, high - 0.3],
              b: [x + 0.03, -0.68, 3.42],
              r: 0.055,
            })),
            { a: [-2.3, 0.48, high - 0.25], b: [-1.1, 0.02, 1.4], r: 0.06 },
            { a: [2.3, 0.48, high - 0.25], b: [1.1, 0.02, 1.4], r: 0.06 },
            { a: [-1.2, 0, 1.42], b: [1.2, 0, 1.4], r: 0.075 },
            { a: [-0.05, 0, 1.4], b: [0, 0.45, high - 0.2], r: 0.055 },
          ]),
          wraps([
            { p: [-1.12, 0, 1.42], u: [1, 0, 0], r: 0.1, h: 0.2 },
            { p: [1.12, 0, 1.4], u: [1, 0, 0], r: 0.1, h: 0.2 },
          ]),
          ropes([
            { a: [-2.35, -0.68, 3.3], b: [-0.18, -0.68, 3.3], r: 0.04, sag: 0.16 },
            { a: [-0.18, -0.68, 3.3], b: [2.36, -0.68, 3.3], r: 0.04, sag: 0.22 },
            { a: [-2.35, -0.66, 2.9], b: [2.36, -0.66, 2.9], r: 0.032, sag: 0.16 },
          ]),
        ),
        floors: [floorOf(top)],
        solids: [
          {
            x: 0,
            y: -0.68,
            w: 4.8,
            d: 0.1,
            z0: high,
            z1: high + 0.9,
            look: false,
            open: true,
            stuff: 'wood',
          },
        ],
      },
    ],
    { moss: 0.12, seed: 21 },
  )
}

// 線路。y の向きに 3 m、軌条の間 0.7 m。端は y=±1.5。
export const rail = (): Part =>
  build(
    [-0.8, -1.5, -0.15],
    [0.8, 1.5, 0.3],
    [
      {
        form: join(
          track(-1.5, 1.5),
          ore([
            { x: 0.62, y: 0.35, z: 0, r: 0.1, seed: 4 },
            { x: -0.12, y: -0.9, z: 0, r: 0.09, seed: 7 },
          ]),
        ),
      },
    ],
    { moss: 0.12, seed: 4 },
    0.08,
  )
// 曲がった線路。(0, 1.5) から (1.5, 0) へ、半径 1.5 m の四分の一の円。
export const railBend = (): Part =>
  build(
    [-0.7, -0.7, -0.15],
    [1.5, 1.5, 0.3],
    [
      {
        form: (x, y, z) => {
          const p = 1.5 - x,
            q = 1.5 - y,
            l = Math.hypot(p, q),
            a = Math.atan2(q, p),
            n = clamp(Math.floor((a / half) * 4), 0, 3),
            e = (a - ((n + 0.5) / 4) * half) * l,
            id = chance(n, 3, 6)
          put(
            Math.max(
              Math.abs(e) - 0.1,
              Math.abs(l - 1.5 + 0.06 * (id - 0.5)) - 0.58,
              Math.abs(z) - 0.065,
            ),
            stuff.timber,
            l,
            e,
            id,
          )
          const g = Math.abs(l - 1.5) - 0.35
          put(
            Math.min(
              Math.max(Math.abs(g) - 0.034, Math.abs(z - 0.12) - 0.06),
              Math.max(Math.abs(g) - 0.06, Math.abs(z - 0.085) - 0.025),
            ),
            stuff.iron,
            0,
            0,
            z > 0.16 ? 1 : 0.4,
          )
        },
      },
    ],
    { moss: 0.12, seed: 9 },
    0.08,
  )

// 鉱車の箱。線路の上に乗り、長い向きは y。底へ向かって狭い。
const tub: Shape = (x, y, z) => {
  const far = Math.hypot(x, y, z - 0.7) - 1.1
  if (far > 0.4) {
    put(far, stuff.iron)
    return
  }
  const h = z - 0.42,
    wide = 0.4 + 0.13 * clamp(h / 0.72),
    deep = 0.62 + 0.14 * clamp(h / 0.72)
  const side = Math.abs(x) - wide > Math.abs(y) - deep,
    out = Math.max(Math.abs(x) - wide, Math.abs(y) - deep)
  const u = side ? y : x,
    row = Math.floor(z / 0.235),
    id = chance(row, side ? 1 : 2, x > 0 === side ? 4 : 7)
  put(
    Math.max(
      out + (Math.abs(fract(z / 0.235) - 0.5) > 0.45 ? 0.02 : 0),
      -h,
      h - 0.74,
      Math.min(-out - 0.06, h - 0.07),
    ),
    stuff.plank,
    u,
    z,
    0.15 + 0.6 * id,
  )
  // 鉄の帯と縁。
  put(Math.max(out - 0.03, Math.abs(h - 0.71) - 0.045, -out - 0.07), stuff.iron, 0, 0, 0.9)
  put(
    Math.max(
      out - 0.026,
      -out - 0.03,
      -h,
      h - 0.74,
      Math.min(
        Math.abs(Math.abs(u) - (side ? 0.42 : 0.24)) - 0.045,
        out + (side ? deep - Math.abs(y) : wide - Math.abs(x)) - 0.05,
      ),
    ),
    stuff.iron,
    0,
    0,
    0.5,
  )
  put(box(Math.abs(x) - 0.3, y, z - 0.37, 0.06, 0.72, 0.06), stuff.timber, y, z, 1)
  put(box(x, Math.abs(y) - 0.78, z - 0.37, 0.09, 0.07, 0.07), stuff.iron, 0, 0, 0.7)
  const w = Math.hypot(Math.abs(y) - 0.36, z - 0.33),
    a = Math.abs(x) - 0.36
  put(Math.max(Math.abs(w - 0.13) - 0.035, Math.abs(a) - 0.045), stuff.iron, 0, 0, 0.8)
  put(Math.max(w - 0.05, Math.abs(x) - 0.42), stuff.iron, 0, 0, 0.2)
  put(
    Math.max(
      Math.abs(fract((Math.atan2(z - 0.33, Math.abs(y) - 0.36) * 3) / Math.PI) - 0.5) * w - 0.02,
      w - 0.13,
      Math.abs(a) - 0.025,
    ),
    stuff.iron,
    0,
    0,
    0.5,
  )
}
export const mineCart = (): Part =>
  build(
    [-0.85, -1.1, -0.05],
    [0.85, 1.1, 1.65],
    [
      {
        form: join(
          tub,
          ore(
            pile(0, 0, 0.36, 0.58, 0.24, 17, 9).map((q, i) => ({
              ...q,
              z: q.z + 1.02,
              r: q.r * 0.85,
              lit: i === 3 || i === 8 || i === 12,
            })),
          ),
        ),
        solids: [{ x: 0, y: 0, w: 1.05, d: 1.6, z0: 0, z1: 1.2, stuff: 'wood', look: false }],
        glows: [{ x: 0, y: 0, z: 1.4, kind: 'blood', power: 0.5, reach: 2.6 }],
      },
    ],
    { moss: 0.1, seed: 3 },
    0.08,
  )
export const mineCartTipped = (): Part => {
  const t = 1.74,
    c = Math.cos(t),
    s = Math.sin(t)
  return build(
    [-1.3, -1.35, -0.15],
    [1.9, 1.35, 1.25],
    [
      {
        form: join(
          (x, y, z) => {
            const p = x + 0.35,
              q = z - 0.56
            tub(p * c - q * s, y + 0.08 * p, p * s + q * c)
          },
          ore(
            pile(1, 0.1, 0.75, 0.9, 0.42, 24, 14).map((q, i) => ({
              ...q,
              r: q.r * 0.95,
              lit: i % 8 === 2,
            })),
          ),
        ),
        solids: [
          { x: 0.1, y: 0, w: 1.3, d: 1.6, z0: 0, z1: 1.05, stuff: 'wood', look: false },
          { x: 1.05, y: 0.1, w: 0.7, d: 1.1, z0: 0, z1: 0.4, stuff: 'stone', look: false },
        ],
        glows: [{ x: 1.1, y: 0.2, z: 0.6, kind: 'blood', power: 0.5, reach: 2.6 }],
      },
    ],
    { moss: 0.1, seed: 3 },
    0.08,
  )
}

// 石を落とす木の樋。x=-2（z=2.45）で足場の台から受け、x=2（z=0.55）で落とす。
export function chuteWood(): Part {
  const slope = -0.475,
    long: Bit = move({ form: gutter(4.4, 0.46) }, 0, 0, 1.45, 0, slope)
  return build(
    [-2.4, -0.95, -0.6],
    [2.6, 1.05, 3.1],
    [
      long,
      {
        form: join(
          poles([
            { a: [-1.75, -0.72, -0.6], b: [-1.7, -0.54, 2.6], r: 0.09 },
            { a: [-1.75, 0.72, -0.6], b: [-1.7, 0.54, 2.7], r: 0.09 },
            { a: [0.1, -0.7, -0.6], b: [0.1, -0.54, 1.75], r: 0.08 },
            { a: [0.1, 0.7, -0.6], b: [0.1, 0.54, 1.8], r: 0.08 },
            { a: [1.6, -0.68, -0.6], b: [1.6, -0.54, 0.95], r: 0.075 },
            { a: [1.6, 0.68, -0.6], b: [1.6, 0.54, 1], r: 0.075 },
            { a: [-1.8, -0.68, 2.1], b: [-1.8, 0.68, 2.12], r: 0.07 },
            { a: [0.05, -0.66, 1.24], b: [0.05, 0.66, 1.26], r: 0.07 },
            { a: [-1.72, 0.7, 0.35], b: [0.06, 0.62, 1.15], r: 0.055 },
          ]),
          wraps([
            { p: [-1.72, 0.57, 2.12], r: 0.11 },
            { p: [0.1, 0.57, 1.26], r: 0.1 },
          ]),
          ore(pile(2.05, 0.1, 0.4, 0.62, 0.3, 14, 6)),
          ore([
            { x: -0.7, y: 0.12, z: 1.92, r: 0.15, seed: 4 },
            { x: 0.9, y: -0.15, z: 1.16, r: 0.17, seed: 9, lit: true },
          ]),
        ),
        solids: [
          { x: -1.35, y: 0, w: 1.3, d: 1.1, z0: 0, z1: 2.5, stuff: 'wood', look: false },
          { x: 0.7, y: 0, w: 2.8, d: 1.1, z0: 0, z1: 1.3, stuff: 'wood', look: false },
        ],
        glows: [{ x: 1.1, y: 0, z: 1.3, kind: 'blood', power: 0.35, reach: 2 }],
      },
    ],
    { moss: 0.15, seed: 7 },
  )
}

// 坑夫の札の板。坑へ入る者が裏返した札が、赤い側のまま残っている。正面は +y。
export function tagBoard(): Part {
  return build(
    [-1.75, -0.7, -0.5],
    [1.75, 0.9, 2.95],
    [
      {
        form: join(
          poles([
            { a: [-1.36, 0, -0.5], b: [-1.33, 0, 2.62], r: 0.095 },
            { a: [1.36, 0, -0.5], b: [1.39, 0, 2.56], r: 0.095 },
            { a: [-1.33, -0.55, -0.3], b: [-1.33, -0.06, 1.5], r: 0.06 },
          ]),
          boards({ a: [-1.3, 0], b: [1.32, 0], z0: 0.8, z1: 2.35, wide: 0.29, seed: 5 }),
          (x, y, z) => {
            if (Math.abs(x) > 1.35 || Math.abs(y - 0.06) > 0.4) return
            // 札を掛ける横木。
            for (const h of [2.18, 1.72, 1.26])
              put(box(x, y - 0.06, z - h, 1.28, 0.035, 0.04), stuff.timber, x, z, 0.9)
            const row = clamp(Math.round((2.18 - z - 0.14) / 0.46), 0, 2),
              i = clamp(Math.floor((x + 1.21) / 0.22), 0, 10),
              e = x + 1.21 - (i + 0.5) * 0.22,
              top = 2.18 - row * 0.46
            const has = chance(i, row, 4)
            put(Math.hypot(e, y - 0.12, z - top) - 0.022, stuff.iron, 0, 0, 1)
            if (has < 0.2) return
            const w = z - top + 0.17,
              lean = e + w * (chance(i, row, 7) - 0.5) * 0.5
            const d = Math.max(
              Math.abs(lean) - 0.07,
              Math.abs(w) - 0.125,
              Math.abs(y - 0.125) - 0.022,
            )
            if (has > 0.62) put(d, stuff.cloth, x, z, 0.8)
            else put(d, stuff.linen, x, z)
          },
          // 雨よけの小さな屋根。
          deck({
            x0: -1.6,
            x1: 1.6,
            y0: -0.4,
            y1: 0.02,
            z: 2.62,
            along: 'x',
            seed: 5,
            wide: 0.24,
            rag: 0.12,
          }),
          deck({
            x0: -1.6,
            x1: 1.6,
            y0: -0.05,
            y1: 0.42,
            z: 2.56,
            along: 'x',
            seed: 8,
            wide: 0.24,
            rag: 0.18,
            gone: [9],
          }),
          beam(-1.62, -0.05, 2.5, 1.62, 0.05, 2.6, stuff.timber, 0.8),
          // 落ちた札。
          beam(0.4, 0.45, -0.01, 0.58, 0.72, 0.035, stuff.cloth, 0.6),
          beam(-0.72, 0.52, -0.01, -0.58, 0.76, 0.03, stuff.linen, 0.6),
        ),
        solids: [{ x: 0, y: 0, w: 2.9, d: 0.24, z0: 0, z1: 2.4, stuff: 'wood' }],
      },
    ],
    { moss: 0.15, seed: 6 },
    0.08,
  )
}

// 縦穴の梯子。下は z=0、上は z=3 の踊り場（y=-1.45〜-0.12）。-y を向いて登る。上下へ 3 m ごとに継げる。
export function ladderShaft(): Part {
  const top = {
    x0: -0.85,
    x1: 0.85,
    y0: -1.45,
    y1: -0.12,
    z: 3,
    along: 'x',
    seed: 6,
    rag: 0.1,
  } as const
  return build(
    [-1.15, -1.7, -0.3],
    [1.15, 0.95, 4.3],
    [
      {
        form: join(
          deck(top),
          (x, y, z) => rungs(0, 0, 0, 3.95, 0.02)(y, x, z),
          poles([
            { a: [-0.85, 0.68, -0.3], b: [-0.85, 0.68, 3.1], r: 0.1 },
            { a: [0.85, 0.68, -0.3], b: [0.85, 0.68, 3], r: 0.1 },
            { a: [-0.85, -0.22, -0.3], b: [-0.85, -0.22, 4.1], r: 0.105 },
            { a: [0.85, -0.22, -0.3], b: [0.85, -0.22, 4.05], r: 0.105 },
            { a: [-0.85, -1.4, -0.3], b: [-0.85, -1.4, 2.9], r: 0.1 },
            { a: [0.85, -1.4, -0.3], b: [0.85, -1.4, 2.9], r: 0.1 },
            { a: [-1, -0.22, 2.84], b: [1, -0.22, 2.84], r: 0.09 },
            { a: [-1, -1.4, 2.84], b: [1, -1.4, 2.84], r: 0.09 },
            { a: [-0.85, -1.5, 2.72], b: [-0.85, 0.8, 2.72], r: 0.08 },
            { a: [0.85, -1.5, 2.72], b: [0.85, 0.8, 2.72], r: 0.08 },
            { a: [-0.9, 0.68, 0.2], b: [-0.9, -1.3, 2.4], r: 0.06 },
          ]),
          wraps([
            { p: [-0.85, -0.22, 2.8], r: 0.13, h: 0.26 },
            { p: [0.85, 0.68, 2.72], r: 0.12 },
          ]),
        ),
        floors: [floorOf(top)],
        climbs: [{ x: 0, y: 0.05, z0: 0, z1: 3, turn: -half }],
        solids: [
          ...(
            [
              [-0.85, 0.68],
              [0.85, 0.68],
              [-0.85, -1.4],
              [0.85, -1.4],
            ] as const
          ).map(([x, y]) => post(x, y, 2.8, 0.2)),
          post(-0.85, -0.22, 4, 0.2),
          post(0.85, -0.22, 4, 0.2),
          {
            x: 0,
            y: -0.14,
            w: 0.7,
            d: 0.1,
            z0: 0,
            z1: 2.6,
            stuff: 'wood',
            look: false,
            open: true,
          },
        ],
      },
    ],
    { moss: 0.1, seed: 11 },
  )
}
