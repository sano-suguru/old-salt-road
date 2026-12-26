import { chance } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { stuff } from '../shapes.ts'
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
