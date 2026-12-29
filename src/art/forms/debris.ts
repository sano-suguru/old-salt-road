import { build, join } from '../bits.ts'
import { chance, cloud } from '../grain.ts'
import type { Part } from '../part.ts'
import { box, course, masonry, put, stuff } from '../shapes.ts'
import { Mason } from './fortress-kit.ts'
import { deck, poles, ropes, wraps, type P, type Pole } from './timberwork.ts'

// 崩れて落ちる途中の物と、落ちた後にそのまま残る物。どれも重さの中心を原点に置く。

// 折れ口のささくれ。+x の端に付ける。
const snapped = (x: number, y: number, z: number, r: number, seed: number): Pole[] =>
  Array.from({ length: 5 }, (_, i) => {
    const a = i * 1.26 + seed,
      out = 0.16 + 0.22 * chance(i, seed, 5)
    return {
      a: [x - 0.12, y + Math.cos(a) * r * 0.5, z + Math.sin(a) * r * 0.5] as P,
      b: [x + out, y + Math.cos(a) * r * 0.8, z + Math.sin(a) * r * 0.8] as P,
      r: r * 0.42,
      t: 0.012,
      stuff: stuff.wood,
      s: 0.9,
    }
  })
// 真ん中で折れた足場の片側。折れ口は +x。
export function scaffoldHalf(): Part {
  return build(
    [-1.55, -1.05, -0.4],
    [1.6, 1.05, 1.25],
    [
      {
        form: join(
          deck({
            x0: -1.25,
            x1: 1.2,
            y0: -0.65,
            y1: 0.65,
            z: 0,
            along: 'x',
            seed: 21,
            gone: [3, 8],
            short: [5, 7],
            rag: 0.34,
          }),
          poles([
            { a: [-1.35, 0.48, -0.16], b: [0.85, 0.48, -0.15], r: 0.1 },
            { a: [-1.35, -0.48, -0.15], b: [1.15, -0.48, -0.16], r: 0.105 },
            { a: [-1.05, -0.62, -0.3], b: [-1, -0.7, 1.02], r: 0.055 },
            { a: [0.75, -0.62, -0.3], b: [0.98, -0.74, 0.92], r: 0.055 },
            ...snapped(0.85, 0.48, -0.15, 0.1, 1),
            ...snapped(1.15, -0.48, -0.16, 0.105, 4),
          ]),
          wraps([{ p: [-1.02, -0.66, 0.85], r: 0.09, h: 0.12 }]),
          ropes([{ a: [-1, -0.7, 0.9], b: [0.96, -0.74, 0.82], r: 0.04, sag: 0.34 }]),
        ),
      },
    ],
    { moss: 0.12, seed: 21 },
  )
}
// 折れて落ちた橋の半分。欄干が片側に残る。折れ口は +x。
export function bridgeHalf(): Part {
  return build(
    [-1.65, -1.65, -0.45],
    [1.75, 1.65, 1.2],
    [
      {
        form: join(
          deck({
            x0: -1.35,
            x1: 1.3,
            y0: -1.28,
            y1: 1.28,
            z: 0,
            along: 'x',
            wide: 0.27,
            thick: 0.1,
            seed: 23,
            gone: [8],
            short: [6, 9],
            rag: 0.26,
          }),
          poles([
            { a: [-1.45, 1.04, -0.2], b: [0.8, 1.04, -0.2], r: 0.1 },
            { a: [-1.45, -1.04, -0.2], b: [1.2, -1.04, -0.2], r: 0.1 },
            { a: [-0.8, -1.32, -0.35], b: [-0.78, -1.36, 0.95], r: 0.055 },
            { a: [-1.4, -1.35, 0.85], b: [0.75, -1.38, 0.8], r: 0.045 },
            ...snapped(0.8, 1.04, -0.2, 0.1, 2),
            ...snapped(1.2, -1.04, -0.2, 0.1, 5),
          ]),
        ),
      },
    ],
    { moss: 0.4, seed: 15 },
  )
}
// 壁から剥がれた石積みの塊。目地が残る。
export function wallChunk(): Part {
  return build(
    [-0.75, -0.4, -0.6],
    [0.75, 0.4, 0.6],
    [
      {
        form: (x, y, z) => {
          const torn = (cloud(x * 2.6, y * 2, z * 2.6) - 0.5) * 0.34
          put(
            Math.max(box(x, y, z, 0.62, 0.26, 0.46), Math.hypot(x * 0.82, z * 1.15) - 0.52 + torn) +
              masonry(x + 3, z + 4, 0.27, 0.46, 7),
            stuff.stone,
            x,
            z,
            course.id,
          )
        },
      },
    ],
    { moss: 0.16, seed: 7 },
    0.16,
  )
}
// 折れて落ちたあばら骨。
export function ribShard(): Part {
  const m = new Mason(277)
  m.bone(
    [
      [-1.5, 0, -0.2],
      [-0.6, 0.1, 0.12],
      [0.5, 0.05, 0.14],
      [1.6, -0.12, -0.22],
    ],
    0.34,
    0.15,
    { seed: 6 },
  )
  return m.part({ moss: 0 })
}
