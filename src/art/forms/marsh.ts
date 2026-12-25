import { build, dwelling, join, move, type Bit, type Shape } from '../bits.ts'
import { chance, cloud, fract } from '../grain.ts'
import type { Part } from '../part.ts'
import { dye, egg, hull as solid, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import {
  beam,
  boards,
  deck,
  floorOf,
  net,
  pent,
  poles,
  ropes,
  steps,
  wallOf,
  wraps,
  type Pole,
} from './timberwork.ts'

// ---- 杭の上の家 ----
// 床下の杭は泥の中 z=-1.6 まで作る。戸の外の台と階段も床と同じ寸法から決める。
const half = Math.PI / 2
const post = (x: number, y: number, z1: number, r = 0.11, lean = 0.05): Pole => ({
  a: [x, y, -1.6],
  b: [x + lean, y - lean * 0.6, z1],
  r,
  t: r * 0.88,
})
// 切妻の小さな屋根。大きな屋根へ差し込む側は clip で落とす。
const gablet = (
  o: { y0: number; y1: number; half: number; ridge: number; eave: number; seed: number },
  clip?: (x: number, y: number, z: number) => number,
): Shape => {
  const side = (s: number) =>
    pent({
      x0: o.y0,
      x1: o.y1,
      y0: 0,
      z0: o.ridge,
      y1: s * o.half,
      z1: o.eave,
      cover: 'reed',
      seed: o.seed + s,
      ...(clip ? { clip: (u: number, v: number, z: number) => clip(v, u, z) } : {}),
    })
  const [a, b] = [side(1), side(-1)]
  const cap: Pole = {
    a: [o.y0, 0, o.ridge + 0.1],
    b: [o.y1, 0, o.ridge + 0.1],
    r: 0.17,
    t: 0.17,
    stuff: stuff.thatch,
  }
  const top = poles([cap])
  return (x, y, z) => {
    a(y, x, z)
    b(y, x, z)
    if (!clip || clip(x, y, z) < 0) top(y, x, z)
  }
}
// 干した魚。頭を下に、尾で吊る。
const fish =
  (list: readonly (readonly [number, number, number])[]): Shape =>
  (x, y, z) => {
    for (const [a, b, c] of list) {
      const p = x - a,
        q = y - b,
        r = z - c
      if (p * p + q * q + r * r > 0.5) continue
      dye(egg(p, q, r + 0.26, 0.05, 0.075, 0.2), tone.pallor, 0.5 + r * 0.7, 0.2)
      dye(rod(p, q, r, [0, -0.06, 0], [0, 0.06, -0.02], 0.035), tone.pallor, 0.34, 0.1)
      dye(rod(p, q, r, [0, 0, 0], [0, 0, -0.12], 0.034), tone.pallor, 0.4, 0.1)
    }
  }

// 葦の急な屋根の家。正面に屋根付きの台、右に板囲いの物置。
export function stiltA(): Part {
  const lift = 1.6,
    top = lift + 0.08
  const main = dwelling({
    long: 2.7,
    deep: 2.05,
    floors: 1,
    tall: 2.5,
    pitch: 0.98,
    sag: 0.3,
    lean: 0.03,
    seed: 4,
    base: 'plank',
    upper: 'plank',
    roof: 'thatch',
    lift,
    plan: [{ cut: 'x', at: 0.7, door: 0.5, wide: 1.15, a: '居間', b: '寝床' }],
    openings: [
      { side: 0, u: -0.7, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: 1.6, z: 1.05, w: 0.8, h: 0.75, fit: 'open' },
      { side: 1, u: 0.2, z: 1, w: 0.85, h: 0.85, fit: 'open' },
      { side: 2, u: -1.2, z: 1.1, w: 0.75, h: 0.7, fit: 'boarded' },
    ],
  })
  const porch = {
    x0: -1.9,
    x1: 2.2,
    y0: 1.95,
    y1: 3.4,
    z: top,
    along: 'x',
    seed: 3,
    short: [12],
  } as const
  const store = {
    x0: 2.7,
    x1: 4.05,
    y0: -1.7,
    y1: 0.9,
    z: top - 0.25,
    along: 'y',
    seed: 8,
  } as const
  const right = {
    a: [4.05, -1.7],
    b: [4.05, 0.9],
    z0: top - 0.3,
    z1: top + 1.35,
    z2: top + 1.2,
    rag: 0.12,
    seed: 5,
  } as const
  const back = {
    a: [2.75, -1.68],
    b: [4.05, -1.68],
    z0: top - 0.3,
    z1: top + 1.9,
    z2: top + 1.35,
    seed: 6,
    gone: [3],
  } as const
  const front: Bit = {
    form: join(
      deck(porch),
      poles([
        post(-1.75, 3.25, 3.9, 0.12),
        post(0.5, 3.3, top),
        post(2.05, 3.25, 3.55, 0.12),
        { a: [-2, 3.2, top - 0.2], b: [2.4, 3.2, top - 0.17], r: 0.085 },
        { a: [-2.05, 3.2, 3.72], b: [2.45, 3.18, 3.42], r: 0.07, bow: 0.05 },
        { a: [0.5, 3.24, 2.62], b: [2.3, 3.24, 2.56], r: 0.05 },
      ]),
      wraps([
        { p: [-1.7, 3.2, 3.68], r: 0.13, h: 0.22 },
        { p: [2.1, 3.2, 3.42], r: 0.13, h: 0.22 },
        { p: [-1.72, 3.22, top - 0.2], r: 0.15, h: 0.24 },
        { p: [2.07, 3.22, top - 0.2], r: 0.15, h: 0.24 },
      ]),
      pent({
        x0: -1.95,
        x1: 2.45,
        y0: 1.95,
        z0: 4.45,
        y1: 3.65,
        z1: 3.55,
        cover: 'reed',
        seed: 2,
        holes: [[1.5, 1.2, 0.55]],
      }),
      net({ a: [0.7, 3.24, 2.6], b: [2.05, 3.24, 2.55], drop: 1.1, sag: 0.12, seed: 4 }),
      deck(store),
      boards(right),
      boards(back),
      poles([post(4, -1.6, top + 1.5, 0.1), post(4, 0.82, top + 1.5, 0.1)]),
      fish([
        [-0.9, 3.2, 3.5],
        [-0.55, 3.2, 3.48],
        [0.1, 3.2, 3.44],
      ]),
    ),
    floors: [floorOf(porch), floorOf(store)],
    solids: [wallOf(right), wallOf(back)],
  }
  const lid = move(
    {
      form: pent({
        x0: -1.05,
        x1: 1.95,
        y0: 0,
        z0: 0,
        y1: 1.75,
        z1: -0.75,
        cover: 'plank',
        seed: 7,
      }),
    },
    2.62,
    0,
    top + 2.15,
    -half,
  )
  return build(
    [-4.3, -2.75, -1.6],
    [4.75, 4, 7.7],
    [
      main,
      front,
      lid,
      steps({
        x: -4.05,
        y: 2.75,
        turn: 0,
        run: 2.15,
        z0: 0,
        z1: top - 0.05,
        wide: 1.1,
        seed: 2,
        rail: true,
        gone: [4],
      }),
    ],
    { moss: 0.62, ivy: 0.05, seed: 3 },
  )
}

// 細く高い2階建て。上の階から張り出した台があり、水側へ傾く。
export function stiltB(): Part {
  const lift = 1.45,
    top = lift + 0.08,
    up = lift + 2.45
  const main = dwelling({
    long: 2.15,
    deep: 2.1,
    floors: 2,
    tall: 2.45,
    jetty: 0.35,
    pitch: 1.12,
    sag: 0.18,
    lean: -0.055,
    seed: 11,
    base: 'plank',
    upper: 'plank',
    roof: 'thatch',
    lift,
    plan: ['台所', '寝室'],
    flights: [{ floor: 0, x: 1.6, y: -1.38, turn: 2, run: 2.6 }],
    openings: [
      { side: 3, u: 0.85, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: -0.7, z: 0.95, w: 1, h: 0.85, fit: 'open' },
      { side: 0, u: 0.75, z: 2.55, w: 1.15, h: 2.05, fit: 'open' },
      { side: 1, u: -0.2, z: 3.4, w: 0.8, h: 0.9, fit: 'open' },
      { side: 2, u: 0.9, z: 3.5, w: 0.7, h: 0.8, fit: 'boarded' },
    ],
  })
  const porch = { x0: 2.1, x1: 3.55, y0: -1.3, y1: 1.75, z: top, along: 'y', seed: 5 } as const
  const loft = {
    x0: -0.35,
    x1: 2.05,
    y0: 2.4,
    y1: 3.65,
    z: up + 0.04,
    along: 'x',
    seed: 9,
    gone: [1],
  } as const
  const guard: Bit = {
    form: join(
      deck(porch),
      deck(loft),
      poles([
        post(3.4, 1.6, 3.6, 0.12, -0.04),
        post(3.42, -1.15, 3.55, 0.12, -0.05),
        { a: [3.4, -1.4, 3.5], b: [3.37, 1.9, 3.52], r: 0.065 },
        { a: [3.4, -1.4, top - 0.18], b: [3.4, 1.8, top - 0.18], r: 0.085 },
        { a: [3.4, -1.2, top + 0.86], b: [3.38, 0.6, top + 0.9], r: 0.045 },
        // 上の台を受ける斜めの突っ張り。
        { a: [-0.25, 2.2, up - 1.15], b: [-0.2, 3.5, up - 0.12], r: 0.085 },
        { a: [1.9, 2.2, up - 1.15], b: [1.92, 3.5, up - 0.12], r: 0.085 },
        { a: [-0.45, 3.5, up - 0.1], b: [2.2, 3.5, up - 0.1], r: 0.08 },
        { a: [-0.3, 3.55, up - 0.2], b: [-0.34, 3.6, up + 1.05], r: 0.06 },
        { a: [0.9, 3.55, up - 0.2], b: [0.9, 3.62, up + 0.95], r: 0.055 },
        { a: [1.98, 3.55, up - 0.2], b: [2.05, 3.6, up + 1.8], r: 0.065 },
        { a: [-0.45, 3.6, up + 0.92], b: [2.2, 3.6, up + 0.86], r: 0.05, bow: 0.05 },
        // 荷を吊り上げる腕。
        { a: [2.02, 2.3, up + 1.62], b: [2.06, 4.35, up + 1.85], r: 0.075 },
      ]),
      wraps([
        { p: [2.03, 3.6, up + 1.72], r: 0.1, h: 0.2 },
        { p: [3.38, 1.55, 3.5], r: 0.13, h: 0.2 },
        { p: [3.38, -1.15, 3.5], r: 0.13, h: 0.2 },
      ]),
      ropes([{ a: [2.06, 4.25, up + 1.82], b: [2.06, 4.25, 1.5], r: 0.04 }]),
      (x, y, z) => {
        // 吊ったままの籠。
        const p = x - 2.06,
          q = y - 4.25,
          r = z - 1.28,
          l = Math.hypot(p, q)
        put(
          Math.max(l - 0.26 - r * 0.2, Math.abs(r) - 0.2, Math.min(0.2 + r * 0.2 - l, -0.13 - r)),
          stuff.rope,
          r,
          0,
        )
      },
      net({ a: [-0.3, 3.62, up + 0.95], b: [0.9, 3.64, up + 0.9], drop: 1.5, sag: 0.1, seed: 8 }),
    ),
    floors: [floorOf(porch), floorOf(loft)],
    solids: [
      {
        x: 0.85,
        y: 3.6,
        w: 2.5,
        d: 0.12,
        z0: up,
        z1: up + 0.95,
        look: false,
        open: true,
        stuff: 'wood',
      },
    ],
  }
  const lid = move(
    {
      form: pent({
        x0: -1.85,
        x1: 1.6,
        y0: 0,
        z0: 0,
        y1: 1.55,
        z1: -0.5,
        cover: 'shingle',
        seed: 3,
      }),
    },
    2.1,
    0,
    top + 2.5,
    -half,
  )
  return build(
    [-3.2, -2.9, -1.6],
    [4.1, 4.75, 12.2],
    [
      main,
      guard,
      lid,
      steps({
        x: 2.8,
        y: 3.7,
        turn: -half,
        run: 1.95,
        z0: 0,
        z1: top - 0.05,
        wide: 1.05,
        seed: 6,
        rail: true,
      }),
    ],
    { moss: 0.5, ivy: 0.1, seed: 11 },
  )
}

// 煙突のある母屋に、網を編む棟を直角につないだ家。棟が鉤の形に折れる。
export function stiltC(): Part {
  const lift = 1.95,
    top = lift + 0.08,
    back = -1.75
  const pitch = 0.88,
    deep = 1.95,
    tall = 2.5
  const main = dwelling({
    long: 3.3,
    deep,
    floors: 1,
    tall,
    pitch,
    sag: 0.26,
    seed: 21,
    base: 'plank',
    upper: 'plank',
    roof: 'thatch',
    lift,
    chimney: true,
    hearth: { side: 1, u: -0.35 },
    plan: [{ cut: 'x', at: -0.05, door: -0.55, wide: 1.15, a: '居間', b: '寝室' }],
    openings: [
      { side: 0, u: -1.1, z: 0, w: 1.3, h: 2.05, fit: 'passage' },
      { side: 0, u: 2.1, z: 1, w: 0.9, h: 0.85, fit: 'open' },
      { side: 2, u: -1.5, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 3, u: 0.1, z: 1, w: 0.8, h: 0.9, fit: 'open' },
    ],
  })
  const wing = dwelling({
    long: 1.75,
    deep: 1.6,
    floors: 1,
    tall: 2.3,
    pitch: 0.92,
    sag: 0.14,
    seed: 33,
    base: 'plank',
    upper: 'plank',
    roof: 'thatch',
    lift,
    plan: ['網を編む部屋'],
    openings: [
      { side: 1, u: 0, z: 0, w: 1.3, h: 2.05, fit: 'passage' },
      { side: 3, u: 0.35, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 2, u: 0.2, z: 0.9, w: 1.2, h: 0.9, fit: 'open' },
      { side: 0, u: 0.3, z: 1, w: 0.7, h: 0.75, fit: 'boarded' },
    ],
  })
  const wx = -1.1,
    wy = back + deep + 1.75
  // 折れた角で、低い棟を母屋の屋根へ差し込む。
  const slope = (_: number, y: number, z: number) =>
    -((z - lift - tall - (deep - Math.abs(y - back)) * Math.tan(pitch)) * Math.cos(pitch) - 0.05)
  const joint = gablet(
    {
      y0: back + 0.4,
      y1: back + deep + 0.3,
      half: 1.9,
      ridge: lift + 2.3 + 1.6 * Math.tan(0.92) + 0.02,
      eave: lift + 1.95,
      seed: 6,
    },
    slope,
  )
  const porch = {
    x0: -2.4,
    x1: 0.88,
    y0: wy + 1.7,
    y1: wy + 2.85,
    z: top,
    along: 'x',
    seed: 4,
    short: [3],
  } as const
  const step = {
    x0: -2.1,
    x1: -0.9,
    y0: back - deep - 1.05,
    y1: back - deep + 0.05,
    z: top,
    along: 'x',
    seed: 14,
  } as const
  return build(
    [-4.2, -5.4, -1.6],
    [4.2, 5, 8.4],
    [
      move(main, 0, back),
      move(wing, wx, wy, 0, half),
      move({ form: joint }, wx, 0),
      {
        form: join(
          deck(porch),
          deck(step),
          poles([
            post(-2.25, porch.y1 - 0.15, top + 1.05),
            post(-1.2, porch.y1 - 0.15, top),
            post(0.65, porch.y1 - 0.15, top + 1.15),
            {
              a: [-2.5, porch.y1 - 0.18, top - 0.18],
              b: [0.95, porch.y1 - 0.18, top - 0.15],
              r: 0.085,
            },
            {
              a: [-1.35, porch.y1 - 0.12, top + 0.86],
              b: [0.85, porch.y1 - 0.12, top + 0.95],
              r: 0.05,
              bow: 0.04,
            },
            post(-2, step.y0 + 0.12, top),
            post(-1, step.y0 + 0.12, top + 1.4, 0.09),
          ]),
          net({
            a: [-1.2, porch.y1 - 0.08, top + 0.92],
            b: [0.6, porch.y1 - 0.08, top + 0.95],
            drop: 1.6,
            sag: 0.05,
            seed: 12,
          }),
          wraps([
            { p: [0.68, porch.y1 - 0.15, top + 0.92], r: 0.12, h: 0.2 },
            { p: [-2.22, porch.y1 - 0.17, top - 0.16], r: 0.14, h: 0.24 },
          ]),
        ),
        floors: [floorOf(porch), floorOf(step)],
        solids: [
          {
            x: -0.3,
            y: porch.y1 - 0.1,
            w: 2.1,
            d: 0.12,
            z0: top,
            z1: top + 0.95,
            look: false,
            open: true,
            stuff: 'wood',
          },
        ],
        // 裏口からは梯子で水へ下りる。
        climbs: [{ x: -1.5, y: step.y0 - 0.12, z0: 0, z1: top, turn: half }],
      },
      {
        form: poles([
          { a: [-1.75, step.y0 - 0.42, -0.8], b: [-1.75, step.y0 - 0.02, top + 0.75], r: 0.05 },
          { a: [-1.25, step.y0 - 0.42, -0.8], b: [-1.25, step.y0 - 0.02, top + 0.7], r: 0.05 },
          ...Array.from({ length: 7 }, (_, i): Pole => {
            const t = (i + 1.6) / 10
            return {
              a: [-1.8, step.y0 - 0.42 + 0.4 * t - 0.02, -0.8 + (top + 1.5) * t],
              b: [
                -1.2,
                step.y0 - 0.42 + 0.4 * t - 0.02,
                -0.8 + (top + 1.5) * t + 0.04 * (chance(i, 1, 2) - 0.5),
              ],
              r: 0.042,
            }
          }),
        ]),
      },
      steps({
        x: 3.25,
        y: wy + 2.25,
        turn: Math.PI,
        run: 2.4,
        z0: 0,
        z1: top - 0.05,
        wide: 1.1,
        seed: 9,
        rail: true,
      }),
    ],
    { moss: 0.55, ivy: 0.08, seed: 21 },
  )
}

// 杭が折れて右半分が沈んだ家。傾いた部屋へも床づたいに入れる。
export function stiltD(): Part {
  const lift = 1.55,
    top = lift + 0.08,
    fall = -0.21
  const shared = {
    floors: 1,
    tall: 2.45,
    pitch: 0.94,
    base: 'plank',
    upper: 'plank',
    roof: 'thatch',
    lift,
  } as const
  const sound = dwelling({
    ...shared,
    long: 1.85,
    deep: 2.05,
    sag: 0.1,
    lean: -0.02,
    seed: 41,
    plan: ['居間'],
    openings: [
      { side: 1, u: 0.5, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: 0.1, z: 1, w: 0.95, h: 0.85, fit: 'open' },
      { side: 3, u: 0.1, z: 0, w: 1.7, h: 2.15, fit: 'passage' },
    ],
  })
  const sunk = dwelling({
    ...shared,
    long: 1.85,
    deep: 2,
    sag: 0.5,
    lean: 0.05,
    seed: 46,
    plan: ['傾いた寝室'],
    ruin: [
      [1.9, 1.5, 3.5, 1.35],
      [1.2, -1.2, 4.4, 0.8],
    ],
    openings: [
      { side: 1, u: 0.1, z: 0, w: 1.7, h: 2.15, fit: 'passage' },
      { side: 2, u: -0.4, z: 1, w: 0.9, h: 0.85, fit: 'open' },
      { side: 0, u: -0.6, z: 1.05, w: 0.8, h: 0.8, fit: 'boarded' },
    ],
  })
  const porch = { x0: -4.6, x1: -3.55, y0: -0.7, y1: 1.7, z: top, along: 'y', seed: 5 } as const
  return build(
    [-5.2, -3, -1.6],
    [4.6, 4, 7.4],
    [
      move(sound, -1.75, 0),
      move(sunk, 1.98, 0, fall * 1.85, 0, fall),
      {
        form: join(
          deck(porch),
          poles([
            post(-4.45, 1.55, top + 1.1),
            post(-4.45, -0.55, top + 1.05),
            { a: [-4.45, -0.8, top - 0.18], b: [-4.45, 1.8, top - 0.18], r: 0.085 },
            { a: [-4.47, -0.7, top + 0.88], b: [-4.47, 1.75, top + 0.94], r: 0.05, bow: 0.04 },
            // 沈む側を支えようとして立てた突っ張りと、折れた杭。
            { a: [2.4, 3.3, -1.2], b: [2.05, 2.1, 2.9], r: 0.11, bow: 0.08 },
            { a: [3.3, 3.1, -1.2], b: [2.95, 2.05, 2.45], r: 0.1, bow: -0.06 },
            { a: [4.2, 1.7, -1.6], b: [4.32, 1.6, 0.55], r: 0.13 },
            { a: [0.1, 2.35, -1.6], b: [0.14, 2.3, 4], r: 0.12 },
          ]),
          wraps([
            { p: [2.1, 2.24, 2.4], u: [0.35, 1.2, -4.1], r: 0.13, h: 0.24 },
            { p: [-4.45, 1.56, top - 0.17], r: 0.14, h: 0.24 },
          ]),
          // 裂け目を渡す当て板。
          beam(-0.35, -0.62, top - 0.03, 0.62, -0.32, top + 0.035, stuff.plank, 0.7),
          beam(-0.3, 0.12, top - 0.03, 0.55, 0.42, top + 0.035, stuff.plank, 0.4),
          ropes([{ a: [0.12, 2.32, 3.8], b: [2.4, 3.2, 0.2], r: 0.045, sag: 0.1 }]),
        ),
        floors: [floorOf(porch), { x: 0.1, y: 0.1, w: 0.9, d: 1.5, z: top - 0.03, stuff: 'wood' }],
      },
      steps({
        x: -4.05,
        y: 3.75,
        turn: -half,
        run: 2.05,
        z0: 0,
        z1: top - 0.05,
        wide: 1.05,
        seed: 3,
        gone: [2],
      }),
    ],
    { moss: 0.7, ivy: 0.14, seed: 41 },
  )
}

// 屋根の板を押さえる丸石。
const pebble = solid(0.24, 0.2, 0.15, 5)
const rock = (x: number, y: number, z: number, a: number, b: number, c: number) => {
  if (Math.hypot(x - a, y - b, z - c) < 0.7)
    put(pebble(x - a, y - b, z - c), stuff.crag, 1, fract(a * 3.7))
}
// 網小屋。舟を引き上げる斜めの板から、そのまま広い口へ入る。
export function stiltE(): Part {
  const lift = 1.35,
    top = lift + 0.08
  const main = dwelling({
    long: 3.1,
    deep: 2,
    floors: 1,
    tall: 2.6,
    pitch: 0.66,
    sag: 0.4,
    lean: 0.02,
    seed: 57,
    base: 'plank',
    upper: 'plank',
    roof: 'shingle',
    lift,
    plan: [{ cut: 'x', at: 1.05, door: -0.6, wide: 1.15, a: '網小屋', b: '樽の部屋' }],
    openings: [
      { side: 0, u: -1.1, z: 0.1, w: 2.4, h: 2.25, fit: 'open' },
      { side: 3, u: 0.3, z: 1, w: 0.8, h: 0.8, fit: 'open' },
      { side: 1, u: -0.4, z: 1, w: 1.1, h: 0.8, fit: 'open' },
      { side: 2, u: 1.9, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
    ],
  })
  const quay = {
    x0: -3.2,
    x1: 3.2,
    y0: 1.9,
    y1: 3.2,
    z: top,
    along: 'x',
    seed: 6,
    short: [17, 18],
    gone: [19],
  } as const
  const back = { x0: 1.1, x1: 3.3, y0: -3, y1: -1.95, z: top, along: 'x', seed: 7 } as const
  const slip = steps({
    x: -1.1,
    y: 6.05,
    turn: -half,
    run: 2.85,
    z0: -0.35,
    z1: top - 0.04,
    wide: 1.9,
    seed: 5,
    pace: 0.09,
  })
  return build(
    [-4, -3.6, -1.6],
    [4.3, 6.3, 6.6],
    [
      main,
      {
        form: join(
          deck(quay),
          deck(back),
          poles([
            post(-3.05, 3.05, 4.1, 0.13),
            post(-0.02, 3.05, top + 0.45, 0.13),
            post(3.05, 3.05, 3.95, 0.12),
            { a: [-3.3, 3.03, top - 0.18], b: [3.4, 3.03, top - 0.18], r: 0.09 },
            { a: [-3.35, 3, 3.98], b: [3.5, 2.98, 3.78], r: 0.075, bow: 0.06 },
            { a: [0.2, 3.02, 3.02], b: [3.2, 3.02, 2.98], r: 0.05 },
            // 屋根から水の上へ伸ばした、網を干す竿。
            { a: [3, 1.8, 3.95], b: [3.9, 5, 4.25], r: 0.06 },
            { a: [0.9, 1.8, 3.95], b: [0.85, 5.1, 4.2], r: 0.06 },
            { a: [0.6, 4.95, 4.2], b: [4.1, 4.9, 4.24], r: 0.055, bow: 0.06 },
            post(1.2, -2.85, top),
            post(3.15, -2.85, top + 1, 0.1),
          ]),
          wraps([
            { p: [-3, 3.02, 3.95], r: 0.14, h: 0.22 },
            { p: [3.1, 3, 3.82], r: 0.13, h: 0.22 },
            { p: [-0.02, 3.05, top + 0.25], r: 0.14, h: 0.3 },
            { p: [0.86, 4.92, 4.2], r: 0.08, h: 0.18 },
            { p: [3.88, 4.92, 4.24], r: 0.08, h: 0.18 },
          ]),
          net({
            a: [0.95, 4.94, 4.18],
            b: [3.8, 4.9, 4.2],
            drop: 2.7,
            sag: 0.32,
            seed: 3,
            mesh: 0.27,
          }),
          net({ a: [0.9, 3.02, 3], b: [2.9, 3.02, 2.96], drop: 1.35, sag: 0.16, seed: 9 }),
          fish([
            [-2.7, 3, 3.9],
            [-2.35, 3, 3.88],
            [-2.05, 3, 3.86],
            [-1.45, 3, 3.84],
          ]),
          // 棟から外れた板の上に、重しの石を並べる。
          (x, y, z) => {
            for (const [a, b, c] of [
              [-1.6, 1, 4.72],
              [-0.5, 1.15, 4.6],
              [1.9, 0.9, 4.78],
              [2.6, 1.2, 4.55],
            ] as const)
              rock(x, y, z, a, b, c)
          },
        ),
        floors: [floorOf(quay), floorOf(back)],
        climbs: [{ x: 2.2, y: -3.12, z0: 0, z1: top, turn: half }],
      },
      {
        form: poles([
          { a: [1.95, -3.35, -0.8], b: [1.95, -3.05, top + 0.7], r: 0.05 },
          { a: [2.45, -3.35, -0.8], b: [2.45, -3.05, top + 0.75], r: 0.05 },
          ...Array.from({ length: 7 }, (_, i): Pole => {
            const t = (i + 1.4) / 10
            return {
              a: [1.88, -3.37 + 0.3 * t, -0.8 + (top + 1.5) * t],
              b: [2.52, -3.37 + 0.3 * t, -0.78 + (top + 1.5) * t],
              r: 0.042,
            }
          }),
        ]),
      },
      slip,
    ],
    { moss: 0.5, seed: 57 },
  )
}

// 数を刻む板の壁。5つずつまとめ、終わりへ行くほど乱れる。
const tally = (
  x: number,
  y: number,
  z: number,
  face: number,
  y0: number,
  w: number,
  rows: number,
  seed: number,
) => {
  const d = (y - y0) * face
  if (Math.abs(d) > 0.3 || Math.abs(x) > w + 0.2) return
  const row = Math.floor(z / 0.46)
  if (row < 0 || row >= rows) return
  const g = Math.floor((x + w) / 0.86),
    p = x + w - g * 0.86 - 0.43 + 0.05 * (chance(g, row, seed) - 0.5),
    q = z - (row + 0.5) * 0.46 + 0.05 * (chance(g, row, seed + 1) - 0.5)
  if (chance(g, row, seed + 2) > 0.92 - 0.08 * row || (g + 1) * 0.86 > w * 2 + 0.1) return
  // 縦に4本、斜めに1本。
  const n = Math.round(p / 0.14 - 0.5)
  const stem = Math.max(
      Math.abs(p - (n + 0.5) * 0.14 - q * 0.08) - 0.03,
      Math.abs(q) - 0.15,
      Math.abs(n + 0.5) - 1.6,
    ),
    slash = Math.max(Math.abs(q - p * 0.42) - 0.03, Math.abs(p) - 0.34)
  dye(Math.max(Math.min(stem, slash), Math.abs(d) - 0.035), tone.hay, 0.62, 0.1)
}
export function ferrymanHut(): Part {
  const lift = 0.92,
    top = lift + 0.08
  const main = dwelling({
    long: 2.35,
    deep: 1.95,
    floors: 1,
    tall: 2.5,
    pitch: 0.8,
    sag: 0.22,
    lean: -0.035,
    seed: 63,
    base: 'plank',
    upper: 'plank',
    roof: 'turf',
    lift,
    chimney: true,
    hearth: { side: 3, u: -0.3 },
    plan: ['マティスの部屋'],
    openings: [
      { side: 1, u: 0.45, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 2, u: -0.6, z: 1, w: 0.9, h: 0.85, fit: 'open' },
      { side: 0, u: 1.55, z: 1.05, w: 0.7, h: 0.7, fit: 'lit' },
    ],
  })
  const porch = {
    x0: -4.1,
    x1: -2.3,
    y0: -1.2,
    y1: 1.75,
    z: top,
    along: 'y',
    seed: 5,
    short: [0],
  } as const
  return build(
    [-6.2, -2.7, -1.6],
    [3.2, 2.9, 7.2],
    [
      main,
      {
        form: join(
          (x, y, z) => {
            // 外の壁と、寝床の上の壁。
            tally(x + 0.55, y, z - lift - 0.55, 1, 1.99, 1.4, 3, 3)
            tally(x - 1, y, z - lift - 0.5, 1, -1.69, 0.88, 4, 7)
          },
          deck(porch),
          poles([
            post(-3.95, 1.6, 3.35, 0.12, -0.05),
            post(-3.95, -1.05, 3.3, 0.12, -0.05),
            { a: [-3.98, -1.25, 3.2], b: [-3.98, 1.85, 3.25], r: 0.07 },
            { a: [-3.95, -1.3, top - 0.17], b: [-3.95, 1.9, top - 0.17], r: 0.085 },
          ]),
          wraps([
            { p: [-3.98, 1.63, 3.2], r: 0.13, h: 0.22 },
            { p: [-3.98, -1.02, 3.2], r: 0.13, h: 0.22 },
          ]),
        ),
        floors: [floorOf(porch)],
        glows: [{ x: 1.55, y: 2.3, z: 2.3, kind: 'window', power: 0.5, reach: 3 }],
      },
      // 伏せた舟を、入口の屋根に使っている。
      {
        form: hull({
          x: -3.2,
          y: 0.25,
          z: 3.32,
          long: 2.05,
          half: 0.98,
          deep: 0.62,
          turn: half,
          flip: true,
          seed: 4,
        }),
      },
      steps({ x: -5.65, y: 0.3, turn: 0, run: 1.6, z0: 0, z1: top - 0.05, wide: 1.1, seed: 12 }),
    ],
    { moss: 0.66, grass: 0.2, ivy: 0.06, seed: 63 },
  )
}

// 舟の殻。flip は伏せた姿、gone は船腹の破れの多さ。
export type Hull = {
  x: number
  y: number
  z: number
  long: number
  half: number
  deep: number
  turn?: number
  flip?: boolean
  roll?: number
  gone?: number
  seed: number
}
export function hull(o: Hull): Shape {
  const c = Math.cos(o.turn ?? 0),
    s = Math.sin(o.turn ?? 0),
    cr = Math.cos(o.roll ?? 0),
    sr = Math.sin(o.roll ?? 0)
  return (wx, wy, wz) => {
    const dx = wx - o.x,
      dy = wy - o.y,
      x = dx * c + dy * s,
      y0 = dy * c - dx * s,
      z0 = o.flip ? o.z - wz : wz - o.z
    const far = Math.max(Math.abs(x) - o.long, Math.hypot(y0, z0) - o.half * 1.3)
    if (far > 0.6) {
      put(far - 0.2, stuff.plank)
      return
    }
    const y = y0 * cr + z0 * sr,
      z = z0 * cr - y0 * sr
    // z=0 が舷。下へ深さ deep の船底がある。
    const t = x / o.long,
      wide = o.half * Math.sqrt(Math.max(0.0001, 1 - t * t * t * t)) * (1 - 0.16 * t * t),
      low = o.deep * Math.sqrt(Math.max(0.0001, 1 - Math.abs(t) ** 3.2)),
      rim = 0.26 * t * t
    const a = Math.atan2(Math.max(0, rim - z) / low, Math.abs(y) / wide)
    const l = Math.hypot(y / wide, Math.min(0, z - rim) / low),
      d = (l - 1) * Math.min(wide, low) * 0.9
    const row = Math.floor(a / 0.26),
      f = fract(a / 0.26)
    let open = 1e9
    if (o.gone) {
      const m = cloud(x * 0.9 + o.seed, a * 1.1 * Math.sign(y || 1) + 3, o.seed)
      open = (o.gone - m) * 1.4 + 0.1 * (chance(row, y > 0 ? 1 : 2, o.seed) - 0.5)
    }
    const shell = Math.max(d - 0.03 * (1 - f), -d - 0.075, z - rim, Math.abs(t) - 0.995)
    put(
      o.gone ? Math.max(shell, -(-open + 0.05) - 0.05 > 0 ? -1 : 0.08) : shell,
      stuff.plank,
      x,
      a,
      f < 0.16 ? 0 : 0.35 + 0.5 * chance(row, y > 0 ? 1 : 2, o.seed),
    )
    // 肋材と舷の縁、竜骨。
    const rib = Math.abs(fract(x / 0.52 + 0.5) - 0.5) * 0.52 - 0.05
    put(
      Math.max(
        rib,
        d + 0.06,
        -d - 0.16,
        z - rim + 0.02 - 0.12 * chance(Math.floor(x / 0.52 + 0.5), 1, o.seed),
      ),
      stuff.timber,
      a,
      x,
      0.6,
    )
    put(
      Math.max(Math.abs(d) - 0.055, Math.abs(z - rim) - 0.05, Math.abs(t) - 0.99),
      stuff.timber,
      x,
      y,
      1,
    )
    put(
      Math.max(Math.abs(y) - 0.05, d - 0.09, -d - 0.02, z - rim, Math.abs(t) - 1.02),
      stuff.timber,
      x,
      z,
      0.8,
    )
  }
}
