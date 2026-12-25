import { chance, cloud, fract } from '../grain.ts'
import type { House } from '../house.ts'
import type { Part, Parts } from '../part.ts'
import { box, dye, egg, put, rod, stuff, tube } from '../shapes.ts'
import { tone } from '../tones.ts'
import {
  beam,
  boards,
  dwell,
  entry,
  fuse,
  lay,
  ogive,
  roofLine,
  round,
  shift,
  shine,
  sign,
  steps,
  tiles,
  trim,
  voussoir,
  window,
  type Mass,
  type Shape,
} from './city.ts'
import { lucarne } from './cityhouse.ts'

const over =
  (...list: readonly Shape[]): Shape =>
  (x, y, z) => {
    for (const f of list) f(x, y, z)
  }
// 廊下の枠など、戸を付けない広い口を戸口の一覧から外す。
const clear = (m: Mass): Part => ({
  ...m.part,
  gaps: m.part.gaps!.filter((g) => !(g.fit === 'inner' && g.w > 1.25)),
})
// 鐘。口は下を向き、z は口の高さ。
export const bell = (x: number, y: number, z: number, r: number, band: number = tone.rust) => {
  const l = Math.hypot(x, y),
    t = z / (r * 1.9)
  if (l > r + 1 || t > 1.8 || t < -0.8) return
  const skin =
    r * (t < 0.2 ? 1 - t * 1.4 : 0.74 - 0.2 * (t - 0.2)) * (t > 0.86 ? 1 - (t - 0.86) * 3 : 1)
  const d = Math.max(l - skin, -z, z - r * 1.95) * 0.75
  dye(
    Math.max(d, -Math.max(l - skin + r * 0.14, z - r * 1.6)),
    band,
    0.5 + (fract(t * 3.2) < 0.18 ? 0.2 : 0),
    0.3,
  )
  put(rod(x, y, z, [0, 0, r * 1.9], [0, 0, r * 2.25], r * 0.12), stuff.iron, 0, 0, 0.4)
}

// 酒場。広間の上に客室が3つ並び、右に平屋の厨房が付く。
const inn: House = {
  long: 4.7,
  deep: 3.3,
  floors: 2,
  tall: 2.85,
  jetty: 0.5,
  pitch: 0.9,
  sag: 0.4,
  seed: 31.2,
  hearth: { side: 3, u: -1.4 },
  chimney: true,
  plan: [
    '広間',
    {
      cut: 'x',
      at: -3.25,
      door: -2.2,
      wide: 1.35,
      a: '階段の上',
      b: {
        cut: 'x',
        at: -0.62,
        door: -2.2,
        wide: 1.5,
        a: { cut: 'y', at: -1.35, door: -1.9, a: '廊下', b: '客室' },
        b: {
          cut: 'x',
          at: 2,
          door: -2.2,
          wide: 1.5,
          a: { cut: 'y', at: -1.35, door: 0.7, a: '廊下', b: '客室' },
          b: { cut: 'y', at: -1.35, door: 3.2, a: '廊下', b: '客室' },
        },
      },
    },
  ],
  flights: [{ floor: 0, x: -3.98, y: 2.3, turn: 3, run: 2.85 }],
  openings: [
    entry(0, 0.4),
    window(0, -2.2, 1, 1.1, 1.1, 'lit'),
    window(0, 2.6, 1, 1.1, 1.1),
    window(0, -3.95, 1, 0.8, 1, 'dim'),
    { side: 3, u: 1, z: 0.08, w: 1.1, h: 2.08, fit: 'passage' },
    window(0, -2, 3.8, 0.9, 1.1),
    window(0, 0.7, 3.8, 0.9, 1.1, 'lit'),
    window(0, 3.3, 3.8, 0.9, 1.1),
    window(2, 1.4, 3.8, 0.8, 1, 'dim'),
    window(1, -1.6, 3.8, 0.8, 1),
    entry(2, 1.6, 1),
  ],
  growth: { ivy: 0.13, moss: 0.42, seed: 41 },
}
const kitchen: House = {
  long: 2.15,
  deep: 2.4,
  floors: 1,
  tall: 2.85,
  pitch: 0.95,
  sag: 0.12,
  seed: 6.6,
  base: 'stone',
  plan: ['厨房'],
  hearth: { side: 3, u: -0.4 },
  openings: [
    { side: 1, u: 0, z: 0.08, w: 1.1, h: 2.08, fit: 'passage' },
    entry(2, -0.6, 1),
    window(0, 0.2, 1, 0.9, 1),
  ],
}
const porch: Shape = (x, y, z) => {
  if (y < 2.6 || Math.abs(x - 0.4) > 2.4 || z > 4) return
  // 入口に下げた灯りと、樽を抱いた庇
  for (const e of [-0.72, 1.52]) {
    beam(x, y, z, [e, 4.75, -0.4], [e, 4.75, 2.42], 0.08, e)
    put(box(x - e, y - 4.75, z + 0.2, 0.19, 0.19, 0.36), stuff.stone, x, z, 0.5)
    beam(x, y, z, [e, 3.3, 2.7], [e, 4.85, 2.4], 0.06, e)
  }
  const roof = (z - 2.92 + Math.abs(x - 0.4) * 0.62) * 0.85
  tiles(
    roof,
    Math.abs(x - 0.4) * 1.15,
    y,
    Math.max(Math.abs(x - 0.4) - 1.45, y - 5.05, 3.3 - y),
    21,
    0.72,
  )
  put(Math.max(roof + 0.1, Math.abs(y - 4.95) - 0.06, 2.42 - z), stuff.timber, x, z, 2)
  put(tube(x - 0.4, y - 4.6, z - 2.05, 0.1, 0.13), stuff.fire)
  put(
    Math.max(
      Math.abs(tube(x - 0.4, y - 4.6, z - 2.05, 0.13, 0.17)) - 0.02,
      Math.abs(fract(Math.atan2(y - 4.6, x - 0.4) * 0.64) - 0.5) > 0.2 ? 1 : -1,
    ),
    stuff.iron,
  )
  put(rod(x, y, z, [0.4, 4.6, 2.22], [0.4, 4.6, 2.8], 0.02), stuff.iron)
}

