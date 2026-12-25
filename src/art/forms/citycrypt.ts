import { chance, fract } from '../grain.ts'
import { wrap, type Parts } from '../part.ts'
import { box, egg, put, rod, stuff, tube } from '../shapes.ts'
import { type Shape, lay, ogive, voussoir, trim, tiles, beam } from './city.ts'

export const pave = (d: number, x: number, y: number) => {
  const n = Math.floor(x / 0.9),
    m = Math.floor(y / 0.9)
  put(
    d + (fract(x / 0.9) < 0.05 || fract(y / 0.9) < 0.05 ? 0.03 : 0),
    stuff.stone,
    x,
    y,
    0.1 + 0.6 * chance(n, m, 5) + (Math.abs(x) < 0.9 ? 0.2 : 0),
  )
}

// 回廊の一片。x の端 ±2 でつなぐ。手前の左の弓形は庭へ抜けられる。
const cloister: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    k = ax - 1,
    limit = ax - 2
  pave(Math.max(limit, Math.abs(y) - 1.65, z - 0.1), x, y)
  lay(
    Math.max(limit, Math.abs(y + 1.5) - 0.2, (z - 3.6) * 0.9 + (y - 1.7) * 0.43 + 0.1),
    x + 20,
    z + 4.2,
    131,
    0.42,
    0.8,
  )
  const o = ogive(k, z, 0.82, 1.95)
  lay(
    Math.max(limit, Math.abs(y - 1.4) - 0.2, 1.95 - z, -o, z - 3.55),
    x + 20,
    z + 4.2,
    132,
    0.36,
    0.6,
  )
  voussoir(
    Math.max(Math.abs(o - 0.1) - 0.11, Math.abs(y - 1.4) - 0.27, 1.95 - z, limit),
    k,
    z,
    1.95,
    1,
  )
  for (const [u, w] of [
    [ax, 0],
    [ax - 2, 0],
  ] as const)
    for (const f of [1.27, 1.53]) {
      const l = Math.hypot(u, y - f) - w
      trim(
        Math.max(
          l - 0.095 + (fract(z * 1.2 + Math.atan2(y - f, u) * 0.32) < 0.3 ? 0.02 : 0),
          z - 1.9,
          limit,
        ),
        z,
        z,
        0.7,
        0.5,
      )
      for (const [q, r] of [
        [0.68, 0.17],
        [1.86, 0.19],
      ] as const)
        trim(Math.max(l - r, Math.abs(z - q) - 0.08, limit), x, 0.2)
    }
  if (x > -0.2 || x < -1.8) {
    lay(Math.max(limit, Math.abs(y - 1.4) - 0.24, z - 0.58), x + 20, z + 4.2, 133, 0.3, 0.55)
    trim(Math.max(limit, Math.abs(y - 1.4) - 0.32, Math.abs(z - 0.6) - 0.06), x, 0.2)
  }
  // 片流れの屋根と、下に見える梁
  if (z > 2.6) {
    const h = (z - 3.6) * 0.9 + (y - 1.7) * 0.43
    tiles(h, y + 9, x + 20, Math.max(limit, y - 1.95, -1.7 - y), 134, 0.67)
    put(Math.max(h + 0.13, limit, 3.75 - z, y - 1.2, -1.4 - y), stuff.dark)
    for (const e of [-1, 1]) beam(x, y, z, [e, -1.4, 3.35], [e, 1.3, 3.35], 0.09, e)
  }
  // 壁の低い腰掛けと、消えかけた墓碑
  lay(Math.max(limit, Math.abs(y + 1.18) - 0.18, z - 0.44), x + 20, z + 4.2, 135, 0.22, 0.7)
  put(
    Math.max(
      Math.abs(x - 0.7) - 0.38,
      ogive(x - 0.7, z, 0.38, 1.75),
      1 - z,
      Math.abs(y + 1.28) - 0.05,
    ),
    stuff.dressed,
    x,
    z,
    fract(z / 0.16) < 0.3 && z < 1.8 ? -1 : 0.5,
  )
}

