import { build, join, move, type Bit } from '../bits.ts'
import { chance, clamp } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, put, stuff } from '../shapes.ts'
import { gutter, ore, pile } from './mine.ts'
import { beam, boards, deck, poles, wraps } from './timberwork.ts'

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
