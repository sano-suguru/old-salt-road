import { build, dwelling, join, move, within, type Bit, type Shape } from '../bits.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import type { Part, Solid } from '../part.ts'
import { box, hull as solid, put, rod, stuff } from '../shapes.ts'
import { weeds } from './marsh-water.ts'
import { blockwork } from './stonework.ts'
import { deck, floorOf, poles, wraps } from './timberwork.ts'

const TAU = Math.PI * 2
const half = Math.PI / 2

// 土手と水門の上の道は z=1.2、幅 1.5 m（y=±0.75）。端 x=±2.5 でつなぐ。
const bank = 1.2
// 水門の柱と扉が下りる深さ。
const root = -2.5
export function dyke(): Part {
  const block = solid(0.52, 0.4, 0.34, 4)
  const form: Shape = (x, y, z) => {
    const slope = Math.max(0, z + 0.3) * 0.42
    const d = Math.max(Math.abs(x) - 2.5, Math.abs(y) - 1.42 + slope, z - bank + 0.03, -0.6 - z)
    if (d > 0.7) {
      put(d - 0.1, stuff.stone)
      return
    }
    // 上は踏み固めた土、斜面は荒く積んだ石。
    const lump = (cloud(x * 1.3, y * 1.3, z * 1.3) - 0.5) * 0.16
    if (z > bank - 0.12) put(d * 0.9 + lump * 0.3, stuff.earth)
    else {
      const s = y > 0 ? 1 : -1,
        row = Math.floor(z / 0.36 + 0.2 * Math.sin(x * 1.3 + s)),
        k = x / 0.62 + (row & 1) * 0.5 + chance(row, s, 6) * 0.4,
        c = Math.floor(k),
        a = fract(k) * 0.62,
        b = fract(z / 0.36 + 0.2 * Math.sin(x * 1.3 + s)) * 0.36
      const edge = Math.min(a, 0.62 - a, b, 0.36 - b),
        id = chance(c, row, 12 + s),
        end = Math.abs(x) > 2.42
      put(
        d * 0.85 +
          (end ? 0 : edge < 0.035 ? 0.07 : (id - 0.5) * 0.1 + Math.max(0, 0.12 - edge) * 0.4),
        stuff.stone,
        x,
        z,
        edge < 0.035 && !end ? -1 : id,
      )
    }
    // 上の縁に残る大きな縁石。
    for (const [p, q, t] of [
      [-1.9, 0.78, 1],
      [-0.9, 0.82, 2],
      [1.5, 0.8, 3],
      [0.3, -0.82, 4],
      [2, -0.8, 5],
    ] as const) {
      if (Math.hypot(x - p, y - q, z - bank) > 0.9) continue
      put(block((x - p) * (t & 1 ? 1 : -1), y - q, z - bank + 0.06), stuff.crag, 1, chance(t, 1, 3))
    }
  }
  return build(
    [-2.6, -1.75, -0.6],
    [2.6, 1.75, 1.75],
    [
      {
        form,
        floors: [{ x: 0, y: 0, w: 5, d: 1.6, z: bank, stuff: 'stone' }],
        solids: [{ x: 0, y: 0, w: 5, d: 1.9, z0: -0.6, z1: bank, stuff: 'stone', look: false }],
      },
    ],
    { moss: 0.66, grass: 0.34, seed: 17 },
  )
}
// 土手へ上がる石段。+y の側が地面、-y の端が土手の縁 y=0.95 に付く。
export function dykeStep(): Part {
  const run = 2,
    n = 6
  return build(
    [-1.2, -0.2, -0.6],
    [1.2, 2.4, 1.6],
    [
      {
        form: (x, y, z) => {
          const k = clamp(Math.floor((y / run) * n), 0, n),
            up = bank * (1 - k / n) - 0.03
          const rough = (cloud(x * 2, y * 2, z * 2) - 0.5) * 0.2
          const side = Math.abs(x) - 0.7 - 0.3 * chance(k, x > 0 ? 1 : 2, 3)
          put(
            Math.max(
              side,
              z - up + 0.12 * (chance(k, 5, 3) - 0.5) * x + Math.max(0, Math.abs(x) - 0.66) * 0.7,
              -0.6 - z,
              -y,
              y - run,
            ) *
              0.9 +
              rough * 0.4,
            stuff.stone,
            x,
            z,
            fract((y / run) * n) < 0.1
              ? -1
              : 0.2 + 0.6 * chance(k, Math.floor(x / 0.6 + k * 0.4), 2),
          )
        },
        floors: [
          {
            x: 0,
            y: run / 2,
            w: run,
            d: 1.4,
            z: bank / 2 + 0.04,
            rise: bank,
            turn: -half,
            stuff: 'stone',
          },
        ],
      },
    ],
    { moss: 0.7, grass: 0.2, seed: 6 },
  )
}
function gatework(open: boolean): Part {
  const lift = open ? 2.2 : 0,
    d = {
      x0: -1.35,
      x1: 1.35,
      y0: -0.05,
      y1: 0.78,
      z: bank + 0.02,
      along: 'x',
      wide: 0.25,
      seed: 5,
      short: [8],
    } as const
  const face = -0.42
  const leaf: Shape = (x, y, z0) => {
    const zz = z0 - lift,
      flat = box(x, y - face, zz + 0.62, 1.22, 0.07, 1.82)
    if (flat > 0.5) {
      put(flat - 0.1, stuff.plank)
      return
    }
    const n = Math.floor((zz + 1.1) / 0.3),
      e = fract((zz + 1.1) / 0.3)
    put(
      Math.max(flat, 0) + Math.min(flat, 0) + (e < 0.12 ? 0.03 : 0),
      stuff.plank,
      x,
      zz,
      0.15 + 0.5 * chance(n, 4, 4),
    )
    for (const q of [-0.85, 0.85])
      put(box(x - q, y - face, zz + 0.62, 0.09, 0.12, 1.87), stuff.timber, zz, x, 0.5)
    for (const q of [-1.9, -0.7, 0.55])
      put(box(x, y - face, zz - q, 1.2, 0.1, 0.05), stuff.iron, 0, 0, 0.5)
  }
  const chainAt = (x: number): Shape => {
    const lo = lift + 1.1,
      hi = 3.45
    return (px, y, z0) => {
      const t = z0 - lo
      if (t < -0.2 || z0 > hi || Math.hypot(px - x, y - face) > 0.6) return
      const n = Math.floor(z0 / 0.2),
        odd = n & 1,
        e = (fract(z0 / 0.2) - 0.5) * 0.2
      const a = odd ? px - x : y - face,
        b = odd ? y - face : px - x
      put(
        Math.max(
          Math.abs(Math.hypot(Math.max(Math.abs(e) - 0.06, 0), a) - 0.055) - 0.026,
          Math.abs(b) - 0.028,
          -t,
          z0 - hi,
        ),
        stuff.iron,
        0,
        0,
        odd,
      )
    }
  }
  const drum: Shape = (x, y, z0) => {
    const p = y - face,
      q = z0 - 3.5,
      l = Math.hypot(p, q)
    if (l > 1 || Math.abs(x) > 2.1) return
    put(Math.max(l - 0.1, Math.abs(x) - 1.75), stuff.timber, x, p, 0.4)
    for (const c of [-0.85, 0.85])
      put(
        Math.max(l - 0.17 - (open ? 0.05 : 0), Math.abs(x - c) - 0.16),
        open ? stuff.iron : stuff.timber,
        x,
        p,
        0.7,
      )
    // 片側に付いた大きな手回し輪。
    const w = Math.abs(x - 1.72) - 0.045,
      a = Math.atan2(q, p)
    put(Math.max(Math.abs(l - 0.52) - 0.05, w), stuff.timber, a, l, 1)
    put(
      Math.max(Math.abs(fract((a * 6) / TAU + 0.2) - 0.5) * l * 1.047 - 0.035, l - 0.72, w),
      stuff.timber,
      l,
      a,
      0.8,
    )
  }
  const cheek = (s: number): Bit => ({
    form: blockwork(
      Math.min(s * 1.3, s * 2.5),
      Math.max(s * 1.3, s * 2.5),
      -1.05,
      0.95,
      root,
      bank - 0.02,
      8 + s,
      0.38,
      0.7,
      0.12,
    ),
    floors: [{ x: s * 1.9, y: 0.05, w: 1.2, d: 1.9, z: bank, stuff: 'stone' }],
    solids: [
      { x: s * 1.9, y: -0.05, w: 1.2, d: 2, z0: root, z1: bank, stuff: 'stone', look: false },
    ],
  })
  return build(
    [-2.65, -1.4, root],
    [2.65, 1.3, 4.35],
    [
      cheek(1),
      cheek(-1),
      {
        form: join(
          within([-1.4, -0.7, lift - 2.6], [1.4, -0.1, lift + 1.3], leaf),
          deck(d),
          chainAt(-0.85),
          chainAt(0.85),
          within([-2, -1.3, 2.7], [2, 0.5, 4.3], drum),
          poles([
            { a: [-1.36, face, root], b: [-1.38, face, 3.95], r: 0.15, t: 0.14 },
            { a: [1.36, face, root], b: [1.36, face, 3.9], r: 0.15, t: 0.14 },
            { a: [-1.75, face, 3.82], b: [1.7, face, 3.8], r: 0.13 },
            { a: [-1.4, 0.75, bank], b: [-1.38, face + 0.1, 3.1], r: 0.085 },
            { a: [1.42, 0.75, bank], b: [1.38, face + 0.1, 3.1], r: 0.085 },
            { a: [-1.4, 0.72, bank - 0.12], b: [1.4, 0.72, bank - 0.12], r: 0.09 },
            { a: [-1.4, 0.05, bank - 0.12], b: [1.4, 0.05, bank - 0.12], r: 0.09 },
          ]),
          wraps([
            { p: [-1.38, face, 3.62], r: 0.16, h: 0.2 },
            { p: [1.36, face, 3.62], r: 0.16, h: 0.2 },
          ]),
          weeds([
            [-0.4, face + 0.12, lift - 1.7, 0.6],
            [0.3, face - 0.12, lift - 1.8, 0.55],
          ]),
        ),
        floors: [floorOf(d)],
        solids: [
          { x: 0, y: face, w: 2.5, d: 0.2, z0: lift + root, z1: lift + 1.1, stuff: 'wood' },
          ...[-1.37, 1.37].map((x): Solid => ({
            x,
            y: face,
            w: 0.3,
            d: 0.3,
            z0: root,
            z1: 3.9,
            stuff: 'wood',
            look: false,
          })),
        ],
      },
    ],
    { moss: 0.5, seed: 9 },
  )
}
export const sluice = (): Part => gatework(false)
export const sluiceOpen = (): Part => gatework(true)

