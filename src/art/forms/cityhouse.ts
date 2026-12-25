import { fract } from '../grain.ts'
import type { House } from '../house.ts'
import type { Parts } from '../part.ts'
import { box, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import {
  entry,
  window,
  type Shape,
  trim,
  tiles,
  beam,
  round,
  voussoir,
  only,
  shift,
  dwell,
  cap,
  shine,
  over,
  rooftop,
} from './city.ts'
import { turret, lucarne, awning, sign, stack } from './cityadd.ts'
import { debris } from './cityrubble.ts'

// A 間口の狭い家。妻を通りへ向け、梁に荷を上げる滑車を下げる。
const planA: House = {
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
  const v = x - planA.long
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
  beam(x, y, z, [planA.long - 0.4, 0.1, 9.35], [planA.long + 1.15, 0.1, 9.45], 0.1, 2)
  beam(x, y, z, [planA.long, 0.1, 8.75], [planA.long + 0.75, 0.1, 9.36], 0.06, 3)
  put(Math.max(Math.hypot(v - 1, z - 9.2) - 0.16, Math.abs(y - 0.1) - 0.06), stuff.iron, 0, 0, 0.3)
  put(Math.max(Math.hypot(v - 1.13, y - 0.1) - 0.024, Math.abs(z - 7.9) - 1.3), stuff.rope, z)
  // 戸口の庇
  const h = (z - 2.62) * 0.83 + (v - 0.3) * 0.56
  tiles(h, v, y, Math.max(v - 0.85, -v, Math.abs(y - 0.95) - 0.95), 12, 0.72)
  for (const e of [0.18, 1.72])
    beam(x, y, z, [planA.long, e, 1.95], [planA.long + 0.7, e, 2.35], 0.055, e)
}

// B 角の家。通りの角に円い張り出し塔を付ける。
const planB: House = {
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
const planC: House = {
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
const planD: House = {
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
const planE: House = {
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

export const homes: Parts = {
  cityA: only(
    shift(
      dwell(planA, {
        add: front,
        hi: [5.4, 2.8, cap(planA, 1.3)],
        glows: [shine(4.9, -0.1, 4.2)],
      }),
      0,
      0,
      1,
    ),
  ),
  cityB: only(
    dwell(planB, {
      add: turret(3.55, 3.05, 0.95, 3, 7.9, 3.1, 6),
      hi: [4.9, 4.4, cap(planB, 1.2)],
      glows: [shine(-4.1, 0, 6.8)],
    }),
  ),
  cityC: only(
    dwell(planC, {
      add: over(
        lucarne(-2.4, 1.15, 2.75, 5.75, 1.15, 2, 4),
        lucarne(2.5, 0.8, 2.6, 5.9, 0.95, 1.6, 7),
        counter,
        awning(-4.3, -1.2, 2.72, 2.72, 1.5, tone.cloth, tone.linen),
        sign(1.6, 2.7, 2.35, tone.hay, 'loaf'),
      ),
      hi: [5.4, 4.6, cap(planC, 1.4)],
      glows: [shine(-1.4, 3.7, 4.2)],
      solids: [{ x: -2.75, y: 2.95, w: 2.7, d: 0.5, z0: 0, z1: 0.97, look: false, stuff: 'wood' }],
    }),
  ),
  cityD: rooftop(
    only(
      dwell(planD, {
        add: over(arch, stack(4.8, -0.6, 0.34, 0.6, 11.6, 8)),
        hi: [5.4, 3.8, cap(planD, 0.6)],
        glows: [shine(-2, 3.2, 4.2)],
      }),
    ),
  ),
  cityE: only(
    dwell(planE, {
      add: over(debris(3.6, 3.7, 1.9, 1.5, 0.95, 3, 30, 6), debris(2.6, 1.4, 1.2, 1, 0.5, 6, 9, 2)),
      lo: [-5, -3.6, -0.6],
      hi: [6, 5.8, cap(planE, 1.2)],
      solids: [{ x: 3.7, y: 3.7, w: 1.5, d: 1.3, z0: 0, z1: 0.7, look: false }],
    }),
  ),
}
