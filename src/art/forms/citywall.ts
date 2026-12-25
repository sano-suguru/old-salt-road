import { chance, clamp, cloud, fract } from '../grain.ts'
import type { House } from '../house.ts'
import { wrap, type Floor, type Part, type Parts, type Solid } from '../part.ts'
import { box, put, rod, stuff } from '../shapes.ts'
import {
  beam,
  dwell,
  entry,
  lay,
  round,
  shine,
  tiles,
  trim,
  voussoir,
  window,
  type Shape,
} from './city.ts'

// 城壁。長さ8 m、x の両端 ±4 でつなぐ。外は手前（+y）で、上の道は z=6、y は -1.1〜0.75。
const half = 4,
  walkway = 6
const flags = (d: number, x: number, y: number, z: number) =>
  put(
    d + (fract(x / 0.7) < 0.05 || fract(y / 0.62) < 0.06 ? 0.03 : 0),
    stuff.stone,
    x,
    z,
    0.15 + 0.6 * chance(Math.floor(x / 0.7), Math.floor(y / 0.62), 8),
  )
const curtain =
  (seed: number, arcade: boolean): Shape =>
  (x, y, z) => {
    if (z > 8.6) return
    const ax = Math.abs(x),
      u = x + 40,
      out = 1.2 + Math.max(0, 1.7 - z) * 0.2,
      face = y > 0 ? y - out : -y - 1.2
    // 内側は控えを残して浅くくぼませ、大きな面を区切る。
    const bay = (fract(x / 4 + 0.5) - 0.5) * 4,
      niche = arcade ? Math.max(round(bay, z, 1.55, 2.9), y + 0.86, -z) : 1
    lay(Math.max(face, z - walkway + 0.06, ax - half, -niche), u, z + 4.2, seed, 0.42, 0.8)
    flags(Math.max(Math.abs(y) - 1.15, Math.abs(z - walkway + 0.08) - 0.08, ax - half), x, y, z)
    if (arcade && y < 0 && z < 5.6) {
      const o = round(bay, z, 1.55, 2.9)
      voussoir(
        Math.max(Math.abs(o - 0.14) - 0.15, Math.abs(y + 1.2) - 0.09, 2.6 - z, ax - half),
        bay,
        z,
        2.9,
        2,
      )
    }
    if (y > 0.2 && z > 2.6) {
      const v = y - 1.2
      trim(Math.max(Math.abs(z - 3.4) - 0.09, v - 0.1, -v - 0.2, ax - half), x, 0.2)
      // 胸壁を受ける持ち送り
      const k = (fract(x / 0.8) - 0.5) * 0.8
      trim(
        Math.max(
          Math.abs(k) - 0.15,
          v - 0.1 - Math.max(0, z - 5.1) * 0.35,
          -v - 0.1,
          5.05 - z,
          z - 5.85,
          ax - half,
        ),
        x,
        z,
        0.4,
      )
      const n = Math.floor(x / 1.6),
        m = (fract(x / 1.6) - 0.5) * 1.6,
        lost = chance(n, 3, seed) > 0.78,
        rough = lost ? cloud(x * 2, z * 2, seed) * 0.8 : 0
      const top = Math.abs(m) < 0.5 ? (lost ? 7.05 + rough * 0.5 : 7.75) : 6.95 - rough * 0.3
      lay(Math.max(y - 1.42, 0.86 - y, 5.8 - z, z - top, ax - half), u, z + 4.2, seed + 1)
      if (!lost)
        trim(
          Math.max(
            Math.abs(m) - 0.55,
            Math.abs(y - 1.14) - 0.35,
            Math.abs(z - 7.8) - 0.07,
            ax - half,
          ),
          x,
          0.2,
        )
      // 矢を射る細い穴
      const s = Math.abs(ax - 2),
        slit = Math.min(
          Math.max(s - 0.07, Math.abs(z - 4.35) - 0.55),
          Math.max(s - 0.22, Math.abs(z - 4.45) - 0.07),
        )
      trim(Math.max(s - 0.34, Math.abs(z - 4.35) - 0.72, Math.abs(v) - 0.05, -slit), x, z)
      put(Math.max(slit, Math.abs(v) - 0.03), stuff.dark)
    }
    const low = 6.24 + 0.16 * (cloud(x, 2, seed) - 0.5)
    lay(Math.max(y + 1.02, -y - 1.26, 5.7 - z, z - low, ax - half), u, z + 4.2, seed + 2, 0.36, 0.7)
  }
