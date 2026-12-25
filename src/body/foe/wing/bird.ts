import { clamp, smooth } from '../../../core/math.ts'
import { hair } from '../../core/ink.ts'
import { ball, mottle, type Ink } from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import type { Mood } from '../beast/life.ts'
import { both, part } from '../beast/shape.ts'
import { beating, between, flap, quills, shut, wide, type Spread, type Wing } from './rig.ts'

// 鳥の羽と翼。烏、鶏、人面の鳥で共有する。
type Dye = (v: number, gloss?: number) => number
// 前後に流れる羽毛。太い束だけを見せ、列の縞にはしない。
export const plume =
  (seed: number, ink: Dye = hair, rough = 0.3): Ink =>
  (x, y, z) => {
    const flow = mottle(x * 0.42, y * 1.3, z * 1.3, 24, seed),
      broad = mottle(x, y, z, 5, seed + 1)
    const lock = flow > 0.64 ? rough : flow < 0.3 ? -rough : 0
    return ink(0.78 + broad * 0.3 + lock, flow > 0.64 ? 4 : 2)
  }
export type Plan = {
  upper: number
  fore: number
  tip: number
  chord: number
  bone: number
  vane: number
}
export function birdWing(
  key: string,
  unit: number,
  o: Plan,
  root: Wing['root'],
  ink: Dye = hair,
  tipInk: Dye = ink,
  missing: readonly number[] = [],
): Wing {
  const { upper, fore, tip, chord, bone: r, vane: w } = o
  const shade = (i: number, t: number) => ink(t > 0.88 ? 0.5 : i % 2 ? 0.72 : 0.98, 3)
  const cover = plume(9, ink, 0.2)
  return {
    root,
    upper,
    fore,
    fan: [-0.02, 0.36, 0.76],
    shut: [-0.05, 0.02, 0.1],
    arm: quills(
      `${key}/arm`,
      unit,
      {
        long: upper,
        bone: r,
        a: chord * 0.78,
        b: chord * 0.9,
        n: 5,
        lean: [-0.1, 0.05],
        wide: w * 1.5,
      },
      shade,
      cover,
    ),
    forearm: quills(
      `${key}/forearm`,
      unit,
      {
        long: fore,
        bone: r * 0.8,
        a: chord * 0.95,
        b: chord,
        n: 7,
        lean: [0.05, 0.3],
        wide: w * 1.4,
      },
      shade,
      cover,
      missing,
    ),
    // 風切り羽は三つの束に分け、指のように開く。
    fingers: [1, 0.93, 0.76].map((q, i) => {
      const long = tip * q
      return both(
        `${key}/finger${i}`,
        unit,
        [
          [-tip * 0.42, -0.08, -0.06],
          [0.08, long + 0.05, 0.08],
        ],
        () =>
          [0, 1, 2].map((n) => {
            const c = Math.cos(n * 0.13),
              s = Math.sin(n * 0.13)
            const l =
              long * (1 - n * 0.05) - (missing.length && i === 1 && n === 1 ? tip * 0.25 : 0)
            return {
              field: (x: number, y: number, z: number) => {
                const t = (y * c - x * s) / l
                if (t < -0.05 || t > 1) return 0.05
                const half =
                  w * (t > 0.75 ? Math.sqrt(1 - ((t - 0.75) / 0.25) ** 2) : 0.7 + t * 0.4)
                return Math.max(
                  Math.abs(x * c + y * s) - half,
                  Math.abs(z - unit * 0.6 * n + 0.03 * t * t) - unit * 0.65,
                )
              },
              ink: (x: number, y: number) =>
                tipInk(Math.abs(x * c + y * s) < unit * 0.55 ? 1.2 : 0.6 + 0.16 * (n % 2), 3),
            }
          }),
      )
    }),
  }
}
// 畳んだ翼。体の脇に沿い、風切り羽の先が尾の上で交わる。long は前後の長さ、high は高さ。
export const furled = (
  key: string,
  unit: number,
  long: number,
  high: number,
  thick: number,
  ink: Dye = hair,
  tipInk: Dye = ink,
) =>
  both(
    `${key}/furled`,
    unit,
    [
      [-long, -thick * 1.6, -high],
      [long * 0.26, thick * 2, high * 0.75],
    ],
    () => [
      {
        field: (x, y, z) => {
          const t = clamp((long * 0.17 - x) / (long * 1.08))
          const top = high * (0.42 - t * 0.5),
            low = high * (-0.85 + t * 0.85)
          const round = ball(-long * 0.08, 0, 0, long * 0.95, thick * 1.8, high * 1.1)(x, y, z)
          return Math.max(
            round,
            z - top,
            low - z,
            x - long * 0.22,
            -long * 0.93 - x,
            Math.abs(y - thick * 0.6 + t * thick) - thick * (1 - t * 0.5),
          )
        },
        ink: (x, y, z, d) => {
          const t = clamp((long * 0.17 - x) / (long * 1.08))
          if (t < 0.4 + (mottle(z, x, 0, 20, 3) - 0.5) * 0.14)
            return plume(12, ink, 0.18)(x, y, z, d)
          const u = ((z - x * 0.14) / high) * 4.4
          return tipInk(u - Math.floor(u) < 0.3 ? 1.15 : 0.62, 3)
        },
      },
    ],
  )