// 組合の館。段の付いた石の妻と、広間へ上がる幅の広い階段。棟に小さな尖塔を載せる。
const guild: House = {
  long: 6,
  deep: 3.7,
  floors: 2,
  tall: 3.2,
  pitch: 0.9,
  seed: 37.7,
  upper: 'stone',
  hearth: { side: 1, u: -0.3 },
  plan: [
    {
      cut: 'x',
      at: 2.3,
      door: 0.9,
      a: '広間',
      b: { cut: 'y', at: -0.3, door: 5, a: '書庫', b: '書記の部屋' },
    },
    { cut: 'x', at: 2.3, door: 0.9, a: '会合の間', b: '親方の部屋' },
  ],
  flights: [{ floor: 0, x: 1.8, y: -2.75, turn: 2, run: 3.4, wide: 1.4 }],
  openings: [
    entry(0, -1, 2.4, 2.62),
    window(0, -3.8, 1, 0.85, 1.6, 'dim'),
    window(0, 1.95, 1, 0.85, 1.6),
    window(0, 4, 1, 0.85, 1.6, 'dim'),
    ...[-4, -2, 0, 2].map((u, n) =>
      window(0, u - 0.3, 4.1, 0.95, 1.9, n === 1 ? 'lit' : n === 2 ? 'open' : 'dim'),
    ),
    window(0, 4.2, 4.1, 0.95, 1.9),
    window(3, 0.4, 4.1, 0.9, 1.6),
    window(1, 1.8, 4.1, 0.9, 1.6, 'dim'),
    window(2, 3.6, 4.3, 0.8, 1.2, 'dim'),
    window(2, -4, 4.3, 0.8, 1.2),
    entry(2, 3.4, 1),
  ],
  growth: { ivy: 0.14, moss: 0.4, seed: 42 },
}
const hallFront: Shape = (x, y, z) => {
  const v = y - 3.7
  if (v > -0.9 && v < 1.6) {
    // 尖った窓の縁と、棚のような石の帯
    for (const u of [-4.3, -2.3, -0.3, 1.7, 4.2])
      if (Math.abs(x - u) < 1.6 && z > 3 && z < 7) {
        const o = ogive(x - u, z, 0.5, 5.35)
        voussoir(Math.max(Math.abs(o - 0.1) - 0.11, Math.abs(v) - 0.12, 4 - z), x - u, z, 5.35, u)
        put(Math.max(o, Math.abs(v - 0.02) - 0.05, 6.0 - z), stuff.dressed, x, z, 0.3)
        trim(box(x - u, v, z - 3.98, 0.75, 0.18, 0.08), x, 0.2)
      }
    for (const q of [3.2, 6.45])
      trim(Math.max(Math.abs(x) - 6.1, Math.abs(v - 0.02) - 0.1, Math.abs(z - q) - 0.09), x, 0.2)
    // 入口の弓形と、その上の盾
    const px = x + 1
    if (Math.abs(px) < 2.9 && z < 5) {
      for (const [n, r] of [1.2, 1.44].entries()) {
        const o = round(px, z, r, 1.45)
        voussoir(
          Math.max(Math.abs(o - 0.12) - 0.12, v - 0.34 + n * 0.17, -v - 0.1, -z - 0.5),
          px,
          z,
          1.45,
          n,
        )
      }
      const o = round(px, z, 1.2, 1.45)
      trim(Math.max(Math.abs(px) - 1.24, z - 2.75, -o, Math.abs(v + 0.05) - 0.1), px, z)
      const s = Math.max(
        Math.abs(px) - 0.36 + Math.max(0, 3.5 - z) * 0.6,
        Math.abs(z - 3.55) - 0.42,
        Math.abs(v - 0.16) - 0.09,
      )
      dye(s, px * (z - 3.55) > 0 ? tone.cloth : tone.linen, 0.42, 0.1)
      trim(
        Math.max(
          Math.abs(px) - 2.1,
          z - 0.16 - (v < 0.62 ? 0.13 : 0),
          v - 1.05,
          -v - 0.1,
          -z - 0.5,
        ),
        px,
        z + 0.3,
        0.45,
      )
    }
  }
  // 控え壁
  for (const u of [-5.75, -3.4, 2.95, 5.75])
    if (Math.abs(x - u) < 1.1 && v > -0.9 && v < 1.4) {
      const out = z < 2 ? 0.62 : z < 4.6 ? 0.42 : 0.24
      lay(
        Math.max(Math.abs(x - u) - 0.24, v - out, -v - 0.1, z - 6.2),
        Math.abs(x - u) > 0.2 ? y : x,
        z + 1,
        43,
      )
      for (const [q, w] of [
        [2, 0.66],
        [4.6, 0.46],
        [6.2, 0.28],
      ] as const)
        trim(Math.max(Math.abs(x - u) - 0.29, v - w, -v - 0.1, Math.abs(z - q) - 0.06), x, 0.2)
    }
  // 棟の尖塔と小さな鐘
  const cx = x - 0.4,
    cy = y,
    a = Math.max(Math.abs(cx), Math.abs(cy))
  if (z > 9.4 && a < 1.8) {
    lay(Math.max(a - 0.62, z - 11.3), cx + cy, z, 44, 0.3, 0.4)
    for (const e of [-0.48, 0.48])
      for (const f of [-0.48, 0.48]) beam(x, y, z, [0.4 + e, f, 11.2], [0.4 + e, f, 12.2], 0.07, e)
    bell(cx, cy, z - 11.4, 0.26, tone.verdigris)
    const roof = (a - 0.82) * 0.93 + (z - 12.15) * 0.37
    tiles(roof, (14.2 - z) * 1.07, Math.abs(cx) > Math.abs(cy) ? cy : cx, 12.1 - z, 22, 0.8)
    put(Math.max(roof + 0.12, 12.1 - z), stuff.dark)
  }
}