const onWall: readonly Solid[] = [
  { x: 0, y: 0, w: 8, d: 2.6, z0: 0, z1: 5.9 },
  { x: 0, y: 1.14, w: 8, d: 0.56, z0: 5.9, z1: 7, look: false },
]
const path: Floor = { x: 0, y: -0.12, w: 8.06, d: 1.96, z: walkway, stuff: 'stone' }

// 段の下が詰まった石段。x の大きい側から小さい側へ登る。
const flight =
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
const ramp = (x0: number, x1: number, rise: number, y: number, d: number): Floor => ({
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
const under = (x0: number, x1: number, rise: number, y: number, d: number, n = 6): Solid[] =>
  Array.from({ length: n }, (_, i) => ({
    x: x0 + ((x1 - x0) * (i + 0.5)) / n,
    y,
    w: (x0 - x1) / n,
    d,
    z0: 0,
    z1: Math.max(0.05, (rise * i) / n - 0.02),
  }))
const steep: Shape = (x, y, z) => {
  flight(3.75, -2.55, walkway, -1.88, 1.36, 28, 61)(x, y, z)
  if (y > -3.4 && y < 0) {
    lay(
      Math.max(Math.abs(x + 3.27) - 0.73, Math.abs(y + 1.88) - 0.68, z - 5.94),
      x + y,
      z + 4.2,
      62,
    )
    flags(
      Math.max(Math.abs(x + 3.27) - 0.76, Math.abs(y + 1.85) - 0.72, Math.abs(z - 5.92) - 0.09),
      x,
      y,
      z,
    )
    // 外側の低い手すり壁
    const t = clamp((3.75 - x) / 6.3),
      top = t * walkway + 0.42
    if (x < 3.8 && x > -4)
      lay(
        Math.max(Math.abs(y + 2.62) - 0.1, z - top, x - 3.75, -x - 4),
        x + 20,
        z + 4.2,
        63,
        0.3,
        0.5,
      )
    const o = round(x + 2.9, z, 0.62, 1.7)
    voussoir(Math.max(Math.abs(o - 0.12) - 0.13, Math.abs(y + 2.7) - 0.1, -z), x + 2.9, z, 1.7, 5)
    put(Math.max(o, Math.abs(y + 2.71) - 0.04, -z), stuff.dark)
  }
}

// 門。城壁と同じ線に置き、2階の横から壁の上へ出る。
const gate: House = {
  long: 4,
  deep: 2.5,
  floors: 3,
  tall: 3,
  pitch: 0.92,
  seed: 61.3,
  upper: 'stone',
  plan: [
    {
      cut: 'x',
      at: -1.55,
      door: -1.5,
      a: '階段の間',
      b: { cut: 'x', at: 1.55, door: 0.6, a: '門の道', b: '番所' },
    },
    '巻き上げの部屋',
    '詰所',
  ],
  flights: [
    { floor: 0, x: -3.28, y: 1.75, turn: 3, run: 3.05 },
    { floor: 1, x: 1.7, y: -1.78, turn: 2, run: 3.05 },
  ],
  openings: [
    { side: 0, u: 0, z: 0.08, w: 2.4, h: 2.62, fit: 'open' },
    { side: 2, u: 0, z: 0.08, w: 2.4, h: 2.62, fit: 'passage' },
    window(0, 0, 4, 0.7, 1.1, 'dim'),
    window(0, -1.2, 7, 0.8, 1.2, 'lit'),
    window(0, 1.2, 7, 0.8, 1.2),
    window(2, 1.8, 7, 0.8, 1.2),
    window(2, -2, 4, 0.7, 1, 'dim'),
    window(2, 2.7, 1.2, 0.7, 0.9),
    { side: 1, u: -0.2, z: 6.08, w: 1.05, h: 2.05, fit: 'open' },
    { side: 3, u: -0.2, z: 6.08, w: 1.05, h: 2.05, fit: 'open' },
  ],
  growth: { ivy: 0.13, moss: 0.4, seed: 51 },
}
const gateFront: Shape = (x, y, z) => {
  const ax = Math.abs(x)
  // 両脇の丸い塔
  const u = ax - 3.25,
    v = y - 2.45,
    l = Math.hypot(u, v),
    a = Math.atan2(v, u) * Math.sign(x || 1)
  if (l < 2.6 && y > 0.8) {
    const r = 1.16 + Math.max(0, 1.6 - z) * 0.14 + (z > 8.7 ? 0.14 : 0)
    lay(Math.max(l - r, z - 9.9, 2.3 - y), a * 1.15 + 9, z + 4.2, 64, 0.42, 0.7)
    for (const q of [3.05, 6.05, 8.75])
      trim(Math.max(l - r - 0.09, Math.abs(z - q) - 0.09, 2.4 - y), a * 2, 0.2)
    for (const q of [4.5, 7.3]) {
      const s = Math.max(Math.abs(x) - 3.33, 3.17 - ax, Math.abs(z - q) - 0.5)
      put(Math.max(s, l - r - 0.02, 3 - y), stuff.dark)
    }
    const h = (l - 1.62) * 0.9 + (z - 9.95) * 0.43
    if (z > 9.4) {
      tiles(h, (13.4 - z) * 1.1, a * 1.2, 9.85 - z, x > 0 ? 31 : 33, 0.7)
      put(Math.max(h + 0.13, 9.85 - z), stuff.dark)
      put(rod(ax, y, z, [3.25, 2.45, 13.2], [3.25, 2.45, 13.9], 0.05, 0.02), stuff.iron, 0, 0, 0.6)
    }
  }
  // 門の弓形、落とし格子の先、盾
  if (ax < 2.6 && y > 1.2 && z < 6.4) {
    const w = y - 2.5
    for (const [n, r] of [1.2, 1.46].entries()) {
      const o = round(x, z, r, 1.45)
      voussoir(
        Math.max(Math.abs(o - 0.13) - 0.13, w - 0.36 + n * 0.16, -w - 0.1, -z - 0.5),
        x,
        z,
        1.45,
        n,
      )
    }
    const o = round(x, z, 1.2, 1.45)
    trim(Math.max(ax - 1.24, z - 2.8, -o, Math.abs(w + 0.06) - 0.12), x, z)
    const k = (fract(x / 0.3 + 0.5) - 0.5) * 0.3
    put(
      Math.max(Math.hypot(k, w - 0.2) - 0.045 - Math.max(0, 2.35 - z) * -0.2, 2.1 - z, z - 3, o),
      stuff.iron,
      0,
      0,
      0.5,
    )
    put(Math.max(Math.abs(z - 2.5) - 0.045, Math.abs(w - 0.2) - 0.04, o), stuff.iron, 0, 0, 0.5)
    const s = Math.max(
      ax - 0.42 + Math.max(0, 3.5 - z) * 0.55,
      Math.abs(z - 3.5) - 0.5,
      Math.abs(w - 0.05) - 0.1,
    )
    put(s, stuff.dressed, x, z, 0.7)
    trim(box(x, w, z - 3.05 - 0.02, 2, 0.12, 0.08), x, 0.2)
  }
  if (y < -1.8 && ax < 2.4 && z < 4) {
    const o = round(x, z, 1.2, 1.45)
    trim(Math.max(ax - 1.24, z - 2.72, -o, Math.abs(y + 2.44) - 0.12), x, z)
    voussoir(Math.max(Math.abs(o - 0.15) - 0.16, Math.abs(y + 2.5) - 0.09, -z - 0.5), x, z, 1.45, 5)
  }
}

// 角塔。地面から屋上近くまで3層あり、3層目の両脇から壁の上へ出る。
const tower: House = {
  long: 3,
  deep: 3,
  floors: 3,
  tall: 3,
  pitch: 0.8,
  roof: 'none',
  seed: 67.1,
  upper: 'stone',
  plan: ['武具の部屋', '寝床', '見張りの部屋'],
  flights: [
    { floor: 0, x: 1.45, y: -2.28, turn: 2, run: 3.05 },
    { floor: 1, x: 1.45, y: -2.28, turn: 2, run: 3.05 },
  ],
  openings: [
    entry(2, 2, 1),
    window(0, 0, 4, 0.6, 1.1, 'dim'),
    window(0, -1, 7, 0.7, 1.2),
    window(0, 1, 7, 0.7, 1.2, 'lit'),
    window(1, 0.4, 4, 0.6, 1.1),
    window(2, 0.6, 7, 0.7, 1.1, 'dim'),
    { side: 1, u: -0.2, z: 6.08, w: 1.05, h: 2.05, fit: 'open' },
    { side: 3, u: -0.2, z: 6.08, w: 1.05, h: 2.05, fit: 'open' },
  ],
  growth: { ivy: 0.2, moss: 0.44, seed: 52 },
}
const spire: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y),
    a = Math.max(ax, ay),
    along = ax > ay ? y : x
  // 裾の広がりと、角を固める斜めの控え
  if (z < 2.4 && !(y < -2.4 && Math.abs(x - 2) < 0.75))
    lay(
      Math.max(a - 3 - Math.max(0, 1.9 - z) * 0.2, z - 1.95, 2.9 - a),
      along,
      z + 4.2,
      71,
      0.42,
      0.8,
    )
  const c = (ax + ay) * 0.7071 - 4.24,
    e = Math.abs(ax - ay) * 0.7071
  if (c > -0.6 && c < 1.8 && e < 1.4) {
    const out = z < 2.6 ? 0.72 : z < 5.4 ? 0.46 : 0.22
    lay(Math.max(e - 0.42, c - out, z - 7.6, -c - 0.5), e > 0.34 ? c : ax - ay, z + 4.2, 72)
    for (const [q, w] of [
      [2.6, 0.78],
      [5.4, 0.52],
      [7.6, 0.3],
    ] as const)
      trim(Math.max(e - 0.48, c - w, -c - 0.5, Math.abs(z - q) - 0.07), x - y, 0.2)
  }
  for (const q of [3, 6]) trim(Math.max(a - 3.08, 2.9 - a, Math.abs(z - q) - 0.08), along, 0.2)
  if (z < 8) return
  // 張り出した木の見張り台と、とがった屋根
  const k = (fract(along / 0.86) - 0.5) * 0.86
  put(
    Math.max(Math.abs(k) - 0.09, a - 3.42, 2.9 - a, Math.abs(z - 8.72) - 0.1),
    stuff.timber,
    a,
    along,
    1,
  )
  put(
    Math.max(a - 3.4, 3.1 - a, Math.abs(z - 9.4) - 0.6, fract(along / 0.3) < 0.1 ? 0.02 : -1),
    stuff.plank,
    z,
    along,
    chance(Math.floor(along / 0.3), 3, 71) * 0.8,
  )
  put(Math.max(a - 3.1, Math.abs(z - 9.3) - 0.4), stuff.dark)
  const port = Math.max(
    Math.abs((fract(along / 1.7) - 0.5) * 1.7) - 0.26,
    Math.abs(z - 9.45) - 0.24,
  )
  put(Math.max(port, a - 3.43, 3.2 - a), stuff.dark)
  for (const q of [8.86, 9.98])
    put(Math.max(a - 3.48, 3.2 - a, Math.abs(z - q) - 0.08), stuff.timber, along, z, q)
  const top = 13.75,
    h = (a - 3.72) * 0.75 + (z - 9.98) * 0.66
  const g = (a - 2.6) * 0.714 + (z - 11.05) * 0.7
  const roof = Math.max(h, g)
  tiles(roof, (top - z) * 1.2, along, 9.9 - z, 35 + (ax > ay ? 1 : 0), 0.68)
  put(Math.max(roof + 0.13, 9.9 - z), stuff.dark)
}

