import { fract } from '../grain.ts'
import type { House } from '../house.ts'
import type { Parts } from '../part.ts'
import { box, put, rod, stuff, tube, dye } from '../shapes.ts'
import { tone } from '../tones.ts'
import {
  entry,
  window,
  type Shape,
  beam,
  tiles,
  ogive,
  voussoir,
  trim,
  round,
  lay,
  roofLine,
  clear,
  shift,
  fuse,
  dwell,
  over,
  shine,
} from './city.ts'
import { bell, sign, steps } from './cityadd.ts'

// 酒場。広間の上に客室が3つ並び、右に平屋の厨房が付く。
const inn: House = {
  long: 4.7,
  deep: 3.3,
  floors: 2,
  tall: 2.85,
  jetty: 0.5,
  pitch: 0.9,
  sag: 0.4,
  seed: 31.2,
  hearth: { side: 3, u: -1.4 },
  chimney: true,
  plan: [
    '広間',
    {
      cut: 'x',
      at: -3.25,
      door: -2.2,
      wide: 1.35,
      a: '階段の上',
      b: {
        cut: 'x',
        at: -0.62,
        door: -2.2,
        wide: 1.5,
        a: { cut: 'y', at: -1.35, door: -1.9, a: '廊下', b: '客室' },
        b: {
          cut: 'x',
          at: 2,
          door: -2.2,
          wide: 1.5,
          a: { cut: 'y', at: -1.35, door: 0.7, a: '廊下', b: '客室' },
          b: { cut: 'y', at: -1.35, door: 3.2, a: '廊下', b: '客室' },
        },
      },
    },
  ],
  flights: [{ floor: 0, x: -3.98, y: 2.3, turn: 3, run: 2.85 }],
  openings: [
    entry(0, 0.4),
    window(0, -2.2, 1, 1.1, 1.1, 'lit'),
    window(0, 2.6, 1, 1.1, 1.1),
    window(0, -3.95, 1, 0.8, 1, 'dim'),
    { side: 3, u: 1, z: 0.08, w: 1.1, h: 2.08, fit: 'passage' },
    window(0, -2, 3.8, 0.9, 1.1),
    window(0, 0.7, 3.8, 0.9, 1.1, 'lit'),
    window(0, 3.3, 3.8, 0.9, 1.1),
    window(2, 1.4, 3.8, 0.8, 1, 'dim'),
    window(1, -1.6, 3.8, 0.8, 1),
    entry(2, 1.6, 1),
  ],
  growth: { ivy: 0.13, moss: 0.42, seed: 41 },
}

const kitchen: House = {
  long: 2.15,
  deep: 2.4,
  floors: 1,
  tall: 2.85,
  pitch: 0.95,
  sag: 0.12,
  seed: 6.6,
  base: 'stone',
  plan: ['厨房'],
  hearth: { side: 3, u: -0.4 },
  openings: [
    { side: 1, u: 0, z: 0.08, w: 1.1, h: 2.08, fit: 'passage' },
    entry(2, -0.6, 1),
    window(0, 0.2, 1, 0.9, 1),
  ],
}

const porch: Shape = (x, y, z) => {
  if (y < 2.6 || Math.abs(x - 0.4) > 2.4 || z > 4) return
  // 入口に下げた灯りと、樽を抱いた庇
  for (const e of [-0.72, 1.52]) {
    beam(x, y, z, [e, 4.75, -0.4], [e, 4.75, 2.42], 0.08, e)
    put(box(x - e, y - 4.75, z + 0.2, 0.19, 0.19, 0.36), stuff.stone, x, z, 0.5)
    beam(x, y, z, [e, 3.3, 2.7], [e, 4.85, 2.4], 0.06, e)
  }
  const roof = (z - 2.92 + Math.abs(x - 0.4) * 0.62) * 0.85
  tiles(
    roof,
    Math.abs(x - 0.4) * 1.15,
    y,
    Math.max(Math.abs(x - 0.4) - 1.45, y - 5.05, 3.3 - y),
    21,
    0.72,
  )
  put(Math.max(roof + 0.1, Math.abs(y - 4.95) - 0.06, 2.42 - z), stuff.timber, x, z, 2)
  put(tube(x - 0.4, y - 4.6, z - 2.05, 0.1, 0.13), stuff.fire)
  put(
    Math.max(
      Math.abs(tube(x - 0.4, y - 4.6, z - 2.05, 0.13, 0.17)) - 0.02,
      Math.abs(fract(Math.atan2(y - 4.6, x - 0.4) * 0.64) - 0.5) > 0.2 ? 1 : -1,
    ),
    stuff.iron,
  )
  put(rod(x, y, z, [0.4, 4.6, 2.22], [0.4, 4.6, 2.8], 0.02), stuff.iron)
}

