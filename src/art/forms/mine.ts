import { build, dwelling, join, move, type Bit, type Shape } from '../bits.ts'
import { chance, cloud, fract } from '../grain.ts'
import type { Part } from '../part.ts'
import { hull, put, stuff } from '../shapes.ts'
import {
  beam,
  boards,
  deck,
  floorOf,
  pent,
  poles,
  ropes,
  steps,
  wallOf,
  wraps,
  type P,
  type Pole,
} from './timberwork.ts'

const half = Math.PI / 2,
  TAU = Math.PI * 2
export const leg = (x: number, y: number, z1: number, r = 0.11): Pole => ({
  a: [x, y, -0.6],
  b: [x, y, z1],
  r,
  t: r * 0.92,
})

// 掘り出した石の山。赤く光る欠片を少しだけ混ぜる。
export type Lump = { x: number; y: number; z: number; r: number; seed: number; lit?: boolean }
export function ore(list: readonly Lump[]): Shape {
  const all = list.map((q) => ({
    ...q,
    form: hull(q.r, q.r * (0.7 + 0.3 * chance(q.seed, 1, 2)), q.r * 0.72, q.seed, 9),
  }))
  return (x, y, z) => {
    for (const q of all) {
      const a = x - q.x,
        b = y - q.y,
        c = z - q.z
      const far = Math.hypot(a, b, c) - q.r
      if (far > 0.3) {
        put(far, stuff.crag)
        continue
      }
      const t = q.seed * 1.7,
        d = q.form(a * Math.cos(t) + b * Math.sin(t), b * Math.cos(t) - a * Math.sin(t), c)
      if (q.lit) put(d, stuff.vein)
      else put(d, stuff.crag, 1, chance(q.seed, 3, 2))
    }
  }
}
export const pile = (
  cx: number,
  cy: number,
  wide: number,
  deep: number,
  tall: number,
  n: number,
  seed: number,
  // 底の高さ、石の大きさの倍率、光る石の番号。
  more: { z?: number; size?: number; lit?: readonly number[] } = {},
): Lump[] =>
  Array.from({ length: n }, (_, i) => {
    const q = (k: number) => chance(i, k, seed),
      a = q(1) * TAU,
      l = Math.sqrt(q(2)),
      r = 0.13 + 0.17 * q(3) * (1 - l * 0.4)
    return {
      x: cx + Math.cos(a) * l * wide,
      y: cy + Math.sin(a) * l * deep,
      z: (more.z ?? 0) + tall * (1 - l) ** 0.8 + r * 0.25,
      r: r * (more.size ?? 1),
      seed: seed * 17 + i,
      lit: more.lit ? more.lit.includes(i) : q(4) > 0.9 && l < 0.8,
    }
  })

