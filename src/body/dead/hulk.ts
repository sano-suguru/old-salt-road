import { once } from '../core/carvings.ts'
import { parts, type Build } from '../core/figure.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  swell,
  within,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import type { Volume } from '../core/volume.ts'
import { bone, cloth, dull, gore, hot, pit, skin, tint, trim, warm } from './rot.ts'

// 遺体を運ぶ巨人の部品と籠。体が大きいので、断面は1/44 mで刻む。
const grain = 1 / 44
const upper = 0.43,
  fore = 0.42,
  thigh = 0.38,
  shin = 0.34
const hide =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 5, seed)
    if (v > 0.66) return dull(0x3f2a38, 2)
    // 継ぎ合わせた皮の縫い目。
    const seam = Math.abs(z * 0.8 + y * 0.6 + Math.sin(x * 9 + seed) * 0.05 - 0.06)
    if (seam < 0.013) return dull(0x2a1a20)
    if (seam < 0.04 && Math.floor((y - z) * 26) % 3 === 0) return dull(0x2a1a20)
    return skin(0.7 + v * 0.5, 2)
  }
// 体に巻いた埋葬布。帯の境目を斜めの暗い線で見せる。
const wrap =
  (seed: number, tilt = 0.5): Ink =>
  (x, y, z) => {
    const v =
      (z + Math.sin(Math.atan2(y, x)) * 0.06 * tilt + mottle(x, y, z, 4, seed) * 0.03) / 0.085
    const f = v - Math.floor(v)
    if (f < 0.2) return cloth(0.42)
    if (mottle(x, y, z, 5, seed + 3) > 0.76) return dull(0x4a1a1a, 2)
    return cloth(0.8 + f * 0.35)
  }
