import { chance, clamp, cloud, fract } from '../grain.ts'
import type { House } from '../house.ts'
import type { Part, Parts } from '../part.ts'
import { box, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import {
  awning,
  beam,
  boards,
  dwell,
  entry,
  fuse,
  lay,
  prop,
  rail,
  roofLine,
  round,
  shift,
  shine,
  sign,
  stack,
  steps,
  tiles,
  trim,
  turret,
  voussoir,
  window,
  type Shape,
} from './city.ts'
import { debris } from './cityrubble.ts'

// 屋根から立ち上がる大きな切妻の窓。wide は半分の幅、low は壁の下端、back は奥行き。
export const lucarne =
  (
    cx: number,
    wide: number,
    face: number,
    low: number,
    high: number,
    back: number,
    salt: number,
    wood = false,
  ): Shape =>
  (x, y, z) => {
    const u = x - cx,
      a = Math.abs(u),
      v = y - face,
      crest = low + high + wide * 1.05
    if (a > wide + 1.2 || v > 1.2 || v < -back - 1 || z < low - 0.9 || z > crest + 1) return
    const roof = a * 0.724 + (z - crest) * 0.69,
      body = Math.max(a - wide, v, -v - back, low - z, roof + 0.05)
    put(
      Math.max(body, -Math.max(a - 0.3, Math.abs(z - low - 0.75) - 0.42, -v - 0.12)),
      stuff.plaster,
      u,
      z,
      salt,
    )
    if (body < 0.4) {
      const post = Math.min(
        Math.abs(a - wide + 0.08) - 0.09,
        Math.abs(a - 0.37) - 0.07,
        Math.abs(z - low - 0.12) - 0.13,
        Math.abs(z - low - high) - 0.08,
        Math.abs(a * 0.8 - (z - low - 0.1) * 0.6 - 0.2) - 0.05,
      )
      put(
        Math.max(body - 0.06, post, -Math.max(a - 0.3, Math.abs(z - low - 0.75) - 0.42), -v - 0.25),
        stuff.timber,
        z,
        u,
        salt,
      )
      put(
        Math.max(a - 0.32, Math.abs(z - low - 0.75) - 0.44, Math.abs(v + 0.1) - 0.04),
        stuff.glass,
        u,
        z - low,
        salt,
      )
    }
    tiles(
      roof,
      a * 0.69 - (z - crest) * 0.724,
      v + 40,
      Math.max(v - 0.28, -v - back, a - wide - 0.26),
      salt + 2,
      0.7,
      wood,
    )
    put(
      Math.max(Math.abs(roof) - 0.1, Math.abs(v - 0.2) - 0.07, a - wide - 0.28),
      stuff.timber,
      a,
      z,
      5,
    )
  }
// 壁に打ち付けた当て板。斜めの板を数枚重ねる。
const patch =
  (cu: number, cz: number, y: number, w: number, h: number, salt: number): Shape =>
  (x, py, z) => {
    const u = x - cu,
      v = z - cz
    if (Math.abs(u) > w + 0.8 || Math.abs(v) > h + 0.8 || Math.abs(py - y) > 0.9) return
    const t = v + u * (0.1 + 0.1 * salt),
      n = Math.floor(t / 0.27)
    const trimmed = w * (0.72 + 0.4 * chance(n, salt, 2))
    put(
      Math.max(
        Math.abs(u) - trimmed,
        Math.abs(v) - h,
        Math.abs(fract(t / 0.27) - 0.5) * 0.27 - 0.115,
        Math.abs(py - y) - 0.05,
      ),
      stuff.plank,
      u,
      t,
      chance(n, salt, 3),
    )
  }
const over =
  (...list: readonly Shape[]): Shape =>
  (x, y, z) => {
    for (const f of list) f(x, y, z)
  }

// A 間口の狭い家。妻を通りへ向け、梁に荷を上げる滑車を下げる。
const a: House = {
  long: 4,
  deep: 2.15,
  floors: 3,
  tall: 2.65,
  pitch: 1.08,
  sag: 0.25,
  lean: 0.012,
  seed: 3.1,
  chimney: true,
  plan: [
    { cut: 'x', at: 0.5, door: 0.9, a: '台所', b: '店' },
    { cut: 'x', at: 0.5, door: 0.9, a: '物置', b: '居間' },
    { cut: 'x', at: 0.5, door: 0.9, a: '徒弟の寝室', b: '寝室' },
  ],
  flights: [
    { floor: 0, x: -0.15, y: -1.42, turn: 2, run: 2.75 },
    { floor: 1, x: -0.15, y: -1.42, turn: 2, run: 2.75 },
  ],
  openings: [
    entry(3, 0.95),
    window(3, -0.75, 1, 1.1, 1),
    window(3, 0.05, 6.35, 0.85, 1.1),
    entry(1, 1.1, 1, 2.05),
    window(0, 2.2, 3.6, 0.8, 1),
    window(2, 2.4, 6.3, 0.8, 1, 'dim'),
    window(1, 0.6, 3.6, 0.8, 1, 'boarded'),
  ],
  growth: { ivy: 0.1, moss: 0.45, seed: 21 },
}
const front: Shape = (x, y, z) => {
  const v = x - a.long
  if (v < -0.9) return
  // 2階の出窓
  const o = box(v - 0.2, y + 0.1, z - 4.05, 0.42, 1.02, 0.95)
  if (o < 0.9) {
    const pane = Math.max(
      Math.abs(fract((y + 0.1) / 0.62 + 0.5) - 0.5) * 0.62 - 0.24,
      Math.abs(z - 4.2) - 0.45,
    )
    put(o, stuff.timber, z, y, 4)
    put(Math.max(pane, Math.abs(v - 0.62) - 0.04, Math.abs(y + 0.1) - 0.9), stuff.pane, y, z, 3)
    trim(
      Math.max(box(v - 0.15, y + 0.1, z - 2.95, 0.4 - (3.1 - z) * 0.7, 0.9 - (3.1 - z) * 0.5, 0.2)),
      y,
      z,
      0.2,
    )
    const h = (z - 5.12) * 0.78 + (v - 0.35) * 0.62
    tiles(h, v, y, Math.max(v - 0.85, -v, Math.abs(y + 0.1) - 1.15), 11, 0.8)
  }
  // 滑車の梁と、垂れた縄
  beam(x, y, z, [a.long - 0.4, 0.1, 9.35], [a.long + 1.15, 0.1, 9.45], 0.1, 2)
  beam(x, y, z, [a.long, 0.1, 8.75], [a.long + 0.75, 0.1, 9.36], 0.06, 3)
  put(Math.max(Math.hypot(v - 1, z - 9.2) - 0.16, Math.abs(y - 0.1) - 0.06), stuff.iron, 0, 0, 0.3)
  put(Math.max(Math.hypot(v - 1.13, y - 0.1) - 0.024, Math.abs(z - 7.9) - 1.3), stuff.rope, z)
  // 戸口の庇
  const h = (z - 2.62) * 0.83 + (v - 0.3) * 0.56
  tiles(h, v, y, Math.max(v - 0.85, -v, Math.abs(y - 0.95) - 0.95), 12, 0.72)
  for (const e of [0.18, 1.72]) beam(x, y, z, [a.long, e, 1.95], [a.long + 0.7, e, 2.35], 0.055, e)
}

// B 角の家。通りの角に円い張り出し塔を付ける。
const b: House = {
  long: 3.7,
  deep: 2.9,
  floors: 3,
  tall: 2.7,
  jetty: 0.35,
  pitch: 0.92,
  sag: 0.2,
  seed: 5.7,
  chimney: true,
  plan: [
    { cut: 'y', at: -0.6, door: -2.3, a: '台所', b: '土間' },
    { cut: 'x', at: -0.7, door: 1, a: '寝室', b: '居間' },
    { cut: 'x', at: 0, door: 1.2, a: '下宿人の部屋', b: '物置' },
  ],
  flights: [
    { floor: 0, x: -0.1, y: -2.18, turn: 0, run: 2.8 },
    { floor: 1, x: -0.1, y: -2.18, turn: 0, run: 2.8 },
  ],
  hearth: { side: 1, u: -1.7 },
  openings: [
    entry(0, -0.6),
    window(0, 1.5, 1, 1.1, 1),
    window(0, -2.6, 1, 0.9, 1, 'dim'),
    entry(3, 0.5, 1),
    window(0, -2.4, 3.6),
    window(0, 0.6, 3.6),
    window(0, -1.2, 6.3, 0.85, 1, 'boarded'),
    window(0, 1.2, 6.3, 0.85, 1),
    window(3, -0.4, 3.6),
    window(1, 0.9, 3.6),
    window(2, -2, 3.6, 0.8, 1, 'dim'),
    window(1, 0, 6.3, 0.8, 1, 'lit'),
  ],
  growth: { ivy: 0.13, moss: 0.4, seed: 22 },
}

// C 店のある家。通りに台を出し、屋根裏に大小の窓を並べる。
const c: House = {
  long: 4.7,
  deep: 2.7,
  floors: 2,
  tall: 2.75,
  jetty: 0.55,
  pitch: 1.02,
  sag: 0.3,
  seed: 7.4,
  attic: '屋根裏',
  chimney: true,
  hearth: { side: 3, u: 1.2 },
  plan: [
    { cut: 'x', at: 0.9, door: -1.2, a: '店', b: '作業場' },
    { cut: 'x', at: -0.9, door: 1.7, a: '寝室', b: '居間' },
  ],
  flights: [
    { floor: 0, x: 3.95, y: -2.0, turn: 2, run: 2.85 },
    { floor: 1, x: -0.35, y: -2.0, turn: 1, run: 2.85 },
  ],
  openings: [
    entry(0, -0.2),
    window(0, -3.4, 0.95, 1.05, 1.1),
    window(0, -2.1, 0.95, 1.05, 1.1),
    window(0, 2.7, 1, 1, 1, 'dim'),
    entry(2, 0, 1),
    window(0, -3.2, 3.65),
    window(0, -1.4, 3.65, 0.9, 1.1, 'lit'),
    window(0, 1.2, 3.65),
    window(0, 3.2, 3.65, 0.9, 1.1, 'boarded'),
    window(1, 0.3, 3.65),
    window(2, 1.8, 3.65, 0.9, 1, 'dim'),
  ],
  growth: { ivy: 0.08, moss: 0.42, seed: 23 },
}
const counter: Shape = (x, y, z) => {
  put(box(x + 2.75, y - 2.92, z - 0.92, 1.35, 0.3, 0.05), stuff.plank, x, y, 0.7)
  for (const e of [-3.9, -2.75, -1.6]) beam(x, y, z, [e, 2.7, 0.35], [e, 3.1, 0.88], 0.05, e)
}

// D 下をくぐり抜ける家。通りの上に部屋が渡る。
const d: House = {
  long: 4.6,
  deep: 2.5,
  floors: 3,
  tall: 2.75,
  jetty: 0.28,
  pitch: 0.9,
  sag: 0.28,
  seed: 9.2,
  dormer: 2.4,
  plan: [
    { cut: 'x', at: -1.6, door: 0.4, a: '通り抜け', b: '帳場' },
    { cut: 'x', at: 0, door: 1.1, a: '居間', b: '台所' },
    { cut: 'x', at: -0.4, door: 1.1, a: '寝室', b: '書き物部屋' },
  ],
  flights: [
    { floor: 0, x: 3.6, y: -1.78, turn: 2, run: 2.85 },
    { floor: 1, x: 3.6, y: -1.78, turn: 2, run: 2.85 },
  ],
  openings: [
    { side: 0, u: -3, z: 0.08, w: 2.3, h: 2.45, fit: 'passage' },
    { side: 2, u: -3, z: 0.08, w: 2.3, h: 2.45, fit: 'passage' },
    entry(0, 1.9),
    window(0, 0, 1, 0.9, 0.95),
    window(0, 3.5, 1, 0.9, 0.95, 'boarded'),
    window(0, -3.3, 3.6),
    window(0, -2, 3.6, 0.9, 1.1, 'lit'),
    window(0, 1.6, 3.6),
    window(0, -3, 6.35, 0.85, 1),
    window(0, 0.6, 6.35, 0.85, 1, 'dim'),
    window(0, 3, 6.35, 0.85, 1),
    window(2, -2.6, 3.6),
    window(3, 0.6, 3.6, 0.8, 1, 'dim'),
    window(1, 0, 6.35, 0.8, 1),
  ],
  growth: { ivy: 0.14, moss: 0.4, seed: 24 },
}
const arch: Shape = (x, y, z) => {
  const u = x + 3
  if (Math.abs(u) > 2.4 || z > 3.6) return
  for (const f of [2.5, -2.5]) {
    const v = (y - f) * Math.sign(f)
    if (Math.abs(v) > 1) continue
    const o = round(u, z, 1.12, 1.4)
    trim(Math.max(Math.abs(u) - 1.2, z - 2.62, -o, Math.abs(v + 0.12) - 0.12), u, z)
    voussoir(
      Math.max(Math.abs(o - 0.15) - 0.15, Math.abs(v + 0.05) - 0.13, -z),
      u,
      z,
      1.4,
      f > 0 ? 1 : 7,
    )
  }
  // 天井を支える太い梁
  for (const v of [-1.2, 0, 1.2]) beam(x, y, z, [-4.4, v, 2.5], [-1.6, v, 2.5], 0.11, v)
}

// E 崩れた家。手前の角が落ち、2階の部屋が通りから見える。
const e: House = {
  long: 4.2,
  deep: 3,
  floors: 2,
  tall: 2.8,
  jetty: 0.5,
  pitch: 0.96,
  sag: 0.5,
  lean: -0.02,
  seed: 11.6,
  chimney: true,
  hearth: { side: 1, u: 0.9 },
  ruin: [
    [3.6, 3, 4.9, 2.6],
    [2.2, 2.6, 7.4, 2],
  ],
  plan: [
    { cut: 'x', at: 0.3, door: 0.4, a: '台所', b: '土間' },
    { cut: 'y', at: -0.9, door: 2.2, a: '廊下', b: '寝室' },
  ],
  flights: [{ floor: 0, x: -0.2, y: -2.25, turn: 2, run: 2.9 }],
  openings: [
    entry(0, 0.95),
    window(0, -2.3, 1, 1, 1, 'boarded'),
    window(0, -2.6, 3.7),
    window(0, -0.7, 3.7, 0.9, 1.1),
    window(1, -1.2, 3.7, 0.8, 1),
    entry(2, 2.4, 1),
    window(2, -1, 3.7, 0.9, 1, 'dim'),
  ],
  growth: { ivy: 0.24, moss: 0.55, seed: 25 },
}
// F 平らな石の屋上を持つ家。両隣の屋根へ板を渡せるよう、胸壁の2か所を空ける。
const f: House = {
  long: 4.6,
  deep: 3.1,
  floors: 2,
  tall: 2.8,
  pitch: 0.7,
  roof: 'none',
  attic: '屋上',
  seed: 13.3,
  upper: 'stone',
  plan: [
    { cut: 'x', at: -0.6, door: 1.2, a: '厨房', b: '客間' },
    { cut: 'x', at: 0.6, door: 1.2, a: '寝室', b: '織物の部屋' },
  ],
  flights: [
    { floor: 0, x: -0.95, y: -2.4, turn: 2, run: 2.75 },
    { floor: 1, x: -0.95, y: -2.4, turn: 2, run: 2.75 },
  ],
  hearth: { side: 3, u: -0.8 },
  openings: [
    entry(0, 0.8, 1.15),
    window(0, -2.4, 1, 1, 1.1),
    window(0, 3, 1, 1, 1.1, 'dim'),
    window(0, -2.6, 3.7, 0.9, 1.2),
    window(0, 0, 3.7, 0.9, 1.2, 'lit'),
    window(0, 2.6, 3.7, 0.9, 1.2),
    window(1, 1, 3.7, 0.8, 1),
    window(3, 1.4, 3.7, 0.8, 1),
    entry(2, 1.4, 1),
  ],
  growth: { ivy: 0.2, moss: 0.5, grass: 0.12, seed: 26 },
}
const deckF = 5.64
const terrace: Shape = (x, y, z) => {
  if (z < 4.6) return
  const o = Math.max(Math.abs(x) - 4.6, Math.abs(y) - 3.1),
    across = Math.abs(x) - 4.6 > Math.abs(y) - 3.1,
    u = across ? y : x
  const gap = across && Math.abs(y - (x > 0 ? 0.6 : 1.4)) < 0.75 ? 0.9 : 0
  const worn = cloud(x * 0.8, y * 0.8, 4) > 0.62 ? 0.35 : 0
  const up = 6.5 - Math.max(gap, worn)
  lay(Math.max(o - 0.06, -o - 0.24, z - up, 5.3 - z), u, z, 41)
  if (!gap && !worn) trim(Math.max(o - 0.12, -o - 0.3, Math.abs(z - 6.53) - 0.07), u, 0.2)
  trim(Math.max(Math.abs(o - 0.05) - 0.09, Math.abs(z - 5.45) - 0.09), u, 0.2)
  // 手前の角に載せた小塔
  const tx = x - 4.45,
    ty = y - 2.95,
    l = Math.hypot(tx, ty)
  if (l < 1.8 && z > 3.6) {
    const a = Math.atan2(ty, tx)
    lay(Math.max(l - 0.72 + Math.max(0, 5 - z) * 0.7, z - 7.1, 4.1 - z), a * 0.7, z, 47, 0.3, 0.42)
    for (const q of [5, 7.1]) trim(Math.max(l - 0.82, Math.abs(z - q) - 0.09), a * 2, 0.2)
    tiles((l - 0.98) * 0.86 + (z - 7.2) * 0.5, (8.9 - z) * 1.15, a * 0.7, 7.05 - z, 17, 0.75)
    put(Math.max((l - 0.98) * 0.86 + (z - 7.2) * 0.5 + 0.13, 7.05 - z), stuff.dark)
  }
  // 階段を覆う小屋
  const hx = x + 2.55,
    hy = y + 1.95
  if (Math.abs(hx) > 2.9 || Math.abs(hy) > 2.4) return
  const k = box(hx, hy, z - 6.55, 1.95, 1.1, 1.15),
    roof = (z - 7.75) * 0.93 + (hy + 0.2) * 0.36
  const way = Math.max(Math.abs(x + 3.85) - 0.5, z - 7.72, hy < 0.6 ? 1 : -1)
  boards(Math.max(k, -(k + 0.12), roof, -way), z, Math.abs(hx) > 1.85 ? y : x, 3)
  tiles(roof, 1.4 - hy, x, Math.max(Math.abs(hx) - 2.15, Math.abs(hy) - 1.4), 14, 0.7)
  put(Math.max(roof + 0.13, k + 0.13, -(roof + 0.3)), stuff.dark)
}

// G 棟を直角につないだ家。背の高い母屋と、手前の工房。
const g: House = {
  long: 3.4,
  deep: 2.6,
  floors: 3,
  tall: 2.65,
  pitch: 1.02,
  sag: 0.25,
  seed: 15.8,
  chimney: true,
  plan: [
    { cut: 'x', at: 1.05, door: 1.2, a: '台所', b: '戸口の間' },
    '居間',
    { cut: 'x', at: -0.95, door: 1.2, a: '子どもの部屋', b: '寝室' },
  ],
  flights: [
    { floor: 0, x: 0.3, y: -1.88, turn: 2, run: 2.75 },
    { floor: 1, x: 2.5, y: -1.88, turn: 2, run: 2.75 },
  ],
  openings: [
    entry(0, 2.2),
    { side: 0, u: -1.2, z: 0.08, w: 1.1, h: 2.05, fit: 'passage' },
    { side: 0, u: -1.2, z: 2.72, w: 1.1, h: 2, fit: 'passage' },
    window(0, 2, 3.55),
    window(0, 1.9, 6.25, 0.85, 1),
    window(0, -1.2, 6.6, 0.85, 0.9, 'dim'),
    window(3, 0, 3.55),
    window(1, 0.4, 6.25, 0.8, 1),
    window(2, -2, 1, 0.8, 0.9, 'dim'),
    window(2, 1.6, 6.25, 0.8, 1, 'boarded'),
  ],
  growth: { ivy: 0.17, moss: 0.45, seed: 27 },
}
const gWing: House = {
  long: 2.5,
  deep: 2.05,
  floors: 2,
  tall: 2.65,
  pitch: 1.0,
  sag: 0.15,
  seed: 2.6,
  plan: ['工房', '職人の寝床'],
  openings: [
    { side: 1, u: 0, z: 0.08, w: 1.1, h: 2.05, fit: 'passage' },
    { side: 1, u: 0, z: 2.72, w: 1.1, h: 2, fit: 'passage' },
    entry(3, -0.75, 1.1),
    window(3, 0.9, 1, 0.9, 1),
    window(3, 0, 3.6, 1, 1.1, 'lit'),
    window(2, 0.8, 1, 1.1, 1),
    window(2, 0.4, 3.55),
    window(0, -0.2, 3.55, 0.8, 1, 'dim'),
  ],
}

// H 石の高い家。段の付いた妻壁と、外へ張り出した厠。
const h: House = {
  long: 3.1,
  deep: 2.8,
  floors: 3,
  tall: 2.75,
  pitch: 0.98,
  seed: 17.1,
  upper: 'stone',
  hearth: { side: 3, u: 0.6 },
  plan: [
    '広い土間',
    { cut: 'y', at: -0.6, door: 1.2, a: '階段の間', b: '書斎' },
    { cut: 'y', at: -0.6, door: 1.2, a: '衣装部屋', b: '主人の寝室' },
  ],
  flights: [
    { floor: 0, x: 1.3, y: -2.08, turn: 2, run: 2.85 },
    { floor: 1, x: 1.3, y: -2.08, turn: 2, run: 2.85 },
  ],
  openings: [
    entry(0, -1.2, 1.05),
    window(0, 1.3, 1.1, 0.7, 1),
    window(0, -1.2, 3.75, 0.75, 1.2, 'lit'),
    window(0, 1.2, 3.75, 0.75, 1.2),
    window(0, 0, 6.5, 0.75, 1.2),
    window(1, 1, 3.75, 0.7, 1.1),
    window(1, 0.6, 6.5, 0.7, 1.1, 'dim'),
    window(2, 1.8, 3.9, 0.6, 0.9, 'dim'),
    window(2, -1.9, 6.5, 0.6, 0.9),
  ],
  growth: { ivy: 0.22, moss: 0.5, seed: 28 },
}
const hold: Shape = (x, y, z) => {
  // 窓の上の迫石
  for (const [u, base, w] of [
    [-1.2, 2.16, 0.62],
    [1.3, 2.1, 0.45],
    [-1.2, 4.95, 0.47],
    [1.2, 4.95, 0.47],
    [0, 7.7, 0.47],
  ] as const)
    if (Math.abs(x - u) < 1.4 && Math.abs(z - base) < 1.2 && Math.abs(y - 2.8) < 1) {
      const o = round(x - u, z, w, base - 0.12)
      voussoir(
        Math.max(Math.abs(o - 0.1) - 0.11, base - 0.02 - z, Math.abs(y - 2.8) - 0.07),
        x - u,
        z,
        base - 0.5,
        u,
      )
      trim(box(x - u, y - 2.82, z - base + (base < 3 ? 1.12 : 1.3), w, 0.11, 0.06), x, 0.2)
    }
  // 階を分ける石の帯
  const o = Math.max(Math.abs(x) - 3.1, Math.abs(y) - 2.8)
  for (const q of [2.75, 5.5])
    if (Math.abs(z - q) < 0.5)
      trim(Math.max(o - 0.07, -o - 0.1, Math.abs(z - q) - 0.07), x + y, 0.2)
  // 厠
  const p = x + 3.5,
    q = y - 0.6
  if (Math.abs(p) < 1.3 && Math.abs(q) < 1.6 && z > 4.6 && z < 8.6) {
    boards(box(p, q, z - 6.7, 0.42, 0.62, 0.95), z, p + q, 6, 0.22)
    for (const t of [0.05, 1.15]) beam(x, y, z, [-3.1, t, 5.1], [-3.8, t, 5.8], 0.07, t)
    put(
      Math.max(box(p, q, z - 5.78, 0.5, 0.7, 0.08), -box(p, q, z - 5.8, 0.15, 0.2, 0.3)),
      stuff.timber,
      q,
      p,
      1,
    )
    tiles(
      (z - 7.85) * 0.8 - (p - 0.2) * 0.6,
      -p,
      y,
      Math.max(Math.abs(p) - 0.62, Math.abs(q) - 0.78),
      16,
      0.7,
    )
  }
}

// I 外廊下のある二世帯の家。正面の屋根に大きな切妻を二つ並べる。
const i: House = {
  long: 5.3,
  deep: 2.45,
  floors: 2,
  tall: 2.7,
  pitch: 0.94,
  sag: 0.22,
  seed: 19.4,
  chimney: true,
  plan: [
    {
      cut: 'x',
      at: -0.5,
      a: { cut: 'y', at: -0.4, door: -4, a: '物置', b: '桶職人の土間' },
      b: { cut: 'x', at: 2.6, door: 0.6, a: '洗い場', b: '寝室' },
    },
    {
      cut: 'x',
      at: -1.2,
      door: 0,
      a: '針子の部屋',
      b: { cut: 'x', at: 2, door: -0.6, a: '台所', b: '寝床' },
    },
  ],
  openings: [
    entry(0, -2.6),
    window(0, -4.2, 1, 0.9, 1),
    entry(0, 1, 1),
    window(0, 3.9, 1, 0.9, 1, 'dim'),
    { side: 0, u: -3.3, z: 2.76, w: 1, h: 2.02, fit: 'open' },
    { side: 0, u: 0.8, z: 2.76, w: 1, h: 2.02, fit: 'open' },
    window(0, -1.9, 3.6, 0.85, 1, 'lit'),
    window(0, 2.2, 3.6, 0.85, 1),
    window(0, 4.1, 3.6, 0.85, 1, 'boarded'),
    window(1, 0, 3.6),
    window(3, 0, 1, 0.9, 1),
    window(2, -3, 3.6, 0.85, 1),
    window(2, 1, 3.6, 0.85, 1, 'dim'),
    window(2, 3.6, 1, 0.8, 0.9),
  ],
  growth: { ivy: 0.16, moss: 0.4, seed: 29 },
}
const walk = { x0: -5.2, x1: 2.6, y0: 2.4, y1: 3.75, z: 2.74, foot: 5.5 }
const gallery: Shape = (x, y, z) => {
  const { x0, x1, y0, y1, z: top, foot } = walk
  if (y < 1.6 || z > 6) return
  const v = y - y1 + 0.08
  boards(
    Math.max(
      Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2,
      Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2,
      Math.abs(z - top + 0.07) - 0.07,
    ),
    y,
    x,
    2,
  )
  for (const p of [-5.1, -3.6, -0.9, 2.5]) {
    beam(x, y, z, [p, y1 - 0.1, -0.5], [p, y1 - 0.1, 5.05], 0.085, p)
    beam(x, y, z, [p, y0, top - 0.2], [p, y1 + 0.1, top - 0.2], 0.08, p)
    beam(
      x,
      y,
      z,
      [p, y1 - 0.1, top - 0.75],
      [p + (p > 2 ? -0.6 : 0.6), y1 - 0.1, top - 0.2],
      0.05,
      p,
    )
    put(box(x - p, y - y1 + 0.1, z + 0.2, 0.2, 0.2, 0.36), stuff.stone, x, z, 0.5)
  }
  rail(x, v, z - top, x0 + 0.05, x1 - 0.1)
  if (x < x0 + 1) rail(y, x - x0 - 0.06, z - top, y0 + 0.2, y1 - 0.1)
  // 廊下の屋根は母屋の軒から続ける。
  beam(x, y, z, [x0 - 0.1, y1 - 0.1, 5.05], [x1 + 0.1, y1 - 0.1, 5.05], 0.09, 4)
  const roof = (z - 5.34) * 0.93 + (y - 3.2) * 0.37
  tiles(
    roof,
    y,
    x,
    Math.max(Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 - 0.3, y - y1 - 0.3, 2.5 - y),
    19,
    0.68,
  )
  // 外階段
  const t = (foot - x) / (foot - x1)
  if (t > -0.3 && t < 1.2 && v > -1.5) {
    const n = Math.floor(clamp(t, 0, 0.999) * 13),
      up = ((n + 1) / 13) * top,
      w = Math.abs(y - 3.2) - 0.52
    put(
      Math.max(w, Math.abs(z - up + 0.05) - 0.05, -t * 2.9, (t - 1) * 2.9),
      stuff.plank,
      y,
      x,
      chance(n, 3, 3),
    )
    const line = z - t * top
    for (const e2 of [2.7, 3.7])
      put(
        Math.max(Math.abs(y - e2) - 0.05, Math.abs(line - 0.02) - 0.17, -t * 2.9, (t - 1) * 2.9) *
          0.8,
        stuff.timber,
        x,
        z,
        e2,
      )
    put(
      Math.max(Math.abs(y - 3.7) - 0.045, Math.abs(line - 1) - 0.05, -t * 2.9, (t - 1) * 2.9) * 0.8,
      stuff.timber,
      x,
      z,
      1,
    )
    for (const q of [0.05, 0.5])
      beam(x, y, z, [foot - q * 2.9, 3.7, 0], [foot - q * 2.9, 3.7, q * top + 1], 0.05, q)
  }
}

// J 傾いた古い家。階ごとに大きくせり出し、突っかい棒と当て板で持たせている。
const j: House = {
  long: 3.5,
  deep: 2.2,
  floors: 3,
  tall: 2.55,
  jetty: 0.55,
  pitch: 1.02,
  sag: 0.42,
  lean: 0.03,
  seed: 23.9,
  base: 'plaster',
  roof: 'shingle',
  dormer: 0.9,
  plan: [
    { cut: 'x', at: 0.9, door: 1.2, a: '土間', b: '薪置き場' },
    { cut: 'x', at: 0.9, door: 1.3, a: '居間', b: '寝床' },
    '織り子の部屋',
  ],
  flights: [
    { floor: 0, x: 0.35, y: -1.5, turn: 2, run: 2.65 },
    { floor: 1, x: 0.35, y: -1.5, turn: 2, run: 2.65 },
  ],
  weak: [{ floor: 2, x: 2.3, y: 1.6, w: 1.4, d: 1.4 }],
  openings: [
    entry(0, -1.5),
    window(0, 0.2, 1, 0.9, 0.9),
    window(0, -2.2, 3.45, 0.85, 1),
    window(0, 0.2, 3.45, 0.85, 1, 'boarded'),
    window(0, 2.3, 3.45, 0.85, 1),
    window(0, -1.6, 6, 0.85, 1),
    window(0, 1.5, 6, 0.85, 1, 'lit'),
    window(1, 0.4, 3.45, 0.8, 1, 'dim'),
    window(3, 0.6, 6, 0.8, 1),
    entry(2, 2.2, 1),
  ],
  growth: { ivy: 0.12, moss: 0.66, seed: 30 },
}
const shored: Shape = (x, y, z) => {
  if (y > 2) {
    prop(x, y, z, [3, 4.3, 0], [2.9, 2.8, 4.6])
    prop(x, y, z, [-3.2, 4, 0], [-3.1, 2.75, 2.6])
  }
  if (x > 2.6) {
    prop(x, y, z, [5.3, 1.4, 0], [3.55, 1.4, 5.1])
    prop(x, y, z, [5, -1.2, 0], [3.55, -1.2, 2.7])
    beam(x, y, z, [4.1, 1.4, 3.35], [3.5, 1.4, 2.4], 0.07, 2)
  }
}
// 梁で支える、妻側の差し掛け小屋。
const lean2: Shape = (x, y, z) => {
  if (x > -3 || z > 4) return
  const u = x + 4.25,
    v = y + 0.5
  const b0 = box(u, v, z - 0.9, 0.85, 1.35, 1.5),
    roof = (z - 2.25) * 0.88 - (u + 0.1) * 0.47
  boards(Math.max(b0, roof), z, Math.abs(u) > 0.8 ? y : x, 7, 0.23)
  tiles(roof, 1 - u, y, Math.max(Math.abs(u) - 1.05, Math.abs(v) - 1.55), 18, 0.62, true)
  put(
    Math.max(Math.abs(v - 0.2) - 0.45, Math.abs(z - 0.95) - 0.75, Math.abs(u + 0.86) - 0.05),
    stuff.door,
    z,
    y,
    0.4,
  )
}

const only = (m: { part: Part }) => m.part
const rooftop = (p: Part): Part => ({
  ...p,
  rooms: p.rooms!.filter((r) => r.name !== '屋上' && r.name !== '通り抜け'),
})
const cap = (house: House, more = 0) => roofLine(house).crest + more

export const homes: Parts = {
  cityA: only(
    shift(
      dwell(a, {
        add: front,
        hi: [5.4, 2.8, cap(a, 1.3)],
        glows: [shine(4.9, -0.1, 4.2)],
      }),
      0,
      0,
      1,
    ),
  ),
  cityB: only(
    dwell(b, {
      add: turret(3.55, 3.05, 0.95, 3, 7.9, 3.1, 6),
      hi: [4.9, 4.4, cap(b, 1.2)],
      glows: [shine(-4.1, 0, 6.8)],
    }),
  ),
  cityC: only(
    dwell(c, {
      add: over(
        lucarne(-2.4, 1.15, 2.75, 5.75, 1.15, 2, 4),
        lucarne(2.5, 0.8, 2.6, 5.9, 0.95, 1.6, 7),
        counter,
        awning(-4.3, -1.2, 2.72, 2.72, 1.5, tone.cloth, tone.linen),
        sign(1.6, 2.7, 2.35, tone.hay, 'loaf'),
      ),
      hi: [5.4, 4.6, cap(c, 1.4)],
      glows: [shine(-1.4, 3.7, 4.2)],
      solids: [{ x: -2.75, y: 2.95, w: 2.7, d: 0.5, z0: 0, z1: 0.97, look: false, stuff: 'wood' }],
    }),
  ),
  cityD: rooftop(
    only(
      dwell(d, {
        add: over(arch, stack(4.8, -0.6, 0.34, 0.6, 11.6, 8)),
        hi: [5.4, 3.8, cap(d, 0.6)],
        glows: [shine(-2, 3.2, 4.2)],
      }),
    ),
  ),
  cityE: only(
    dwell(e, {
      add: over(debris(3.6, 3.7, 1.9, 1.5, 0.95, 3, 30, 6), debris(2.6, 1.4, 1.2, 1, 0.5, 6, 9, 2)),
      lo: [-5, -3.6, -0.6],
      hi: [6, 5.8, cap(e, 1.2)],
      solids: [{ x: 3.7, y: 3.7, w: 1.5, d: 1.3, z0: 0, z1: 0.7, look: false }],
    }),
  ),
  cityF: rooftop(
    only(
      dwell(f, {
        add: over(terrace, stack(4.75, -0.8, 0.4, 0.8, 8.3, 9)),
        hi: [5.4, 4, 9.1],
        glows: [shine(0, 3.5, 4.3)],
        // 胸壁の切れ目。隣の屋根へ渡した板と重ねる。
        floors: [
          { x: 4.6, y: 0.6, w: 0.5, d: 1.5, z: deckF, stuff: 'wood' },
          { x: -4.6, y: 1.4, w: 0.5, d: 1.5, z: deckF, stuff: 'wood' },
        ],
        solids: [
          { x: 0, y: 3.02, w: 9.2, d: 0.3, z0: 5.6, z1: 6.5, look: false },
          { x: 0, y: -3.02, w: 9.2, d: 0.3, z0: 5.6, z1: 6.5, look: false },
          { x: 4.52, y: -1.6, w: 0.3, d: 2.9, z0: 5.6, z1: 6.5, look: false },
          { x: 4.52, y: 2.2, w: 0.3, d: 1.7, z0: 5.6, z1: 6.5, look: false },
          { x: -4.52, y: -1.2, w: 0.3, d: 3.7, z0: 5.6, z1: 6.5, look: false },
          { x: -4.52, y: 2.6, w: 0.3, d: 0.9, z0: 5.6, z1: 6.5, look: false },
          { x: -0.67, y: -1.95, w: 0.14, d: 2.2, z0: 5.6, z1: 7.7, stuff: 'wood' },
          { x: -1.98, y: -0.92, w: 2.74, d: 0.14, z0: 5.6, z1: 7.7, stuff: 'wood' },
        ],
      }),
    ),
  ),
  cityG: only(
    shift(
      fuse(dwell(g), shift(dwell(gWing), -1.2, 4.86, 1), {
        growth: { ivy: 0.17, moss: 0.45, seed: 27 },
        glows: [shine(-1.2, 7.8, 4.2)],
        hi: [4.1, 7.95, cap(g, 1.4)],
      }),
      0,
      -2.3,
      0,
    ),
  ),
  cityH: only(
    dwell(h, {
      add: over(hold, steps(h, 31), stack(3.35, 0.6, 0.42, 0.75, 13, 5)),
      lo: [-4.4, -3.3, -0.6],
      hi: [4.1, 3.3, cap(h, 0.75)],
      glows: [shine(-1.2, 3.1, 4.4)],
    }),
  ),
  cityI: only(
    dwell(i, {
      add: over(
        gallery,
        lucarne(-2.9, 1.25, 2.3, 5.55, 1.05, 2.3, 9),
        lucarne(1.7, 1.25, 2.3, 5.55, 1.05, 2.3, 12),
      ),
      hi: [6, 4.2, cap(i, 1.4)],
      glows: [shine(-1.9, 2.9, 4.1)],
      floors: [
        { x: -1.3, y: 3.05, w: 7.8, d: 1.4, z: 2.74, stuff: 'wood' },
        { x: 4.05, y: 3.2, w: 2.9, d: 1.05, z: 1.37, rise: 2.74, turn: Math.PI, stuff: 'wood' },
      ],
      solids: [
        {
          x: -1.3,
          y: 3.68,
          w: 7.8,
          d: 0.12,
          z0: 2.7,
          z1: 3.7,
          look: false,
          open: true,
          stuff: 'wood',
        },
        {
          x: -5.14,
          y: 3.1,
          w: 0.12,
          d: 1.2,
          z0: 2.7,
          z1: 3.7,
          look: false,
          open: true,
          stuff: 'wood',
        },
        ...[-5.1, -3.6, -0.9, 2.5].map((x) => ({
          x,
          y: 3.65,
          w: 0.2,
          d: 0.2,
          z0: 0,
          z1: 2.6,
          look: false,
          stuff: 'wood' as const,
        })),
      ],
    }),
  ),
  cityJ: only(
    dwell(j, {
      add: over(
        shored,
        lean2,
        patch(-0.9, 4, 2.86, 0.8, 0.7, 1),
        patch(2.1, 1.3, 2.26, 0.8, 0.6, 3),
      ),
      quoin: false,
      lo: [-5.6, -2.9, -0.6],
      hi: [5.8, 4.7, cap(j, 0.5)],
      glows: [shine(1.5, 3.6, 6.5)],
      solids: [
        { x: -4.25, y: -0.5, w: 1.7, d: 2.7, z0: 0, z1: 2.2, stuff: 'wood' },
        { x: 3, y: 4.2, w: 0.3, d: 0.3, z0: 0, z1: 1.8, look: false, stuff: 'wood' },
        { x: -3.2, y: 3.9, w: 0.3, d: 0.3, z0: 0, z1: 1.8, look: false, stuff: 'wood' },
      ],
    }),
  ),
}
