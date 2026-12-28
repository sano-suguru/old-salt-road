import { chance, clamp, cloud, fract } from '../grain.ts'
import type { House } from '../house.ts'
import { wrap, type Floor, type Part, type Solid, type Parts } from '../part.ts'
import { hit } from '../bake.ts'
import { box, hull, put, rod, stuff } from '../shapes.ts'
import {
  type Shape,
  round,
  lay,
  voussoir,
  trim,
  window,
  tiles,
  entry,
  dwell,
  shine,
} from './city.ts'
import { flags, flight, under, ramp } from './citystep.ts'

// 城壁。長さ8 m、x の両端 ±4 でつなぐ。外は手前（+y）で、上の道は z=6、y は -1.1〜0.75。
const half = 4,
  walkway = 6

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
      // 丸い覗き穴から、矢を射る切れ目が下へ細る。
      const s = Math.abs(ax - 2),
        slit = Math.min(
          Math.max(s - 0.05 - 0.09 * (z - 3.8), 3.8 - z, z - 4.6),
          Math.hypot(s, z - 4.62) - 0.22,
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
    // 壁と見分けられるように、手すり壁の上へ明るい笠石を並べる。
    if (x < 3.8 && x > -4)
      trim(
        Math.max(Math.abs(y + 2.62) - 0.17, Math.abs(z - top - 0.06) - 0.09, x - 3.8, -x - 4),
        x / 0.7,
        x,
        0.7,
        0.35,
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
  const c = (ax + ay) * Math.SQRT1_2 - 4.24,
    e = Math.abs(ax - ay) * Math.SQRT1_2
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

// 柱が落ちて崩れた所。両端の壁を残し、間は人が通れる高さまで崩れる。
const breached: Shape = (() => {
  const wall = curtain(51, true)
  const blocks = Array.from({ length: 34 }, (_, i) => {
    const r = 0.2 + 0.3 * chance(i, 1, 9),
      side = i % 2 ? 1 : -1,
      far = chance(i, 2, 9)
    return {
      r,
      // 切れ目の両側に高く積もり、真ん中は低い。
      x: side * (0.5 + 2.3 * far),
      y: (chance(i, 3, 9) - 0.5) * 6.4,
      z: 0.04 + 0.5 * far * far * chance(i, 5, 9),
      rock: hull(r * 1.25, r, r * (0.45 + 0.4 * far), i + 11, 9),
      id: chance(i, 4, 9),
    }
  })
  return (x, y, z) => {
    const step = (z + 0.3 * Math.floor(y * 1.4)) / 0.42,
      // 石の段ごとに食い違って欠ける。
      edge =
        2.15 +
        0.2 * z +
        0.55 * (chance(Math.floor(step), x > 0 ? 1 : 2, 6) - 0.5) +
        0.5 * (cloud(z * 0.5, y * 0.5, x > 0 ? 3 : 8) - 0.5),
      cut = edge - Math.abs(x)
    if (cut > 0) put(Math.max(cut, 0.01), stuff.stone)
    else {
      const before = hit.d
      wall(x, y, z)
      const deep = hit.d
      if (cut > -0.3 && deep < before && deep < cut) {
        // 断面に、間へ詰めた石と土が見える。
        hit.d = 1e9
        const n = cloud(x * 2.6, y * 2.6, z * 2.6)
        put(
          Math.max(deep, cut * 0.8 + 0.2 * (n - 0.35)),
          n > 0.5 && deep < -0.3 ? stuff.earth : stuff.stone,
          x + y,
          z,
          0.2 + 0.5 * n,
        )
      }
    }
    for (const b of blocks) {
      const d = Math.hypot(x - b.x, y - b.y, z - b.z) - b.r * 1.4
      if (d > 0.5) put(d, stuff.stone)
      else put(b.rock(x - b.x, y - b.y, z - b.z), stuff.stone, x, z, 0.2 + 0.6 * b.id)
    }
  }
})()

const threshold = (x: number): Floor => ({ x, y: -0.2, w: 0.7, d: 1.05, z: 6.04, stuff: 'stone' })

const roofless = (p: Part): Part => ({
  ...p,
  gaps: p.gaps!.filter((g) => g.kind !== 'gate' || g.y > 0),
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
  cityWallBreach: {
    lo: [-4, -3.8, -0.6],
    hi: [4, 3.8, 8],
    form: wrap(breached),
    growth: { ivy: 0.15, moss: 0.5, seed: 53 },
    slack: 0.2,
    solids: [-1, 1].flatMap((s) => [
      { x: s * 3.3, y: 0, w: 1.4, d: 2.6, z0: 0, z1: 5.9 },
      { x: s * 3.6, y: 1.14, w: 0.8, d: 0.56, z0: 5.9, z1: 7, look: false },
    ]),
    floors: [
      { ...path, x: -3.6, w: 0.86 },
      { ...path, x: 3.6, w: 0.86 },
    ],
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
      lining: 'ashlar',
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
    lining: 'ashlar',
    add: spire,
    lo: [-4, -4, -0.6],
    hi: [4, 4, 14.1],
    glows: [shine(1, 3.4, 7.5)],
    floors: [threshold(-2.95), threshold(2.95)],
  }).part,
}
