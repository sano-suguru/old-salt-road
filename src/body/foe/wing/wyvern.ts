import { clamp } from '../../../core/math.ts'
import { bone, tint } from '../../core/ink.ts'
import { ball, join, limb, mottle, type Field, type Ink, type Layer } from '../../core/sculpt.ts'
import { both } from '../beast/shape.ts'
import { armWeb, fingerWeb, type Wing } from './rig.ts'
import { hide, key, unit } from '../beast/wyvern.ts'

// 膜。くすんだ赤で、骨の近くは厚く暗く、縁は薄く明るい。
const web =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x * 0.5, y, z, 9, seed),
      vein = Math.abs(Math.sin(y * 9 + x * 3 + mottle(x, y, 0, 6, seed) * 4))
    if (vein < 0.08) return tint(0x3c2828, 1.1, 1)
    return tint(0x5c423e, 0.7 + v * 0.45 + clamp(-x * 0.2, 0, 0.28), 1)
  }
// 破れ。大きな穴がまばらに開き、糸のような筋が残る。負の所が穴。
const holes =
  (seed: number, level: number): Field =>
  (x, y) =>
    mottle(x * 0.25, y, 0, 13, seed + 1) > 0.74 ? 1 : (level - mottle(x, y, 0, 4.2, seed)) * 0.4
const strip: Ink = (x, y, z, d) =>
  mottle(x, y, z, 9, 5) > 0.5 ? bone(0.95) : hide(15, 0)(x, y, z, d)
export const wing: Wing = {
  root: [0.34, 0.26, 0.14],
  upper: 0.78,
  fore: 1.02,
  fan: [-0.05, 0.4, 0.86],
  shut: [0, 0.06, 0.12],
  arm: armWeb(
    `${key}/arm`,
    unit,
    { long: 0.78, a: 0.8, b: 1.0, thick: [0.095, 0.065], sag: 0.07 },
    hide(12, 0),
    web(3),
    holes(4, 0.75),
  ),
  forearm: armWeb(
    `${key}/forearm`,
    unit,
    { long: 1.02, a: 1.02, b: 1.18, thick: [0.068, 0.05], sag: 0.09, wedge: 0.6 },
    hide(13, 0),
    web(4),
    holes(9, 0.7),
    [{ field: limb(0.03, 1.0, 0, 0.17, 1.05, 0.02, 0.036, 0.02), ink: bone(1) }],
  ),
  fingers: [
    [1.72, 1.6, 0.45],
    [1.6, 1.36, 0.46],
    [1.36, 1.14, 0.56],
  ].map(([long, next, gap], i) =>
    fingerWeb(
      `${key}/finger${i}`,
      unit,
      { long: long!, next: next!, gap: gap!, bone: 0.045 - i * 0.004, sag: 0.1 },
      web(5 + i),
      strip,
      holes(12 + i, [0.74, 0.66, 0.72][i]!),
    ),
  ),
}
// 畳んだ翼の膜は、骨に沿って皺になって垂れる。
const slack = (
  name: string,
  long: number,
  r: readonly [number, number],
  deep: number,
  more: readonly Layer[] = [],
) =>
  both(
    `${key}/${name}`,
    unit,
    [
      [-deep - 0.08, -0.12, -0.14],
      [r[0] + 0.14, long + 0.14, 0.14],
    ],
    () => [
      ...more,
      {
        field: join(
          0.03,
          limb(0, 0, 0, 0, long, 0, ...r),
          ball(0, 0, 0, r[0] * 1.15),
          ball(0, long, 0, r[1] * 1.25),
        ),
        ink: hide(14, 0),
      },
      {
        field: (x, y, z) => {
          const u = clamp(-x / deep),
            q = clamp(y / long)
          const edge =
            deep * (0.55 + 0.45 * Math.sin(Math.PI * q)) + (mottle(y, 0, 0, 12, 3) - 0.5) * 0.1
          return Math.max(
            Math.abs(z - 0.035 * u * Math.sin(y * 17)) - 0.024,
            x,
            -x - edge,
            -y,
            y - long,
          )
        },
        ink: web(8),
      },
    ],
  )
export const tight = {
  arm: slack('tight/arm', 0.78, [0.095, 0.065], 0.3),
  forearm: slack('tight/forearm', 1.02, [0.068, 0.052], 0.34),
  // 束ねた指。三本の骨の間から、膜の襞がはみ出す。
  hand: both(
    `${key}/tight/hand`,
    unit,
    [
      [-0.36, -0.1, -0.12],
      [0.12, 1.8, 0.12],
    ],
    () => [
      ...[1.72, 1.6, 1.36].map((long, i) => ({
        field: join(
          0.01,
          limb(0, 0, (i - 1) * 0.045, -0.05 * i, long * 0.55, (i - 1) * 0.035, 0.044, 0.036),
          limb(-0.05 * i, long * 0.55, (i - 1) * 0.035, -0.09 * i, long, 0, 0.036, 0.02),
        ),
        ink: strip,
      })),
      {
        field: (x, y, z) => {
          const q = clamp(y / 1.6)
          const edge =
            0.12 + 0.22 * Math.sin(Math.PI * q ** 0.7) + (mottle(y, 0, 0, 9, 7) - 0.5) * 0.12
          return Math.max(
            Math.abs(z - 0.04 * Math.sin(x * 34 + y * 5)) - 0.03,
            x - 0.02,
            -x - edge,
            -y,
            y - 1.5,
          )
        },
        ink: web(9),
      },
    ],
  ),
}
export const knuckle = both(
  `${key}/knuckle`,
  unit,
  [
    [-0.12, -0.14, -0.14],
    [0.26, 0.14, 0.12],
  ],
  () => [
    {
      field: join(
        0,
        ...[-0.05, 0.05].map((y) => limb(0.04, y, -0.01, 0.2, y * 1.5, -0.06, 0.036, 0.02)),
      ),
      ink: bone(0.9),
    },
    { field: ball(0, 0, 0, 0.085, 0.085, 0.08), ink: hide(16, 0) },
  ],
)