// 坑夫の小屋。丸太の壁に、道具を掛けた下屋と土間が付く。
export function shedA(): Part {
  const main = dwelling({
    long: 2.8,
    deep: 2.15,
    floors: 1,
    tall: 2.55,
    pitch: 0.72,
    sag: 0.32,
    lean: 0.03,
    seed: 6,
    base: 'log',
    upper: 'plank',
    roof: 'shingle',
    chimney: true,
    hearth: { side: 1, u: 0.3 },
    plan: [{ cut: 'x', at: 0.75, door: 0.7, wide: 1.15, a: '土間', b: '寝床' }],
    openings: [
      { side: 0, u: -0.75, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: 1.75, z: 1.05, w: 0.85, h: 0.75, fit: 'open' },
      { side: 2, u: -0.9, z: 1.1, w: 0.75, h: 0.7, fit: 'boarded' },
      { side: 3, u: -0.8, z: 1.05, w: 0.8, h: 0.75, fit: 'open' },
    ],
  })
  const side = {
      a: [2.85, -2],
      b: [4.35, -2],
      z0: -0.3,
      z1: 2.15,
      z2: 1.6,
      seed: 4,
      rag: 0.08,
    } as const,
    end = {
      a: [4.35, -2],
      b: [4.35, -0.35],
      z0: -0.3,
      z1: 1.55,
      seed: 7,
      rag: 0.16,
      gone: [4],
    } as const
  return build(
    [-3.6, -2.9, -0.6],
    [4.9, 2.9, 6.2],
    [
      main,
      move(
        {
          form: pent({
            x0: -1.5,
            x1: 2.25,
            y0: 0,
            z0: 0,
            y1: 1.85,
            z1: -0.78,
            cover: 'plank',
            seed: 9,
            holes: [[-1, 1.5, 0.45]],
          }),
        },
        2.75,
        0,
        2.5,
        -half,
      ),
      {
        form: join(
          boards(side),
          boards(end),
          poles([leg(4.3, 1.35, 1.75), leg(4.3, -0.4, 1.75, 0.09), leg(4.3, -1.95, 1.75, 0.09)]),
          // 下屋に立て掛けた坑木。
          poles([
            { a: [3.35, -1.6, 0.1], b: [3.05, -1.85, 2], r: 0.1 },
            { a: [3.6, -1.55, 0.1], b: [3.4, -1.85, 1.9], r: 0.09 },
            { a: [3.85, -1.6, 0.1], b: [3.62, -1.85, 1.75], r: 0.1 },
          ]),
          ore(pile(3.7, 0.7, 0.6, 0.5, 0.34, 12, 5)),
          // 屋根を押さえる石と、戸口の踏み石。
          ore([
            { x: -1.6, y: 1.1, z: 3.72, r: 0.2, seed: 3 },
            { x: 0.5, y: 1.25, z: 3.5, r: 0.17, seed: 5 },
            { x: 1.8, y: 0.8, z: 3.95, r: 0.19, seed: 8 },
          ]),
          beam(-1.4, 2.1, -0.2, -0.1, 2.75, 0.07, stuff.stone, 0.5),
        ),
        solids: [
          wallOf(side),
          wallOf(end),
          { x: 3.7, y: 0.7, w: 0.8, d: 0.6, z0: 0, z1: 0.6, stuff: 'stone', look: false },
          { x: 4.3, y: 1.35, w: 0.22, d: 0.22, z0: 0, z1: 1.7, stuff: 'wood', look: false },
        ],
      },
      footing(2.8, 2.15),
    ],
    { moss: 0.35, seed: 6 },
  )
}
// 壁の下の荒い石。地面の凹凸を隠す。
export function footing(long: number, deep: number, x = 0, y = 0): Bit {
  return {
    form: (px, py, z) => {
      if (z > 0.3) return
      const a = Math.abs(px - x) - long,
        b = Math.abs(py - y) - deep,
        o = Math.max(a, b)
      const side = a > b,
        u = side ? py : px,
        k = Math.floor(u / 0.52 + (side ? 0.3 : 0)),
        e = Math.abs(fract(u / 0.52 + (side ? 0.3 : 0)) - 0.5) * 0.52,
        id = chance(k, side ? 1 : 2, 5)
      put(
        Math.max(o - 0.1 - 0.08 * id, -o - 0.26, z - 0.06 - 0.1 * id, -0.6 - z, e - 0.24) * 0.9,
        stuff.stone,
        u,
        z,
        id * 0.85,
      )
    },
  }
}

