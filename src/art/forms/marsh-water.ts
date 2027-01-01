import { build, join, move, within, type Shape } from '../bits.ts'
import { chance, fract } from '../grain.ts'
import { type Part } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { lampOver } from './veins.ts'
import { beam, deck, floorOf, poles, ropes, steps, wraps, type P, type Pole } from './timberwork.ts'

// 水を抜いた時に、杭が底まで届いて見える深さ。
const root = -2.5
export const pile = (x: number, y: number, z1: number, r = 0.12, lean = 0.04): Pole => ({
  a: [x, y, root],
  b: [x + lean, y - lean, z1],
  r,
  t: r * 0.9,
})

// 梁や杭から垂れる水草の束。位置、上端、長さ。
export function weeds(list: readonly (readonly [number, number, number, number])[]): Shape {
  const form: Shape = (x, y, z) => {
    for (const [a, b, c, l] of list) {
      const p = x - a,
        q = y - b,
        t = (c - z) / l
      const far = Math.hypot(p, q) - 0.45
      if (far > 0.3 || t < -0.2 || t > 1.2) continue
      const k = Math.floor((p + 0.4) / 0.13),
        long = 0.45 + 0.55 * chance(k, Math.floor(a * 7), 4),
        e = (fract((p + 0.4) / 0.13) - 0.5) * 0.13
      put(
        Math.max(
          Math.hypot(e, q - 0.08 * Math.sin(t * 6 + k)) - 0.05 * (1.15 - t / long),
          t - long,
          -t,
          Math.abs(p) - 0.4,
        ) * 0.8,
        stuff.dye,
        tone.moss,
        0.22 + 0.4 * t + 0.16 * chance(k, 3, 3),
        0.12,
      )
    }
  }
  const span = (f: (w: readonly [number, number, number, number]) => number) => list.map(f)
  return within(
    [
      Math.min(...span((w) => w[0])) - 0.5,
      Math.min(...span((w) => w[1])) - 0.5,
      Math.min(...span((w) => w[2] - w[3])),
    ],
    [
      Math.max(...span((w) => w[0])) + 0.5,
      Math.max(...span((w) => w[1])) + 0.5,
      Math.max(...span((w) => w[2])),
    ],
    form,
  )
}

