import { clamp } from '../../../core/math.ts'
import { tint } from '../../core/ink.ts'
import { join, limb, mottle, type Field, type Ink } from '../../core/sculpt.ts'
import { both } from '../beast/shape.ts'
import { armWeb, fingerWeb, type Wing } from './rig.ts'
import { key, rock, unit } from '../beast/gargoyle.ts'

const whole: Field = () => 1
const chipped =
  (seed: number): Field =>
  (x, y) =>
    (mottle(x, y, 0, 7, seed) - 0.24) * 0.3
const web: Ink = (x, y, z, d) => {
  const v = mottle(x * 0.6, y * 0.6, z, 14, 5)
  return v > 0.66 ? tint(0x55544f, 0.9) : rock(18)(x, y, z, d)
}
export const wing: Wing = {
  root: [0.14, 0.1, 0.13],
  upper: 0.3,
  fore: 0.44,
  fan: [0.0, 0.42, 0.88],
  shut: [0.0, 0.08, 0.16],
  arm: armWeb(
    `${key}/arm`,
    unit,
    { long: 0.3, a: 0.3, b: 0.4, thick: [0.045, 0.036], sag: 0.03 },
    rock(19),
    web,
    whole,
  ),
  forearm: armWeb(
    `${key}/forearm`,
    unit,
    { long: 0.44, a: 0.42, b: 0.5, thick: [0.038, 0.03], sag: 0.04 },
    rock(20),
    web,
    chipped(3),
  ),
  fingers: [
    [0.72, 0.68, 0.44],
    [0.68, 0.56, 0.48],
    [0.56, 0.42, 0.6],
  ].map(([long, next, gap], i) =>
    fingerWeb(
      `${key}/finger${i}`,
      unit,
      { long: long!, next: next!, gap: gap!, bone: 0.028, sag: 0.05 },
      web,
      rock(21),
      i === 1 ? chipped(8) : whole,
    ),
  ),
}
// 背に畳んだ翼。手首が肩より高く立ち、指の先が尻の脇へ落ちる。
export const folded = both(
  `${key}/folded`,
  unit,
  [
    [-0.62, -0.08, -0.6],
    [0.14, 0.16, 0.5],
  ],
  () => {
    const ribs = [0, 1, 2].map((i) =>
      limb(-0.09, 0.03, 0.4, -0.2 - i * 0.11, 0.03 + i * 0.012, -0.48 + i * 0.13, 0.026, 0.0165),
    )
    return [
      {
        field: join(
          0.02,
          limb(0, 0, 0, -0.14, 0.05, 0.06, 0.042, 0.036),
          limb(-0.14, 0.05, 0.06, -0.08, 0.035, 0.4, 0.038, 0.034),
          limb(-0.08, 0.035, 0.4, -0.02, 0.05, 0.47, 0.026, 0.0155),
        ),
        ink: rock(22),
      },
      { field: join(0, ...ribs), ink: rock(23) },
      {
        field: (x, y, z) => {
          const t = clamp((0.4 - z) / 0.88)
          const front = -0.09 - t * 0.1,
            back = -0.1 - t * 0.38 - 0.1 * Math.sin(t * Math.PI)
          return Math.max(
            z - 0.4,
            x - front,
            back - x,
            Math.abs(y - 0.02 - 0.012 * Math.sin((x - front) * 38)) - 0.022,
            -0.46 + Math.max(0, front - x) * 0.45 - z,
          )
        },
        ink: web,
      },
    ]
  },
)
