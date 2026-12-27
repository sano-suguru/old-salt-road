import type { Form } from '../bake.ts'
import { chance, cloud, fract } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { box, course, dye, egg, masonry, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { hem } from './cloth.ts'
import { bars, join } from './relics.ts'
import { skullAt } from './tools.ts'
import { bank, flags, hood, near, rubble, spill, stead, steppers } from './village-kit.ts'
import { post } from './village-yard.ts'

// 街道の関所。石の1階に番人の詰所、2階に役人の部屋。左の壁は砲で欠けている。
export const tollHouse: Part = stead(
  {
    long: 3.1,
    deep: 2.7,
    floors: 2,
    tall: 2.65,
    pitch: 1.02,
    sag: 0.16,
    lean: 0.018,
    seed: 9.4,
    base: 'stone',
    upper: 'stone',
    roof: 'slate',
    chimney: true,
    hearth: { side: 3, u: 1 },
    plan: [
      { cut: 'y', at: -0.45, door: -1.9, a: '留置き部屋', b: '通行料の間' },
      { cut: 'y', at: -0.35, door: -1.9, a: '控えの間', b: '役人の部屋' },
    ],
    flights: [{ floor: 0, x: 2.35, y: -1.72, turn: 2, run: 2.8, wide: 1.2 }],
    openings: [
      { side: 0, u: -0.9, z: 0.1, w: 1.1, h: 2.1, fit: 'open' },
      { side: 0, u: 1.3, z: 1, w: 1.1, h: 0.8, fit: 'open' },
      { side: 2, u: -2.2, z: 0.1, w: 1, h: 2.05, fit: 'open' },
      { side: 0, u: 0.1, z: 3.6, w: 0.8, h: 1.05, fit: 'open' },
      { side: 1, u: 1.1, z: 3.6, w: 0.6, h: 0.9, fit: 'open' },
      { side: 3, u: -1.3, z: 3.7, w: 0.5, h: 0.8, fit: 'boarded' },
      { side: 1, u: 0.9, z: 1.2, w: 0.45, h: 0.8, fit: 'dim' },
    ],
    ruin: [
      [-3.3, -1.7, 5.9, 1.5],
      [-2.2, -1.5, 7.3, 1.3],
    ],
    growth: { moss: 0.38, ivy: 0.05, seed: 91 },
  },
  {
    sill: 0.5,
    room: [0.8, 0, 0, 0.8, 0],
    add: [
      // 角の控え壁
      rubble(-3.15, 2.75, 1, 0.42, 0.42, 1.65, 8),
      rubble(3.15, 2.75, 0.8, 0.4, 0.4, 1.4, 9),
      spill(-3.5, -2.1, 0.9, 1, 0.6, 7),
      hood(1.3, 2.74, 2, 1.7, 5),
      // 銭を受ける窓台と、関所の印の板
      bars([
        { a: [0.6, 2.9, 0.98], b: [2, 2.9, 0.98], w: 0.18, h: 0.045 },
        { a: [0.75, 2.75, 0.55], b: [0.75, 3, 0.92], w: 0.045, h: 0.045 },
        { a: [1.85, 2.75, 0.55], b: [1.85, 3, 0.92], w: 0.045, h: 0.045 },
        { a: [-0.9, 2.7, 3.3], b: [-0.9, 3.45, 3.34], w: 0.045, h: 0.05 },
      ]),
      (x, y, z) => {
        const u = y - 3.16,
          v = z - 2.93
        if (Math.abs(x + 0.9) > 0.6 || Math.abs(v) > 0.9) return
        const d = Math.max(
          Math.abs(x + 0.9) - 0.035,
          Math.abs(u) - 0.26,
          Math.abs(v) - 0.28 + Math.abs(u) * 0.5,
        )
        const ring = Math.hypot(u, v - 0.02)
        if (ring < 0.17 && ring > 0.09) dye(d, tone.wax, 0.5, 0.1)
        else dye(d, tone.cloth, 0.42, 0.25)
      },
      steppers([
        [-0.9, 3.05, 0.75, 0.36, 0.08],
        [-2.2, -3, 0.6, 0.32, 0.07],
      ]),
    ],
    part: {
      solids: [
        { x: -3.15, y: 2.75, w: 0.84, d: 0.84, z0: -0.6, z1: 2.65 },
        { x: 3.15, y: 2.75, w: 0.8, d: 0.8, z0: -0.6, z1: 2.2 },
        { x: -3.6, y: -2.1, w: 1, d: 1.3, z0: 0, z1: 0.6, look: false },
      ],
    },
  },
)

// 関所の門。石の柱の間に門扉を付ける。上がった遮断棒が横に残る。
export const tollGate: Part = {
  lo: [-2.7, -0.9, -0.6],
  hi: [3, 1.1, 5.1],
  form: wrap(
    join(
      ...[-1, 1].flatMap((s): Form[] => [
        rubble(s * 1.72, 0, 1.3, 0.46, 0.46, 1.95, 4 + s),
        rubble(s * 1.72, 0, -0.1, 0.6, 0.6, 0.45, 7 + s),
        (x, y, z) => {
          const p = x - s * 1.72
          put(box(p, y, z - 3.3, 0.56, 0.56, 0.1), stuff.dressed, x, z, 0.6)
          if (s > 0)
            put(
              Math.max(Math.abs(p) + Math.abs(y) - 0.62 + Math.max(0, z - 3.4) * 0.9, 3.38 - z) *
                0.65,
              stuff.dressed,
              x,
              z,
              0.4,
            )
        },
      ]),
      bars([
        { a: [-1.75, 0, 2.94], b: [1.75, 0, 2.94], w: 0.14, h: 0.14 },
        // 途中で折れた遮断棒
        { a: [2.35, 0.55, 0.55], b: [2.6, 0.62, 4.75], w: 0.075, h: 0.075 },
        { a: [2.35, 0.3, -0.5], b: [2.35, 0.3, 1.2], w: 0.09, h: 0.09 },
        { a: [2.35, 0.8, -0.5], b: [2.35, 0.8, 1.2], w: 0.09, h: 0.09 },
        { a: [2.35, 0.25, 0.95], b: [2.35, 0.85, 0.95], w: 0.04, h: 0.04, stuff: stuff.iron },
      ]),
      (x, y, z) => {
        // 棒に結んだ布の切れ端と、重しの石
        const px = x - 2.35 - (z - 0.55) * 0.0595,
          py = y - 0.55 - (z - 0.55) * 0.0167
        for (const at of [2.35, 4.15]) {
          const turn = Math.hypot(px, py) - 0.13 - 0.02 * Math.sin(z * 40)
          hem(Math.max(turn, Math.abs(z - at) - 0.09), px * 4 + at, z, 3)
          // 結び目から垂れた端
          const long = 0.62 + 0.2 * Math.sin(at * 7),
            v = py - 0.13 - 0.05 * Math.sin(z * 9)
          hem(
            Math.max(Math.abs(v) - 0.03, Math.abs(px - 0.04) - 0.09, z - at, at - long - z),
            px * 3 + at,
            z,
            4,
          )
        }
        put(
          box(px, py, z - 0.35, 0.22, 0.2, 0.24) + (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.08,
          stuff.stone,
          x,
          z,
          0.6,
        )
      },
      near([-2.2, 0.3, 1.2], [-1, 1.1, 3.4], (x, y, z) => {
        // 左の柱に釘で留めた布告と、晒した頭骨
        skullAt(x + 1.72, y - 0.56, z - 2.5, 1.15)
        dye(
          Math.max(
            Math.abs(x + 1.72) - 0.2,
            Math.abs(y - 0.49) - 0.03,
            Math.abs(z - 1.85) - 0.28 - 0.03 * Math.sin(x * 30),
          ),
          tone.linen,
          0.56,
          0.3,
        )
      }),
      flags(0, 0, 1.25, 0.8, 0.05, 6),
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.4, ivy: 0.08, seed: 95 },
  solids: [
    { x: -1.72, y: 0, w: 0.95, d: 0.95, z0: -0.6, z1: 3.3 },
    { x: 1.72, y: 0, w: 0.95, d: 0.95, z0: -0.6, z1: 3.4 },
    { x: 0, y: 0, w: 2.5, d: 0.3, z0: 2.78, z1: 3.1, stuff: 'wood' },
    post(2.37, 0.55, 1.6, 0.6),
  ],
  gaps: [{ kind: 'gate', x: 0, y: 0, z: 0.05, w: 2.4, h: 2.65, turn: Math.PI / 2 }],
}

// 白い岩の丘に掘った納骨所の口。戸の奥は 1.4 m だけ作り、先は地下へつなぐ。
export const ossuary: Part = {
  lo: [-3.4, -3, -0.6],
  hi: [3.4, 2.2, 4.4],
  form: wrap(
    join(
      (x, y, z) => {
        // 丘。戸口の周りは掘り下げる。
        const hill =
          egg(x, y + 1.35, z, 3, 1.5, 3.3) + (cloud(x * 0.8, y * 0.8, z * 0.8) - 0.5) * 0.6
        const tunnel = Math.max(Math.abs(x) - 0.72, -1.55 - y, z - 2.3, 0 - z)
        put(
          Math.max(hill, y - 0.1, -tunnel),
          cloud(x * 1.2, y, z * 1.5) > 0.6 ? stuff.pale : stuff.earth,
          1,
          0.5,
        )
        put(
          Math.max(box(x, y + 0.7, z - 1.15, 0.95, 0.95, 1.45), -tunnel) +
            masonry(y, z, 0.3, 0.5, 6) * 0.6,
          stuff.stone,
          y,
          z,
          course.id,
        )
        put(
          Math.max(Math.abs(x) - 0.72, Math.abs(y + 0.7) - 0.86, Math.abs(z + 0.02) - 0.1),
          stuff.stone,
          x,
          y,
          0.3,
        )
        put(Math.max(Math.abs(x) - 0.72, Math.abs(y + 1.5) - 0.06, z - 2.3), stuff.dark)
      },
      (x, y, z) => {
        // 石の正面。頭骨を納めた壁龕が並ぶ。
        const u = Math.abs(x),
          top = 3.35 - Math.max(0, u - 0.35) * 0.55
        const face = Math.max(Math.abs(y - 0.12) - 0.34, u - 2.05, z - top, -0.6 - z)
        const q = z > 1.55 ? Math.hypot(u, (z - 1.55) * 1.1) - 0.72 : u - 0.72
        const niche = Math.max(
          Math.abs(u - 1.42) - 0.3,
          Math.min(Math.abs(z - 0.95), Math.abs(z - 1.72)) - 0.26,
          0.02 - y,
        )
        const wall = Math.max(face, -Math.max(q, -z), -niche)
        if (wall < 0.6)
          put(
            wall + (niche > 0.03 ? masonry(x, z, 0.34, 0.62, 41) : 0),
            niche < 0.06 ? stuff.dressed : stuff.stone,
            x,
            z,
            niche < 0.06 ? 0.2 : course.id,
          )
        const a = Math.atan2(z - 1.55, x)
        put(
          Math.max(Math.abs(q - 0.13) - 0.13, Math.abs(y - 0.18) - 0.38, -z),
          stuff.dressed,
          x,
          z,
          fract(z > 1.55 ? a * 2.4 : z / 0.4) < 0.1
            ? -1
            : 0.4 + 0.4 * chance(Math.floor(z > 1.55 ? a * 2.4 + 20 : z / 0.4), 1, 5),
        )
        // 破風の縁石
        put(
          Math.max(Math.abs(z - top - 0.04) * 0.88 - 0.09, u - 2.18, Math.abs(y - 0.14) - 0.44),
          stuff.dressed,
          x,
          z,
          fract(x / 0.7) < 0.06 ? -1 : 0.7,
        )
        if (y > -0.4 && y < 0.6 && u > 1 && u < 1.9 && z > 0.5 && z < 2.2)
          for (const h of [0.95, 1.72])
            for (const e of [-0.13, 0.14]) skullAt(u - 1.42 - e, y - 0.24, z - h + 0.18, 0.95)
        // 破風の中央に埋めた大きな頭骨
        if (z > 2.2 && z < 3.4 && u < 0.6) skullAt(x, y - 0.5, z - 2.62, 1.7)
      },
      steppers([
        [0, 0.95, 1, 0.34, 0.1],
        [0.1, 1.5, 1.2, 0.34, 0.03],
      ]),
      rubble(-2.35, 0.55, 0.3, 0.28, 0.5, 0.9, 4),
      rubble(2.4, 0.5, 0.15, 0.3, 0.55, 0.75, 5),
      bank([
        [-2.6, 0.4, 0.7, 0.8, 0.6],
        [2.7, 0.3, 0.6, 0.8, 0.5],
      ]),
      near([-2, 0.7, 0], [2.2, 1.6, 0.6], (x, y, z) => {
        skullAt(x + 1.5, y - 1.05, z, 1)
        skullAt(x + 1.2, y - 1.25, z, 0.95)
        skullAt(x - 1.7, y - 1.1, z, 1)
      }),
    ),
  ),
  slack: 0.16,
  growth: {
    moss: 0.46,
    grass: 0.2,
    ivy: 0.09,
    seed: 97,
    shelter: (x, y, z) => Math.abs(x) < 0.75 && y < 0.3 && z < 2.3 && y > -1.6,
  },
  solids: [
    { x: -1.75, y: -0.6, w: 2, d: 2, z0: -0.6, z1: 2.9 },
    { x: 1.75, y: -0.6, w: 2, d: 2, z0: -0.6, z1: 2.9 },
    { x: 0, y: -2.2, w: 4.6, d: 1.3, z0: -0.6, z1: 3 },
    { x: 0, y: -0.2, w: 1.6, d: 1.3, z0: 2.25, z1: 3.3 },
    // 奥は上り坂で、入ると頭がつかえて戻れない。敷居の先を塞ぐ。
    { x: 0, y: -0.95, w: 1.6, d: 1.3, z0: -0.6, z1: 2.3 },
    { x: -2.35, y: 0.55, w: 0.56, d: 1, z0: -0.6, z1: 1.2, look: false },
    { x: 2.4, y: 0.5, w: 0.6, d: 1.1, z0: -0.6, z1: 0.9, look: false },
  ],
  floors: [{ x: 0, y: -0.6, w: 1.45, d: 1.9, z: 0.08, stuff: 'stone' }],
  gaps: [{ kind: 'door', x: 0, y: 0.05, z: 0.08, w: 1.35, h: 2.1, turn: Math.PI / 2 }],
}