// どれも上の面は z=0.9、幅 1.6 m。端 x=±1.5 で次の部品とつなぐ。
const z = 0.9
const bent = (x: number, y0: number, y1: number, seed: number): Pole[] => [
  pile(
    x,
    y0,
    z + (chance(seed, 1, 3) > 0.5 ? 0.42 : -0.04),
    0.125,
    0.05 * (chance(seed, 2, 3) - 0.5),
  ),
  pile(
    x,
    y1,
    z + (chance(seed, 4, 3) > 0.7 ? 0.5 : -0.04),
    0.125,
    0.05 * (chance(seed, 5, 3) - 0.5),
  ),
  { a: [x + 0.02, y0 - 0.22, z - 0.17], b: [x - 0.02, y1 + 0.24, z - 0.17], r: 0.085 },
]
const ties = (x: number, y0: number, y1: number) => [
  { p: [x, y0, z - 0.16] as P, r: 0.15, h: 0.22 },
  { p: [x, y1, z - 0.16] as P, r: 0.15, h: 0.22 },
]
export function pier(): Part {
  const d = {
    x0: -1.5,
    x1: 1.5,
    y0: -0.8,
    y1: 0.8,
    z,
    along: 'x',
    wide: 0.24,
    seed: 3,
    gone: [8],
    short: [3],
  } as const
  return build(
    [-1.65, -1.2, root],
    [1.65, 1.2, 1.7],
    [
      {
        form: join(
          deck(d),
          poles([
            ...bent(-0.75, -0.68, 0.66, 2),
            ...bent(0.78, -0.66, 0.68, 9),
            { a: [-1.55, -0.5, z - 0.1], b: [1.55, -0.52, z - 0.1], r: 0.06 },
            { a: [-1.55, 0.5, z - 0.1], b: [1.55, 0.5, z - 0.1], r: 0.06 },
          ]),
          wraps([...ties(-0.75, -0.68, 0.66), ...ties(0.78, -0.66, 0.68)]),
          weeds([[0.8, 0.72, 0.5, 0.7]]),
        ),
        floors: [floorOf(d)],
      },
    ],
    { moss: 0.55, seed: 3 },
  )
}
// 腕が -x と +y へ伸びる曲がり角。
export function pierCorner(): Part {
  const a = {
      x0: -1.5,
      x1: 0.8,
      y0: -0.8,
      y1: 0.8,
      z,
      along: 'x',
      wide: 0.25,
      seed: 14,
      short: [7],
    } as const,
    b = {
      x0: -0.8,
      x1: 0.8,
      y0: 0.8,
      y1: 1.5,
      z: z - 0.01,
      along: 'y',
      wide: 0.24,
      seed: 16,
    } as const
  return build(
    [-1.65, -1.2, root],
    [1.2, 1.65, 2],
    [
      {
        form: join(
          deck(a),
          deck(b),
          poles([
            pile(-0.7, -0.68, z - 0.04),
            pile(0.68, -0.68, z + 0.85, 0.14, 0.05),
            pile(0.7, 0.7, z + 0.4),
            pile(-0.72, 0.68, z - 0.04),
            { a: [-0.95, -0.66, z - 0.17], b: [0.95, -0.68, z - 0.17], r: 0.085 },
            { a: [-0.95, 0.7, z - 0.17], b: [0.95, 0.68, z - 0.17], r: 0.085 },
            { a: [-0.5, 0.5, z - 0.1], b: [-0.5, 1.55, z - 0.1], r: 0.06 },
            { a: [0.5, 0.5, z - 0.1], b: [0.5, 1.55, z - 0.1], r: 0.06 },
          ]),
          wraps([
            { p: [0.71, -0.7, z + 0.55], r: 0.15, h: 0.3 },
            { p: [0.71, 0.68, z - 0.16], r: 0.15, h: 0.22 },
            { p: [-0.7, -0.68, z - 0.16], r: 0.15, h: 0.22 },
          ]),
          ropes([{ a: [0.72, -0.72, z + 0.5], b: [1.05, -0.9, -0.2], r: 0.045, sag: -0.1 }]),
        ),
        floors: [floorOf(a), floorOf(b)],
      },
    ],
    { moss: 0.6, seed: 14 },
  )
}
// 中央が 1.2 m 抜けた桟橋。跳ぶか、水へ下りるか、板を渡さないと通れない。
export function pierBroken(): Part {
  const d = {
    x0: -1.5,
    x1: 1.5,
    y0: -0.8,
    y1: 0.8,
    z,
    along: 'x',
    wide: 0.24,
    seed: 22,
    gone: [5, 6, 7],
    short: [4, 8],
  } as const
  return build(
    [-1.75, -1.3, root],
    [1.75, 1.6, 1.7],
    [
      {
        form: join(
          deck(d),
          poles([
            ...bent(-1.05, -0.68, 0.66, 5),
            ...bent(1.1, -0.66, 0.68, 7),
            { a: [-1.55, -0.5, z - 0.1], b: [-0.2, -0.46, z - 0.16], r: 0.06 },
            { a: [-1.55, 0.5, z - 0.1], b: [0.5, 0.62, z - 0.62], r: 0.06 },
            { a: [0.45, -0.5, z - 0.12], b: [1.55, -0.52, z - 0.1], r: 0.06 },
            { a: [0.7, 0.5, z - 0.1], b: [1.55, 0.5, z - 0.1], r: 0.06 },
            { a: [0.02, -0.66, root], b: [0.3, -1.05, 0.55], r: 0.13 },
          ]),
          wraps([...ties(-1.05, -0.68, 0.66), ...ties(1.1, -0.66, 0.68)]),
          // 水へ落ちた板。
          move(
            { form: beam(-0.75, -0.13, -0.06, 0.75, 0.13, 0.06, stuff.plank, 0.6) },
            0.05,
            0.95,
            0.06,
            0.6,
            0.06,
          ).form,
          move(
            { form: beam(-0.6, -0.13, -0.065, 0.6, 0.13, 0.065, stuff.plank, 0.3) },
            -0.08,
            -0.15,
            0.36,
            0.35,
            -0.6,
          ).form,
        ),
        floors: [
          { x: -1.0, y: 0, w: 1, d: 1.6, z, stuff: 'wood' },
          { x: 1.05, y: 0, w: 0.9, d: 1.6, z, stuff: 'wood' },
        ],
      },
    ],
    { moss: 0.62, seed: 22 },
  )
}
// 桟橋から地面へ下りる板階段。-x の端が z=0.9、+x の端が地面。
export function pierStair(): Part {
  const d = { x0: -1.5, x1: -0.35, y0: -0.8, y1: 0.8, z, along: 'x', wide: 0.24, seed: 31 } as const
  return build(
    [-1.65, -1.2, root],
    [1.75, 1.2, 2.1],
    [
      steps({
        x: 1.5,
        y: 0,
        turn: Math.PI,
        run: 1.88,
        z0: 0,
        z1: z - 0.03,
        wide: 1.4,
        seed: 4,
        rail: true,
      }),
      {
        form: join(
          deck(d),
          poles([
            ...bent(-0.95, -0.68, 0.66, 4),
            pile(-0.4, -0.66, z + 0.95, 0.12),
            pile(-0.4, 0.66, z - 0.04),
          ]),
          wraps(ties(-0.95, -0.68, 0.66)),
        ),
        floors: [floorOf(d)],
      },
    ],
    { moss: 0.6, seed: 31 },
  )
}
// 桟橋の脇に立つ灯り。杭は、ほかの桟橋と同じ深さまで届かせる。
const leg = poles([{ a: [0, 0, root], b: [0, 0, 0.4], r: 0.13, t: 0.11 }])
export const pierLamp: Part = lampOver(leg, root)
// 泥の上に寝かせた低い板道。長さ 3 m、幅 1.2 m、z=0.35。
export function boardwalk(): Part {
  const d = {
    x0: -1.5,
    x1: 1.5,
    y0: -0.6,
    y1: 0.6,
    z: 0.35,
    along: 'x',
    wide: 0.27,
    seed: 41,
    rag: 0.24,
    gone: [9],
  } as const
  return build(
    [-1.65, -0.95, -0.8],
    [1.65, 0.95, 0.9],
    [
      {
        form: join(
          deck(d),
          poles([
            { a: [-1.55, -0.4, 0.23], b: [1.55, -0.38, 0.22], r: 0.075 },
            { a: [-1.55, 0.4, 0.22], b: [1.55, 0.42, 0.23], r: 0.075 },
            { a: [-0.9, -0.5, -0.8], b: [-0.92, -0.55, 0.32], r: 0.085 },
            { a: [-0.95, 0.55, -0.8], b: [-0.9, 0.52, 0.52], r: 0.085 },
            { a: [0.9, -0.5, -0.8], b: [0.95, -0.56, 0.58], r: 0.085 },
            { a: [0.88, 0.52, -0.8], b: [0.9, 0.5, 0.3], r: 0.085 },
          ]),
        ),
        floors: [floorOf(d)],
      },
    ],
    { moss: 0.7, grass: 0.1, seed: 41 },
  )
}
// 葦原で途切れた板道。折れた板が杭に引っ掛かり、横木は新しい板を受ける所まで残る。
export function boardwalkEnd(): Part {
  const d = {
    x0: -0.95,
    x1: 0.9,
    y0: -0.6,
    y1: 0.6,
    z: 0,
    along: 'x',
    wide: 0.27,
    seed: 53,
    short: [6],
  } as const
  return build(
    [-1.1, -1, -0.8],
    [1.6, 1.1, 0.85],
    [
      {
        form: join(
          deck(d),
          poles([
            { a: [-1, -0.46, -0.13], b: [0.89, -0.44, -0.13], r: 0.08 },
            { a: [-1, 0.46, -0.13], b: [0.89, 0.45, -0.13], r: 0.08 },
            { a: [0.95, -0.85, -0.15], b: [0.95, 0.85, -0.15], r: 0.1 },
            { a: [0.84, -0.65, -0.8], b: [0.81, -0.7, 0.64], r: 0.12 },
            { a: [0.82, 0.65, -0.8], b: [0.88, 0.72, 0.28], r: 0.11 },
          ]),
          wraps([{ p: [0.81, -0.7, 0.39], r: 0.11, h: 0.17 }]),
          ropes([{ a: [0.81, -0.7, 0.4], b: [1.48, -0.85, -0.28], sag: 0.14 }]),
          move(
            { form: beam(-0.6, -0.12, -0.05, 0.6, 0.12, 0.05, stuff.plank) },
            0.71,
            0.65,
            0.08,
            0.38,
            -0.44,
          ).form,
        ),
        floors: [floorOf(d)],
      },
    ],
    { moss: 0.7, seed: 53 },
  )
}
export function boardwalkPatch(): Part {
  const d = {
    x0: -1.5,
    x1: 1.5,
    y0: -0.6,
    y1: 0.6,
    z: 0,
    along: 'y',
    wide: 0.3,
    thick: 0.09,
    rag: 0.04,
    seed: 58,
  } as const
  const nails = [-1.4, 1.4].flatMap((x) =>
    [-0.45, -0.15, 0.15, 0.45].map((y) =>
      beam(x - 0.04, y - 0.04, -0.06, x + 0.04, y + 0.04, 0.025, stuff.nail),
    ),
  )
  return build(
    [-1.6, -0.7, -0.2],
    [1.6, 0.7, 0.12],
    [{ form: join(deck(d), ...nails), floors: [floorOf(d)] }],
  )
}