// 石の1階の上に板の部屋を載せ、外の階段で上がる小屋。
export function shedB(): Part {
  const up = 2.6
  const main = dwelling({
    long: 2.3,
    deep: 2.35,
    floors: 2,
    tall: up,
    jetty: 0.55,
    pitch: 0.62,
    sag: 0.2,
    lean: -0.045,
    seed: 17,
    base: 'stone',
    upper: 'plank',
    roof: 'slate',
    plan: ['物置', '寝室'],
    openings: [
      { side: 0, u: -0.8, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 1, u: 0.3, z: 1.1, w: 0.7, h: 0.6, fit: 'dim' },
      { side: 3, u: -0.9, z: up + 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: 0.5, z: up + 0.95, w: 1.3, h: 0.9, fit: 'open' },
      { side: 1, u: 0.2, z: up + 1, w: 0.8, h: 0.8, fit: 'open' },
    ],
  })
  const ledge = { x0: 2.25, x1: 3.5, y0: -1.85, y1: 0, z: up + 0.04, along: 'y', seed: 4 } as const
  return build(
    [-3.2, -3, -0.6],
    [4.2, 3.9, 8.3],
    [
      main,
      steps({
        x: 2.92,
        y: 3.05,
        turn: -half,
        run: 3.05,
        z0: 0,
        z1: up,
        wide: 1.05,
        seed: 8,
        rail: true,
        gone: [6],
      }),
      {
        form: join(
          deck(ledge),
          poles([
            leg(3.38, -1.72, up + 1.05),
            leg(3.38, -0.1, up + 1.05),
            leg(3.38, 1.5, 1.3, 0.09),
            { a: [3.36, -1.85, up - 0.14], b: [3.36, 0.1, up - 0.14], r: 0.085 },
            { a: [3.38, -1.8, up + 0.95], b: [3.38, 0, up + 0.98], r: 0.05 },
            { a: [2.35, -1.75, up + 0.98], b: [3.45, -1.75, up + 0.95], r: 0.05 },
            { a: [3.36, -1.6, 0.6], b: [3.36, -0.2, up - 0.3], r: 0.06 },
          ]),
          wraps([
            { p: [3.38, -0.1, up - 0.12], r: 0.14, h: 0.22 },
            { p: [3.38, -1.72, up - 0.12], r: 0.14, h: 0.22 },
          ]),
          // 張り出しを支える突っ張り。
          poles([
            { a: [-1.9, 2.4, 1.5], b: [-1.9, 2.85, up - 0.05], r: 0.09 },
            { a: [0.35, 2.4, 1.5], b: [0.35, 2.85, up - 0.05], r: 0.09 },
            { a: [2, 2.4, 1.5], b: [2, 2.85, up - 0.05], r: 0.09 },
          ]),
          pipe(
            [
              [-2.05, -1.9, up + 1.5],
              [-2.75, -1.9, up + 1.6],
              [-2.72, -1.9, up + 3.7],
            ],
            0.13,
          ),
          ore(pile(-2.2, 2.9, 0.55, 0.35, 0.25, 8, 3)),
        ),
        floors: [floorOf(ledge)],
        solids: [
          {
            x: 3.42,
            y: -0.9,
            w: 0.12,
            d: 1.8,
            z0: up,
            z1: up + 1,
            look: false,
            open: true,
            stuff: 'wood',
          },
          {
            x: 2.9,
            y: -1.8,
            w: 1.1,
            d: 0.12,
            z0: up,
            z1: up + 1,
            look: false,
            open: true,
            stuff: 'wood',
          },
        ],
      },
      footing(2.3, 2.35),
    ],
    { moss: 0.3, seed: 17 },
  )
}
// 髄を抜いた長い骨の煙突。口は煤ける。
export const pipe = (path: readonly P[], r: number): Shape =>
  join(
    poles(path.slice(1).map((b, i) => ({ a: path[i]!, b, r, t: r, stuff: stuff.bone, s: 0.3 }))),
    (x, y, z) => {
      const t = path[path.length - 1]!
      const l = Math.hypot(x - t[0], y - t[1])
      put(
        Math.max(
          l - r * 1.9 + Math.max(0, z - t[2] - 0.14) * 1.4,
          t[2] - 0.05 - z,
          z - t[2] - 0.34,
        ),
        z > t[2] + 0.12 ? stuff.dark : stuff.bone,
        z,
        x,
        0.2,
      )
    },
  )

