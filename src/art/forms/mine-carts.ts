import { build, join, move, type Bit, type Shape } from '../bits.ts'
import { chance, clamp, fract } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, put, stuff } from '../shapes.ts'
import { gutter, ore, pile } from './mine.ts'
import { track } from './mine-stone.ts'
import { beam, boards, deck, poles, wraps } from './timberwork.ts'

const half = Math.PI / 2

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
  put(box(x, Math.abs(y) - 0.76, z - 0.37, 0.09, 0.07, 0.07), stuff.iron, 0, 0, 0.7)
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
          ore(pile(0, 0, 0.36, 0.58, 0.24, 17, 9, { z: 1.02, size: 0.85, lit: [3, 8, 12] })),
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
          ore(pile(1, 0.1, 0.75, 0.9, 0.42, 24, 14, { size: 0.95, lit: [2, 10, 18] })),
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
