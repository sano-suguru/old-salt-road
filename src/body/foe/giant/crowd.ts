import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  swell,
  within,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import { cross, norm, type Vec } from '../../core/rig.ts'
import type { Volume } from '../../core/volume.ts'
import { molten, pit, ramps, shade, type Ramp } from './ink.ts'

// 折り重なった人の体。大型の体の表面に、背、肩、腕、頭が分かる大きさで貼り付ける。
const linen: Ramp = [0x15161d, 0x54544c, 0x968f78]
const blue: Ramp = [0x10131b, 0x384450, 0x6d7b80]
const brown: Ramp = [0x171219, 0x55463f, 0x9a836a]
const red: Ramp = [0x150b10, 0x452a28, 0x755046]
const green: Ramp = [0x0d1315, 0x3a453e, 0x6f7862]
// 水を吸って白くふやけた顔。
const pallid: Ramp = [0x15171e, 0x4d524c, 0x928f7d]
const garments = [linen, blue, brown, linen, red, green] as const
const skinInk =
  (seed: number, wet: Ramp = ramps.drowned): Ink =>
  (x, y, z) =>
    shade(wet, 0.44 + (mottle(x, y, z, 6, seed) - 0.5) * 0.4, 3)
const hairInk =
  (seed: number): Ink =>
  (x, y, z) =>
    shade(ramps.hair, 0.3 + mottle(x, y * 3, z, 12, seed) * 0.5, 4)
const clothInk =
  (ramp: Ramp, seed: number): Ink =>
  (x, y, z) => {
    // 襞は一方向の太い明暗だけにする。
    const v = Math.sin((x + y) * 19 + z * 8 + mottle(x, y, z, 4, seed) * 6)
    return shade(ramp, v > 0.35 ? 0.7 : v < -0.6 ? 0.32 : 0.54, 2)
  }