// 倉庫。妻側に荷車の入る門、2階に荷の口と巻き上げ機。
const store: House = {
  long: 5.4,
  deep: 3.3,
  floors: 2,
  tall: 3,
  pitch: 0.78,
  sag: 0.35,
  seed: 41.3,
  upper: 'plank',
  roof: 'shingle',
  plan: [{ cut: 'x', at: -2.6, door: 1.6, a: '帳場', b: '荷揚げ場' }, '荷の棚'],
  flights: [{ floor: 0, x: -2.0, y: -2.55, turn: 0, run: 3.1, wide: 1.1 }],
  weak: [{ floor: 1, x: -2.6, y: 1.4, w: 1.6, d: 1.6 }],
  openings: [
    { side: 3, u: 0.55, z: 0.08, w: 2.4, h: 2.6, fit: 'open' },
    entry(0, -3.9, 1),
    window(0, -1.2, 1.4, 1, 0.8, 'boarded'),
    window(0, 2.2, 1.4, 1, 0.8, 'dim'),
    { side: 0, u: 1.2, z: 3.06, w: 1.7, h: 2.1, fit: 'boarded' },
    window(0, -3.2, 4.1, 0.9, 0.9),
    window(3, 0.4, 4.1, 1, 1),
    window(1, 0, 4.1, 0.9, 0.9, 'dim'),
    window(2, 2, 4.1, 0.9, 0.9, 'boarded'),
    window(1, 1, 1.1, 0.9, 1),
  ],
  growth: { ivy: 0.12, moss: 0.55, seed: 43 },
}
// 2段の荷棚。樽と箱と袋を不揃いに載せ、右へ行くほど空にする。
const rack =
  (x0: number, x1: number, y: number, z0: number, salt: number): Shape =>
  (x, py, pz) => {
    const v = py - y,
      z = pz - z0
    if (Math.abs(v) > 1.2 || x < x0 - 0.8 || x > x1 + 0.8 || z < -0.8 || z > 3) return
    const mid = (x0 + x1) / 2,
      half = (x1 - x0) / 2,
      n = Math.round(half / 0.7),
      w = (half * 2) / n
    const k = (x - x0) / w,
      p = (fract(k + 0.5) - 0.5) * w
    put(
      Math.max(
        Math.abs(p) - 0.055,
        Math.abs(Math.abs(v) - 0.38) - 0.05,
        Math.abs(z - 1.05) - 1.05,
        Math.abs(x - mid) - half - 0.06,
      ),
      stuff.timber,
      z,
      x,
      2,
    )
    for (const q of [0.3, 1.25]) {
      boards(
        Math.max(Math.abs(x - mid) - half, Math.abs(v) - 0.42, Math.abs(z - q) - 0.035),
        x,
        v,
        salt + q,
        0.2,
      )
      const c = Math.floor(k),
        id = chance(c, q > 1 ? 2 : 1, salt)
      if (c < 0 || c >= n || id > 0.86 - 0.3 * (c / n)) continue
      const u = (fract(k) - 0.5) * w,
        h = z - q - 0.04
      if (id < 0.3) {
        const b = box(u, v, h - 0.27, 0.36, 0.3, 0.27)
        boards(b, u, h, salt + c, 0.18)
      } else if (id < 0.55) put(egg(u, v, h - 0.2, 0.42, 0.32, 0.26), stuff.dye, tone.hay, 0.3, 0.2)
      else {
        const l = Math.hypot(v, h - 0.3)
        put(
          Math.max(l - 0.29 - 0.04 * Math.cos(u * 4), Math.abs(u) - 0.42),
          stuff.plank,
          u,
          Math.atan2(v, h - 0.3),
          chance(c, 5, 5),
        )
        for (const e of [-0.28, 0.28]) put(Math.max(l - 0.33, Math.abs(u - e) - 0.03), stuff.iron)
      }
    }
  }
