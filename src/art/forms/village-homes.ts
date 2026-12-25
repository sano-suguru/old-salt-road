import type { House } from '../house.ts'
import type { Part } from '../part.ts'
import { box, put, stuff } from '../shapes.ts'
import { bars } from './relics.ts'
import {
  bank,
  hood,
  joined,
  loft,
  moved,
  rubble,
  saddle,
  shed,
  stead,
  steppers,
} from './village-kit.ts'

// 1階建ての藁屋根の家。裏に薪置きの差し掛けを足す。
export const houseA: Part = stead(
  {
    long: 2.9,
    deep: 2.2,
    floors: 1,
    tall: 2.5,
    pitch: 0.98,
    sag: 0.3,
    lean: 0.035,
    seed: 3.1,
    base: 'plaster',
    roof: 'thatch',
    chimney: true,
    hearth: { side: 1, u: -0.5 },
    plan: [{ cut: 'x', at: 0.6, door: 0.7, a: '土間', b: '寝間' }],
    openings: [
      { side: 0, u: -1, z: 0.1, w: 1, h: 2.05, fit: 'open' },
      { side: 0, u: 1.75, z: 1, w: 0.75, h: 0.75, fit: 'open' },
      { side: 3, u: 0.2, z: 1.05, w: 0.7, h: 0.7, fit: 'open' },
      { side: 2, u: -0.4, z: 1.2, w: 0.5, h: 0.5, fit: 'dim' },
    ],
    growth: { moss: 0.38, ivy: 0.05, seed: 3 },
  },
  {
    hip: [0, 0.5],
    room: [0, 1, 0, 0.8, 0],
    add: [
      shed({
        x0: -1.6,
        x1: 2.5,
        y0: -2.15,
        z0: 2.3,
        y1: -3.45,
        z1: 1.5,
        cover: 'shingle',
        seed: 5,
        bald: 0.6,
      }),
      bars([
        { a: [-1.4, -3.3, -0.5], b: [-1.44, -3.28, 1.45], w: 0.07, h: 0.07 },
        { a: [2.3, -3.3, -0.5], b: [2.22, -3.3, 1.42], w: 0.07, h: 0.07 },
        { a: [-1.6, -3.3, 1.42], b: [2.5, -3.3, 1.4], w: 0.06, h: 0.07 },
      ]),
      steppers([
        [-1, 2.6, 0.62, 0.32, 0.06],
        [-0.75, 3.15, 0.4, 0.26, 0.03],
      ]),
      bank([[3, 1.4, 0.5, 1.1, 0.3]], [2.9, 2.2]),
    ],
  },
)

// 間口が狭く背の高い、赤い屋根の2階建て。左に荷車を入れる差し掛け。
export const houseB: Part = stead(
  {
    long: 2.7,
    deep: 2.9,
    floors: 2,
    tall: 2.55,
    jetty: 0.42,
    pitch: 0.92,
    sag: 0.28,
    lean: -0.02,
    seed: 5.7,
    base: 'stone',
    roof: 'slate',
    chimney: true,
    dormer: 0.9,
    hearth: { side: 3, u: 1.1 },
    plan: [
      { cut: 'y', at: -0.2, door: -1.6, a: '台所', b: '土間' },
      {
        cut: 'y',
        at: -0.35,
        door: -1.5,
        a: '廊下',
        b: { cut: 'x', at: 0.3, door: 1.6, a: '寝室', b: '子供部屋' },
      },
    ],
    flights: [{ floor: 0, x: 1.9, y: -2.05, turn: 2, run: 2.7, wide: 1.2 }],
    openings: [
      { side: 0, u: -0.7, z: 0.1, w: 1.05, h: 2.05, fit: 'open' },
      { side: 0, u: 1.2, z: 1, w: 0.9, h: 0.85, fit: 'open' },
      { side: 0, u: -1.3, z: 3.5, w: 0.9, h: 0.95, fit: 'open' },
      { side: 0, u: 1.4, z: 3.5, w: 0.9, h: 0.95, fit: 'open' },
      { side: 2, u: -1.6, z: 0.1, w: 1, h: 2.05, fit: 'open' },
      { side: 1, u: 1, z: 3.6, w: 0.7, h: 0.85, fit: 'open' },
      { side: 2, u: 0.9, z: 3.6, w: 0.7, h: 0.8, fit: 'boarded' },
    ],
    growth: { moss: 0.42, ivy: 0.13, seed: 5 },
  },
  {
    sill: 0.2,
    room: [1.6, 0, 0, 0.7, 0],
    add: [
      moved(
        -2.65,
        -0.3,
        1,
        shed({
          x0: -2,
          x1: 1.9,
          y0: 0,
          z0: 2.4,
          y1: 1.75,
          z1: 1.75,
          cover: 'thatch',
          seed: 3,
          bald: 0.62,
        }),
      ),
      bars([
        { a: [-4.2, -2, -0.5], b: [-4.24, -2, 1.66], w: 0.075, h: 0.075 },
        { a: [-4.2, 1.35, -0.5], b: [-4.15, 1.35, 1.66], w: 0.075, h: 0.075 },
        { a: [-4.2, -2.3, 1.64], b: [-4.2, 1.6, 1.66], w: 0.07, h: 0.07 },
        { a: [-4.2, 0.75, 1.6], b: [-4.2, 1.35, 1.0], w: 0.05, h: 0.05 },
      ]),
      steppers([[-0.7, 3.2, 0.7, 0.36, 0.08]]),
    ],
    part: {
      solids: [
        { x: -4.2, y: -2, w: 0.2, d: 0.2, z0: 0, z1: 1.7, stuff: 'wood', look: false },
        { x: -4.2, y: 1.35, w: 0.2, d: 0.2, z0: 0, z1: 1.7, stuff: 'wood', look: false },
      ],
    },
  },
)

