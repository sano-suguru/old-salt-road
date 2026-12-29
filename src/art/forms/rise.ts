import { chance } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { lay, trim } from './city.ts'
import { flight, ramp, under } from './citystep.ts'
import { stones } from './rocks.ts'

// 地下から地上へ出る口。+x が手前で、奥へ登るほど上からの薄明かりを受ける。
const tall = 2.5,
  deep = 1.5
const glow = { x: -1, y: 0, z: 2.3, kind: 'sky', power: 0.9, reach: 4.2 } as const
// 両脇を低い壁で挟んだ石段。
export function stairOut(): Part {
  const steps = flight(0, -deep, tall, 0, 1.36, 9, 31)
  return {
    lo: [-deep - 0.05, -0.98, -0.3],
    hi: [0.16, 0.98, 2.9],
    form: wrap((x, y, z) => {
      steps(x, y, z)
      const v = Math.abs(y) - 0.81,
        top = 0.5 + Math.max(0, -x / deep) * (tall - 0.3)
      lay(
        Math.max(Math.abs(v) - 0.13, x - 0.08, -deep - x, (z - top) * 0.6),
        x + (y > 0 ? 0 : 9),
        z,
        37,
      )
      trim(
        Math.max(Math.abs(v) - 0.16, x - 0.13, -deep - x, Math.abs(z - top) * 0.6 - 0.05),
        x + (y > 0 ? 0 : 5),
        0.2,
      )
    }),
    growth: { moss: 0.3, seed: 31 },
    solids: [
      ...under(0, -deep, tall, 0, 1.36),
      { x: -deep / 2, y: 0.81, w: deep, d: 0.28, z0: 0, z1: 1.2, look: false },
      { x: -deep / 2, y: -0.81, w: deep, d: 0.28, z0: 0, z1: 1.2, look: false },
    ],
    floors: [ramp(0, -deep, tall, 0, 1.36)],
    glows: [glow],
  }
}
// 崩れた岩を足掛かりに登る所。
export function rockOut(): Part {
  const list = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12,
      r = (n: number) => chance(i, n, 53) - 0.5
    return {
      x: -0.1 - t * 1.35 + r(1) * 0.12,
      y: (i % 3) * 0.52 - 0.52 + r(2) * 0.24,
      z: t * 2.05 - 0.12,
      a: 0.42 + r(3) * 0.16,
      b: 0.36 + r(4) * 0.14,
      c: 0.24 + t * 0.12,
      turn: r(5) * 2,
      tilt: r(6) * 0.24,
      seed: 60 + i,
    }
  })
  // 登る岩を下で支える塊。
  for (const [i, x, y, z, a] of [
    [0, -0.75, 0.3, 0.3, 0.6],
    [1, -0.8, -0.42, 0.35, 0.58],
    [2, -1.2, 0.36, 0.85, 0.62],
    [3, -1.25, -0.36, 0.95, 0.6],
    [4, -1.3, 0.62, 0.3, 0.5],
    [5, -1.3, -0.66, 0.3, 0.5],
    [6, -1.45, 0, 1.45, 0.52],
  ] as const)
    list.push({ x, y, z, a, b: a * 0.85, c: a * 0.9, turn: i * 1.3, tilt: 0, seed: 90 + i })
  // 足元へこぼれた小石。
  for (const [i, x, y] of [
    [0, 0.42, 0.66],
    [1, 0.5, -0.5],
    [2, 0.24, -0.9],
  ] as const)
    list.push({ x, y, z: 0.02, a: 0.13, b: 0.1, c: 0.08, turn: i, tilt: 0, seed: 80 + i })
  return {
    lo: [-1.75, -1.2, -0.3],
    hi: [0.7, 1.2, 2.6],
    form: wrap(stones(list, 1, stuff.crag)),
    growth: { moss: 0.35, seed: 53 },
    solids: under(0, -deep, tall, 0, 1.7),
    floors: [ramp(0, -deep, tall, 0, 1.7)],
    glows: [glow],
  }
}
// 肉の壁が縦に裂けた口。奥から外の光が差し、裂け目に残った筋が渡る。
export function tearOut(): Part {
  const top = 2.55
  return {
    lo: [-0.6, -1.75, -0.4],
    hi: [0.75, 1.75, 3.2],
    form: wrap((x, y, z) => {
      const mid = 0.12 * Math.sin(z * 2.3) - 0.08 * z,
        open = 0.66 * Math.sqrt(Math.max(0, 1 - ((z - 0.95) / (top - 0.95)) ** 2)),
        gap = Math.abs(y - mid) - (z < 0.95 ? 0.62 : open)
      const edge = Math.max(Math.hypot(y / 1.62, Math.max(0, z - 0.6) / 2.35) - 1, -0.35 - z)
      // 縁は外へめくれ、束になった肉が裂け目に沿って走る。
      const curl = 0.36 * Math.exp(-((Math.max(0, gap) / 0.24) ** 2)),
        run = Math.max(0, gap) / 0.23 + 0.35 * Math.sin(z * 1.7 + (y > mid ? 0 : 2)),
        band = run - Math.floor(run) - 0.5,
        swell = 0.13 * Math.sqrt(Math.max(0, 1 - 3.6 * band * band)),
        face = x - 0.02 - curl - swell + 0.3 * Math.max(0, Math.abs(y) - 1)
      const id = chance(Math.floor(run), y > mid ? 1 : 2, 71)
      put(Math.max(face * 0.7, -0.55 - x, edge, -gap), stuff.flesh, z, run, id)
      // 奥で光を受ける、薄い膜。
      put(Math.max(Math.abs(x + 0.42) - 0.06, gap - 0.25, edge, -0.3 - z), stuff.linen, z, y, 0.5)
      for (const [from, to, r] of [
        [2.05, 1.7, 0.035],
        [1.35, 1.62, 0.028],
        [0.72, 0.5, 0.03],
      ] as const) {
        const t = Math.min(1, Math.max(0, (y - mid + 0.7) / 1.4)),
          sag = from + (to - from) * t - 0.16 * Math.sin(t * Math.PI)
        put(Math.max(Math.hypot(x - 0.12, z - sag) - r, Math.abs(y - mid) - 0.7), stuff.flesh, y, z)
      }
    }),
    solids: [
      { x: -0.1, y: -1.1, w: 0.8, d: 0.9, z0: 0, z1: 2.6 },
      { x: -0.1, y: 1.1, w: 0.8, d: 0.9, z0: 0, z1: 2.6 },
      { x: -0.4, y: 0, w: 0.3, d: 1.4, z0: 0, z1: 2.6, look: false },
    ],
    glows: [{ x: 0.25, y: 0, z: 1.5, kind: 'sky', power: 1.9, reach: 5.5 }],
  }
}
// 岩場の割れ目。傾いた大岩が上で寄り掛かり、その間に人の通れる暗い隙間が残る。+x が口。
export function cleftMouth(): Part {
  const rocks = stones(
    [
      { x: -0.5, y: -1.45, z: 0.9, a: 1.15, b: 1, c: 1.9, turn: 0.3, tilt: 0.1, seed: 121 },
      { x: -0.45, y: 1.5, z: 0.8, a: 1.2, b: 1.05, c: 1.7, turn: -0.4, tilt: -0.12, seed: 122 },
      { x: -0.75, y: -0.5, z: 2.75, a: 1.05, b: 1, c: 0.72, turn: 0.9, tilt: 0.2, seed: 123 },
      { x: -0.8, y: 0.75, z: 2.6, a: 1.1, b: 0.95, c: 0.7, turn: 2.2, tilt: -0.15, seed: 124 },
      { x: -1.7, y: -0.9, z: 1.2, a: 1, b: 1.1, c: 1.7, turn: 1.4, tilt: 0, seed: 125 },
      { x: -1.7, y: 1, z: 1.1, a: 1, b: 1.1, c: 1.6, turn: 2.6, tilt: 0, seed: 126 },
      { x: 0.55, y: -1.75, z: 0.2, a: 0.5, b: 0.42, c: 0.42, turn: 0.8, tilt: 0, seed: 127 },
      { x: 0.7, y: 1.6, z: 0.15, a: 0.42, b: 0.36, c: 0.34, turn: 2, tilt: 0, seed: 128 },
      { x: 0.75, y: 0.75, z: 0, a: 0.2, b: 0.16, c: 0.14, turn: 1, tilt: 0, seed: 129 },
      { x: 0.8, y: -0.85, z: 0, a: 0.17, b: 0.14, c: 0.12, turn: 0.4, tilt: 0, seed: 130 },
    ],
    1,
    stuff.crag,
  )
  return {
    lo: [-2.7, -2.7, -0.6],
    hi: [1.25, 2.7, 3.6],
    form: wrap((x, y, z) => {
      rocks(x, y, z)
      // 隙間は奥ほど暗い。上ほど狭く、少し傾ぐ。
      const lean = y - 0.06 - (z - 1) * 0.1,
        gap = Math.abs(lean) - 0.62 + Math.max(0, z - 1) * 0.2
      put(Math.max(gap - 0.5, Math.abs(x + 0.55) - 0.08, z - 2.6, -z - 0.5), stuff.dark)
    }),
    growth: { moss: 0.5, grass: 0.35, seed: 121 },
    solids: [
      { x: -0.75, y: -1.55, w: 2.4, d: 1.7, z0: 0, z1: 3 },
      { x: -0.75, y: 1.6, w: 2.4, d: 1.7, z0: 0, z1: 3 },
      { x: -1.6, y: 0, w: 1.4, d: 2, z0: 0, z1: 3.2 },
    ],
  }
}