// 水門を動かす巻き上げ機の小屋。石の台は土手と同じ高さ z=1.2。
export function sluiceHouse(): Part {
  const main = dwelling({
    long: 2.2,
    deep: 1.95,
    floors: 1,
    tall: 2.7,
    pitch: 0.88,
    sag: 0.12,
    lean: -0.02,
    seed: 104,
    base: 'plaster',
    roof: 'shingle',
    plan: ['巻き上げ機の部屋'],
    openings: [
      { side: 1, u: -0.3, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
      { side: 0, u: 0.3, z: 0.95, w: 1.25, h: 1, fit: 'open' },
      { side: 3, u: 0, z: 1, w: 0.85, h: 0.9, fit: 'open' },
      { side: 2, u: -0.8, z: 1.05, w: 0.7, h: 0.7, fit: 'dim' },
    ],
  })
  const base = { x0: -3.5, x1: 2.35, y0: -2.1, y1: 2.1 }
  return build(
    [-5.2, -2.6, -0.6],
    [4.2, 2.7, 8.6],
    [
      move(main, 0, 0, bank),
      {
        form: join(
          (x, y, z) =>
            blockwork(
              base.x0,
              base.x1,
              base.y0,
              base.y1,
              -0.6,
              bank - 0.01,
              31,
              0.4,
              0.78,
              0.14,
            )(x, y, z),
          // 屋根の下から外へ出る、鎖を掛ける梁と滑車。
          poles([
            { a: [-0.4, 0, bank + 4.35], b: [3.7, 0, bank + 4.4], r: 0.13 },
            { a: [2.15, 0, bank + 3], b: [3.1, 0, bank + 4.3], r: 0.085 },
            { a: [-3.35, 1.9, 0.9], b: [-3.4, 1.88, bank + 1.05], r: 0.075 },
            { a: [-3.35, 0.55, 0.9], b: [-3.38, 0.56, bank + 1], r: 0.075 },
            { a: [-3.4, 0.4, bank + 0.9], b: [-3.4, 2.05, bank + 0.94], r: 0.05 },
          ]),
          (x, y, z) => {
            const p = x - 3.45,
              q = z - bank - 4.1,
              l = Math.hypot(p, q)
            if (Math.hypot(p, y) > 0.7) return
            put(
              Math.max(l - 0.24 + (Math.abs(y) < 0.04 ? 0.05 : 0), Math.abs(y) - 0.075),
              stuff.timber,
              p,
              q,
              1,
            )
            put(Math.max(l - 0.07, Math.abs(y) - 0.12), stuff.iron, 0, 0, 0.5)
            // 重りの石。
            put(rod(x, y, z, [3.68, 0, bank + 4.1], [3.68, 0, 2.2], 0.04), stuff.iron, 0, 0, 0.6)
            put(box(x - 3.68, y, z - 1.9, 0.2, 0.18, 0.26) - 0.04, stuff.dressed, x, z, 0.4)
          },
        ),
        floors: [
          {
            x: (base.x0 + base.x1) / 2,
            y: 0,
            w: base.x1 - base.x0,
            d: 4.2,
            z: bank,
            stuff: 'stone',
          },
        ],
        solids: [
          {
            x: (base.x0 + base.x1) / 2,
            y: 0,
            w: base.x1 - base.x0,
            d: 4.2,
            z0: -0.6,
            z1: bank - 0.05,
            stuff: 'stone',
            look: false,
          },
        ],
      },
      {
        form: move({ form: dykeStair }, base.x0, -0.9, 0, half).form,
        floors: [
          {
            x: base.x0 - 0.8,
            y: -0.9,
            w: 1.6,
            d: 1.3,
            z: bank / 2 + 0.03,
            rise: bank,
            stuff: 'stone',
          },
        ],
        // 段の中へ横から入り込ませない。段の高さより少し低い箱を並べる。
        solids: [0, 1, 2, 3].map((i) => ({
          x: base.x0 - 1.4 + i * 0.4,
          y: -0.9,
          w: 0.4,
          d: 1.3,
          z0: -0.6,
          z1: (bank * i) / 4 - 0.02,
          stuff: 'stone' as const,
          look: false,
        })),
      },
    ],
    { moss: 0.5, ivy: 0.13, seed: 104 },
  )
}
// 石の台へ上がる段。+y へ下りる。
const dykeStair: Shape = (x, y, z) => {
  const n = 5,
    run = 1.6
  if (Math.abs(x) > 1.3 || y < -0.6 || y > run + 0.6) return
  const k = clamp(Math.floor((y / run) * n), 0, n),
    up = bank * (1 - k / n) - 0.03
  put(
    Math.max(Math.abs(x) - 0.68, z - up, -0.6 - z, -y, y - run) * 0.9 +
      (cloud(x * 2, y * 2, z * 2) - 0.5) * 0.05,
    stuff.stone,
    x,
    z,
    fract((y / run) * n) < 0.1 ? -1 : 0.2 + 0.6 * chance(k, Math.floor(x / 0.6 + k * 0.4), 2),
  )
}