const loading: Shape = (x, y, z) => {
  const v = y - 3.3
  if (v > -0.6) {
    // 荷の口の庇と巻き上げの梁
    tiles(
      (z - 5.65) * 0.86 + (v - 0.4) * 0.5,
      v,
      x,
      Math.max(Math.abs(x - 1.2) - 1.3, v - 0.9, -v),
      23,
      0.7,
      true,
    )
    beam(x, y, z, [1.2, 3, 5.35], [1.2, 4.35, 5.42], 0.09, 2)
    beam(x, y, z, [1.2, 3.35, 4.7], [1.2, 4.1, 5.35], 0.055, 3)
    put(
      Math.max(Math.hypot(v - 0.92, z - 5.2) - 0.15, Math.abs(x - 1.2) - 0.06),
      stuff.iron,
      0,
      0,
      0.4,
    )
    put(Math.max(Math.hypot(v - 1.05, x - 1.2) - 0.024, Math.abs(z - 3.9) - 1.3), stuff.rope, z)
    put(
      Math.max(Math.abs(Math.hypot(v - 1.05, z - 2.5) - 0.1) - 0.03, Math.abs(x - 1.2) - 0.03),
      stuff.iron,
      0,
      0,
      0.6,
    )
    boards(Math.max(Math.abs(x - 1.2) - 0.95, v - 0.5, -v, Math.abs(z - 2.98) - 0.05), v, x, 4)
    for (const e of [0.4, 2]) beam(x, y, z, [e, 3.3, 2.4], [e, 3.75, 2.92], 0.055, e)
  }
  // 石の控え
  for (const u of [-5.1, -0.1, 4.95])
    if (Math.abs(x - u) < 1.1 && v > -1 && v < 1.5 && z < 4)
      lay(
        Math.max(Math.abs(x - u) - 0.28, v - 0.6 + Math.max(0, z - 1.4) * 0.45, -v - 0.1, z - 2.75),
        Math.abs(x - u) > 0.24 ? y : x,
        z + 1,
        45,
      )
  // 門の迫石
  const e = x - 5.4,
    g = y - 0.55
  if (Math.abs(e) < 1 && z < 4.2) {
    const o = round(g, z, 1.2, 1.36)
    trim(Math.max(Math.abs(g) - 1.24, z - 2.66, -o, Math.abs(e + 0.12) - 0.12), g, z)
    voussoir(Math.max(Math.abs(o - 0.15) - 0.16, Math.abs(e) - 0.09, -z - 0.5), g, z, 1.36, 3)
  }
}