const threshold = (x: number): Floor => ({ x, y: -0.2, w: 0.7, d: 1.05, z: 6.04, stuff: 'stone' })
const roofless = (p: Part): Part => ({
  ...p,
  gaps: p.gaps!.filter((g) => g.kind !== 'gate' || g.y > 0),
})

// 路地をまたぐ弓形。くぐる幅は約3 m。
const bow: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y),
    o = round(x, z, 1.52, 2)
  const top = 5 + 0.5 * cloud(x * 0.8, y, 3) - (x > 1.2 ? 0.9 * cloud(x * 2, 1, 5) : 0)
  lay(Math.max(ax - 2.35, ay - 0.62, -o, z - top), ay > 0.55 ? x + 20 : y, z + 4.2, 73)
  for (const n of [0, 1])
    voussoir(
      Math.max(Math.abs(o - 0.14 - n * 0.26) - 0.14, ay - 0.74 + n * 0.08, -z - 0.5),
      x,
      z,
      2,
      n,
    )
  trim(Math.max(ax - 2.45, ay - 0.76, Math.abs(z - 4.28) - 0.1), x, 0.2)
  for (const e of [-1.93, 1.93])
    trim(Math.max(Math.abs(x - e) - 0.5, ay - 0.74, Math.abs(z - 1.95) - 0.09), x, 0.2)
  // 中央の石に彫った顔
  const c = Math.hypot(x, (z - 3.72) * 0.8)
  put(Math.max(c - 0.24, ay - 0.84), stuff.pallor)
  for (const e of [-0.09, 0.09])
    put(Math.max(Math.hypot(x - e, z - 3.78) - 0.05, ay - 0.86), stuff.dark)
  if (y > 0.4) {
    beam(x, y, z, [1.93, 0.6, 3.1], [1.93, 1.25, 3.15], 0.045)
    put(Math.max(Math.hypot(x - 1.93, y - 1.1) - 0.11, Math.abs(z - 2.72) - 0.15), stuff.fire)
    for (const q of [2.52, 2.92])
      put(Math.max(Math.hypot(x - 1.93, y - 1.1) - 0.17, Math.abs(z - q) - 0.035), stuff.iron)
  }
}