// 寝棟。低く長い屋根が中央で落ち、両端に別の入口がある。
export function barracks(): Part {
  const main = dwelling({
    long: 5.4,
    deep: 2.35,
    floors: 1,
    tall: 2.6,
    pitch: 0.78,
    sag: 0.5,
    seed: 27,
    base: 'log',
    upper: 'plank',
    roof: 'shingle',
    plan: [
      {
        cut: 'x',
        at: -2.3,
        door: -0.7,
        wide: 1.15,
        a: '見張りの部屋',
        b: { cut: 'x', at: 2.7, door: 0.6, wide: 1.15, a: '大部屋の寝床', b: '洗い場' },
      },
    ],
    ruin: [[0.9, -1.8, 4, 1.15]],
    openings: [
      { side: 0, u: -3.75, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: -1, z: 1.1, w: 0.9, h: 0.75, fit: 'open' },
      { side: 0, u: 1.3, z: 1.1, w: 0.9, h: 0.75, fit: 'boarded' },
      { side: 3, u: -0.3, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 1, u: 0.3, z: 1.1, w: 0.8, h: 0.75, fit: 'open' },
      { side: 2, u: -0.6, z: 1.1, w: 0.9, h: 0.75, fit: 'boarded' },
      { side: 2, u: 3.9, z: 1.1, w: 0.7, h: 0.7, fit: 'dim' },
    ],
  })
  // 入口の上の小屋根と、煙を抜く鉄の筒。
  return build(
    [-6.1, -3, -0.6],
    [7, 3.9, 6.4],
    [
      main,
      footing(5.4, 2.35),
      {
        form: join(
          pent({
            x0: -4.75,
            x1: -2.75,
            y0: 2.3,
            z0: 2.85,
            y1: 3.65,
            z1: 2.35,
            cover: 'plank',
            seed: 3,
          }),
          poles([
            leg(-4.6, 3.5, 2.35, 0.1),
            leg(-2.9, 3.5, 2.35, 0.1),
            { a: [-4.8, 3.5, 2.32], b: [-2.7, 3.5, 2.3], r: 0.07 },
          ]),
          beam(-4.6, 2.35, -0.3, -2.9, 3.35, 0.06, stuff.stone, 0.4),
          pipe(
            [
              [-4.4, -1.2, 3],
              [-4.4, -1.2, 5.6],
            ],
            0.15,
          ),
          // 中央の沈んだ棟を外から支える丸太。
          poles([
            { a: [0.2, 3.7, -0.4], b: [0.15, 2.45, 2.75], r: 0.12, bow: 0.05 },
            { a: [2.4, 3.65, -0.4], b: [2.35, 2.45, 2.7], r: 0.11 },
            { a: [-0.3, 2.62, 2.6], b: [2.9, 2.62, 2.66], r: 0.1 },
          ]),
          // 右の戸口の、雨を避ける板囲い。
          boards({
            a: [5.45, 1.05],
            b: [6.65, 1.05],
            z0: -0.2,
            z1: 2.3,
            z2: 1.9,
            seed: 5,
            rag: 0.1,
          }),
          move(
            {
              form: pent({
                x0: -1.15,
                x1: 0.95,
                y0: 0,
                z0: 0,
                y1: 1.45,
                z1: -0.45,
                cover: 'plank',
                seed: 6,
              }),
            },
            5.35,
            0,
            2.7,
            -half,
          ).form,
          poles([leg(6.6, -0.8, 2.2, 0.09), leg(6.6, 1, 2.2, 0.09)]),
        ),
        solids: [
          { x: 6.05, y: 1.05, w: 1.2, d: 0.16, z0: 0, z1: 2, stuff: 'wood' },
          { x: 6.6, y: -0.8, w: 0.2, d: 0.2, z0: 0, z1: 2.2, stuff: 'wood', look: false },
          { x: -4.6, y: 3.5, w: 0.2, d: 0.2, z0: 0, z1: 2.3, stuff: 'wood', look: false },
          { x: -2.9, y: 3.5, w: 0.2, d: 0.2, z0: 0, z1: 2.3, stuff: 'wood', look: false },
        ],
      },
    ],
    { moss: 0.4, seed: 27 },
  )
}

