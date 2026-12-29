import type { Form } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { draped, wrap, type Part } from '../part.ts'
import { box, course, dye, egg, masonry, melt, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { taper } from './fittings.ts'
import { bars, join } from './relics.ts'
import { stones } from './rocks.ts'
import { poles, stead, steppers } from './village-kit.ts'

const TAU = Math.PI * 2

// 石の間から咲く白い花。x, y, 根元の高さ、広がり、本数の順。
type Tuft = readonly [x: number, y: number, z: number, wide: number, count: number]
export const blooms = (tufts: readonly Tuft[], seed: number): Form =>
  join(
    ...tufts.map(([tx, ty, tz, wide, count], n): Form => {
      const list = Array.from({ length: count }, (_, i) => {
        const a = i * 2.4 + n,
          r = wide * Math.sqrt((i + 0.4) / count),
          h = 0.13 + 0.17 * chance(i, n, seed)
        return [Math.cos(a) * r, Math.sin(a) * r, h, chance(i, n, seed + 1)] as const
      })
      return (x, y, z) => {
        const p = x - tx,
          q = y - ty,
          r = z - tz
        if (Math.hypot(p, q) > wide + 0.5 || r > 0.9 || r < -0.5) return
        for (const [a, b, h, k] of list) {
          put(rod(p, q, r, [a * 0.8, b * 0.8, 0], [a, b, h], 0.024), stuff.tint, tone.moss, 0.3, 0)
          put(
            egg(p - a, q - b, r - h, 0.062 + 0.02 * k, 0.062 + 0.02 * k, 0.045),
            stuff.tint,
            k > 0.86 ? tone.cloth : tone.linen,
            k > 0.86 ? 0.8 : 0.84 + 0.12 * k,
            0,
          )
        }
      }
    }),
  )

// 祈りの席。膝で窪んだ敷石の前に、供え物を置く低い石がある。向きは -y。
export const prayerSeat: Part = {
  lo: [-0.95, -0.95, -0.35],
  hi: [0.95, 0.95, 1.15],
  form: wrap(
    join(
      (x, y, z) => {
        // 膝の跡が二つ残る石
        const warp = (cloud(x * 2, y * 2, 3) - 0.5) * 0.12
        const knee =
          0.05 * Math.exp(-(((Math.abs(x) - 0.17) / 0.12) ** 2) - ((y - 0.38) / 0.2) ** 2)
        put(
          Math.max(
            Math.hypot(x / 1.1, (y - 0.42) * 1.25) - 0.62 + warp,
            z - 0.14 + knee * 1.6,
            -0.3 - z,
          ) * 0.8,
          stuff.dressed,
          x,
          y,
          0.4 - knee * 7,
        )
        // 供えの石。上の面だけ平らに削ってある。
        const t = y + 0.45
        let d = box(x - 0.03, t, z - 0.18, 0.5 - 0.06 * z, 0.27, 0.32)
        d = Math.max(d, Math.abs(x) + Math.abs(t) * 0.9 - 0.66)
        put(d + (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.09, stuff.stone, x, z, 0.6)
        // 掌を合わせた形の立ち石
        for (const s of [-1, 1]) {
          const q = x - 0.03 - s * (0.065 + 0.03 * Math.max(0, 0.8 - z))
          put(
            melt(
              egg(q, t + 0.1, z - 0.68, 0.066, 0.13, 0.2),
              rod(q, t + 0.1, z, [0, 0, 0.8], [-s * 0.03, 0, 1.03], 0.058, 0.035),
              0.06,
            ),
            stuff.pallor,
          )
        }
      },
      (x, y, z) => {
        if (y > 0 || z > 1) return
        taper(x + 0.33, y + 0.36, z - 0.49, 0.045, 0.13)
        taper(x - 0.36, y + 0.4, z - 0.49, 0.045, 0.2)
        taper(x - 0.25, y + 0.27, z - 0.49, 0.04, 0.07)
      },
      blooms(
        [
          [-0.7, -0.3, 0.02, 0.18, 9],
          [0.72, -0.5, 0.02, 0.16, 8],
          [0.66, 0.6, 0.02, 0.12, 5],
          [-0.12, -0.28, 0.48, 0.08, 3],
        ],
        3,
      ),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.56, seed: 61 },
  solids: [{ x: 0.02, y: -0.45, w: 0.95, d: 0.55, z0: -0.3, z1: 0.75, look: false }],
  glows: [{ x: 0.1, y: -0.2, z: 0.8, kind: 'candle', power: 0.8, reach: 3.6, flame: 0 }],
}

// 蝋燭の並ぶ石棚。三段の棚に蝋が垂れて積もる。長さ 3 m。
export const candleWall: Part = (() => {
  const shelf = [0.55, 1.12, 1.66] as const
  const lights = shelf.flatMap((z, r) =>
    Array.from({ length: 13 - r * 2 }, (_, i) => {
      const n = 13 - r * 2
      return [
        (i - (n - 1) / 2) * 0.21 + 0.08 * (chance(i, r, 4) - 0.5),
        0.13 + 0.14 * chance(i, r, 5),
        z,
        0.07 + 0.19 * chance(i, r, 6),
      ] as const
    }).filter((_, i) => chance(i, r, 7) > 0.17),
  )
  return {
    lo: [-1.75, -0.6, -0.5],
    hi: [1.75, 0.95, 2.75],
    form: wrap(
      join(
        (x, y, z) => {
          // 壁。左右の端は崩れて低い。
          const high =
              2.5 -
              0.3 * (x / 1.2) ** 2 +
              (cloud(x * 1.6, 1, 3) - 0.5) * 0.3 -
              (x > 0.95 ? 0.26 * Math.floor((x - 0.65) / 0.3) : 0),
            open = Math.max(
              Math.abs(x) - 1.38 + 0.12 * Math.floor(clamp((z - 0.5) / 0.56, 0, 2)),
              0.52 - z,
              z - 2.08 + 0.1 * (x / 1.3) ** 2,
              -0.02 - y,
            )
          const end = Math.abs(x) > 1.56
          const wall = Math.max(Math.abs(x) - 1.6, Math.abs(y + 0.06) - 0.4, z - high, -0.5 - z)
          put(
            Math.max(wall + masonry(end ? y : x, z, 0.28, 0.5, 21), -open),
            open < 0.06 ? stuff.dressed : stuff.stone,
            end ? y : x,
            z,
            open < 0.06 ? 0.2 : course.id,
          )
        },
        ...shelf.map((h, r): Form => (x, y, z) => {
          if (Math.abs(z - h + 0.2) > 1) return
          const half = 1.42 - r * 0.12
          put(
            box(x, y - 0.16, z - h + 0.055, half, 0.27 - r * 0.02, 0.055),
            stuff.dressed,
            x,
            y,
            fract(x / 0.7 + r * 0.4) < 0.04 ? -1 : 0.6,
          )
          // 棚の縁から垂れた蝋
          const k = Math.floor(x / 0.085),
            long = 0.05 + 0.34 * chance(k, r, 9) ** 2 + 0.12 * cloud(x * 2, r, 2)
          put(
            Math.max(
              Math.hypot(x - (k + 0.5) * 0.085, y - 0.43 + r * 0.02) - 0.05,
              z - h - 0.02,
              h - long - z,
              Math.abs(x) - half + 0.1,
              cloud(x * 1.4, r * 5, 8) > 0.42 ? -1 : 0.05,
            ),
            stuff.wax,
          )
          put(
            Math.max(
              box(x, y - 0.2, z - h, half - 0.12, 0.2, 0.05),
              (0.45 - cloud(x * 2.2, y * 4, r + 3)) * 0.3,
            ),
            stuff.wax,
          )
        }),
        (x, y, z) => {
          if (y < -0.1 || y > 0.6) return
          for (const [a, b, c, h] of lights)
            if (Math.abs(x - a) < 0.5 && Math.abs(z - c) < 0.6)
              taper(x - a, y - b, z - c, 0.044, h + 0.03)
        },
        steppers([[-0.1, 0.62, 1.25, 0.24, 0.12]]),
        blooms(
          [
            [-1.45, 0.62, 0.02, 0.2, 10],
            [1.5, 0.55, 0.02, 0.16, 8],
            [1.4, -0.05, 1.45, 0.14, 5],
          ],
          6,
        ),
      ),
    ),
    slack: 0.1,
    growth: {
      moss: 0.52,
      ivy: 0.14,
      seed: 63,
      shelter: (x, y, z) => y > 0 && z > 0.45 && z < 2 && Math.abs(x) < 1.4,
    },
    solids: [{ x: 0, y: 0, w: 3.2, d: 0.9, z0: -0.5, z1: 2.2, look: false }],
    glows: [
      { x: -0.7, y: 0.45, z: 0.95, kind: 'candle', power: 0.9, reach: 4.5, flame: 0 },
      { x: 0.6, y: 0.45, z: 1.5, kind: 'candle', power: 1, reach: 5, flame: 0 },
    ],
  }
})()

// 布を結んだ竿。
export const ribbonPole: Part = {
  limber: draped(3.65, 1.8, 0.2),
  lo: [-1.35, -0.9, -0.5],
  hi: [1.35, 0.9, 4.35],
  form: wrap(
    join(
      poles([
        [[0, 0, -0.5], [0.1, 0, 4.15], 0.075, 0.05],
        [[0.1, 0, 4.1], [0.1, 0, 4.3], 0.05, 0.02],
      ]),
      (x, y, z) => {
        const l = Math.hypot(x - 0.1, y)
        // 竿の頭から吊った輪。吊り紐が三本。
        if (z > 3)
          put(
            Math.hypot(l - 0.86, z - 3.62 - 0.05 * x) - 0.05,
            stuff.timber,
            Math.atan2(y, x),
            z,
            1,
          )
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + 0.4
          put(
            rod(
              x,
              y,
              z,
              [0.1, 0, 4.12],
              [0.1 + 0.85 * Math.cos(a), 0.85 * Math.sin(a), 3.64],
              0.025,
            ),
            stuff.rope,
            z,
            x,
          )
        }
        // 輪に結んだ布。風で同じ側へ流れる。
        if (z < 4 && z > 1.7)
          for (let i = 0; i < 13; i++) {
            const a = (i / 13) * 6.283 + 0.2 * chance(i, 4, 12),
              q = chance(i, 1, 12),
              top = 3.6 + 0.05 * Math.cos(a),
              h = 0.5 + 0.95 * q,
              t = clamp((top - z) / h),
              u = 0.1 + 0.86 * Math.cos(a),
              v = 0.86 * Math.sin(a)
            const px = x - u - 0.26 * t * t * (0.5 + q) - 0.04 * Math.sin(t * 7 + i),
              py = y - v - 0.05 * Math.sin(t * 8 + i * 2)
            const red = i % 5 === 1
            dye(
              Math.max(
                Math.abs(px) - 0.062 - 0.02 * t,
                Math.abs(py) - 0.034,
                z - top - 0.04,
                top - h - z,
              ) * 0.8,
              red && t > 0.35 ? tone.cloth : tone.linen,
              (red && t > 0.35 ? 0.4 : 0.74) - 0.2 * t * q,
              0.2,
            )
            put(egg(x - u, y - v, z - top, 0.07, 0.08, 0.075), stuff.tint, tone.linen, 0.5, 0)
          }
        // 根元に巻かれた古い布
        if (z < 2)
          put(
            Math.max(
              l - 0.12 - 0.03 * Math.sin(z * 40),
              Math.abs(z - 1.2) - 0.26 - 0.08 * cloud(x * 6, y * 6, 1),
            ),
            stuff.tint,
            z < 1.08 ? tone.cloth : tone.linen,
            0.36 + 0.2 * cloud(x * 5, y * 5, z * 5),
            0,
          )
      },
      stones([
        { x: 0.26, y: 0.12, z: 0.04, a: 0.27, b: 0.2, c: 0.17, turn: 0.4, seed: 4 },
        { x: -0.24, y: 0.16, z: 0.03, a: 0.24, b: 0.19, c: 0.15, turn: 1.4, seed: 6 },
        { x: 0.02, y: -0.27, z: 0.02, a: 0.26, b: 0.17, c: 0.16, turn: 2.8, seed: 9 },
        { x: 0.04, y: 0.36, z: 0, a: 0.16, b: 0.14, c: 0.1, turn: 2, seed: 11 },
      ]),
      blooms(
        [
          [-0.5, 0.4, 0, 0.2, 9],
          [0.58, -0.3, 0, 0.17, 7],
        ],
        15,
      ),
    ),
  ),
  slack: 0.1,
  growth: { moss: 0.4, seed: 67 },
  solids: [{ x: 0.02, y: 0, w: 0.5, d: 0.5, z0: -0.5, z1: 2.4, look: false }],
}

// 庵。大岩に背を預けた石壁の小屋。戸口は前（+y）の右寄り。
export const hermitHut: Part = stead(
  {
    long: 2.15,
    deep: 1.8,
    floors: 1,
    tall: 2.6,
    pitch: 1.12,
    sag: 0.22,
    lean: -0.02,
    seed: 6.6,
    base: 'stone',
    roof: 'thatch',
    chimney: true,
    hearth: { side: 1, u: -0.3 },
    plan: ['庵'],
    openings: [
      { side: 0, u: 0.85, z: 0.1, w: 1.05, h: 2.05, fit: 'open' },
      { side: 0, u: -0.95, z: 1.05, w: 0.6, h: 0.75, fit: 'lit' },
      { side: 3, u: -0.4, z: 1.15, w: 0.5, h: 0.65, fit: 'lit' },
    ],
    growth: { moss: 0.52, ivy: 0.14, seed: 69 },
  },
  {
    hip: [0, 0.55],
    room: [1.6, 1.1, 0.6, 0.9, 0],
    add: [
      stones([
        { x: -2.3, y: -2, z: 0.9, a: 1.35, b: 0.95, c: 1.7, turn: 0.4, tilt: 0.12, seed: 31 },
        { x: -0.7, y: -2.55, z: 0.3, a: 0.95, b: 0.55, c: 0.8, turn: 2.8, seed: 33 },
        { x: -3.2, y: -0.7, z: 0.1, a: 0.5, b: 0.45, c: 0.5, turn: 1, seed: 35 },
      ]),
      steppers([
        [0.85, 2.15, 0.62, 0.3, 0.07],
        [0.7, 2.75, 0.4, 0.25, 0.03],
      ]),
      // 戸口の脇の腰掛け
      bars([
        { a: [-1.55, 2.12, 0.42], b: [-0.2, 2.12, 0.43], w: 0.16, h: 0.04, stuff: stuff.plank },
      ]),
      stones([
        { x: -1.35, y: 2.1, z: 0.17, a: 0.2, b: 0.17, c: 0.22, turn: 1, seed: 41 },
        { x: -0.4, y: 2.1, z: 0.17, a: 0.19, b: 0.16, c: 0.22, turn: 2, seed: 43 },
      ]),
      blooms(
        [
          [-1.95, 2.25, 0, 0.28, 16],
          [1.85, 2.15, 0, 0.3, 17],
          [2.6, 0.7, 0, 0.26, 13],
          [-1.4, -1.5, 2.5, 0.22, 8],
        ],
        21,
      ),
    ],
    part: {
      solids: [
        { x: -2.1, y: -2.2, w: 2.3, d: 0.9, z0: -0.5, z1: 2.2 },
        { x: -0.7, y: -2.4, w: 1.5, d: 0.7, z0: -0.5, z1: 0.9, look: false },
        { x: -0.88, y: 2.12, w: 1.4, d: 0.34, z0: 0, z1: 0.46, stuff: 'wood', look: false },
      ],
    },
  },
)

// 緩い石段。手前（+y, y=2.1）の地面から奥（y=-2.1, z=1.2）へ上がる。幅 2.2 m。
export const stoneSteps: Part = (() => {
  const count = 8,
    tread = 4.2 / count,
    high = (i: number) => (1.2 * (i + 1)) / count
  return {
    lo: [-1.75, -2.2, -0.5],
    hi: [1.75, 2.45, 1.85],
    form: wrap(
      join(
        (x, y, z) => {
          for (let i = 0; i < count; i++) {
            const y0 = 2.1 - i * tread,
              u = y - y0 + tread / 2
            if (Math.abs(u) > tread + 0.6) continue
            const shift = 0.12 * Math.sin(i * 1.3),
              k = (x + 3 + chance(i, 4, 4)) / 0.86,
              n = Math.floor(k),
              id = chance(n, i, 14),
              top = high(i) - 0.035 * Math.exp(-((x / 0.5) ** 2)) - 0.02 * id
            const seam = fract(k) < 0.05
            const d = Math.max(
              Math.abs(x - shift) - 1.2 - 0.09 * chance(i, 1, 14),
              Math.max(u - tread / 2 - 0.03 * id, -u - tread / 2 - 0.1),
              z - top,
              -0.5 - z,
            )
            put(
              d + (seam ? 0.035 : 0) + (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.045,
              stuff.dressed,
              x,
              u > tread / 2 - 0.06 ? z : y,
              seam ? -1 : 0.25 + 0.45 * id,
            )
          }
          // 両脇に埋めた土
          const line = 1.2 * clamp((2.3 - y) / 4.2)
          put(
            Math.max(
              Math.abs(x) - 1.45 - 0.2 * cloud(y * 1.1, x > 0 ? 3 : 8, 1),
              Math.abs(y) - 2.12,
              z - line + 0.12 + Math.max(0, Math.abs(x) - 1.2) * 1.4,
              -0.5 - z,
            ),
            stuff.earth,
          )
        },
        stones(
          Array.from({ length: 9 }, (_, i) => {
            const s = i & 1 ? 1 : -1,
              y = 1.9 - i * 0.46
            return {
              x: s * (1.36 + 0.1 * chance(i, 2, 8)),
              y,
              z: 1.2 * clamp((2.3 - y) / 4.2) - 0.02,
              a: 0.2 + 0.13 * chance(i, 3, 8),
              b: 0.18 + 0.08 * chance(i, 4, 8),
              c: 0.17 + 0.15 * chance(i, 5, 8),
              turn: i * 1.7,
              seed: 50 + i,
            }
          }),
        ),
        blooms(
          [
            [1.4, 1.5, 0.14, 0.17, 8],
            [-1.4, 0.95, 0.24, 0.18, 9],
            [1.42, -0.35, 0.62, 0.17, 8],
            [-1.42, -0.9, 0.78, 0.16, 7],
            [1.4, -1.75, 0.98, 0.14, 6],
          ],
          27,
        ),
      ),
    ),
    slack: 0.1,
    growth: { moss: 0.6, grass: 0.24, seed: 71 },
    floors: Array.from({ length: count }, (_, i) => ({
      x: 0,
      y: 2.1 - (i + 0.5) * tread,
      w: 2.3,
      d: tread,
      z: high(i) - 0.02,
      stuff: 'stone' as const,
    })),
    solids: Array.from({ length: count }, (_, i) => ({
      x: 0,
      y: 2.1 - (i + 0.5) * tread,
      w: 2.5,
      d: tread,
      z0: -0.5,
      z1: high(i) - 0.06,
      look: false,
    })),
  }
})()

// 花弁を彫った低い石。名前の代わりに置かれた墓。
export const petalStone: Part = {
  lo: [-0.8, -0.75, -0.35],
  hi: [0.8, 0.8, 0.95],
  form: wrap(
    join(
      (x, y, z) => {
        // 手前へ傾けた丸い石。面に五枚の花弁が浮く。
        const c = Math.cos(0.62),
          s = Math.sin(0.62),
          q = y * c + (z - 0.36) * s,
          r = -y * s + (z - 0.36) * c,
          l = Math.hypot(x, r),
          a = Math.atan2(r, x) - Math.PI / 2
        const body =
          Math.max(l - 0.52 - (cloud(x * 3, r * 3, 2) - 0.5) * 0.12, Math.abs(q) - 0.17) +
          (cloud(x * 6, y * 6, z * 6) - 0.5) * 0.04
        const turn = Math.abs(fract((a / TAU) * 5 + 0.5) - 0.5) * (TAU / 5),
          px = Math.cos(turn) * l,
          py = Math.sin(turn) * l,
          petal = Math.hypot((px - 0.26) / 0.185, py / 0.12) - 1
        const crease = petal < 0 && py < 0.022
        const lost = x > 0.12 && r < -0.05
        put(body, stuff.stone, x, r, Math.abs(l - 0.45) < 0.025 && q > 0.1 ? -1 : 0.4)
        if (!lost)
          put(
            Math.max(petal * 0.1, Math.abs(q - 0.17) - 0.075 + (crease ? 0.05 : 0)),
            stuff.pale,
            crease ? 0 : 1,
            0.7,
          )
        put(Math.hypot(x, r, (q - 0.18) * 1.2) - 0.075, stuff.stone, x, r, 0.2)
      },
      stones([
        { x: -0.45, y: 0.3, z: 0, a: 0.17, b: 0.13, c: 0.12, turn: 0.4, seed: 4 },
        { x: 0.5, y: 0.22, z: 0, a: 0.15, b: 0.13, c: 0.1, turn: 1.6, seed: 6 },
        { x: 0.12, y: -0.36, z: 0.08, a: 0.32, b: 0.18, c: 0.24, turn: 0.1, seed: 8 },
      ]),
      blooms(
        [
          [-0.08, 0.5, 0, 0.17, 9],
          [-0.55, -0.05, 0, 0.14, 7],
          [0.58, -0.1, 0, 0.12, 5],
        ],
        33,
      ),
    ),
  ),
  slack: 0.08,
  growth: { moss: 0.5, grass: 0.1, seed: 73 },
  solids: [{ x: 0, y: -0.05, w: 1, d: 0.65, z0: -0.3, z1: 0.7, look: false }],
}