// 家を支える控え壁。y=0 の面を壁へ付ける。
const brace: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    slope = y - 1.7 + Math.max(0, z - 0.8) * 0.36
  const hole = Math.max(round(y - 0.55, z, 0.42, 1.0), 0.02 - z)
  lay(Math.max(ax - 0.42, slope, -y, z - 4.6, -hole), ax > 0.36 ? y + 9 : x, z + 4.2, 74)
  trim(Math.max(ax - 0.5, slope - 0.05, -y, Math.abs(z - 0.62) - 0.1, -hole), y, 0.2)
  flags(Math.max(ax - 0.48, Math.abs(slope + (z > 1.4 ? 0 : 9)) - 0.06, -y, z - 4.7), x, z, z)
}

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

// 家の外に付ける石段。右から左へ登り、踊り場の高さは3 m。
const outer: Shape = (x, y, z) => {
  const void1 = Math.max(round(x + 1.5, z, 0.5, 1.55), 0.1 - y)
  flight(2.35, -0.8, 3, 0, 1.4, 14, 81)(x, y, z)
  lay(
    Math.max(Math.abs(x + 1.52) - 0.74, Math.abs(y) - 0.7, z - 2.95, -void1),
    Math.abs(y) > 0.6 ? x + 20 : y,
    z + 4.2,
    82,
  )
  flags(Math.max(Math.abs(x + 1.52) - 0.8, Math.abs(y) - 0.76, Math.abs(z - 2.92) - 0.09), x, y, z)
  voussoir(
    Math.max(Math.abs(round(x + 1.5, z, 0.5, 1.55) - 0.1) - 0.11, Math.abs(y - 0.7) - 0.06, -z),
    x + 1.5,
    z,
    1.55,
    2,
  )
  // 鉄の手すり
  const t = clamp((2.35 - x) / 3.15),
    up = Math.min(3, t * 3)
  put(
    Math.max(Math.abs(y - 0.6) - 0.03, Math.abs(z - up - 0.92) - 0.035, x - 2.3, -x - 2.25),
    stuff.iron,
    0,
    0,
    0.4,
  )
  const p = (fract(x / 0.45) - 0.5) * 0.45
  put(
    Math.max(Math.hypot(p, y - 0.6) - 0.028, Math.abs(z - up - 0.45) - 0.48, x - 2.3, -x - 2.25),
    stuff.iron,
    0,
    0,
    0.3,
  )
}