// 選鉱小屋。2階の口 z=2.6 へ足場から石を運び込み、選んだ石を外の樋へ落とす。
export function sortHouse(): Part {
  const up = 2.6
  const main = dwelling({
    long: 3.6,
    deep: 2.55,
    floors: 2,
    tall: up,
    pitch: 0.7,
    sag: 0.3,
    lean: 0.02,
    seed: 38,
    base: 'stone',
    upper: 'plank',
    roof: 'shingle',
    plan: [
      { cut: 'x', at: 1.3, door: 1.2, wide: 1.15, a: '選り分けた石の置き場', b: '道具部屋' },
      '選鉱の部屋',
    ],
    flights: [{ floor: 0, x: 0.8, y: -1.86, turn: 2, run: 2.85, wide: 0.95 }],
    openings: [
      { side: 0, u: -1.2, z: 0.1, w: 1.7, h: 2.15, fit: 'open' },
      { side: 1, u: 1.1, z: up + 0.1, w: 1.7, h: 2.1, fit: 'open' },
      { side: 0, u: -1.9, z: up + 0.95, w: 1.4, h: 0.85, fit: 'open' },
      { side: 0, u: 0.6, z: up + 0.95, w: 1.4, h: 0.85, fit: 'open' },
      { side: 3, u: -0.4, z: 1.1, w: 0.8, h: 0.75, fit: 'dim' },
      { side: 3, u: 0.3, z: up + 0.9, w: 1.05, h: 0.95, fit: 'passage' },
      { side: 2, u: 1.7, z: up + 1, w: 0.9, h: 0.8, fit: 'boarded' },
    ],
  })
  const dock = {
    x0: -5.1,
    x1: -3.55,
    y0: -0.1,
    y1: 2.3,
    z: up - 0.06,
    along: 'y',
    seed: 5,
  } as const
  return build(
    [-5.5, -3.2, -0.6],
    [6.8, 3.4, 8.2],
    [
      main,
      footing(3.6, 2.55),
      {
        form: join(
          deck(dock),
          poles([
            leg(-4.95, 0.05, up - 0.1, 0.12),
            leg(-4.95, 2.15, up + 4.0, 0.13),
            leg(-3.75, 2.15, up - 0.1, 0.12),
            { a: [-5.05, 0.05, up - 0.18], b: [-3.6, 0.05, up - 0.18], r: 0.09 },
            { a: [-5.05, 2.15, up - 0.18], b: [-3.6, 2.15, up - 0.18], r: 0.09 },
            { a: [-4.95, 0.2, 0.3], b: [-4.95, 2.05, up - 0.35], r: 0.07 },
            // 荷を吊る腕。
            { a: [-3.6, 1.1, up + 3.35], b: [-5.2, 1.15, up + 3.42], r: 0.11 },
            { a: [-3.65, 1.1, up + 2.4], b: [-4.7, 1.13, up + 3.35], r: 0.075 },
          ]),
          wraps([{ p: [-4.95, 2.15, up - 0.18], r: 0.15, h: 0.24 }]),
          ropes([{ a: [-5.05, 1.14, up + 3.4], b: [-5.05, 1.14, up + 1.2], r: 0.045 }]),
          pipe(
            [
              [1.6, -1.5, up + 3],
              [1.6, -1.5, up + 5],
            ],
            0.16,
          ),
          // 樋。窓から斜めに落ちて、石の山へ続く。
          move({ form: gutter(2.9, 0.42) }, 5, 0.3, 1.95, 0, -0.62).form,
          poles([
            { a: [4.55, -0.35, -0.5], b: [4.62, 0, 2.15], r: 0.08 },
            { a: [4.55, 0.95, -0.5], b: [4.62, 0.6, 2.15], r: 0.08 },
            { a: [5.75, -0.2, -0.5], b: [5.8, 0.05, 1.35], r: 0.08 },
            { a: [5.75, 0.8, -0.5], b: [5.8, 0.55, 1.35], r: 0.08 },
          ]),
          ore(pile(5.75, 0.35, 0.75, 1.2, 0.75, 30, 4)),
          ore(pile(2.4, 2.95, 0.7, 0.2, 0.32, 9, 8)),
        ),
        floors: [floorOf(dock)],
        solids: [
          { x: 5.7, y: 0.3, w: 1, d: 1.6, z0: 0, z1: 1.2, stuff: 'stone', look: false },
          { x: -4.95, y: 2.15, w: 0.26, d: 0.26, z0: 0, z1: up + 4, stuff: 'wood', look: false },
          { x: -4.95, y: 0.05, w: 0.26, d: 0.26, z0: 0, z1: up - 0.1, stuff: 'wood', look: false },
          { x: 4.62, y: 0.3, w: 0.2, d: 1.2, z0: 0, z1: 1.9, stuff: 'wood', look: false },
        ],
      },
    ],
    { moss: 0.3, seed: 38 },
  )
}
// 板を箱に組んだ樋。x の向きに伸びる。原点は中央の底。
export const gutter =
  (long: number, wide: number): Shape =>
  (x, y, z) => {
    const far = Math.max(Math.abs(x) - long / 2, Math.abs(y) - wide, Math.abs(z - 0.15) - 0.25)
    if (far > 0.5) {
      put(far - 0.1, stuff.plank)
      return
    }
    const k = Math.floor((x + 9) / 0.9),
      id = chance(k, y > 0 ? 1 : 2, 3)
    put(
      Math.max(
        Math.abs(x) - long / 2 - 0.1 * id,
        Math.min(
          Math.max(Math.abs(y) - wide, Math.abs(z) - 0.045),
          Math.max(Math.abs(Math.abs(y) - wide) - 0.045, Math.abs(z - 0.17) - 0.21),
        ),
      ),
      stuff.plank,
      x,
      y + z,
      0.25 + 0.5 * id,
    )
    put(
      Math.max(
        Math.abs(fract(x / 0.95) - 0.5) * 0.95 - 0.06,
        Math.abs(y) - wide - 0.09,
        Math.abs(z - 0.13) - 0.24,
        Math.min(Math.abs(y) - wide + 0.02, z - 0.02) > 0
          ? -1
          : 0.06 + Math.min(z, wide - Math.abs(y)) * 0.8,
      ) * 0.9,
      stuff.timber,
      y,
      x,
      0.6,
    )
    // 底に残った黒い血の跡と光る粉。
    if (cloud(x * 1.1, y * 3, 6) > 0.56)
      put(
        Math.max(
          Math.abs(y) - wide + 0.12,
          Math.abs(z - 0.06) - 0.03,
          Math.abs(x) - long / 2 + 0.1,
        ),
        stuff.vein,
      )
  }