// 扇のように開く尾羽。
export const fanned = (
  key: string,
  unit: number,
  long: number,
  half: number,
  n: number,
  open: number,
  ink: Dye = hair,
  gone = -1,
): (() => Volume) =>
  part(
    `${key}/tail`,
    unit,
    [
      [-0.05, -long * open * n * 0.6 - half * 2, -0.08],
      [long + 0.05, long * open * n * 0.6 + half * 2, 0.1],
    ],
    () =>
      Array.from({ length: n }, (_, j) => {
        const i = j - (n - 1) / 2
        const l = long * (1 - Math.abs(i) * 0.07) * (j === gone ? 0.7 : 1)
        const off = (x: number, y: number) => y - i * (half * 0.7 + x * open)
        return {
          field: (x: number, y: number, z: number) => {
            const t = x / l
            return Math.max(
              Math.abs(off(x, y)) -
                half * (t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1),
              Math.abs(z - unit + Math.abs(i) * unit * 0.6) - unit * 0.66,
              -t - 0.08,
              t - 1,
            )
          },
          ink: (x: number, y: number) => ink(Math.abs(off(x, y)) < unit * 0.55 ? 1.12 : 0.62, 3),
        }
      }),
  )
// 動作と高さから、翼の開きを決める。glide は滑空を混ぜる割合。
export function wingbeat(o: Mood, high: number, rate: number, glide: number): Spread {
  const { act, k, m } = o
  const a = beating(k, m, rate)
  // 高い所では、数回羽ばたいては滑る。
  const coast = glide * smooth(0.1, 0.7, Math.sin(o.t * 0.9 + o.seed))
  let s = between(shut, between(flap(a, 1), wide, coast), high)
  const fold: Spread = { ...wide, raise: 0.5, sweep: 0.9, elbow: 1.5, wrist: 1.5, open: 0.25 }
  if (act.name === 'dive' && act.fly > 0)
    s = between(
      between(
        s,
        between(fold, { ...wide, raise: 0.75, twist: -0.5 }, smooth(0.55, 0.85, act.fly)),
        clamp(act.fly * 6),
      ),
      s,
      act.r,
    )
  else if (act.name === 'claw' || act.name === 'shriek')
    s = between(
      s,
      {
        ...wide,
        raise: 0.62 + 0.1 * Math.sin(o.t * 30) * act.h,
        sweep: 0.05,
        twist: -0.35,
        bow: 0.2,
      },
      Math.max(act.w * 0.6, act.h) * (1 - act.r),
    )
  return s
}