// 広場の段。奥の高い側は z=1.2。両端に低い台を置く。
const tiers: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    n = Math.floor((1.5 - y) / 0.4),
    up = Math.min(1.2, (n + 1) * 0.2)
  const c = Math.floor((x + n * 0.43) / 1.05),
    e = fract((x + n * 0.43) / 1.05)
  const sunk = cloud(x * 0.6, n * 0.5, 7) > 0.66 ? 0.06 : 0
  const f = fract((1.5 - y) / 0.4)
  if (n >= -2)
    put(
      Math.max(
        ax - 4,
        y - 1.5,
        -y - 1.6,
        z - up + sunk + (chance(c, n, 3) > 0.9 && f < 0.3 ? 0.08 : 0),
      ),
      stuff.dressed,
      x,
      z,
      e < 0.04 ? -1 : f < 0.16 && n < 5 ? 0.9 : 0.15 + 0.5 * chance(c, Math.min(n, 6), 4),
    )
  const px = ax - 3.7
  lay(
    Math.max(Math.abs(px) - 0.42, Math.abs(y - 0.02) - 1.62, z - 1.5),
    Math.abs(px) > 0.36 ? y + 9 : x,
    z + 4.2,
    83,
    0.36,
    0.7,
  )
  trim(Math.max(Math.abs(px) - 0.5, Math.abs(y - 0.02) - 1.7, Math.abs(z - 1.53) - 0.08), y, 0.2)
  if (y > 0.4 && x < 0) put(Math.hypot(px, y - 1.1, z - 1.95) - 0.38, stuff.dressed, x, z, 0.5)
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
export const walls: Parts = {
  cityWall: {
    lo: [-4, -1.35, -0.6],
    hi: [4, 1.7, 8],
    form: wrap(curtain(51, true)),
    growth: { ivy: 0.15, moss: 0.5, seed: 53 },
    solids: onWall,
    floors: [path],
  },
  cityWallStair: {
    lo: [-4, -2.8, -0.6],
    hi: [4, 1.7, 8],
    form: wrap((x, y, z) => {
      curtain(55, false)(x, y, z)
      steep(x, y, z)
    }),
    growth: { ivy: 0.12, moss: 0.45, seed: 54 },
    solids: [
      ...onWall,
      ...under(3.75, -2.55, 6, -1.94, 1.36, 8),
      { x: -3.27, y: -1.94, w: 1.45, d: 1.36, z0: 0, z1: 5.9 },
      { x: -3.27, y: -2.62, w: 1.45, d: 0.2, z0: 5.9, z1: 6.45, look: false },
    ],
    floors: [
      path,
      ramp(3.75, -2.6, 6, -1.88, 1.4),
      { x: -3.27, y: -1.75, w: 1.5, d: 1.7, z: 6, stuff: 'stone' },
    ],
  },
  cityGate: roofless(
    dwell(gate, {
      add: gateFront,
      lo: [-4.75, -3.1, -0.6],
      hi: [4.75, 4.2, 14],
      glows: [shine(-1.2, 2.9, 7.5)],
      floors: [threshold(-3.9), threshold(3.9)],
      solids: [
        { x: -3.3, y: 2.9, w: 1.9, d: 1.4, z0: 0, z1: 9 },
        { x: 3.3, y: 2.9, w: 1.9, d: 1.4, z0: 0, z1: 9 },
      ],
    }).part,
  ),
  cityTower: dwell(tower, {
    add: spire,
    lo: [-4, -4, -0.6],
    hi: [4, 4, 14.1],
    glows: [shine(1, 3.4, 7.5)],
    floors: [threshold(-2.95), threshold(2.95)],
  }).part,
  archway: {
    lo: [-2.6, -0.95, -0.6],
    hi: [2.6, 1.4, 5.7],
    form: wrap(bow),
    growth: { ivy: 0.2, moss: 0.5, seed: 55 },
    solids: [span(-1.95, 0, 0.85, 1.3, 5), span(1.95, 0, 0.85, 1.3, 5)],
    glows: [{ x: 1.93, y: 1.1, z: 2.72, kind: 'fire', power: 1, reach: 7, flame: 0 }],
  },
  buttress: {
    lo: [-0.6, -0.05, -0.6],
    hi: [0.6, 2, 4.8],
    form: wrap(brace),
    growth: { ivy: 0.16, moss: 0.5, seed: 56 },
    solids: [span(0, 0.85, 0.85, 1.7, 2.2)],
  },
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
  stairsStone: {
    lo: [-2.4, -0.85, -0.6],
    hi: [2.45, 0.85, 4.1],
    form: wrap(outer),
    growth: { ivy: 0.14, moss: 0.45, seed: 59 },
    solids: [
      ...under(2.35, -0.8, 3, 0, 1.4, 6),
      span(-1.52, 0, 1.5, 1.4, 2.9),
      {
        x: -1.52,
        y: 0.62,
        w: 1.5,
        d: 0.1,
        z0: 2.9,
        z1: 3.95,
        look: false,
        open: true,
        stuff: 'metal',
      },
    ],
    floors: [
      ramp(2.35, -0.82, 3, 0, 1.4),
      { x: -1.52, y: 0, w: 1.5, d: 1.46, z: 3, stuff: 'stone' },
    ],
  },
  stairsWide: {
    lo: [-4.4, -1.8, -0.6],
    hi: [4.4, 1.8, 2.5],
    form: wrap(tiers),
    growth: { moss: 0.44, ivy: 0.05, seed: 60 },
    solids: [
      span(-3.72, 0, 0.95, 3.3, 1.75, false),
      span(3.72, 0, 0.95, 3.3, 1.5, false),
      span(0, -1.3, 8, 0.6, 1.1, false),
    ],
    floors: [
      { x: 0, y: 0.3, w: 2.4, d: 7, z: 0.6, rise: 1.2, turn: -Math.PI / 2, stuff: 'stone' },
      { x: 0, y: -1.25, w: 7, d: 0.74, z: 1.2, stuff: 'stone' },
    ],
  },
}