// L字の家。藁屋根の母屋の手前に、瓦屋根の仕事場を後から足した。
const wingC: House = {
  long: 2,
  deep: 1.75,
  floors: 1,
  tall: 2.5,
  pitch: 0.8,
  sag: 0.12,
  seed: 8.3,
  base: 'plank',
  roof: 'slate',
  plan: ['仕事場'],
  openings: [
    { side: 1, u: 0, z: 0.1, w: 1.1, h: 2.05, fit: 'passage' },
    { side: 3, u: -0.5, z: 0.1, w: 1.05, h: 2.05, fit: 'open' },
    { side: 2, u: 0.4, z: 1, w: 0.8, h: 0.8, fit: 'open' },
    { side: 0, u: 0.2, z: 1, w: 0.9, h: 0.8, fit: 'open' },
  ],
}
export const houseC: Part = joined(
  [
    {
      x: 0,
      y: 0,
      turn: 0,
      part: stead(
        {
          long: 3.5,
          deep: 2.3,
          floors: 1,
          tall: 2.6,
          pitch: 0.94,
          sag: 0.34,
          lean: 0.02,
          seed: 7.4,
          base: 'plaster',
          roof: 'thatch',
          chimney: true,
          hearth: { side: 3, u: -0.8 },
          plan: [{ cut: 'x', at: -1.2, door: -0.6, a: '寝間', b: '土間' }],
          openings: [
            { side: 0, u: 2, z: 0.1, w: 1.1, h: 2.05, fit: 'passage' },
            { side: 0, u: -0.5, z: 0.1, w: 1, h: 2.05, fit: 'open' },
            { side: 0, u: -2.3, z: 1, w: 0.8, h: 0.8, fit: 'open' },
            { side: 1, u: 0.4, z: 1, w: 0.7, h: 0.75, fit: 'open' },
            { side: 2, u: 1.1, z: 1.1, w: 0.6, h: 0.6, fit: 'open' },
          ],
          growth: { moss: 0.4, ivy: 0.09, seed: 11 },
        },
        { hip: [0.6, 0] },
      ),
    },
    { x: 2, y: 4.16, turn: 1, part: stead(wingC, { sill: 0.26, bare: [] }) },
  ],
  [
    moved(2, 4.16, 1, saddle(wingC, -1, 1.9, 2.75)),
    steppers([
      [-0.55, 2.7, 0.62, 0.34, 0.07],
      [-0.7, 3.3, 0.4, 0.3, 0.03],
    ]),
  ],
)

