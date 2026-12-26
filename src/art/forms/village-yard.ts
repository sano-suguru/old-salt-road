import type { Form } from '../bake.ts'
import { chance, clamp, fract } from '../grain.ts'
import { wrap, type Part, type Solid } from '../part.ts'
import { box, dye, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { bars, cords, curve, join, type Bar } from './relics.ts'
import { near, poles, steppers, type P } from './village-kit.ts'

// 杭や柱の当たり判定。
export const post = (x: number, y: number, z1: number, size = 0.2): Solid => ({
  x,
  y,
  w: size,
  d: size,
  z0: -0.6,
  z1,
  stuff: 'wood',
  look: false,
})

// 横板を並べた歩み板。x の向きに延び、板は y の向きに渡す。gone は抜けた板の範囲と側。
type Walk = {
  x0: number
  x1: number
  half: number
  top: number
  seed: number
  gone?: readonly (readonly [x0: number, x1: number, y0: number, y1: number])[]
}
export const walkway = (o: Walk): Form =>
  near(
    [o.x0 - 0.2, -o.half - 0.3, o.top - 0.4],
    [o.x1 + 0.2, o.half + 0.3, o.top + 0.1],
    (x, y, z) => {
      const k = x / 0.27,
        n = Math.floor(k),
        id = chance(n, 3, o.seed),
        skew = (chance(n, 4, o.seed) - 0.5) * 0.06 * y,
        seam = fract(k + skew) < 0.14,
        lost = o.gone?.some(([a, b, c, d]) => x > a && x < b && y > c && y < d) ?? false
      put(
        Math.max(
          Math.abs(z - o.top + 0.055 + (id - 0.5) * 0.03) - 0.055,
          o.x0 - x,
          x - o.x1,
          Math.abs(y) - o.half - (id - 0.6) * 0.16,
          seam ? 0.03 : -1,
          lost ? 0.1 : -1,
        ),
        stuff.plank,
        y,
        x,
        seam ? -1 : id,
      )
      for (const s of [-1, 1])
        put(
          Math.max(
            Math.abs(y - s * (o.half - 0.24)) - 0.075,
            Math.abs(z - o.top + 0.2) - 0.09,
            o.x0 + 0.02 - x,
            x - o.x1 + 0.02,
          ),
          stuff.timber,
          x,
          y,
          s,
        )
    },
  )

// 低い床の下へは潜れない。
const slab = (f: { x: number; y: number; w: number; d: number }) => ({
  x: f.x,
  y: f.y,
  w: f.w,
  d: f.d,
  z0: 0.2,
  z1: 0.5,
  look: false,
})
// 桟橋。水の上へ x の向きに 6 m 延び、歩ける面は z=0.5。続きは x=±3 で突き合わせる。
const jetty = (
  seed: number,
  gone: Walk['gone'],
  piles: readonly (readonly [P, P, number])[],
): Part => ({
  lo: [-3, -1.35, -1.7],
  hi: [3, 1.35, 1.5],
  form: wrap(
    join(
      walkway({ x0: -3, x1: 3, half: 1, top: 0.5, seed, ...(gone ? { gone } : {}) }),
      poles(piles),
      bars(
        [-2, 0, 2].map((x): Bar => ({ a: [x, -1.1, 0.2], b: [x, 1.1, 0.22], w: 0.075, h: 0.08 })),
      ),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.42, seed },
  floors: [{ x: 0, y: 0, w: 6, d: 2, z: 0.5, stuff: 'wood' }],
})
export const jettyA: Part = {
  ...jetty(3, undefined, [
    [[-2, -1.12, -1.7], [-2.03, -1.08, 0.72], 0.105],
    [[-2, 1.1, -1.7], [-2, 1.1, 0.34], 0.1],
    [[0, -1.1, -1.7], [0.02, -1.1, 0.34], 0.1],
    [[0, 1.12, -1.7], [0.05, 1.08, 1.12], 0.115],
    [[2, -1.12, -1.7], [2, -1.08, 0.86], 0.105],
    [[2, 1.1, -1.7], [2, 1.1, 0.34], 0.1],
  ]),
  solids: [
    slab({ x: 0, y: 0, w: 6, d: 2 }),
    post(0.04, 1.1, 1.1),
    post(2, -1.1, 0.85),
    post(-2, -1.1, 0.75),
  ],
}
export const jettyB: Part = {
  ...jetty(
    8,
    [
      [-0.85, 0.22, 0.28, 2],
      [1.6, 1.92, -2, -0.3],
    ],
    [
      [[-2, -1.1, -1.7], [-2, -1.1, 0.34], 0.1],
      [[-2, 1.14, -1.7], [-1.96, 1.08, 0.95], 0.11],
      [[0, -1.12, -1.7], [-0.04, -1.08, 0.74], 0.105],
      [[0, 1.3, -1.7], [-0.3, 1.05, 0.3], 0.1],
      [[2, -1.1, -1.7], [2, -1.1, 0.34], 0.1],
      [[2, 1.14, -1.7], [2.1, 1.08, 1.05], 0.115],
      // 抜けた板が水へ斜めに落ちている。
      [[-0.5, 0.5, 0.42], [-0.35, 1.25, -0.7], 0.06],
    ],
  ),
  // 板の抜けた所は低い桁だけが残る。落ちても水へ入るだけなので塞がない。
  floors: [
    { x: -1.925, y: 0, w: 2.15, d: 2, z: 0.5, stuff: 'wood' },
    { x: -0.315, y: -0.36, w: 1.07, d: 1.28, z: 0.5, stuff: 'wood' },
    { x: 1.61, y: 0, w: 2.78, d: 2, z: 0.5, stuff: 'wood' },
  ],
  solids: [
    slab({ x: -1.925, y: 0, w: 2.15, d: 2 }),
    slab({ x: -0.315, y: -0.36, w: 1.07, d: 1.28 }),
    slab({ x: 1.61, y: 0, w: 2.78, d: 2 }),
    post(-1.98, 1.1, 0.95),
    post(-0.02, -1.1, 0.74),
    post(2.08, 1.1, 1.05),
  ],
}
// 桟橋の先端。-x の端を jetty の端へつなぐ。舫い杭と、水へ下りる梯子がある。
export const jettyEnd: Part = {
  lo: [-1.7, -1.9, -1.7],
  hi: [2, 1.9, 2.5],
  form: wrap(
    join(
      walkway({ x0: -1.7, x1: 1.65, half: 1.65, top: 0.5, seed: 14, gone: [[0.8, 1.1, 0.9, 2]] }),
      poles([
        [[-1.4, -1.72, -1.7], [-1.42, -1.7, 0.95], 0.11],
        [[-1.4, 1.72, -1.7], [-1.36, 1.7, 0.7], 0.11],
        [[1.6, -1.72, -1.7], [1.66, -1.7, 1.25], 0.13],
        [[1.6, 1.72, -1.7], [1.55, 1.68, 2.3], 0.115, 0.09],
        // 灯りを吊る腕木
        [[1.55, 1.68, 2.1], [0.95, 1.4, 2.28], 0.05],
      ]),
      bars([
        { a: [-1.2, -1.75, 0.2], b: [-1.2, 1.75, 0.22], w: 0.075, h: 0.08 },
        { a: [1.35, -1.75, 0.2], b: [1.35, 1.75, 0.22], w: 0.075, h: 0.08 },
        { a: [1.86, -0.27, -1.5], b: [1.7, -0.27, 1.05], w: 0.04, h: 0.04 },
        { a: [1.86, 0.27, -1.5], b: [1.7, 0.27, 0.95], w: 0.04, h: 0.04 },
        ...Array.from({ length: 6 }, (_, i): Bar => {
          const z = -1.2 + i * 0.34
          return { a: [1.84 - i * 0.02, -0.3, z], b: [1.84 - i * 0.02, 0.3, z], w: 0.03, h: 0.03 }
        }),
      ]),
      // 杭に巻いた舫い綱
      cords([
        {
          path: Array.from({ length: 26 }, (_, i): P => [
            1.65 + Math.cos(i * 0.72) * 0.16,
            -1.7 + Math.sin(i * 0.72) * 0.16,
            0.72 + i * 0.012,
          ]),
          r: 0.032,
          stuff: stuff.rope,
        },
        {
          path: curve([
            [1.5, -1.64, 0.76],
            [1.2, -1.2, 0.56],
            [0.8, -1.3, 0.54],
            [0.75, -0.95, 0.54],
            [1.05, -0.85, 0.54],
          ]),
          r: 0.032,
          stuff: stuff.rope,
        },
      ]),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.4, seed: 14 },
  floors: [{ x: -0.02, y: 0, w: 3.36, d: 3.3, z: 0.5, stuff: 'wood' }],
  solids: [
    slab({ x: -0.02, y: 0, w: 3.36, d: 3.3 }),
    post(-1.41, -1.7, 0.95),
    post(-1.37, 1.7, 0.7),
    post(1.65, -1.7, 1.25, 0.26),
    post(1.57, 1.69, 2.3, 0.24),
  ],
}
// 荷馬も載る平底の渡し舟。水面が z=0 で、両端の口から歩いて乗る。舟の向きは x。
export const ferryBoat: Part = {
  lo: [-3.5, -1.6, -0.45],
  hi: [3.5, 1.6, 2.3],
  form: wrap(
    join(
      (x, y, z) => {
        const t = Math.abs(x) / 3.1,
          bow = clamp((t - 0.62) / 0.38),
          keel = -0.34 + 0.5 * bow ** 1.6,
          sheer = 0.72 + 0.1 * t * t - 0.38 * clamp((t - 0.86) / 0.14),
          half = 1.36 - 0.2 * bow * bow
        const row = Math.floor((z + 0.4) / 0.24),
          lap = 0.022 * (1 - fract((z + 0.4) / 0.24))
        const hull = Math.max(
          Math.abs(y) - half - lap,
          Math.abs(x) - 3.1,
          keel - z,
          z - sheer,
          -Math.max(Math.abs(y) - half + 0.1, 0.18 + 0.1 * bow - z),
        )
        put(
          hull * 0.85,
          stuff.plank,
          x,
          z,
          fract((z + 0.4) / 0.24) < 0.14 ? -1 : chance(row, y > 0 ? 1 : 2, 4),
        )
        // 中の敷板
        const n = Math.floor(x / 0.3)
        put(
          Math.max(
            Math.abs(z - 0.2 - 0.1 * bow) - 0.05,
            Math.abs(y) - half + 0.09,
            Math.abs(x) - 3.05,
            fract(x / 0.3) < 0.11 ? 0.03 : -1,
          ),
          stuff.plank,
          y,
          x,
          fract(x / 0.3) < 0.11 ? -1 : chance(n, 2, 12),
        )
        // 舷の縁と肋材
        put(
          Math.max(
            Math.abs(Math.abs(y) - half + 0.03) - 0.09,
            Math.abs(z - sheer) - 0.05,
            Math.abs(x) - 3.05,
          ),
          stuff.timber,
          x,
          y,
          1,
        )
        put(
          Math.max(
            Math.abs(fract(x / 0.95 + 0.5) - 0.5) * 0.95 - 0.055,
            Math.abs(Math.abs(y) - half + 0.14) - 0.055,
            z - sheer,
            0.2 - z,
            Math.abs(x) - 2.7,
          ),
          stuff.timber,
          z,
          x,
          2,
        )
        // 前後の渡り板
        const u = Math.abs(x) - 3.2
        put(
          Math.max(
            Math.abs(z - 0.42 + 0.35 * u - (x > 0 ? 0.0 : 0.02)) - 0.05,
            Math.abs(u) - 0.24,
            Math.abs(y) - 0.95,
            fract(y / 0.3) < 0.1 ? 0.03 : -1,
          ),
          stuff.plank,
          x,
          y,
          chance(Math.floor(y / 0.3), x > 0 ? 1 : 2, 3),
        )
      },
      bars([
        // 岸の綱を通す柱と、手前の舷に寝かせた竿
        { a: [-0.6, -1.26, 0.1], b: [-0.6, -1.24, 1.75], w: 0.075, h: 0.075 },
        { a: [0.9, -1.26, 0.1], b: [0.9, -1.24, 1.75], w: 0.075, h: 0.075 },
        { a: [-0.75, -1.25, 1.62], b: [1.05, -1.25, 1.62], w: 0.05, h: 0.06 },
        { a: [-0.62, -1.22, 0.9], b: [-0.1, -1.24, 1.58], w: 0.04, h: 0.04 },
        { a: [-2.6, 1.3, 0.86], b: [2.9, 1.26, 0.92], w: 0.032, h: 0.032 },
        { a: [1.7, -1.2, 0.5], b: [1.7, 1.2, 0.5], w: 0.15, h: 0.035, stuff: stuff.plank },
      ]),
      cords([
        {
          path: curve([
            [-0.95, -1.3, 1.1],
            [-0.8, -1.32, 1.6],
            [-0.6, -1.27, 1.72],
            [0.9, -1.27, 1.72],
            [1.15, -1.32, 1.66],
            [1.25, -1.3, 0.8],
          ]),
          r: 0.036,
          stuff: stuff.rope,
        },
        {
          path: Array.from({ length: 30 }, (_, i): P => [
            -2.1 + Math.cos(i * 0.7) * (0.3 - i * 0.004),
            0.85 + Math.sin(i * 0.7) * (0.3 - i * 0.004),
            0.27 + i * 0.006,
          ]),
          r: 0.038,
          stuff: stuff.rope,
        },
      ]),
      // 舷に打った鉄の輪
      (x, y, z) => {
        const u = Math.abs(x) - 2.35,
          v = Math.abs(y) - 1.42
        put(Math.hypot(Math.hypot(u, z - 0.42) - 0.1, v) - 0.035, stuff.iron, 0, 0, 0.8)
      },
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.24, seed: 6 },
  floors: [
    { x: 0, y: 0, w: 6.2, d: 2.5, z: 0.25, stuff: 'wood' },
    { x: 3.2, y: 0, w: 0.5, d: 1.9, z: 0.42, stuff: 'wood' },
    { x: -3.2, y: 0, w: 0.5, d: 1.9, z: 0.42, stuff: 'wood' },
  ],
  solids: [
    { x: 0, y: 1.32, w: 5.9, d: 0.16, z0: -0.4, z1: 0.92, stuff: 'wood', look: false },
    { x: 0, y: -1.32, w: 5.9, d: 0.16, z0: -0.4, z1: 0.92, stuff: 'wood', look: false },
    { x: 1.7, y: 0, w: 0.3, d: 2.4, z0: 0.2, z1: 0.53, stuff: 'wood', look: false },
  ],
}

// 編み垣。細い枝を杭の表と裏へ交互に通す。
const wattle = (x0: number, x1: number, tall: (x: number) => number, seed: number): Form => {
  const stakes = Array.from({ length: Math.round((x1 - x0) / 0.4) + 1 }, (_, i) => x0 + i * 0.4)
  return (x, y, z) => {
    const top = tall(x)
    for (const s of stakes) {
      const k = chance(Math.round(s * 10), 1, seed)
      put(
        rod(
          x,
          y,
          z,
          [s, 0, -0.5],
          [s + (k - 0.5) * 0.12, (k - 0.5) * 0.08, tall(s) + 0.12 + k * 0.18],
          0.042,
          0.03,
        ),
        stuff.bark,
        z,
        x,
      )
    }
    const row = Math.floor(z / 0.075),
      way = row & 1 ? 1 : -1,
      id = chance(row, 2, seed),
      q = y - way * 0.05 * Math.cos(((x - x0) * Math.PI) / 0.4)
    put(
      Math.max(
        Math.hypot(q, (fract(z / 0.075) - 0.5) * 0.075) - 0.036,
        x0 - 0.12 - id * 0.1 - x,
        x - x1 - 0.12 - chance(row, 3, seed) * 0.1,
        z - top - (id - 0.5) * 0.08,
        0.02 - z,
      ),
      stuff.timber,
      x,
      row * 0.31,
      id * 4,
    )
  }
}
export const fenceWattle: Part = {
  lo: [-1.45, -0.25, -0.6],
  hi: [1.45, 0.25, 1.45],
  form: wrap(
    wattle(-1.2, 1.2, (x) => 1.02 + 0.09 * Math.sin(x * 2.1 + 1) - (x > 0.7 ? 0.1 : 0), 5),
  ),
  slack: 0.08,
  growth: { moss: 0.3, ivy: 0.1, seed: 3 },
  solids: [{ x: 0, y: 0, w: 2.4, d: 0.14, z0: -0.5, z1: 1.05, stuff: 'wood', look: false }],
}
// 横木を渡した柵。長さ 2.4 m。
export const fenceRail: Part = {
  lo: [-1.4, -0.3, -0.6],
  hi: [1.4, 0.3, 1.5],
  form: wrap(
    bars([
      { a: [-1.2, 0, -0.5], b: [-1.23, 0.02, 1.25], w: 0.075, h: 0.075 },
      { a: [0, 0, -0.5], b: [0.06, -0.02, 1.16], w: 0.07, h: 0.07 },
      { a: [1.2, 0, -0.5], b: [1.18, 0.02, 1.3], w: 0.075, h: 0.075 },
      { a: [-1.36, 0.08, 0.95], b: [0.2, 0.08, 1.02], w: 0.035, h: 0.07, stuff: stuff.plank },
      { a: [-0.15, 0.1, 0.98], b: [1.36, 0.08, 1], w: 0.035, h: 0.065, stuff: stuff.plank },
      { a: [-1.34, 0.08, 0.5], b: [1.34, 0.08, 0.56], w: 0.035, h: 0.065, stuff: stuff.plank },
    ]),
  ),
  slack: 0.08,
  growth: { moss: 0.35, seed: 4 },
  solids: [
    { x: 0, y: 0.03, w: 2.5, d: 0.18, z0: -0.5, z1: 1.1, stuff: 'wood', look: false, open: true },
  ],
}
export const fenceBroken: Part = {
  lo: [-1.45, -0.7, -0.6],
  hi: [1.5, 0.9, 1.4],
  form: wrap(
    join(
      wattle(-1.2, -0.4, (x) => 0.98 - Math.max(0, x + 0.75) * 1.4, 9),
      bars([
        { a: [1.2, 0, -0.5], b: [1.02, 0.2, 1.1], w: 0.07, h: 0.07 },
        { a: [0.35, 0, -0.5], b: [0.4, -0.05, 0.42], w: 0.065, h: 0.065 },
        { a: [1.15, 0.2, 0.85], b: [-0.1, 0.55, 0.06], w: 0.035, h: 0.065, stuff: stuff.plank },
        { a: [1.3, 0.72, 0.05], b: [0.1, 0.3, 0.08], w: 0.06, h: 0.03, stuff: stuff.plank },
        { a: [-0.35, -0.5, 0.05], b: [0.3, -0.1, 0.1], w: 0.05, h: 0.03, stuff: stuff.plank },
      ]),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.45, ivy: 0.12, seed: 7 },
  solids: [
    { x: -0.85, y: 0, w: 0.75, d: 0.14, z0: -0.5, z1: 0.95, stuff: 'wood', look: false },
    post(1.12, 0.1, 1.1),
  ],
}
// 畑の木戸の枠。戸は gap に付ける。
export const gateField: Part = {
  lo: [-0.95, -0.35, -0.6],
  hi: [0.95, 0.35, 2.75],
  form: wrap(
    join(
      bars([
        { a: [-0.66, 0, -0.55], b: [-0.69, 0, 2.42], w: 0.095, h: 0.095 },
        { a: [0.66, 0, -0.55], b: [0.7, 0.03, 2.3], w: 0.095, h: 0.095 },
        { a: [-0.9, 0, 2.28], b: [0.9, 0.02, 2.2], w: 0.07, h: 0.075 },
        { a: [-0.68, 0, 1.75], b: [-0.28, 0, 2.2], w: 0.045, h: 0.045 },
      ]),
      // 魔除けに吊った枝束
      poles([
        [[0.18, 0.09, 2.2], [0.2, 0.1, 1.98], 0.014],
        [[0.12, 0.1, 2.0], [0.28, 0.1, 1.72], 0.03],
        [[0.26, 0.1, 2.0], [0.12, 0.1, 1.74], 0.03],
      ]),
      steppers([[0, 0.05, 0.58, 0.28, 0.04]]),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.4, seed: 8 },
  solids: [post(-0.67, 0, 2.3), post(0.68, 0, 2.3)],
  gaps: [{ kind: 'door', x: 0, y: 0, z: 0.04, w: 1.1, h: 2.05, turn: Math.PI / 2 }],
}

// 丸太の柵。先を尖らせた丸太を並べ、裏の横木に縄で縛る。
export const logs = (
  x0: number,
  x1: number,
  tall: (i: number) => number,
  seed: number,
  lean = 0,
  // 横木の折れた範囲。
  snap: readonly [number, number] = [9, 9],
): Form => {
  const n = Math.round((x1 - x0) / 0.24),
    step = (x1 - x0) / n
  return (x, y, z) => {
    const c = Math.floor((x - x0) / step)
    for (let i = Math.max(0, c - 1); i <= Math.min(n - 1, c + 1); i++) {
      const h = tall(i),
        r = 0.112 + 0.022 * chance(i, 1, seed),
        cx = x0 + (i + 0.5) * step + (chance(i, 2, seed) - 0.5) * 0.03 * z,
        cy = (chance(i, 3, seed) - 0.5) * 0.07 - lean * z
      const l = Math.hypot(x - cx, y - cy)
      const d = Math.max(l - r, (l + (z - h) * 0.42) * 0.85, -0.6 - z)
      if (z > h - 0.3) dye(d, tone.hay, 0.3 + 0.16 * chance(i, 8, seed), 0.2)
      else put(d, stuff.bark, z, Math.atan2(y - cy, x - cx) * 0.3 + i)
    }
    put(
      Math.max(
        box(x - (x0 + x1) / 2, 0, 0, (x1 - x0) / 2, 1, 1),
        Math.abs(y + 0.16 + lean * z) - 0.05,
        Math.min(Math.abs(z - 0.75), Math.abs(z - 1.85)) - 0.07,
        z > 1.3 ? Math.min(x - snap[0], snap[1] - x) : -1,
      ),
      stuff.timber,
      x,
      z,
      seed,
    )
  }
}
export const palisade: Part = {
  lo: [-1.25, -0.4, -0.6],
  hi: [1.25, 0.35, 3.1],
  form: wrap(logs(-1.2, 1.2, (i) => 2.62 + 0.34 * chance(i, 6, 3), 3)),
  slack: 0.1,
  growth: { moss: 0.42, ivy: 0.06, seed: 9 },
  solids: [{ x: 0, y: -0.03, w: 2.4, d: 0.34, z0: -0.6, z1: 2.6, stuff: 'wood' }],
}
export const palisadeBroken: Part = {
  lo: [-1.3, -1.3, -0.6],
  hi: [1.3, 1.5, 3],
  form: wrap(
    join(
      logs(
        -1.2,
        1.2,
        (i) => [2.7, 2.5, 1.35, 0.7, 0.45, 0.3, 0.38, 0.62, 1.2, 2.45][i]!,
        12,
        0.05,
        [-0.42, 0.78],
      ),
      // 押し倒された丸太
      poles([
        [[0.1, 0.1, 0.12], [-0.5, 1.4, 0.16], 0.12, 0.09],
        [[0.45, -0.1, 0.3], [0.75, 1.3, 0.12], 0.115, 0.03],
        [[-0.2, -0.2, 0.12], [0.35, -1.2, 0.12], 0.11, 0.03],
      ]),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.5, ivy: 0.05, seed: 10 },
  solids: [
    { x: -0.86, y: -0.05, w: 0.7, d: 0.34, z0: -0.6, z1: 2, stuff: 'wood' },
    { x: 1, y: -0.05, w: 0.42, d: 0.34, z0: -0.6, z1: 2, stuff: 'wood' },
  ],
}
