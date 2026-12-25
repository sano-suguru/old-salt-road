import type { Form } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { box, course, dye, egg, masonry, melt, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { taper } from './fittings.ts'
import { bars, cords, curve, join } from './relics.ts'
import { stones } from './rocks.ts'
import { flags, near, poles, stead, steppers, type P } from './village-kit.ts'

const TAU = Math.PI * 2

// 石の間から咲く白い花。x, y, 根元の高さ、広がり、本数の順。
type Tuft = readonly [x: number, y: number, z: number, wide: number, count: number]
const blooms = (tufts: readonly Tuft[], seed: number): Form =>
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
          const high = 2.5 - 0.3 * (x / 1.2) ** 2 + (cloud(x * 1.6, 1, 3) - 0.5) * 0.3 - (x > 0.95 ? 0.26 * Math.floor((x - 0.65) / 0.3) : 0),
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

// 岩の隙間の祈りの場の入口。岩は、握られた指の節が石になったように見せる。
// 奥（-y）は開いたままなので、y=-2.2 で次の部屋か岩へつなぐ。
export const rockShrine: Part = (() => {
  // 指の節。根元から先へ、曲がって手前へ被さる。
  const digits: readonly (readonly [readonly P[], number])[] = [
    [
      [
        [-2.05, -1.3, -0.6],
        [-1.95, -0.7, 2.1],
        [-1.25, 0.35, 3.75],
        [-0.35, 0.85, 3.5],
      ],
      1,
    ],
    [
      [
        [1.95, -1.3, -0.6],
        [1.9, -0.8, 2.5],
        [1.25, -0.1, 4.3],
        [0.55, 0.55, 4.55],
      ],
      0.98,
    ],
    [
      [
        [3.35, -0.9, -0.6],
        [3.3, -0.3, 1.5],
        [3, 0.7, 2.4],
        [2.7, 1.35, 1.6],
      ],
      0.82,
    ],
    [
      [
        [-3.4, -0.8, -0.6],
        [-3.45, 0, 1.1],
        [-3.2, 1, 1.5],
        [-3, 1.5, 0.6],
      ],
      0.72,
    ],
  ]
  return {
    lo: [-4.4, -2.4, -0.6],
    hi: [4.3, 2.4, 5.6],
    form: wrap(
      join(
        (x, y, z) => {
          let d = 9,
            joint = 0,
            seam = 9
          digits.forEach(([path, r], n) => {
            for (let i = 0; i < path.length - 1; i++) {
              const a = path[i]!,
                b = path[i + 1]!,
                ux = b[0] - a[0],
                uy = b[1] - a[1],
                uz = b[2] - a[2],
                t = clamp(
                  ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) /
                    (ux * ux + uy * uy + uz * uz),
                ),
                l = Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t)
              // 節の所で太く、間で細い。
              const e = l - r * (0.86 + 0.16 * Math.abs(t * 2 - 1) - (i === 2 ? 0.2 * t : 0))
              if (e < d) {
                joint = Math.min(t, 1 - t) * Math.hypot(ux, uy, uz)
                seam = n * 7 + i
              }
              d = Math.min(d, melt(d, e, 0.16))
            }
          })
          if (d > 1.2) return put(d - 0.4, stuff.crag)
          const way = Math.max(
            Math.abs(x - 0.02) - 0.78 + 0.1 * Math.sin(z * 2.2) * clamp(z),
            z - 2.75,
            y - 1.4,
          )
          // 岩の割れ目。節の周りの皺だけは揃えて走る。
          const crack = Math.abs(cloud(x * 0.75, y * 0.75, z * 0.55 + 4) - 0.5),
            fold = joint < 0.34 ? 0.035 * Math.cos(joint * 36) : 0
          const rough =
            (cloud(x * 1.1, y * 1.1, z * 1.1) - 0.5) * 0.42 +
            (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.12 +
            0.12 * clamp(1 - crack * 22) +
            fold
          const id = cloud(x * 1.5 + seam, y * 1.5, z * 1.5)
          put(
            Math.max(d + rough, -way + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.12) * 0.72,
            stuff.crag,
            crack < 0.02 ? 0 : 1,
            id,
          )
        },
        stones([
          { x: -1.55, y: 1.25, z: 0.1, a: 0.5, b: 0.38, c: 0.36, turn: 0.4, seed: 3 },
          { x: 1.75, y: 0.95, z: 0.14, a: 0.62, b: 0.42, c: 0.46, turn: 2, tilt: 0.2, seed: 5 },
          { x: 1.1, y: 1.8, z: 0.03, a: 0.28, b: 0.22, c: 0.2, turn: 1, seed: 8 },
        ]),
        flags(0, -0.75, 0.72, 1.45, 0.06, 14),
        steppers([
          [0.05, 1.05, 0.62, 0.3, 0.05],
          [-0.05, 1.75, 0.5, 0.28, 0.03],
        ]),
        // 隙間に渡した縄と、結ばれた布
        cords([
          {
            path: curve([
              [-1.05, 1.12, 2.8],
              [-0.45, 1.28, 2.5],
              [0.3, 1.25, 2.52],
              [0.95, 0.95, 2.95],
            ]),
            r: 0.032,
            stuff: stuff.rope,
          },
        ]),
        near([-1, 1, 1.9], [1, 1.5, 3], (x, y, z) => {
          for (const [i, u] of [-0.7, -0.42, -0.1, 0.22, 0.48, 0.7].entries()) {
            const top = 2.5 + 0.36 * (u * 1.05 - 0.05) ** 2,
              h = 0.28 + 0.2 * chance(i, 3, 3)
            dye(
              Math.max(
                Math.abs(x - u - 0.03 * Math.sin(z * 9 + i)) - 0.06,
                Math.abs(y - 1.27 + 0.22 * u * u + 0.04 * Math.sin(z * 7 + i * 2)) - 0.028,
                z - top,
                top - h - z,
              ),
              i % 3 === 1 ? tone.cloth : tone.linen,
              0.72,
              0.2,
            )
          }
        }),
        (x, y, z) => {
          if (z > 1 || y < 0) return
          for (const [a, b, c, h] of [
            [-1.45, 1.2, 0.42, 0.18],
            [-1.25, 1.35, 0.32, 0.1],
            [-1.65, 1.42, 0.3, 0.14],
            [1.5, 1.3, 0.05, 0.22],
            [1.36, 1.42, 0.02, 0.13],
          ] as const)
            taper(x - a, y - b, z - c, 0.05, h)
        },
        blooms(
          [
            [-2.2, 1.55, 0, 0.42, 26],
            [2.3, 1.7, 0, 0.4, 24],
            [-0.85, 1.95, 0, 0.24, 11],
            [0.8, 1.45, 0, 0.16, 7],
          ],
          9,
        ),
      ),
    ),
    slack: 0.24,
    growth: {
      moss: 0.5,
      ivy: 0.1,
      seed: 65,
      shelter: (x, y, z) => Math.abs(x) < 0.85 && y < 1 && z < 2.6,
    },
    solids: [
      { x: -2, y: -0.75, w: 2.25, d: 2.9, z0: -0.6, z1: 3 },
      { x: 2, y: -0.75, w: 2.2, d: 2.9, z0: -0.6, z1: 3.4 },
      { x: -1.55, y: 1.2, w: 0.8, d: 0.6, z0: -0.3, z1: 0.4, look: false },
      { x: 1.75, y: 0.95, w: 1, d: 0.6, z0: -0.3, z1: 0.5, look: false },
      { x: 3.2, y: 0.2, w: 1.3, d: 2.4, z0: -0.6, z1: 2.4 },
      { x: -3.3, y: 0.3, w: 1.2, d: 2.4, z0: -0.6, z1: 1.7 },
      { x: 0, y: -0.3, w: 1.6, d: 2, z0: 2.8, z1: 4.2 },
    ],
    floors: [{ x: 0, y: -0.75, w: 1.44, d: 2.9, z: 0.06, stuff: 'stone' }],
    glows: [{ x: -1.3, y: 1.55, z: 0.75, kind: 'candle', power: 0.9, reach: 4, flame: 0 }],
  }
})()