// 石の1階と急な板葺き屋根。広い屋根裏で寝起きする。
export const houseD: Part = stead(
  {
    long: 3.1,
    deep: 2.7,
    floors: 1,
    tall: 2.55,
    pitch: 1.07,
    sag: 0.22,
    lean: -0.03,
    seed: 2.6,
    base: 'stone',
    roof: 'shingle',
    chimney: true,
    dormer: 1.1,
    attic: '屋根裏',
    hearth: { side: 3, u: -0.9 },
    plan: [{ cut: 'x', at: 0.3, door: 0.9, a: '土間', b: '台所' }],
    flights: [{ floor: 0, x: -2.3, y: -1.5, turn: 1, run: 2.75, wide: 1.2 }],
    openings: [
      { side: 0, u: -0.7, z: 0.1, w: 1.05, h: 2.05, fit: 'open' },
      { side: 0, u: 1.7, z: 1, w: 0.8, h: 0.8, fit: 'open' },
      { side: 3, u: 1.4, z: 1, w: 0.75, h: 0.8, fit: 'open' },
      { side: 2, u: -0.6, z: 1.1, w: 0.65, h: 0.7, fit: 'boarded' },
      { side: 2, u: 1.5, z: 0.1, w: 1, h: 2.05, fit: 'open' },
    ],
    growth: { moss: 0.46, ivy: 0.16, seed: 21 },
  },
  {
    sill: 0.16,
    room: [0.3, 0, 0, 0.8, 0],
    add: [
      loft(-3.18, 0, 3.05, 0.9, 1.15),
      bars([
        { a: [-2.9, 0, 5.05], b: [-4, 0, 5.12], w: 0.07, h: 0.08 },
        { a: [-3.1, 0, 4.55], b: [-3.7, 0, 5.05], w: 0.05, h: 0.05 },
      ]),
      hood(-0.7, 2.72, 2.35, 1.7, 4),
      steppers([[-0.7, 3.05, 0.68, 0.38, 0.08]]),
    ],
  },
)

// 斜面に埋めた石の家。芝の屋根が後ろの土へ続く。
export const houseE: Part = stead(
  {
    long: 2.9,
    deep: 2.25,
    floors: 1,
    tall: 2.5,
    pitch: 0.6,
    sag: 0.2,
    seed: 9.2,
    base: 'stone',
    roof: 'turf',
    chimney: true,
    hearth: { side: 1, u: 0.6 },
    plan: [{ cut: 'x', at: -0.2, door: -0.7, a: '石室', b: '土間' }],
    openings: [
      { side: 3, u: 0.3, z: 0.1, w: 1.05, h: 2.05, fit: 'open' },
      { side: 0, u: 1.5, z: 1.25, w: 0.7, h: 0.6, fit: 'open' },
    ],
    growth: { moss: 0.62, grass: 0.32, ivy: 0.04, seed: 14 },
  },
  {
    sill: 0.1,
    room: [1.3, 1.5, 1.2, 1.2, 0],
    add: [
      bank(
        [
          [-0.6, -2.6, 3.6, 1.7, 2.35],
          [-3, 0.2, 1.7, 2.6, 2],
          [-1.4, 2.4, 1.9, 1.2, 1.5],
          [1.9, -2.5, 1.7, 1.2, 1.7],
        ],
        [2.86, 2.21],
      ),
      // 入口の両脇で土を止める石積み。
      rubble(3.55, 1.45, 0.3, 0.7, 0.26, 0.85, 3),
      rubble(3.6, -1.15, 0.5, 0.75, 0.3, 1.1, 4),
      bars([
        { a: [2.95, -1.2, 2.35], b: [3, 1.5, 2.33], w: 0.1, h: 0.11 },
        { a: [3.75, -1.1, -0.4], b: [3.72, -1.1, 2.2], w: 0.08, h: 0.08 },
        { a: [3.75, 1.4, -0.4], b: [3.78, 1.4, 2.2], w: 0.08, h: 0.08 },
        { a: [3.75, -1.5, 2.2], b: [3.75, 1.75, 2.22], w: 0.08, h: 0.08 },
        ...Array.from({ length: 7 }, (_, i) => ({
          a: [2.8, -1.3 + i * 0.45, 2.52] as const,
          b: [4.05 - (i % 3) * 0.12, -1.3 + i * 0.45, 2.28] as const,
          w: 0.19,
          h: 0.035,
          stuff: stuff.plank,
        })),
      ]),
      steppers([[3.5, 0.2, 0.45, 0.6, 0.06]]),
    ],
    part: {
      solids: [
        { x: -0.6, y: -2.95, w: 6, d: 1.4, z0: 0, z1: 1.4, stuff: 'soft', look: false },
        { x: -3.5, y: 0, w: 1.2, d: 4.6, z0: 0, z1: 1.3, stuff: 'soft', look: false },
        { x: -1.4, y: 2.7, w: 3, d: 0.9, z0: 0, z1: 1, stuff: 'soft', look: false },
        { x: 3.55, y: 1.45, w: 1.4, d: 0.5, z0: 0, z1: 1.15 },
        { x: 3.6, y: -1.15, w: 1.5, d: 0.6, z0: 0, z1: 1.6 },
      ],
    },
  },
)