// p は背の中心、out は体の外向き、way は頭の向き。
export type Lay = { p: Vec; out: Vec; way: Vec; look: number; size?: number; hair?: boolean }
const plus = (a: Vec, b: Vec, k: number): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
const rod = (a: Vec, b: Vec, r: number, q = r) => limb(...a, ...b, r, q)
export function person({ p, out, way, look, size: k = 1, hair = true }: Lay): Layer[] {
  const o = norm(out)
  const side = norm(cross(o, way)),
    up = norm(cross(side, o))
  const neck = plus(p, up, 0.3 * k),
    hip = plus(p, up, -0.3 * k)
  const left = plus(neck, side, 0.2 * k),
    right = plus(neck, side, -0.2 * k)
  const seed = look * 7 + 3
  const bare = look % 3 === 1
  const garment = garments[look % garments.length]!
  const head = plus(plus(neck, up, 0.2 * k), o, 0.05 * k)
  const flex = look % 2 ? 1 : -1
  const elbowL = plus(plus(left, side, 0.16 * k), up, (flex > 0 ? 0.24 : -0.26) * k)
  const elbowR = plus(plus(right, side, -0.12 * k), up, (flex > 0 ? -0.28 : 0.2) * k)
  const handL = plus(plus(elbowL, side, -0.1 * k * flex), up, 0.28 * k * flex),
    handR = plus(plus(elbowR, side, 0.16 * k), up, -0.24 * k)
  const kneeA = plus(plus(hip, side, 0.14 * k), up, -0.36 * k),
    kneeB = plus(plus(hip, side, -0.18 * k), up, -0.24 * k)
  const torso = join(
    0.05 * k,
    rod(neck, p, 0.13 * k, 0.15 * k),
    rod(p, hip, 0.14 * k, 0.16 * k),
    rod(left, right, 0.085 * k),
  )
  const spine: Layer[] = bare
    ? [-0.2, -0.08, 0.04, 0.16].map((v) => ({
        field: ball(...plus(plus(p, up, v * k), o, 0.13 * k), 0.032 * k),
        ink: shade(ramps.drowned, 0.7, 2),
      }))
    : []
  const locks: Layer[] = hair
    ? [
        {
          field: ball(...plus(plus(head, up, 0.04 * k), o, 0.02 * k), 0.12 * k),
          ink: hairInk(seed),
        },
        {
          field: rod(
            plus(head, o, 0.06 * k),
            plus(plus(p, side, 0.06 * k), o, 0.15 * k),
            0.06 * k,
            0.025 * k,
          ),
          ink: hairInk(seed + 1),
        },
      ]
    : [{ field: ball(...head, 0.115 * k), ink: skinInk(seed + 2) }]
  return [
    {
      field: join(0.03, rod(hip, kneeA, 0.1 * k, 0.07 * k), rod(hip, kneeB, 0.1 * k, 0.07 * k)),
      ink: bare ? skinInk(seed) : clothInk(garment, seed),
    },
    { field: torso, ink: bare ? skinInk(seed) : clothInk(garment, seed) },
    ...spine,
    {
      field: join(
        0.02,
        rod(left, elbowL, 0.062 * k, 0.05 * k),
        rod(elbowL, handL, 0.05 * k, 0.045 * k),
      ),
      ink: skinInk(seed + 4),
    },
    {
      field: join(
        0.02,
        rod(right, elbowR, 0.062 * k, 0.05 * k),
        rod(elbowR, handR, 0.05 * k, 0.045 * k),
      ),
      ink: skinInk(seed + 5),
    },
    ...locks,
  ]
}
// 溺れた人の腕一本。付け根が原点で、手が +x へ伸びる。指の代わりにも、裾の這う腕にも使う。
export const limbOf = () =>
  once('foe/crowd/arm', () => {
    const f = join(
      0.03,
      limb(0, 0, 0, 0.36, 0, 0.05, 0.085, 0.06),
      limb(0.36, 0, 0.05, 0.72, 0, 0, 0.06, 0.042),
    )
    const palm = join(
      0.02,
      ball(0.78, 0, -0.01, 0.075, 0.058, 0.035),
      ...[-0.045, -0.015, 0.018, 0.048].map((y) =>
        limb(0.82, y, -0.01, 0.93, y * 1.6, -0.05, 0.02, 0.0149),
      ),
      limb(0.75, 0.045, 0, 0.82, 0.11, -0.02, 0.02, 0.0149),
    )
    return sculpt(
      1 / 40,
      [-0.12, -0.14, -0.14],
      [0.98, 0.16, 0.16],
      [
        {
          field: f,
          ink: (x, y, z) => {
            // 袖の切れ端が付け根に残る。
            if (x < 0.2 + mottle(x, y, z, 14, 3) * 0.1)
              return shade(linen, z > 0.03 ? 0.5 : 0.25, 2)
            return shade(ramps.drowned, 0.42 + (mottle(x, y, z, 7, 4) - 0.5) * 0.4 + z, 3)
          },
        },
        { field: palm, ink: (x) => shade(ramps.drowned, x > 0.9 ? 0.2 : 0.58, 3) },
      ],
    )
  })