// 牢。看守の部屋から、三つの牢が並ぶ通路へ入る。
const gaol: House = {
  long: 5,
  deep: 3.3,
  floors: 1,
  tall: 3,
  pitch: 0.62,
  sag: 0.1,
  seed: 47.9,
  upper: 'plank',
  hearth: { side: 1, u: -1.2 },
  chimney: true,
  plan: [
    {
      cut: 'x',
      at: -1.7,
      door: 2,
      a: '看守の部屋',
      b: {
        cut: 'x',
        at: 0.45,
        door: 2,
        wide: 1.5,
        a: { cut: 'y', at: 0.85, door: -0.65, a: '牢', b: '通路' },
        b: {
          cut: 'x',
          at: 2.6,
          door: 2,
          wide: 1.5,
          a: { cut: 'y', at: 0.85, door: 1.5, a: '牢', b: '通路' },
          b: { cut: 'y', at: 0.85, door: 3.6, a: '牢', b: '通路' },
        },
      },
    },
  ],
  openings: [
    entry(0, -3.3, 1.05),
    window(1, 1.2, 1.1, 0.8, 0.9),
    window(2, -0.6, 1.95, 0.7, 0.55, 'dim'),
    window(2, 1.5, 1.95, 0.7, 0.55, 'dim'),
    window(2, 3.7, 1.95, 0.7, 0.55, 'dim'),
    window(0, 1.6, 1.8, 0.7, 0.6, 'dim'),
  ],
  growth: { ivy: 0.15, moss: 0.62, seed: 44 },
}
const wards: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y)
  if (z < 3) {
    // 仕切りは石で厚くする。
    for (const u of [-1.7, 0.45, 2.6]) {
      if (Math.abs(x - u) > 0.8) continue
      const door = Math.max(Math.abs(y - 2) - (u < 0 ? 0.5 : 0.75), z - 2.05)
      lay(Math.max(Math.abs(x - u) - 0.11, ay - 3.1, z - 3, -door), y, z + 1, u + 9, 0.36, 0.7)
    }
    if (Math.abs(y - 0.85) < 0.9 && x > -1.7) {
      // 牢の前は、腰までの石に鉄格子を立てる。
      const c = [-0.65, 1.5, 3.6].reduce((a, b) => (Math.abs(x - b) < Math.abs(x - a) ? b : a))
      const door = Math.max(Math.abs(x - c) - 0.5, z - 2.05)
      const n = Math.max(Math.abs(y - 0.85) - 0.11, ax - 4.8, -door)
      lay(Math.max(n, z - 3), x, z + 1, 14, 0.36, 0.7)
      for (const e of [-0.56, 0.56])
        put(rod(x - c, y - 0.85, z, [e, 0.12, 0], [e, 0.12, 2.1], 0.04), stuff.iron, 0, 0, 0.4)
      put(box(x - c, y - 0.98, z - 2.12, 0.62, 0.04, 0.05), stuff.iron, 0, 0, 0.4)
    }
    // 壁の輪と鎖
    for (const c of [-0.65, 1.5, 3.6]) {
      if (Math.abs(x - c) > 1 || y > -2) continue
      put(
        Math.max(Math.abs(Math.hypot(x - c, z - 1.35) - 0.09) - 0.026, Math.abs(y + 3) - 0.05),
        stuff.iron,
        0,
        0,
        0.6,
      )
      put(
        rod(x, y, z, [c, -2.98, 1.28], [c + 0.3, -2.86, 0.55], 0.03) +
          (fract(z / 0.13) < 0.35 ? 0.02 : 0),
        stuff.iron,
        0,
        0,
        0.3,
      )
    }
  }
  // 裾の広がった外壁
  const o = Math.max(ax - 5, ay - 3.3)
  if (o > -0.1 && z < 2.2 && !(y > 3 && Math.abs(x + 3.3) < 0.75))
    lay(
      Math.max(o - 0.3 + Math.max(0, z) * 0.18, z - 1.65, -o),
      ax - 5 > ay - 3.3 ? y : x,
      z + 1.08,
      15,
      0.43,
      0.8,
    )
  // 窓の鉄格子
  for (const [u, f, w] of [
    [-0.6, -1, 1.95],
    [1.5, -1, 1.95],
    [3.7, -1, 1.95],
    [1.6, 1, 1.8],
  ] as const)
    if (Math.abs(x - u) < 1 && Math.abs(y - f * 3.4) < 0.8) {
      const p = (fract((x - u) / 0.2 + 0.5) - 0.5) * 0.2
      put(
        Math.max(
          Math.hypot(p, y - f * 3.4) - 0.028,
          Math.abs(x - u) - 0.4,
          Math.abs(z - w - 0.28) - 0.42,
        ),
        stuff.iron,
        0,
        0,
        0.5,
      )
      put(box(x - u, y - f * 3.4, z - w - 0.28, 0.42, 0.028, 0.03), stuff.iron, 0, 0, 0.5)
    }
  // 入口の迫石と、首枷を掛けた腕木
  const px = x + 3.3
  if (Math.abs(px) < 1.8 && y > 2.4 && z < 4) {
    const r = round(px, z, 0.6, 1.62)
    voussoir(Math.max(Math.abs(r - 0.16) - 0.17, Math.abs(y - 3.34) - 0.15, -z), px, z, 1.62, 8)
  }
  // 妻に載せた小さな鐘の枠
  const bx = x + 4.1
  if (Math.abs(bx) < 1.4 && ay < 1.6 && z > 4.4) {
    for (const e of [-0.42, 0.42])
      lay(Math.max(Math.abs(bx) - 0.16, Math.abs(y - e) - 0.13, z - 6.5), y, z, 46, 0.24, 0.3)
    trim(Math.max(Math.abs(bx) - 0.24, (z - 6.75) * 0.8 + ay * 0.6, 6.45 - z), y, 0.2)
    bell(bx, y, z - 5.75, 0.23, tone.rust)
  }
}