function arm(side: number): Volume {
  const f = join(
    0.05,
    limb(0, 0, 0, 0, 0, -upper, 0.085, 0.06),
    ball(0, 0.01 * side, 0.01, 0.12, 0.11, 0.115),
    ball(0.02, 0, -0.19, 0.085, 0.078, 0.13),
  )
  const layers: Layer[] = [{ field: f, ink: hide(3 + side) }]
  if (side > 0)
    layers.push({ field: within(swell(f, 0.014), (_x, _y, z) => z + 0.2), ink: wrap(5) })
  return sculpt(grain, [-0.16, -0.16, -upper - 0.1], [0.16, 0.16, 0.16], layers)
}
function hand(side: number, grip: boolean): Volume {
  const n = fore
  const f = join(
    0.04,
    limb(0, 0, 0, 0, 0, -n, 0.062, 0.05),
    ball(0, 0, -0.14, 0.085, 0.08, 0.14),
    slab(0.01, 0, -n - 0.06, 0.04, 0.075, 0.07, 0.03),
  )
  const finger = (v: number) =>
    grip
      ? [
          limb(0.02, v * 0.043, -n - 0.11, 0.1, v * 0.046, -n - 0.13, 0.028, 0.026),
          limb(0.1, v * 0.046, -n - 0.13, 0.09, v * 0.044, -n - 0.05, 0.026, 0.02),
        ]
      : [
          limb(0.02, v * 0.043, -n - 0.12, 0.075, v * 0.05, -n - 0.2, 0.028, 0.025),
          limb(0.075, v * 0.05, -n - 0.2, 0.05, v * 0.052, -n - 0.29, 0.025, 0.018),
        ]
  const fingers = join(
    0.01,
    ...[-1.5, -0.5, 0.5, 1.5].flatMap(finger),
    limb(0.02, -0.07 * side, -n - 0.03, 0.09, -0.11 * side, -n - 0.13, 0.028, 0.02),
  )
  const own = hide(9)
  return sculpt(
    grain,
    [-0.15, -0.18, -n - 0.33],
    [0.17, 0.18, 0.1],
    [
      { field: f, ink: hide(6 + side) },
      {
        field: fingers,
        ink: (x, y, z, d) => (z < -n - 0.25 ? dull(0x241820, 3) : own(x, y, z, d)),
      },
      {
        field: within(swell(f, 0.014), (_x, _y, z) => Math.abs(z + 0.2 + side * 0.03) - 0.11),
        ink: wrap(7 + side),
      },
    ],
  )
}
const thighs = () => {
  const f = join(0.04, limb(0, 0, 0, 0, 0, -thigh, 0.115, 0.08), ball(0, 0, -0.1, 0.13, 0.12, 0.16))
  return sculpt(
    grain,
    [-0.17, -0.17, -thigh - 0.1],
    [0.17, 0.17, 0.15],
    [
      { field: f, ink: hide(12) },
      { field: within(swell(f, 0.013), (_x, _y, z) => -0.3 - z), ink: wrap(13, 1) },
    ],
  )
}
const shins = () => {
  const f = join(
    0.04,
    limb(0, 0, 0, -0.01, 0, -shin, 0.08, 0.065),
    ball(-0.03, 0, -0.13, 0.08, 0.08, 0.12),
  )
  return sculpt(
    grain,
    [-0.15, -0.13, -shin - 0.09],
    [0.13, 0.13, 0.11],
    [
      { field: f, ink: hide(15) },
      { field: within(swell(f, 0.012), (_x, _y, z) => z + 0.12), ink: wrap(16) },
    ],
  )
}
const foot = () => {
  const f = join(
    0.04,
    limb(-0.07, 0, -0.03, 0.12, 0, -0.045, 0.062, 0.055),
    ...[-1, 0, 1].map((v) => limb(0.12, v * 0.045, -0.05, 0.2, v * 0.06, -0.06, 0.028)),
  )
  return sculpt(grain, [-0.17, -0.12, -0.11], [0.25, 0.12, 0.07], [{ field: f, ink: hide(18) }])
}
function pelvis(): Volume {
  const f = lathe([
    [-0.16, 0.13, 0.17],
    [0, 0.17, 0.215],
    [0.16, 0.16, 0.19],
  ])
  const apron = lathe([
    [-0.4, 0.235, 0.24],
    [0, 0.19, 0.23],
    [0.08, 0.17, 0.21],
  ])
  return sculpt(
    grain,
    [-0.26, -0.28, -0.42],
    [0.28, 0.28, 0.2],
    [
      { field: f, ink: wrap(20) },
      {
        field: within(apron, (x, y, z) =>
          Math.max(z - 0.05, -0.2 - z + mottle(Math.atan2(y, x), 0, 0, 5, 3) * -0.2),
        ),
        ink: (x, y, z) =>
          trim(Math.sin(Math.atan2(y, x) * 13) > 0.2 ? 1.15 : 0.6 + mottle(x, y, z, 6, 2) * 0.2),
      },
      {
        field: within(swell(f, 0.03), (_x, _y, z) => Math.abs(z - 0.04) - 0.03),
        ink: tint(0x3b2415, 1.1, 3),
      },
      { field: ball(0.2, 0, 0.04, 0.03, 0.05, 0.05), ink: tint(0x6a5a3a, 1.2, 6) },
    ],
  )
}
function torso(): Volume {
  const f = join(
    0.09,
    lathe([
      [-0.08, 0.15, 0.18],
      [0.12, 0.2, 0.22, 0.03],
      [0.32, 0.2, 0.28],
      [0.48, 0.14, 0.22, 0.02],
      [0.54, 0.06, 0.09, 0.05],
    ]),
    ball(-0.09, 0, 0.36, 0.17, 0.22, 0.18),
    limb(0, -0.25, 0.4, 0, 0.25, 0.4, 0.1),
  )
  const slit = limb(0.2, 0.06, 0.33, 0.24, -0.02, 0.08, 0.045, 0.028)
  return sculpt(
    grain,
    [-0.32, -0.42, -0.12],
    [0.32, 0.42, 0.62],
    [
      { field: carved(f, slit), ink: hide(24) },
      {
        field: within(swell(slit, 0.02), swell(f, 0.004)),
        ink: (x, y, z) => (slit(x, y, z) < -0.004 ? 0 : gore(1.2)),
      },
      {
        field: within(slit, swell(f, -0.03)),
        ink: (x, y, z) => (slit(x, y, z) < -0.018 ? hot : warm),
      },
      {
        // 籠を吊る革帯が胸で交わる。
        field: within(swell(f, 0.02), (x, y, z) =>
          Math.max(
            -x - 0.02,
            Math.min(Math.abs(y - (z - 0.2) * 0.75 - 0.05), Math.abs(y + (z - 0.2) * 0.75 + 0.05)) -
              0.033,
          ),
        ),
        ink: (_x, _y, z) => tint(0x4a2d18, Math.floor(z * 24) % 3 ? 1.1 : 0.6, 3),
      },
      {
        field: within(swell(f, 0.014), (_x, y, z) => Math.max(z - 0.08 - y * 0.3, -z - 0.1)),
        ink: wrap(25),
      },
    ],
  )
}
// 麻袋をかぶせて首で縛った頭。袋の裂け目から口がのぞく。
function head(): Volume {
  const f = join(
    0.05,
    ball(0.03, 0, 0.16, 0.13, 0.115, 0.14),
    limb(0, 0, -0.04, 0.02, 0, 0.1, 0.09, 0.08),
    limb(-0.02, 0.01, 0.29, -0.09, 0.03, 0.36, 0.045, 0.02),
  )
  const maw = join(
    0.01,
    ball(0.15, 0, 0.09, 0.05, 0.035, 0.06),
    limb(0.14, 0.05, 0.13, 0.15, -0.045, 0.06, 0.02),
  )
  const eye = ball(0.135, -0.045, 0.2, 0.035, 0.026, 0.028)
  return sculpt(
    grain,
    [-0.18, -0.16, -0.14],
    [0.22, 0.16, 0.42],
    [
      {
        field: carved(f, maw, eye),
        ink: (x, y, z) =>
          trim(
            (Math.sin(Math.atan2(y, x) * 9 + z * 14) > 0.3 ? 1.25 : 0.85) +
              (mottle(x, y, z, 6, 4) - 0.5) * 0.3,
          ),
      },
      {
        field: within(swell(maw, 0.002), swell(f, -0.028)),
        ink: (x, y, z) => (maw(x, y, z) < -0.016 ? warm : pit),
      },
      { field: within(eye, swell(f, -0.012)), ink: pit },
      {
        field: within(swell(f, 0.016), (_x, _y, z) => Math.abs(z - 0.035) - 0.018),
        ink: tint(0x3b2415, 1.2),
      },
      ...[-0.02, 0.01].map((v) => ({
        field: limb(0.165, v, 0.115, 0.165, v, 0.07, 0.0149),
        ink: bone(1.2),
      })),
    ],
  )
}
export const hulk: Build = {
  bones: {
    hip: thigh + shin + 0.03,
    ankle: 0.1,
    apart: 0.13,
    thigh,
    shin,
    waist: 0.13,
    neck: [0, 0, 0.5],
    head: 1.06,
    shoulders: [
      [-0.005, -0.31, 0.4],
      [-0.005, 0.31, 0.375],
    ],
    upper,
    fore,
    flow: 0,
  },
  parts: parts(
    'dead/hulk',
    { pelvis, torso, head, arm, hand, thigh: thighs, shin: shins, foot },
    true,
  ),
  trail: () => [],
}
const weave: Ink = (x, y, z) => {
  const a = Math.atan2(y, x + 0.23) * 6.4,
    r = z / 0.062
  if (Math.abs(a - Math.round(a)) < 0.17) return dull(0x6b4d2c, 1)
  if (r - Math.floor(r) < 0.26)
    return mottle(x, y, z, 7, 3) > 0.62 && z < 0.7 ? warm : dull(0x170f10)
  return tint(0x6b4d2c, (Math.floor(r) + Math.floor(a)) % 2 ? 0.85 : 0.6)
}
const straw = (i: number) => {
  const b = i * 2.4
  return limb(
    -0.24 + Math.cos(b) * 0.2,
    Math.sin(b) * 0.3,
    0.85,
    -0.24 + Math.cos(b) * 0.36,
    Math.sin(b) * 0.5,
    1.02 + (i % 3) * 0.06,
    0.017,
  )
}
const shroud = (x: number, y: number, z: number, r: number, h: number) =>
  join(0.03, ball(x, y, z, r, r, h), ball(x + 0.02, y * 1.1, z + h * 0.85, r * 0.62))