// 組合の館。段の付いた石の妻と、広間へ上がる幅の広い階段。棟に小さな尖塔を載せる。
const guild: House = {
  long: 6,
  deep: 3.7,
  floors: 2,
  tall: 3.2,
  pitch: 0.9,
  seed: 37.7,
  upper: 'stone',
  hearth: { side: 1, u: -0.3 },
  plan: [
    {
      cut: 'x',
      at: 2.3,
      door: 0.9,
      a: '広間',
      b: { cut: 'y', at: -0.3, door: 5, a: '書庫', b: '書記の部屋' },
    },
    { cut: 'x', at: 2.3, door: 0.9, a: '会合の間', b: '親方の部屋' },
  ],
  flights: [{ floor: 0, x: 1.8, y: -2.75, turn: 2, run: 3.4, wide: 1.4 }],
  openings: [
    entry(0, -1, 2.4, 2.62),
    window(0, -3.8, 1, 0.85, 1.6, 'dim'),
    window(0, 1.95, 1, 0.85, 1.6),
    window(0, 4, 1, 0.85, 1.6, 'dim'),
    ...[-4, -2, 0, 2].map((u, n) =>
      window(0, u - 0.3, 4.1, 0.95, 1.9, n === 1 ? 'lit' : n === 2 ? 'open' : 'dim'),
    ),
    window(0, 4.2, 4.1, 0.95, 1.9),
    window(3, 0.4, 4.1, 0.9, 1.6),
    window(1, 1.8, 4.1, 0.9, 1.6, 'dim'),
    window(2, 3.6, 4.3, 0.8, 1.2, 'dim'),
    window(2, -4, 4.3, 0.8, 1.2),
    entry(2, 3.4, 1),
  ],
  growth: { ivy: 0.14, moss: 0.4, seed: 42 },
}