// 溺れた人の頭。首の付け根が原点で、顔は +x、口は開いたまま。lit は喉の奥が光る頭。
export const face = (variant: number, lit = false) =>
  once(`foe/crowd/face${variant}${lit ? 'lit' : ''}`, (): Volume => {
    const f = join(
      0.03,
      ball(0.0, 0, 0.16, 0.125, 0.105, 0.13),
      ball(0.05, 0, 0.09, 0.09, 0.075, 0.1),
      limb(0, 0, -0.1, 0, 0, 0.08, 0.06, 0.065),
    )
    const sockets = join(
      0,
      ball(0.115, -0.045, 0.17, 0.04, 0.03, 0.026),
      ball(0.115, 0.045, 0.165, 0.04, 0.032, 0.028),
    )
    const maw = ball(0.13, 0.008, 0.05, 0.06, 0.036, 0.05)
    const long = variant === 0 ? 0.42 : variant === 1 ? 0.26 : 0.1
    const cut = carved(f, sockets, maw)
    return sculpt(
      1 / 44,
      [-0.24, -0.2, -0.46],
      [0.2, 0.2, 0.34],
      [
        {
          field: cut,
          ink: skinInk(variant * 5 + 2),
        },
        { field: within(sockets, swell(f, -0.012)), ink: pit },
        { field: within(maw, swell(f, -0.02)), ink: lit ? molten(0.5) : pit },
        {
          field: within(
            join(
              0.03,
              swell(f, 0.02),
              limb(-0.09, -0.05, 0.16, -0.13, -0.07, 0.12 - long, 0.075, 0.03),
              limb(-0.02, 0.1, 0.14, -0.04, 0.12, 0.1 - long * 0.8, 0.045, 0.02),
            ),
            (x, y, z) =>
              Math.min(x - 0.035 + (z < 0.2 ? 0.03 : -0.03) + Math.sin(y * 40) * 0.01, 0.2),
          ),
          ink: variant === 2 ? clothInk(linen, 4) : hairInk(variant + 9),
        },
      ],
    )
  })

// 胴の先に寄り集まった大きな顔。頬がこけ、顎が外れ、濡れた髪の房が額から垂れる。
export const visage = (lit = false) =>
  once(`foe/crowd/visage${lit ? 'lit' : ''}`, (): Volume => {
    const f = join(
      0.035,
      ball(-0.03, 0.005, 0.17, 0.125, 0.1, 0.105),
      ball(0.045, 0, 0.13, 0.075, 0.082, 0.075),
      ball(0.055, -0.066, 0.1, 0.034, 0.028, 0.024),
      ball(0.05, 0.068, 0.106, 0.034, 0.028, 0.026),
      limb(0.02, -0.058, 0.07, 0.075, -0.03, -0.11, 0.026, 0.024),
      limb(0.02, 0.06, 0.07, 0.08, 0.02, -0.125, 0.026, 0.024),
      limb(0.075, -0.03, -0.11, 0.08, 0.025, -0.12, 0.03),
      limb(0.1, 0, 0.17, 0.135, 0.004, 0.095, 0.014, 0.02),
      limb(-0.03, 0, -0.14, -0.03, 0, 0.12, 0.062, 0.07),
    )
    const sockets = join(
        0,
        ball(0.125, -0.042, 0.142, 0.055, 0.031, 0.034),
        ball(0.125, 0.046, 0.136, 0.055, 0.034, 0.03),
      ),
      maw = ball(0.09, 0.002, -0.015, 0.09, 0.042, 0.078)
    // 髪は後ろ頭に貼り付き、一房だけが顔に掛かる。
    const locks = join(
      0.02,
      within(
        swell(f, 0.016),
        (x, y, z) => x + 0.07 - (z - 0.2) * 0.45 + 0.03 * Math.sin(y * 24 + z * 9),
      ),
      limb(-0.07, 0.07, 0.2, -0.05, 0.15, -0.2, 0.034, 0.008),
      limb(-0.1, -0.05, 0.2, -0.1, -0.09, -0.02, 0.04, 0.008),
      limb(-0.02, 0.05, 0.268, 0.085, 0.075, 0.16, 0.022, 0.012),
      limb(0.085, 0.075, 0.16, 0.085, 0.095, -0.06, 0.012, 0.008),
    )
    return sculpt(
      1 / 48,
      [-0.24, -0.17, -0.24],
      [0.19, 0.17, 0.34],
      [
        {
          field: carved(f, sockets, maw),
          ink: (x, y, z) =>
            shade(pallid, 0.68 + (mottle(x, y, z, 7, 7) - 0.5) * 0.5 - (z < 0.05 ? 0.12 : 0), 3),
        },
        { field: within(sockets, swell(f, -0.012)), ink: pit },
        { field: within(maw, swell(f, -0.012)), ink: (x) => (lit && x < 0.05 ? molten(0.9) : pit) },
        { field: locks, ink: hairInk(31) },
      ],
    )
  })