// 大きな農家。2階建ての母屋に家畜小屋を継ぐ。食料庫の床に地下への落とし戸。
const wingF: House = {
  long: 2.2,
  deep: 2.3,
  floors: 1,
  tall: 2.7,
  pitch: 0.82,
  sag: 0.25,
  lean: 0.02,
  seed: 6.6,
  base: 'plank',
  roof: 'thatch',
  plan: ['家畜小屋'],
  openings: [
    { side: 1, u: 0.8, z: 0.1, w: 1.1, h: 2.05, fit: 'passage' },
    { side: 0, u: 0.2, z: 0.1, w: 2, h: 2.4, fit: 'open' },
    { side: 2, u: -0.6, z: 1.3, w: 0.8, h: 0.6, fit: 'open' },
  ],
}
export const houseF: Part = joined([
  {
    x: 0,
    y: 0,
    turn: 0,
    part: stead(
      {
        long: 3.9,
        deep: 3,
        floors: 2,
        tall: 2.55,
        jetty: 0.25,
        pitch: 0.86,
        sag: 0.4,
        lean: -0.015,
        seed: 4.4,
        base: 'stone',
        roof: 'thatch',
        chimney: true,
        dormer: -1.4,
        hearth: { side: 1, u: 1.1 },
        plan: [
          {
            cut: 'x',
            at: 0.4,
            door: 1.4,
            a: '台所',
            b: { cut: 'y', at: -0.4, door: 1.4, a: '食料庫', b: '土間' },
          },
          {
            cut: 'y',
            at: -0.35,
            door: -1.6,
            a: '廊下',
            b: { cut: 'x', at: 0.2, door: 1.2, a: '寝室', b: '納戸' },
          },
        ],
        flights: [{ floor: 0, x: -2.75, y: -2.15, turn: 0, run: 2.7, wide: 1.2 }],
        openings: [
          { side: 0, u: 1.5, z: 0.1, w: 1.1, h: 2.05, fit: 'open' },
          { side: 1, u: -1, z: 0.1, w: 1, h: 2.05, fit: 'open' },
          { side: 3, u: 1.4, z: 0.1, w: 1.1, h: 2.05, fit: 'passage' },
          { side: 0, u: -1.8, z: 1, w: 1.1, h: 0.85, fit: 'open' },
          { side: 2, u: 2.6, z: 1.3, w: 0.6, h: 0.5, fit: 'open' },
          { side: 0, u: -2.3, z: 3.5, w: 0.9, h: 0.9, fit: 'open' },
          { side: 0, u: 2, z: 3.5, w: 0.9, h: 0.9, fit: 'open' },
          { side: 2, u: 1.8, z: 3.5, w: 0.8, h: 0.8, fit: 'open' },
        ],
        growth: { moss: 0.4, ivy: 0.12, seed: 31 },
      },
      {
        sill: 0.24,
        hip: [0, 0.5],
        room: [0, 0, 0, 0.6, 0],
        bare: [[2.7, -1.8, 1.1]],
        add: [
          hood(1.5, 3.02, 2.4, 1.8, 2),
          steppers([[1.5, 3.4, 0.75, 0.4, 0.08]]),
          (x, y, z) => {
            // 落とし戸の枠と、石段へ続く暗い口。
            const d = Math.max(Math.abs(x - 2.7) - 0.5, Math.abs(y + 1.8) - 0.5)
            if (d > 0.4 || z > 0.6) return
            put(box(x - 2.7, y + 1.8, z - 0.09, 0.5, 0.5, 0.02), stuff.dark)
            put(Math.max(Math.abs(d) - 0.07, Math.abs(z - 0.1) - 0.07), stuff.timber, x, y, 1)
          },
        ],
        part: {
          gaps: [{ kind: 'hatch', x: 2.7, y: -1.8, z: 0.14, w: 1, h: 1, turn: Math.PI / 2 }],
        },
      },
    ),
  },
  { x: 5.96, y: 0.6, turn: 0, part: stead(wingF, { sill: 0.3 }) },
])