const hallFront: Shape = (x, y, z) => {
  const v = y - 3.7
  if (v > -0.9 && v < 1.6) {
    // 尖った窓の縁と、棚のような石の帯
    for (const u of [-4.3, -2.3, -0.3, 1.7, 4.2])
      if (Math.abs(x - u) < 1.6 && z > 3 && z < 7) {
        const o = ogive(x - u, z, 0.5, 5.35)
        voussoir(Math.max(Math.abs(o - 0.1) - 0.11, Math.abs(v) - 0.12, 4 - z), x - u, z, 5.35, u)
        put(Math.max(o, Math.abs(v - 0.02) - 0.05, 6.0 - z), stuff.dressed, x, z, 0.3)
        trim(box(x - u, v, z - 3.98, 0.75, 0.18, 0.08), x, 0.2)
      }
    for (const q of [3.2, 6.45])
      trim(Math.max(Math.abs(x) - 6.1, Math.abs(v - 0.02) - 0.1, Math.abs(z - q) - 0.09), x, 0.2)
    // 入口の弓形と、その上の盾
    const px = x + 1
    if (Math.abs(px) < 2.9 && z < 5) {
      for (const [n, r] of [1.2, 1.44].entries()) {
        const o = round(px, z, r, 1.45)
        voussoir(
          Math.max(Math.abs(o - 0.12) - 0.12, v - 0.34 + n * 0.17, -v - 0.1, -z - 0.5),
          px,
          z,
          1.45,
          n,
        )
      }
      const o = round(px, z, 1.2, 1.45)
      trim(Math.max(Math.abs(px) - 1.24, z - 2.75, -o, Math.abs(v + 0.05) - 0.1), px, z)
      const s = Math.max(
        Math.abs(px) - 0.36 + Math.max(0, 3.5 - z) * 0.6,
        Math.abs(z - 3.55) - 0.42,
        Math.abs(v - 0.16) - 0.09,
      )
      dye(s, px * (z - 3.55) > 0 ? tone.cloth : tone.linen, 0.42, 0.1)
      trim(
        Math.max(
          Math.abs(px) - 2.1,
          z - 0.16 - (v < 0.62 ? 0.13 : 0),
          v - 1.05,
          -v - 0.1,
          -z - 0.5,
        ),
        px,
        z + 0.3,
        0.45,
      )
    }
  }
  // 控え壁
  for (const u of [-5.75, -3.4, 2.95, 5.75])
    if (Math.abs(x - u) < 1.1 && v > -0.9 && v < 1.4) {
      const out = z < 2 ? 0.62 : z < 4.6 ? 0.42 : 0.24
      lay(
        Math.max(Math.abs(x - u) - 0.24, v - out, -v - 0.1, z - 6.2),
        Math.abs(x - u) > 0.2 ? y : x,
        z + 1,
        43,
      )
      for (const [q, w] of [
        [2, 0.66],
        [4.6, 0.46],
        [6.2, 0.28],
      ] as const)
        trim(Math.max(Math.abs(x - u) - 0.29, v - w, -v - 0.1, Math.abs(z - q) - 0.06), x, 0.2)
    }
  // 棟の尖塔と小さな鐘
  const cx = x - 0.4,
    cy = y,
    a = Math.max(Math.abs(cx), Math.abs(cy))
  if (z > 9.4 && a < 1.8) {
    lay(Math.max(a - 0.62, z - 11.3), cx + cy, z, 44, 0.3, 0.4)
    for (const e of [-0.48, 0.48])
      for (const f of [-0.48, 0.48]) beam(x, y, z, [0.4 + e, f, 11.2], [0.4 + e, f, 12.2], 0.07, e)
    bell(cx, cy, z - 11.4, 0.26, tone.verdigris)
    const roof = (a - 0.82) * 0.93 + (z - 12.15) * 0.37
    tiles(roof, (14.2 - z) * 1.07, Math.abs(cx) > Math.abs(cy) ? cy : cx, 12.1 - z, 22, 0.8)
    put(Math.max(roof + 0.12, 12.1 - z), stuff.dark)
  }
}

export const barsOff = (h: House, more: number) => roofLine(h).crest + more

export const halls: Parts = {
  tavern: clear(
    shift(
      fuse(
        dwell(inn, { add: over(porch, sign(2.05, 3.3, 2.5, tone.hay, 'mug')) }),
        shift(dwell(kitchen), 6.61, 1, 0),
        {
          hi: [9.2, 5.3, barsOff(inn, 1.4)],
          growth: { ivy: 0.13, moss: 0.42, seed: 41 },
          glows: [
            shine(-2.2, 3.7, 1.6),
            shine(0.7, 4.2, 4.3),
            { x: 0.4, y: 4.6, z: 2.05, kind: 'fire', power: 0.9, reach: 6, flame: 0 },
          ],
          solids: [
            { x: -0.72, y: 4.75, w: 0.3, d: 0.3, z0: 0, z1: 2.4, look: false, stuff: 'wood' },
            { x: 1.52, y: 4.75, w: 0.3, d: 0.3, z0: 0, z1: 2.4, look: false, stuff: 'wood' },
          ],
        },
      ),
      -2,
      0,
      0,
    ),
  ),
  guildhall: clear(
    dwell(guild, {
      lining: 'ashlar',
      add: over(hallFront, steps(guild, 32)),
      hi: [6.6, 4.9, 14.3],
      lo: [-6.6, -4.3, -0.6],
      glows: [shine(-2.3, 4.1, 5)],
      floors: [{ x: -1, y: 4, w: 4, d: 0.7, z: 0.2, stuff: 'stone' }],
      solids: [-5.75, -3.4, 2.95, 5.75].map((x) => ({ x, y: 3.9, w: 0.5, d: 0.7, z0: 0, z1: 6 })),
    }),
  ),
}