// 納骨堂の内壁の一片。x の端 ±2 でつなぎ、y=0 の面を部屋へ向ける。
const crypt: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    limit = ax - 2
  const row = z < 1.02 ? 0 : z < 1.88 ? 1 : 2,
    u = ax - 0.93,
    w = z - (0.6 + row * 0.86),
    id = (x < 0 ? 0 : 1) + row * 2
  const cell = Math.max(
    Math.abs(u) - 0.74,
    w - 0.26 - (0.55 - Math.min(0.55, u * u)) * 0.12,
    -w - 0.28,
    -y - 0.72,
  )
  lay(
    Math.max(limit, y + 0.08 + (z > 2.7 ? 0.1 * Math.sin(z * 3) : 0), -y - 1, z - 3.05, -cell),
    x + 20,
    z + 4.2,
    141,
    0.36,
    0.62,
  )
  trim(Math.max(Math.abs(cell) - 0.06, Math.abs(y + 0.06) - 0.06, limit), u, 0.2, 0.4, 0.2)
  put(Math.max(cell + 0.02, -y - 0.74, y + 0.68), stuff.dark)
  // 中央の柱型と、天井を受ける弓形
  trim(Math.max(ax - 0.16, y - 0.08, -y - 0.3, z - 2.5), x, z, 0.45, 0.35)
  trim(Math.max(ax - 0.24, y - 0.16, -y - 0.3, Math.abs(z - 2.5) - 0.09), x, 0.2)
  trim(Math.max(limit, y - 0.1, -y - 0.3, Math.abs(z - 2.86) - 0.12), x, 0.2)
  trim(Math.max(limit, y - 0.08, -y - 0.3, z - 0.16), x, 0.2)
  const base = -0.28
  if (Math.abs(u) < 1.2 && y < 0.5) {
    if (id === 0 || id === 5) {
      // 布に巻かれた者
      const q = x < 0 ? x + 0.93 : x - 0.93
      put(
        Math.min(
          egg(q, y + 0.4, w - base - 0.13, 0.62, 0.19, 0.14),
          egg(q + 0.62, y + 0.4, w - base - 0.13, 0.14, 0.13, 0.13),
        ) + (Math.abs(fract(q / 0.25) - 0.5) > 0.4 ? 0.03 : 0),
        stuff.linen,
      )
    } else if (id === 3 || id === 4) {
      // 積んだ頭骨
      for (let i = 0; i < 7; i++) {
        const cx = -0.54 + (i % 4) * 0.35 + (i > 3 ? 0.17 : 0),
          cz = base + 0.13 + (i > 3 ? 0.22 : 0)
        const s = egg(u - cx, y + 0.34 + 0.08 * chance(i, id, 3), w - cz, 0.14, 0.16, 0.14),
          eye = Math.hypot(Math.abs(u - cx) - 0.05, y + 0.18, w - cz + 0.01) - 0.045
        put(Math.max(s, -eye), stuff.bone, 0, 1)
      }
    } else if (id === 1) {
      // 口を開けた棺
      const b = box(u, y + 0.42, w - base - 0.15, 0.64, 0.24, 0.15)
      put(Math.max(b, -box(u, y + 0.42, w - base - 0.25, 0.58, 0.18, 0.18)), stuff.plank, u, w, 0.4)
      put(
        rod(u, y, w, [-0.5, -0.1, base + 0.04], [0.55, 0.02, base + 0.4], 0.05),
        stuff.plank,
        u,
        w,
        0.7,
      )
      put(
        rod(u, y, w, [0.1, -0.35, base + 0.28], [0.35, 0.03, base + 0.18], 0.035),
        stuff.bone,
        0,
        1,
      )
    }
  }
  for (const [e, h] of [
    [-0.12, 0.1],
    [0.02, 0.16],
    [0.13, 0.07],
  ] as const) {
    put(tube(x - e, y - 0.02, z - 2.6 - h, 0.04, h), stuff.wax)
    if (h > 0.08) put(egg(x - e, y - 0.02, z - 2.66 - h * 2, 0.04, 0.04, 0.08), stuff.fire)
  }
}

export const vaults: Parts = {
  cloister: {
    lo: [-2, -1.75, -0.6],
    hi: [2, 2.1, 5.4],
    form: wrap((x, y, z) => {
      cloister(x, y, z)
      if (z < 0.2)
        lay(Math.max(Math.abs(x) - 2, Math.abs(y) - 1.7, z + 0.01), x + 20, z + 4.2, 136, 0.42, 0.8)
    }),
    growth: { ivy: 0.12, moss: 0.42, seed: 104 },
    solids: [
      { x: 0, y: -1.4, w: 4, d: 0.75, z0: 0, z1: 0.6 },
      { x: 0, y: -1.5, w: 4, d: 0.4, z0: 0, z1: 4.2 },
      { x: 1, y: 1.4, w: 2, d: 0.5, z0: 0, z1: 0.66, look: false },
      ...[-1.95, 0, 1.95].map((x) => ({
        x,
        y: 1.4,
        w: x ? 0.14 : 0.3,
        d: 0.5,
        z0: 0,
        z1: 3.4,
        look: false,
      })),
    ],
    floors: [{ x: 0, y: 0, w: 4.04, d: 3.2, z: 0.1, stuff: 'stone' }],
  },
  crypt: {
    lo: [-2, -1, -0.1],
    hi: [2, 0.3, 3.1],
    form: wrap(crypt),
    growth: { moss: 0.2, seed: 105 },
    solids: [{ x: 0, y: -0.5, w: 4, d: 1.05, z0: 0, z1: 3 }],
    glows: [{ x: 0, y: 0.1, z: 2.8, kind: 'candle', power: 0.6, reach: 4, flame: 0 }],
  },
}
