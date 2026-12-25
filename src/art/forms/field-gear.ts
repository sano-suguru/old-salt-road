import type { Form } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { box, course, dye, egg, masonry, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { canvas } from './field-tents.ts'
import { bags } from './field-works.ts'
import { bars, join, wheelAt } from './relics.ts'
import { cauldron, skullAt } from './tools.ts'
import { barrel } from './town.ts'
import { bank, flags, hood, near, poles, rubble, spill, stead, steppers } from './village-kit.ts'
import { post } from './village-yard.ts'

const TAU = Math.PI * 2

// 野営の炊事場。土を掘った長い炉に鍋を掛け、破れた布で風を避ける。
export const fieldKitchen: Part = {
  lo: [-2.1, -1.5, -0.4],
  hi: [2.1, 1.4, 2.7],
  form: wrap(
    join(
      (x, y, z) => {
        // 炉。石で囲った溝に灰と熾きが残る。
        const u = Math.max(Math.abs(x + 0.1) - 0.85, 0),
          l = Math.hypot(u, y - 0.1)
        put(
          Math.max(Math.abs(l - 0.52) - 0.2, z - 0.2 - 0.12 * cloud(x * 3, y * 3, 2), -0.3 - z) +
            (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.12,
          fract(Math.atan2(y - 0.1, x) * 3) < 0.12 ? stuff.rubble : stuff.stone,
          0,
          0,
          0.3 + 0.5 * chance(Math.floor(Math.atan2(y - 0.1, x) * 3), 1, 6),
        )
        const ash =
          Math.max(l - 0.5, Math.abs(z - 0.02) - 0.07) + (cloud(x * 6, y * 6, 1) - 0.5) * 0.08
        put(ash, cloud(x * 5, y * 5, 7) > 0.64 && l < 0.35 ? stuff.vein : stuff.rubble, 0, 0, 0.1)
      },
      poles([
        [[-1.15, 0.05, -0.3], [-1.12, 0.1, 1.55], 0.055, 0.045],
        [[1, 0.05, -0.3], [1.02, 0.1, 1.5], 0.055, 0.045],
        [[-1.12, 0.1, 1.53], [-1.3, 0.12, 1.72], 0.035],
        [[1.02, 0.1, 1.48], [1.2, 0.08, 1.68], 0.035],
        [[-1.4, 0.1, 1.55], [1.3, 0.1, 1.5], 0.045],
        [[0.5, 0.1, 1.5], [0.5, 0.1, 0.95], 0.022],
        // 焚き残しの薪
        [[-0.7, 0.3, 0.1], [0.1, -0.05, 0.2], 0.06],
        [[0.2, 0.32, 0.1], [-0.35, -0.1, 0.24], 0.055],
        [[-1.75, -1.1, -0.3], [-1.8, -1.15, 2.25], 0.06, 0.045],
        [[1.6, -1.1, -0.3], [1.7, -1.12, 1.95], 0.06, 0.045],
      ]),
      near([-0.8, -0.4, 0.3], [0.2, 0.6, 1.6], (x, y, z) =>
        cauldron((x + 0.35) / 0.85, (y - 0.1) / 0.85, (z - 0.38) / 0.85),
      ),
      // 掛かった小鍋
      (x, y, z) => {
        const l = Math.hypot(x - 0.5, y - 0.1)
        put(
          Math.max(Math.hypot(l, z - 0.86) - 0.2, z - 0.9, -(Math.hypot(l, z - 0.9) - 0.15)),
          stuff.iron,
          0,
          0,
          0.2,
        )
      },
      (x, y, z) => {
        // 風除けの布
        const t = (x + 1.78) / 3.45,
          top = 2.15 - 0.28 * t - 0.2 * Math.sin(Math.PI * clamp(t)),
          belly = 0.12 * Math.sin(z * 1.6) + 0.06 * Math.sin(x * 5 + z)
        const tear = Math.hypot(x - 1.1, (z - 0.5) * 0.8) - 0.4 - 0.4 * cloud(x * 3, z * 3, 4)
        canvas(
          Math.max(
            Math.abs(y + 1.13 + belly) - 0.045,
            -t,
            t - 1,
            z - top,
            0.12 - z + 0.2 * cloud(x * 4, 2, 2),
            -tear,
          ),
          x,
          z,
          z,
          11,
        )
      },
      steppers([[-1.6, 0.85, 0.24, 0.2, 0.32]]),
      bars([
        { a: [0.4, 1.05, 0.36], b: [1.75, 1.0, 0.36], w: 0.13, h: 0.035, stuff: stuff.plank },
        { a: [0.6, 1.05, 0], b: [0.6, 1.05, 0.33], w: 0.09, h: 0.05 },
        { a: [1.55, 1, 0], b: [1.55, 1, 0.33], w: 0.09, h: 0.05 },
      ]),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.05, seed: 13 },
  solids: [
    { x: -0.1, y: 0.1, w: 2.4, d: 1.1, z0: 0, z1: 0.9, look: false },
    { x: -0.05, y: -1.15, w: 3.5, d: 0.2, z0: 0, z1: 1.9, stuff: 'soft' },
    { x: 1.08, y: 1.02, w: 1.35, d: 0.28, z0: 0, z1: 0.4, stuff: 'wood', look: false },
  ],
}

// 大筒の据えられた砲座。編み籠と土嚢で前（+y）を囲む。
export const gunPit: Part = {
  lo: [-2.7, -2.2, -0.4],
  hi: [2.7, 2.2, 1.95],
  form: wrap(
    join(
      (x, y, z) => {
        // 土を詰めた編み籠
        for (const [gx, gy, h, i] of [
          [-1.85, 0.5, 1.45, 1],
          [-1.15, 1.35, 1.5, 2],
          [1.2, 1.3, 1.35, 3],
          [2, 0.45, 0.95, 4],
        ] as const) {
          const px = x - gx - 0.05 * z * (i === 4 ? 2 : -1),
            py = y - gy,
            l = Math.hypot(px, py)
          if (l > 1.2 || z > 2.4) continue
          const a = Math.atan2(py, px),
            row = Math.floor(z / 0.1),
            weave =
              0.022 * Math.cos(a * 11 + (row & 1) * Math.PI) +
              0.02 * Math.cos((fract(z / 0.1) - 0.5) * 5)
          put(
            Math.max(l - 0.44 - weave, z - h, 0.36 - l, -0.3 - z),
            stuff.timber,
            a,
            row * 0.3,
            chance(row, i, 4) * 4,
          )
          put(
            Math.max(l - 0.38, z - h + 0.02 - 0.14 * cloud(x * 3, y * 3, i), 0.6 - z),
            stuff.earth,
          )
          const k = Math.round((a / TAU) * 9),
            sa = (k / 9) * TAU
          put(
            rod(
              px,
              py,
              z,
              [Math.cos(sa) * 0.45, Math.sin(sa) * 0.45, 0],
              [Math.cos(sa) * 0.46, Math.sin(sa) * 0.46, h + 0.18],
              0.03,
            ),
            stuff.bark,
            z,
            0,
          )
        }
      },
      bags([-2.5, -0.35], [-2.45, -1.7], -0.02, 3, 2),
      bags([2.4, -0.2], [2.3, -1.6], -0.02, 2, 6),
      (x, y, z) => {
        // 鉄の輪で締めた大筒。口は籠の間から前へ向く。
        const q = y - 0.15,
          r = z - 0.78 - q * 0.12,
          l = Math.hypot(x, r)
        const thick = q < -0.75 ? 0.2 : 0.31 + (q > 1.35 ? 0.04 : 0),
          hoop = fract((q + 2) / 0.24) < 0.42 ? 0.03 : 0
        put(
          Math.max(l - thick - hoop, -1.55 - q, q - 1.5, -Math.max(l - 0.19, 0.5 - q)),
          stuff.iron,
          0,
          0,
          hoop ? 0.8 : 0.2,
        )
      },
      bars([
        { a: [-0.34, -1.75, 0.36], b: [-0.34, 1.05, 0.46], w: 0.11, h: 0.15 },
        { a: [0.34, -1.75, 0.36], b: [0.34, 1.05, 0.46], w: 0.11, h: 0.15 },
        { a: [-0.62, -1.3, 0.16], b: [0.62, -1.3, 0.16], w: 0.12, h: 0.12 },
        { a: [-0.62, 0.7, 0.18], b: [0.62, 0.7, 0.18], w: 0.12, h: 0.12 },
        { a: [-0.45, -1.72, 0.55], b: [0.45, -1.72, 0.55], w: 0.12, h: 0.2 },
        // 反動を受ける杭
        { a: [-0.3, -2.02, -0.3], b: [-0.28, -1.92, 0.75], w: 0.08, h: 0.08 },
        { a: [0.32, -2.02, -0.3], b: [0.3, -1.92, 0.68], w: 0.08, h: 0.08 },
      ]),
      (x, y, z) => {
        // 石の弾
        for (const [bx, by, bz] of [
          [1.25, -0.9, 0.15],
          [1.55, -0.72, 0.15],
          [1.5, -1.1, 0.15],
          [1.42, -0.9, 0.4],
          [-1.2, -1.5, 0.13],
        ] as const)
          put(Math.hypot(x - bx, y - by, z - bz) - 0.18, stuff.stone, 0, 0, 0.6)
      },
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.24, grass: 0.06, seed: 14 },
  solids: [
    ...(
      [
        [-1.88, 0.5, 1.45],
        [-1.18, 1.35, 1.5],
        [1.22, 1.3, 1.35],
        [2.05, 0.45, 0.95],
      ] as const
    ).map(([x, y, z1]) => ({
      x,
      y,
      w: 0.9,
      d: 0.9,
      z0: -0.3,
      z1,
      stuff: 'soft' as const,
      look: false,
    })),
    { x: 0, y: -0.2, w: 0.95, d: 3.7, z0: 0, z1: 1.1, stuff: 'metal', look: false },
    { x: -2.47, y: -1.02, w: 0.45, d: 1.5, z0: 0, z1: 0.62, stuff: 'soft', look: false },
    { x: 1.45, y: -0.9, w: 0.6, d: 0.6, z0: 0, z1: 0.5, look: false },
  ],
}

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
        // 途中で折れた、赤と白の遮断棒
        { a: [2.35, 0.55, 0.55], b: [2.6, 0.62, 4.75], w: 0.075, h: 0.075 },
        { a: [2.35, 0.3, -0.5], b: [2.35, 0.3, 1.2], w: 0.09, h: 0.09 },
        { a: [2.35, 0.8, -0.5], b: [2.35, 0.8, 1.2], w: 0.09, h: 0.09 },
        { a: [2.35, 0.25, 0.95], b: [2.35, 0.85, 0.95], w: 0.04, h: 0.04, stuff: stuff.iron },
      ]),
      (x, y, z) => {
        // 棒に巻いた布の帯と、重しの石
        const px = x - 2.35 - (z - 0.55) * 0.0595,
          py = y - 0.55 - (z - 0.55) * 0.0167
        for (const [at, k] of [
          [1.75, 1],
          [2.35, 0],
          [2.95, 1],
          [3.55, 0],
          [4.15, 1],
        ] as const)
          dye(
            Math.max(Math.abs(px) - 0.11, Math.abs(py) - 0.11, Math.abs(z - at) - 0.28),
            k ? tone.cloth : tone.linen,
            0.5,
            0.2,
          )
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
    { x: -2.35, y: 0.55, w: 0.56, d: 1, z0: -0.6, z1: 1.2, look: false },
    { x: 2.4, y: 0.5, w: 0.6, d: 1.1, z0: -0.6, z1: 0.9, look: false },
  ],
  floors: [{ x: 0, y: -0.6, w: 1.45, d: 1.9, z: 0.08, stuff: 'stone' }],
  gaps: [{ kind: 'door', x: 0, y: 0.05, z: 0.08, w: 1.35, h: 2.1, turn: Math.PI / 2 }],
}

// 車の付いた大盾。前（+y）へ少し倒し、裏を棒で支える。
export const mantlet: Part = {
  lo: [-1.3, -1.45, -0.2],
  hi: [1.3, 0.75, 2.35],
  form: wrap(
    join(
      (x, wy, z) => {
        const y = wy - 0.25 + (z - 0.2) * 0.2,
          k = x / 0.3,
          n = Math.floor(k),
          id = chance(n, 1, 12),
          top = 2.02 + 0.14 * id - (n === 2 ? 0.55 : 0)
        put(
          Math.max(
            Math.abs(y - 0.02 * id) - 0.055,
            Math.abs(x) - 1.18,
            z - top,
            0.2 - z,
            fract(k) < 0.1 ? 0.03 : -1,
          ),
          stuff.plank,
          z,
          x,
          fract(k) < 0.1 ? -1 : id,
        )
        // 矢狭間の縁と、鉄の帯
        const slot = Math.max(Math.abs(x + 0.15) - 0.17, Math.abs(z - 1.45) - 0.12)
        put(Math.max(slot, Math.abs(y - 0.06) - 0.035), stuff.dark)
        put(Math.max(Math.abs(slot) - 0.045, Math.abs(y - 0.06) - 0.05), stuff.iron, 0, 0, 0.4)
        for (const h of [0.45, 1.05, 1.82])
          put(
            Math.max(
              Math.abs(z - h) - 0.05,
              Math.abs(y - 0.06) - 0.045,
              Math.abs(x) - (h > 1.5 ? 0.6 : 1.19),
            ),
            stuff.iron,
            0,
            0,
            0.3,
          )
        // 濡らした生皮。火矢を防ぐために掛けてある。
        const hide =
          Math.hypot((x - 0.62) * 1.1, (z - 1.1) * 0.8) - 0.5 + (cloud(x * 3, z * 3, 5) - 0.5) * 0.5
        put(Math.max(hide, Math.abs(y - 0.085) - 0.05), stuff.skin, x, z)
      },
      bars([
        { a: [-0.85, -1.3, 0.3], b: [-0.85, 0.5, 0.3], w: 0.06, h: 0.07 },
        { a: [0.85, -1.3, 0.3], b: [0.85, 0.5, 0.3], w: 0.06, h: 0.07 },
        { a: [-0.85, -1.15, 0.34], b: [-0.8, -0.02, 1.7], w: 0.05, h: 0.05 },
        { a: [0.85, -1.15, 0.34], b: [0.8, -0.02, 1.7], w: 0.05, h: 0.05 },
        { a: [-1.05, -0.25, 0.3], b: [1.05, -0.25, 0.3], w: 0.045, h: 0.045 },
        { a: [-0.9, -1.2, 0.3], b: [0.9, -1.2, 0.3], w: 0.05, h: 0.06 },
      ]),
      (x, y, z) => {
        for (const s of [-1, 1]) {
          const u = y + 0.25,
            v = z - 0.3,
            l = Math.hypot(u, v),
            o = Math.abs(x - s * 1.06)
          put(
            Math.max(l - 0.32, o - 0.055) + (l < 0.24 && l > 0.2 ? 0.025 : 0),
            stuff.timber,
            u,
            v,
            2,
          )
          put(Math.max(Math.abs(l - 0.32) - 0.025, o - 0.065), stuff.iron, 0, 0, 0.5)
          put(Math.max(l - 0.08, o - 0.1), stuff.iron, 0, 0, 0.8)
        }
      },
      poles([
        [[0.3, 0.2, 0.9], [0.36, 0.72, 1.02], 0.018],
        [[-0.6, 0.12, 1.25], [-0.66, 0.6, 1.42], 0.018],
        [[-0.4, 0.22, 0.75], [-0.42, 0.7, 0.82], 0.018],
      ]),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.14, seed: 15 },
  solids: [
    { x: 0, y: 0.1, w: 2.4, d: 0.4, z0: 0, z1: 2, stuff: 'wood' },
    { x: 0, y: -0.65, w: 2.2, d: 1.3, z0: 0, z1: 0.55, stuff: 'wood', look: false },
  ],
}

// 裏返しになった兵糧の荷車。車輪を空へ向け、樽が転がる。
export const cartOverturned: Part = {
  lo: [-2.6, -1.4, -0.2],
  hi: [2.5, 2, 2],
  form: wrap(
    join(
      (wx, wy, wz) => {
        // 荷台を裏返して、片側を持ち上げる。
        const c = Math.cos(0.3),
          s = Math.sin(0.3),
          y = wy * c + (wz - 0.5) * s,
          q = -wy * s + (wz - 0.5) * c,
          x = wx
        const n = Math.floor(y / 0.24)
        put(
          Math.max(
            box(x, y, q - 0.1, 1.3, 0.72, 0.035),
            Math.hypot(x - 0.7, y + 0.2) < 0.34 ? 0.08 : -1,
          ) + (fract(y / 0.24) < 0.12 ? 0.03 : 0),
          stuff.plank,
          x,
          y,
          fract(y / 0.24) < 0.12 ? -1 : chance(n, 2, 15),
        )
        for (const e of [-1, 1]) {
          put(box(x, y - e * 0.7, q + 0.14, 1.3, 0.04, 0.2), stuff.plank, x, q, 0.4)
          put(
            rod(x, y, q, [-1.25, e * 0.42, 0.2], [e > 0 ? 2.35 : 1.7, e * 0.4, 0.1], 0.055),
            stuff.timber,
            x,
            y,
            1,
          )
        }
        for (const u of [-1.1, 0, 1.1])
          put(box(x - u, y, q - 0.18, 0.05, 0.68, 0.045), stuff.timber, y, x, 2)
        put(rod(x, y, q, [-0.35, -0.95, 0.36], [-0.35, 0.95, 0.36], 0.055), stuff.timber, y, x, 1)
        wheelAt(x + 0.35, y - 0.88, q - 0.36, 0.55)
        // 外れて地面に倒れたもう一方の車輪
        const a = wx - 1.5,
          b = wy - 1.3
        wheelAt(a, wz - 0.13 + 0.1 * a, b, 0.52, 0.8)
      },
      near([-2.4, 0.6, 0], [0.4, 1.9, 1.1], (x, y, z) => {
        // 横倒しの樽
        const c = Math.cos(0.5),
          s = Math.sin(0.5),
          u = (x + 0.9) * c + (y - 1.2) * s,
          v = -(x + 0.9) * s + (y - 1.2) * c
        barrel(z - 0.36, v, u + 0.5)
        dye(
          Math.max(egg(x + 1.7, y - 1.3, z, 0.55, 0.42, 0.13), -z) +
            (cloud(x * 8, y * 8, 1) - 0.5) * 0.05,
          tone.hay,
          0.6,
          0.3,
        )
      }),
      bank([[0.1, -0.9, 1.1, 0.35, 0.2]]),
    ),
  ),
  slack: 0.12,
  growth: { moss: 0.2, seed: 17 },
  solids: [
    { x: 0, y: 0, w: 2.7, d: 1.5, z0: 0, z1: 1.1, stuff: 'wood', look: false },
    { x: -0.9, y: 1.2, w: 1, d: 0.8, z0: 0, z1: 0.75, stuff: 'wood', look: false },
  ],
}