// 布を結んだ竿。
export const ribbonPole: Part = {
  lo: [-1.35, -0.9, -0.5],
  hi: [1.35, 0.9, 4.35],
  form: wrap(
    join(
      poles([
        [[0, 0, -0.5], [0.1, 0, 4.15], 0.075, 0.05],
        [[0.1, 0, 4.1], [0.1, 0, 4.3], 0.05, 0.02],
      ]),
      bars([
        { a: [-0.95, 0.04, 3.72], b: [1.08, 0.02, 3.8], w: 0.04, h: 0.045 },
        { a: [-0.6, 0, 2.95], b: [0.78, 0.06, 2.9], w: 0.036, h: 0.04 },
      ]),
      (x, y, z) => {
        // 横木から下がる布。風で同じ側へ流れる。
        for (const [row, from, to, top, count] of [
          [0, -0.88, 1, 3.74, 7],
          [1, -0.52, 0.7, 2.92, 4],
        ] as const) {
          if (z > top + 0.4 || z < top - 1.7) continue
          for (let i = 0; i < count; i++) {
            const q = chance(i, row, 12),
              h = 0.55 + 0.75 * q,
              t = clamp((top - z) / h),
              u = from + ((to - from) * (i + 0.5)) / count
            if (Math.abs(u - 0.09) < 0.05) continue
            const px = x - u - 0.3 * t * t * (0.5 + q) - 0.04 * Math.sin(t * 7 + i),
              py = y - 0.06 - 0.14 * t * Math.sin(i * 1.7) - 0.05 * Math.sin(t * 8 + i * 2)
            const pale = i % 4 === 1 || (row === 1 && i === 3)
            dye(
              Math.max(
                Math.abs(px) - 0.062 - 0.02 * t,
                Math.abs(py) - 0.034,
                z - top - 0.04,
                top - h - z,
              ) * 0.8,
              pale ? tone.cloth : tone.linen,
              (pale ? 0.66 : 0.8) - 0.18 * t * q,
              0.2,
            )
            put(
              egg(x - u, y - 0.04, z - top, 0.07, 0.08, 0.075),
              stuff.tint,
              pale ? tone.cloth : tone.linen,
              0.5,
              0,
            )
          }
        }
        // 根元に巻かれた古い布
        const l = Math.hypot(x - 0.03, y)
        if (z < 2)
          put(
            Math.max(
              l - 0.12 - 0.03 * Math.sin(z * 40),
              Math.abs(z - 1.2) - 0.26 - 0.08 * cloud(x * 6, y * 6, 1),
            ),
            stuff.tint,
            fract(z * 5) < 0.4 ? tone.cloth : tone.linen,
            0.42 + 0.2 * cloud(x * 5, y * 5, z * 5),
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
    plan: [],
    openings: [
      { side: 0, u: 0.85, z: 0.1, w: 1.05, h: 2.05, fit: 'door' },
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
