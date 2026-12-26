import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Floor, type Solid, type Parts } from '../part.ts'
import { put, rod, stuff } from '../shapes.ts'
import { type Shape, lay, round, voussoir, trim } from './city.ts'

export const flags = (d: number, x: number, y: number, z: number) =>
  put(
    d + (fract(x / 0.7) < 0.05 || fract(y / 0.62) < 0.06 ? 0.03 : 0),
    stuff.stone,
    x,
    z,
    0.15 + 0.6 * chance(Math.floor(x / 0.7), Math.floor(y / 0.62), 8),
  )

// 段の下が詰まった石段。x の大きい側から小さい側へ登る。
export const flight =
  (x0: number, x1: number, rise: number, y: number, wide: number, n: number, seed: number): Shape =>
  (x, py, z) => {
    if (x < x1 - 1 || x > x0 + 1 || Math.abs(py - y) > wide / 2 + 1 || z > rise + 1.4) return
    const t = clamp((x0 - x) / (x0 - x1), 0, 0.9999),
      s = Math.floor(t * n),
      up = ((s + 1) / n) * rise,
      v = py - y
    const d = Math.max(Math.abs(v) - wide / 2, z - up, x - x0, x1 - x)
    if (z > up - 0.24) {
      const f = fract(t * n)
      put(
        d,
        stuff.dressed,
        x,
        py,
        f > 0.86 ? 0.95 : 0.1 + 0.5 * chance(s, Math.floor(py / 0.6), seed),
      )
    } else lay(d, Math.abs(v) > wide / 2 - 0.1 ? x + 20 : py, z + 4.2, seed)
  }

export const ramp = (x0: number, x1: number, rise: number, y: number, d: number): Floor => ({
  x: (x0 + x1) / 2,
  y,
  w: x0 - x1,
  d,
  z: rise / 2,
  rise,
  turn: Math.PI,
  stuff: 'stone',
})

// 石段の下へ入り込ませない。段の高さより少し低い箱を並べる。
export const under = (x0: number, x1: number, rise: number, y: number, d: number, n = 6): Solid[] =>
  Array.from({ length: n }, (_, i) => ({
    x: x0 + ((x1 - x0) * (i + 0.5)) / n,
    y,
    w: (x0 - x1) / n,
    d,
    z0: 0,
    z1: Math.max(0.05, (rise * i) / n - 0.02),
  }))

// 水路に架かる石橋。x の向きに渡り、中央の高さは0.9 m。橋の下は z=-1.6 まで作る。
const hump = (x: number) => 0.92 * clamp((3.5 - Math.abs(x)) / 2.3)

const canal: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y),
    deck = hump(x) + 0.02,
    o = round(x, z, 1.75, -1.35)
  lay(
    Math.max(ax - 3.7, ay - 1.42, z - deck + 0.05, -o),
    ay > 1.3 ? x + 20 : y,
    z + 4.2,
    75,
    0.36,
    0.62,
  )
  flags(Math.max(ax - 3.65, ay - 1.36, Math.abs(z - deck + 0.06) - 0.07), x, y, z)
  voussoir(Math.max(Math.abs(o - 0.16) - 0.16, Math.abs(ay - 1.44) - 0.07), x, z, -1.35, 1)
  const side = ay - 1.38,
    n = Math.floor((x + 20) / 1.4),
    lost = y > 0 && x > 0.3 && x < 1.9,
    top = deck + (lost ? 0.25 + 0.3 * cloud(x * 2, 3, 3) : 0.82)
  lay(
    Math.max(Math.abs(side) - 0.13, z - top, deck - 0.2 - z, ax - 3.5),
    x + 20,
    z + 4.2,
    76,
    0.3,
    0.55,
  )
  if (!lost)
    trim(Math.max(Math.abs(side) - 0.19, Math.abs(z - top) - 0.06, ax - 3.55), x, n * 0.4 + 0.1)
  // 両端の太い柱
  const px = ax - 3.5
  lay(
    Math.max(Math.abs(px) - 0.26, Math.abs(side) - 0.24, z - 1.25),
    px + y,
    z + 4.2,
    77,
    0.32,
    0.4,
  )
  trim(
    Math.max(
      Math.abs(px) + Math.abs(side) * 0.9 - 0.34 + Math.max(0, z - 1.3) * 0.8,
      1.2 - z,
      z - 1.72,
    ),
    x,
    0.2,
  )
}

