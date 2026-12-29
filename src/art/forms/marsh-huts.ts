import { build, dwelling, join } from '../bits.ts'
import { chance, fract } from '../grain.ts'
import { under, type Part } from '../part.ts'
import { dye, hull as solid, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { hull } from './marsh-hull.ts'
import { deck, floorOf, net, poles, steps, wraps, type Pole } from './timberwork.ts'
import { fish, post } from './marsh.ts'

const half = Math.PI / 2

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
    [-4, -3.6, -1.1],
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
        solids: [under(floorOf(quay)), under(floorOf(back))],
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
    pitch: 0.72,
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
    [-6.2, -2.7, -1.1],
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
        solids: [under(floorOf(porch))],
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
    { moss: 0.55, grass: 0.12, ivy: 0.05, seed: 63 },
  )
}