// 鐘の鋳造場。高い作業場に炉と鋳型の穴を置き、左の家に職人が暮らす。
const forge: House = {
  long: 4.2,
  deep: 3.7,
  floors: 1,
  tall: 4.4,
  pitch: 0.74,
  sag: 0.2,
  seed: 53.3,
  roof: 'shingle',
  plan: ['鋳造場'],
  openings: [
    { side: 0, u: 0.7, z: 0.08, w: 2.4, h: 2.62, fit: 'open' },
    { side: 1, u: 0.9, z: 0.08, w: 1.1, h: 2.08, fit: 'passage' },
    window(3, 1.6, 1.7, 1, 1.4, 'dim'),
    window(0, -2.7, 1.7, 1, 1.4, 'lit'),
    window(2, 2.7, 1.7, 1, 1.4, 'dim'),
    entry(3, -1.6, 1),
  ],
  growth: { ivy: 0.08, moss: 0.4, seed: 45 },
}
const bertha: House = {
  long: 3.4,
  deep: 2.25,
  floors: 2,
  tall: 2.65,
  pitch: 1.04,
  sag: 0.2,
  seed: 8.8,
  plan: [
    { cut: 'x', at: 0.75, door: 0.9, a: '奥の部屋', b: '戸口の間' },
    { cut: 'x', at: 0.75, door: 0.9, a: '寝室', b: '図面の部屋' },
  ],
  flights: [{ floor: 0, x: 0.2, y: 1.5, turn: 2, run: 2.7 }],
  openings: [
    entry(3, 0.8, 1),
    window(3, -0.9, 1, 0.9, 1),
    { side: 2, u: 1.55, z: 0.08, w: 1.1, h: 2.08, fit: 'passage' },
    window(3, 0, 3.6, 1, 1.1, 'lit'),
    window(0, -1.4, 3.6, 0.85, 1),
    window(0, 1.8, 3.6, 0.85, 1, 'dim'),
    window(1, 0, 3.6, 0.85, 1),
    window(1, -1, 1, 0.8, 0.9, 'dim'),
  ],
}
const furnace: Shape = (x, y, z) => {
  // 土間を土で覆う。
  if (z < 0.6 && Math.abs(x) < 4.3 && Math.abs(y) < 3.8)
    put(Math.max(Math.abs(x) - 3.95, Math.abs(y) - 3.45, Math.abs(z - 0.03) - 0.075), stuff.earth)
  // 奥の炉。丸い胴から、屋根を抜ける煙突へ絞る。
  const u = x + 1.5,
    v = y + 2.35
  if (Math.abs(u) < 2.4 && Math.abs(v) < 2.4) {
    const l = Math.hypot(u, v * 1.15),
      r = z < 1.5 ? 1.25 : Math.max(0.52, 1.25 - (z - 1.5) * 0.62)
    const mouth = Math.max(round(u, z, 0.42, 0.75), -v + 0.2, 0.25 - z)
    const d = Math.max(
      Math.min(l - r, Math.max(Math.abs(u) - 0.52, Math.abs(v + 0.25) - 0.52)),
      z - 8.6,
      -mouth,
    )
    lay(d * 0.85, Math.atan2(v, u) * 1.1, z + 0.3, 48, 0.2, 0.34)
    trim(
      Math.max(
        box(u, v + 0.25, z - 8.6, 0.62, 0.62, 0.1),
        -box(u, v + 0.25, z - 8.7, 0.3, 0.3, 0.4),
      ),
      u,
      0.2,
    )
    put(Math.max(l - r + 0.25, mouth, z - 0.5 - 0.2 * cloud(x * 5, y * 5, 2)), stuff.fire)
    for (const q of [0.7, 1.45])
      put(
        Math.max(Math.abs(l - r) - 0.05, Math.abs(z - q) - 0.05, -mouth + 0.05),
        stuff.iron,
        0,
        0,
        0.3,
      )
    // 湯の流れる樋
    const g = rod(x, y, z, [-0.6, -1.5, 0.75], [1.1, -0.6, 0.45], 0.16)
    put(Math.max(g, z - 0.62 + (x + 0.6) * 0.17), stuff.stone, x, y, 0.4)
    put(rod(x, y, z, [-0.6, -1.5, 0.82], [1.1, -0.6, 0.52], 0.055), stuff.vein)
  }
  // 鋳型の穴と、割りかけの型から覗く鐘
  const p = x - 1.9,
    q = y + 0.55,
    l = Math.hypot(p, q)
  if (l < 2.2 && z < 3) {
    lay(Math.max(Math.abs(l - 1.22) - 0.13, z - 0.4), Math.atan2(q, p) * 1.2, z + 1, 49, 0.2, 0.36)
    put(Math.max(l - 1.1, Math.abs(z - 0.1) - 0.04), stuff.dark)
    bell(p, q, z - 0.18, 0.86)
    const shell = Math.max(
      Math.abs(l - 0.98) - 0.09,
      Math.abs(z - 0.75) - 0.65 + 0.3 * cloud(p * 2, q * 2, 1),
      p * 0.7 + q > 0.1 ? 1 : -1,
    )
    put(shell, stuff.rubble, 0, 0, 0.9)
  }
  // 鐘を吊り上げる太い枠
  if (z < 4.4) {
    for (const e of [0.5, 3.4]) {
      beam(x, y, z, [e, -0.55, 0], [e, -0.55, 3.55], 0.12, e)
      beam(x, y, z, [e, 0.5, 0], [e, -0.55, 1.9], 0.07, e)
    }
    beam(x, y, z, [0.2, -0.55, 3.55], [3.7, -0.55, 3.55], 0.14, 5)
    put(
      rod(x, y, z, [1.9, -0.55, 2.1], [1.9, -0.55, 3.5], 0.04) +
        (fract(z / 0.16) < 0.4 ? 0.025 : 0),
      stuff.iron,
      0,
      0,
      0.6,
    )
  }
}
// 棟の上の煙抜き。細い板の隙間から炉の明かりが漏れる。
const vent: Shape = (x, y, z) => {
  const u = x - 1.6
  if (z < 6.4 || Math.abs(u) > 2.4 || Math.abs(y) > 2) return
  const b = box(u, y, z - 7.9, 1.25, 0.55, 0.6)
  boards(Math.max(b, fract(z / 0.24) < 0.4 ? 0.06 - Math.abs(y) + 0.42 : -1), u, z, 5, 0.24)
  put(b + 0.13, stuff.pane, u, z, 1)
  for (const e of [-1.2, 0, 1.2])
    beam(
      x,
      y,
      z,
      [1.6 + e, Math.sign(y || 1) * 0.55, 7.2],
      [1.6 + e, Math.sign(y || 1) * 0.55, 8.5],
      0.06,
      e,
    )
  const roof = (z - 9) * 0.86 + Math.abs(y) * 0.52
  tiles(
    roof,
    Math.abs(y) * 1.15,
    x,
    Math.max(Math.abs(u) - 1.5, Math.abs(y) - 0.85),
    24,
    0.75,
    true,
  )
  put(Math.max(roof + 0.13, b), stuff.dark)
}
const floorStone = (p: Part): Part => ({
  ...p,
  floors: p.floors!.map((f) => (f.z < 0.2 ? { ...f, stuff: 'stone' as const } : f)),
})