const side = (y: number): Solid => ({ x: 0, y, w: 7.3, d: 0.32, z0: -0.3, z1: 1.55, look: false })

// 地下水路の口。石垣に開いた穴の鉄格子が、内側から押し曲げられている。
const mouth: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    o = round(x, z, 0.86, 1.3)
  const top = 2.95 - ax * 0.12 + 0.3 * (cloud(x, 1, 4) - 0.5)
  lay(Math.max(ax - 2.3, y - 0.45, -y - 1.5, z - top, -Math.max(o, -y - 1.3)), x + 20, z + 4.2, 78)
  put(Math.max(o, Math.abs(y + 1.25) - 0.06), stuff.dark)
  for (const n of [0, 1])
    voussoir(
      Math.max(Math.abs(o - 0.14 - n * 0.25) - 0.14, y - 0.72 + n * 0.12, -y, -z - 0.5),
      x,
      z,
      1.3,
      n,
    )
  const cap = Math.max(ax - 2.42, Math.abs(y + 0.5) - 1.08, Math.abs(z - top) - 0.09)
  if (Math.max(ax - 2.1, Math.abs(y + 0.5) - 0.8) < 0) flags(cap, x, y, z)
  else trim(cap, x, 0.2)
  // 流れ出た泥と、両脇の石
  put(Math.max(ax - 0.8 - Math.max(0, y) * 0.16, z - 0.03, y - 2, -y - 1.4), stuff.dye, 254, 0.5, 0)
  for (const e of [-1, 1])
    lay(
      Math.max(
        Math.abs(x - e * (1.12 + Math.max(0, y - 0.4) * 0.18)) - 0.2,
        z - 0.5 + Math.max(0, y - 0.8) * 0.2,
        y - 2,
        -y,
      ),
      y,
      z + 4.2,
      79,
      0.28,
      0.5,
    )
  // 格子
  for (let i = 0; i < 6; i++) {
    const u = -0.72 + i * 0.29,
      bent = i > 1 && i < 5
    put(
      bent
        ? rod(
            x,
            y,
            z,
            [u, 0.3, 1.1 + 0.3 * chance(i, 1, 2)],
            [u + (i - 3) * 0.14, 0.95, 0.75 + 0.5 * chance(i, 2, 2)],
            0.035,
          )
        : rod(x, y, z, [u, 0.28, 0], [u, 0.28, 2.1], 0.035),
      stuff.iron,
      0,
      0,
      0.3,
    )
    if (bent) put(rod(x, y, z, [u, 0.28, 2.15], [u, 0.3, 1.5], 0.035), stuff.iron, 0, 0, 0.3)
  }
  put(Math.max(Math.abs(z - 1.62) - 0.035, Math.abs(y - 0.3) - 0.035, o), stuff.iron, 0, 0, 0.5)
}

const span = (x: number, y: number, w: number, d: number, z1: number, look?: boolean): Solid => ({
  x,
  y,
  w,
  d,
  z0: 0,
  z1,
  ...(look === undefined ? {} : { look }),
})

export const stairs: Parts = {
  canalBridge: {
    lo: [-3.9, -1.75, -1.6],
    hi: [3.9, 1.75, 1.9],
    form: wrap(canal),
    growth: { ivy: 0.18, moss: 0.5, seed: 57 },
    solids: [side(1.38), side(-1.38)],
    floors: [
      { x: 0, y: 0, w: 2.44, d: 2.6, z: 0.94, stuff: 'stone' },
      { x: 2.35, y: 0, w: 2.34, d: 2.6, z: 0.48, rise: 0.92, turn: Math.PI, stuff: 'stone' },
      { x: -2.35, y: 0, w: 2.34, d: 2.6, z: 0.48, rise: 0.92, stuff: 'stone' },
    ],
  },
  sewerMouth: {
    lo: [-2.5, -1.65, -0.6],
    hi: [2.5, 2.1, 3.3],
    form: wrap(mouth),
    growth: { ivy: 0.22, moss: 0.55, seed: 58 },
    solids: [
      span(-1.62, -0.5, 1.4, 2, 2.9),
      span(1.62, -0.5, 1.4, 2, 2.9),
      span(0, -1.4, 2, 0.25, 2.9),
      span(-1.3, 1.2, 0.45, 1.5, 0.6, false),
      span(1.3, 1.2, 0.45, 1.5, 0.6, false),
    ],
  },
}