// 荊のように編んだ籠。隙間の奥で、詰めた遺体の血が光る。
export const basket = () =>
  once('dead/basket', () => {
    const shell = lathe([
      [0, 0.17, 0.24, -0.2],
      [0.4, 0.23, 0.32, -0.23],
      [0.78, 0.25, 0.37, -0.25],
      [0.95, 0.27, 0.4, -0.26],
    ])
    const inner = swell(shell, -0.045)
    const bodies = [
      shroud(-0.3, -0.17, 0.98, 0.12, 0.2),
      shroud(-0.33, 0.13, 1.02, 0.125, 0.24),
      shroud(-0.12, 0.02, 0.96, 0.11, 0.15),
    ]
    return sculpt(
      grain,
      [-0.66, -0.52, -0.03],
      [0.14, 0.52, 1.36],
      [
        { field: carved(shell, inner), ink: weave },
        {
          field: within(inner, (_x, _y, z) => z - 0.86),
          ink: (x, y, z) => (mottle(x, y, z, 8, 2) > 0.6 ? warm : pit),
        },
        ...Array.from({ length: 9 }, (_, i) => ({
          field: straw(i),
          ink: tint(0x6b4d2c, 0.7 + (i % 3) * 0.2),
        })),
        ...bodies.map((field, i) => ({ field, ink: wrap(30 + i, 1.5) })),
        {
          // 縁を締める荒縄。
          field: within(swell(shell, 0.028), (_x, _y, z) => Math.abs(z - 0.9) - 0.03),
          ink: (x, y) => tint(0x9a7c4a, Math.floor(Math.atan2(y, x + 0.25) * 14) % 2 ? 1 : 0.55),
        },
        {
          field: within(swell(shell, 0.022), (_x, _y, z) => Math.abs(z - 0.36) - 0.022),
          ink: tint(0x3b2415, 1.1, 2),
        },
      ],
    )
  })
// 遺体を引き上げる長い鉤。握りが原点、鉤は +x の先で下を向く。
export const gaff = () =>
  once('dead/gaff', () =>
    sculpt(
      1 / 48,
      [-0.24, -0.06, -0.24],
      [1.26, 0.06, 0.08],
      [
        {
          field: limb(-0.22, 0, 0, 0.94, 0, 0, 0.0235, 0.019),
          ink: (x, y, z) => tint(0x5a4230, 0.6 + mottle(x * 0.3, y, z, 40, 9) * 0.5),
        },
        {
          field: join(
            0.012,
            limb(0.88, 0, 0, 1.18, 0, 0.012, 0.028, 0.019),
            limb(1.18, 0, 0.012, 1.225, 0, -0.07, 0.019, 0.018),
            limb(1.225, 0, -0.07, 1.16, 0, -0.17, 0.018, 0.016),
            limb(1.16, 0, -0.17, 1.06, 0, -0.17, 0.016, 0.0149),
          ),
          ink: (x, y, z) => dull(mottle(x, y, z, 20, 3) > 0.6 ? 0x5a3527 : 0x45423f, 2),
        },
      ],
    ),
  )