const barsOff = (h: House, more: number) => roofLine(h).crest + more
export const halls: Parts = {
  tavern: clear(
    shift(
      fuse(
        dwell(inn, { add: over(porch, sign(2.05, 3.3, 2.5, tone.hay, 'mug')) }),
        shift(dwell(kitchen), 6.61, 1, 0),
        {
          hi: [9.2, 5.3, barsOff(inn, 1.4)],
          growth: { ivy: 0.13, moss: 0.42, seed: 41 },
          glows: [
            shine(-2.2, 3.7, 1.6),
            shine(0.7, 4.2, 4.3),
            { x: 0.4, y: 4.6, z: 2.05, kind: 'fire', power: 0.9, reach: 6, flame: 0 },
          ],
          solids: [
            { x: -0.72, y: 4.75, w: 0.3, d: 0.3, z0: 0, z1: 2.4, look: false, stuff: 'wood' },
            { x: 1.52, y: 4.75, w: 0.3, d: 0.3, z0: 0, z1: 2.4, look: false, stuff: 'wood' },
          ],
        },
      ),
      -2,
      0,
      0,
    ),
  ),
  guildhall: clear(
    dwell(guild, {
      add: over(hallFront, steps(guild, 32)),
      hi: [6.6, 4.9, 14.3],
      lo: [-6.6, -4.3, -0.6],
      glows: [shine(-2.3, 4.1, 5)],
      floors: [{ x: -1, y: 4, w: 4, d: 0.7, z: 0.2, stuff: 'stone' }],
      solids: [-5.75, -3.4, 2.95, 5.75].map((x) => ({ x, y: 3.9, w: 0.5, d: 0.7, z0: 0, z1: 6 })),
    }),
  ),
  warehouse: clear(
    dwell(store, {
      add: over(
        loading,
        rack(-0.8, 4.4, 2.6, 0.08, 3),
        rack(1.6, 5, -2.55, 3.04, 7),
        rack(-4.8, -3.4, 2.6, 3.04, 9),
        lucarne(-2.9, 0.95, 2.9, 6.5, 0.9, 1.6, 15, true),
      ),
      hi: [6, 4.8, barsOff(store, 0.5)],
      solids: [
        { x: 1.8, y: 2.6, w: 5.2, d: 0.8, z0: 0, z1: 2.2, stuff: 'wood' },
        { x: 3.3, y: -2.55, w: 3.4, d: 0.8, z0: 3, z1: 5.1, stuff: 'wood' },
        { x: -4.1, y: 2.6, w: 1.4, d: 0.8, z0: 3, z1: 5.1, stuff: 'wood' },
        ...[-5.1, -0.1, 4.95].map((x) => ({ x, y: 3.55, w: 0.6, d: 0.6, z0: 0, z1: 2.5 })),
      ],
    }),
  ),
  jail: clear(
    dwell(gaol, {
      add: wards,
      lo: [-5.6, -3.9, -0.6],
      hi: [5.6, 4, 7],
    }),
  ),
  foundry: floorStone(
    clear(
      shift(
        fuse(shift(dwell(bertha), -6.21, 0.5, 1), dwell(forge, { add: over(furnace, vent) }), {
          growth: { ivy: 0.1, moss: 0.42, seed: 45 },
          hi: [4.8, 4.5, 9.6],
          glows: [
            { x: -1.5, y: -1, z: 0.7, kind: 'fire', power: 1.6, reach: 7, flame: 0 },
            shine(-6.2, 4.3, 4.2),
            shine(-2.7, 4, 2.5),
          ],
          solids: [
            { x: -1.5, y: -2.3, w: 2.4, d: 2.1, z0: 0, z1: 3 },
            { x: 1.9, y: -0.55, w: 2.3, d: 2.3, z0: 0, z1: 1.7, look: false },
            { x: 3.4, y: -0.55, w: 0.3, d: 0.3, z0: 0, z1: 3.5, look: false, stuff: 'wood' },
          ],
        }),
        2.1,
        0,
        0,
      ),
    ),
  ),
}
