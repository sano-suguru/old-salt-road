import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  type Field,
  type Ink,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { pit, ramps, shade, type Ramp } from './ink.ts'
import { bald as bare, hide, layer, rough, weave } from './skin.ts'

// 間借り人の部品。骨は原点から下へ伸び、胴は腰から首へ上る。x が腹の側。
const grain = 0.027,
  fine = 5
export const span = { upper: 0.64, fore: 0.7, thigh: 0.56, shin: 0.56, trunk: 0.66 } as const
const skin: Ramp = [0x1b1822, 0x7d766e, 0xd9d0bc]
const limbs: Ramp = [0x18151d, 0x655c57, 0xb3a693]
const sore: Ramp = [0x1a0f16, 0x583b3c, 0x8f6a5c]
const lime: Ramp = [0x2b2a30, 0x857f74, 0xc6beac]
const linen: Ramp = [0x15131a, 0x524a42, 0x9c8e74]
const flesh = (seed: number, base = 0.55) => hide(limbs, sore, seed, base, fine)
// 背には、張り付いていた天井の漆喰が残る。
const caked =
  (under: Ink, seed: number, edge = 0): Ink =>
  (x, y, z, d) =>
    x < edge + 0.12 * (mottle(x, y, z, 7, seed) - 0.5) && mottle(x, y, z, 4, seed + 3) > 0.52
      ? shade(lime, 0.6 + (mottle(x, y, z, 14, seed + 5) - 0.5) * 0.6)
      : under(x, y, z, d)
const bony = (seed: number, base = 0.7) => bare(lime, seed, base, fine)
const bone = (
  n: number,
  a: number,
  mid: number,
  b: number,
  seed: number,
  side: number,
  knob: number,
): Volume =>
  sculpt(
    grain,
    [-0.16, -0.16, -n - 0.1],
    [0.16, 0.16, 0.12],
    [
      layer(
        rough(
          join(
            0.05,
            limb(0, 0, 0, 0.012, 0.012 * side, -n * 0.55, a, mid),
            limb(0.012, 0.012 * side, -n * 0.55, 0, 0, -n, mid, b),
            // 皮の下に、筋が片側だけ残る。
            limb(-0.03, 0.02 * side, -0.04, -0.035, 0, -n * 0.5, mid * 0.9, 0.022),
            ball(-0.015, 0, -n + 0.01, knob, knob * 0.95, knob * 1.35),
          ),
          seed,
          0.03,
          7,
        ),
        flesh(seed + 1),
      ),
    ],
  )
// 開いた手と、曲げて掛ける手。指は掌の倍ほど長い。
function hand(hook: number, seed: number): Volume {
  const list: Field[] = [
    ball(0, 0, -0.03, 0.036, 0.05, 0.06),
    ball(0.005, 0, -0.09, 0.03, 0.058, 0.05),
  ]
  for (const [i, v] of [-1.5, -0.55, 0.45, 1.5].entries()) {
    const n = 0.24 - Math.abs(v) * 0.025 + (i % 2) * 0.02,
      y = v * 0.034,
      spread = v * 0.05 * (1 - hook * 0.4)
    const knee = [0.02 + hook * 0.05, y + spread * 0.5, -0.12 - n * 0.42] as const
    list.push(
      limb(0, y, -0.1, ...knee, 0.021, 0.018),
      limb(
        ...knee,
        knee[0] + n * 0.62 * Math.sin(hook * 1.5),
        y + spread,
        knee[2] - n * 0.62 * Math.cos(hook * 1.5),
        0.019,
        0.009,
      ),
    )
  }
  list.push(
    limb(0, -0.04, -0.05, 0.05, -0.1, -0.12, 0.022, 0.017),
    limb(0.05, -0.1, -0.12, 0.075 + 0.02 * hook, -0.1, -0.2, 0.017, 0.009),
  )
  return sculpt(
    0.022,
    [-0.08, -0.2, -0.42],
    [0.28, 0.2, 0.06],
    [layer(join(0.02, ...list), flesh(seed, 0.64))],
  )
}
const foot = (): Volume =>
  sculpt(
    grain,
    [-0.09, -0.1, -0.09],
    [0.3, 0.1, 0.08],
    [
      layer(
        join(
          0.03,
          limb(-0.05, 0, -0.03, 0.14, 0, -0.02, 0.036, 0.04),
          limb(0, 0, 0.02, 0.1, 0, 0, 0.036, 0.034),
          ...[-1.3, -0.4, 0.5, 1.3].map((v) =>
            limb(0.13, v * 0.024, -0.02, 0.24 - Math.abs(v) * 0.02, v * 0.045, -0.045, 0.02, 0.01),
          ),
        ),
        flesh(40, 0.6),
      ),
    ],
  )
// 前の開いた寝間着。
const slit: Field = (x, y, z) =>
  0.11 -
  Math.abs(y - 0.03) +
  0.1 * (mottle(0, y, z, 6, 9) - 0.5) -
  (x < 0.02 ? 0.4 : 0) -
  Math.max(0, z - 0.5) * 0.6
// 腰から首の付け根まで。寝間着が背に張り付き、腹の側は肋骨が浮く。
export const nape = [0.02, 0, 0.72] as const
export const shoulder = [0.0, 0.185, 0.6] as const
function trunk(): Volume {
  const ribs: Field[] = [],
    knobs: Field[] = []
  for (let i = 0; i < 6; i++) {
    const z = 0.26 + i * 0.058,
      r = 0.12 + 0.04 * Math.sin((i + 1) * 0.5)
    for (const s of [-1, 1])
      ribs.push(
        limb(
          -0.05,
          r * s,
          z + 0.01,
          0.07,
          r * 0.86 * s,
          z - 0.02 - 0.006 * ((i * 3 + s) % 3),
          0.018,
          0.016,
        ),
        limb(0.07, r * 0.86 * s, z - 0.02, 0.115, 0.02 * s, z - 0.045, 0.016, 0.012),
      )
  }
  for (let i = 0; i < 9; i++)
    knobs.push(ball(-0.115, 0.006 * (i % 3), 0.02 + i * 0.078, 0.026, 0.022, 0.026))
  const shell = lathe([
    [-0.07, 0.075, 0.12, 0],
    [0.06, 0.085, 0.13, -0.01],
    [0.2, 0.06, 0.095, -0.03],
    [0.36, 0.105, 0.14, 0],
    [0.52, 0.11, 0.165, 0],
    [0.62, 0.075, 0.15, -0.01],
    [0.7, 0.05, 0.06, 0],
  ])
  const gown = lathe([
    [-0.16, 0.16, 0.2, -0.02],
    [0.05, 0.13, 0.175, -0.03],
    [0.22, 0.105, 0.14, -0.045],
    [0.5, 0.135, 0.195, -0.03],
    [0.66, 0.09, 0.17, -0.03],
  ])
  return sculpt(
    grain,
    [-0.24, -0.3, -0.24],
    [0.2, 0.3, 0.8],
    [
      layer(join(0.015, ...ribs), bony(50, 0.6)),
      layer(join(0.012, ...knobs), bony(52, 0.56)),
      layer(
        rough(
          carved(
            gown,
            (x, y, z) => gown(x, y, z) + 0.03,
            (x, y, z) => slit(x, y, z),
          ),
          53,
          0.05,
          5,
        ),
        caked(weave(linen, 54, 0.52, 0.12, fine), 55, -0.05),
      ),
      layer(
        rough(
          join(
            0.05,
            shell,
            limb(0, 0.05, 0.6, 0, 0.185, 0.6, 0.055, 0.056),
            limb(0, -0.05, 0.6, 0, -0.185, 0.6, 0.055, 0.056),
            limb(0, 0.05, 0, 0, 0.12, -0.02, 0.07, 0.068),
            limb(0, -0.05, 0, 0, -0.12, -0.02, 0.07, 0.068),
          ),
          56,
          0.03,
          7,
        ),
        caked(flesh(57, 0.46), 58, -0.03),
      ),
    ],
  )
}
// 顎の外れた長い顔。原点は首の付け根、x が前。
function head(): Volume {
  const skull = join(
    0.05,
    ball(-0.02, 0, 0.17, 0.115, 0.09, 0.115),
    limb(0.05, 0, 0.14, 0.075, 0.004, 0.03, 0.07, 0.05),
    limb(0.085, 0.05, 0.13, 0.03, 0.075, 0.13, 0.022, 0.022),
    limb(0.085, -0.055, 0.12, 0.03, -0.075, 0.13, 0.022, 0.022),
    limb(0.095, 0, 0.19, 0.125, 0.004, 0.1, 0.018, 0.022),
    limb(-0.02, 0, 0.08, 0, 0, -0.04, 0.05, 0.045),
  )
  const eyes = join(
      0,
      ball(0.115, 0.043, 0.155, 0.04, 0.028, 0.026),
      ball(0.115, -0.042, 0.15, 0.04, 0.026, 0.031),
    ),
    cheeks = join(
      0,
      ball(0.095, 0.075, 0.07, 0.035, 0.026, 0.045),
      ball(0.095, -0.075, 0.07, 0.035, 0.026, 0.045),
    ),
    mouth = ball(0.12, 0.002, 0.015, 0.06, 0.04, 0.05)
  return sculpt(
    0.02,
    [-0.17, -0.14, -0.1],
    [0.18, 0.14, 0.32],
    [
      layer(join(0, eyes, mouth), () => pit),
      layer(carved(skull, eyes, cheeks, mouth), (x, y, z, d) => {
        const v = mottle(x, y, z, 12, 61)
        if (x < -0.03 + 0.05 * v && z > 0.08) return shade(ramps.hair, 0.4 + v * 0.4, 1)
        return shade(
          skin,
          0.86 - (d > 0.02 ? 0.2 : 0) - Math.max(0, 0.05 - z) * 3 + (v - 0.5) * 0.3,
          2,
        )
      }),
    ],
  )
}
const jaw = (): Volume =>
  sculpt(
    0.02,
    [-0.04, -0.09, -0.1],
    [0.15, 0.09, 0.05],
    [
      layer(
        join(
          0.02,
          limb(0, 0.06, 0, 0.09, 0.035, -0.05, 0.02, 0.022),
          limb(0, -0.06, 0, 0.09, -0.035, -0.05, 0.02, 0.022),
          limb(0.09, -0.035, -0.05, 0.09, 0.035, -0.05, 0.026, 0.026),
        ),
        (x, y, z) => shade(skin, 0.66 + (mottle(x, y, z, 14, 66) - 0.5) * 0.4, 1),
      ),
    ],
  )
// 垂れる髪と布の切れ端。
export const lock = { hair: 0.52, wisp: 0.34, hem: 0.74, strip: 0.6 } as const
type Lock = keyof typeof lock
function strand(name: Lock, seed: number): Volume {
  const n = lock[name],
    cloth = name === 'hem' || name === 'strip',
    w = { hair: 0.05, wisp: 0.028, hem: 0.19, strip: 0.06 }[name]
  const sheet: Field = (x, y, z) => {
    const t = -z / n,
      wave = 0.03 * Math.sin(z * 11 + seed + y * 9),
      half =
        w * (1 - (cloth ? 0.25 : 0.7) * t) * (0.8 + 0.4 * mottle(0, y > 0 ? 9 : 0, z, 9, seed)),
      hem = -n * (0.65 + 0.35 * mottle(0, y, 0, cloth ? 14 : 40, seed + 3))
    return Math.max(
      Math.abs(x - wave) - (cloth ? 0.018 : 0.022),
      Math.abs(y - wave * 0.6) - half,
      z,
      hem - z,
    )
  }
  return sculpt(
    0.022,
    [-0.09, -w - 0.06, -n],
    [0.09, w + 0.06, 0.03],
    [
      layer(
        sheet,
        cloth
          ? weave(linen, 90 + seed, 0.5, 0.16, fine)
          : (x, y, z) =>
              shade(ramps.hair, 0.42 + (mottle(x * 3, y * 3, z * 0.3, 16, seed) - 0.5) * 0.8, 1),
      ),
    ],
  )
}
const makers = {
  upperL: () => bone(span.upper, 0.05, 0.036, 0.03, 1, -1, 0.043),
  upperR: () => bone(span.upper, 0.048, 0.034, 0.03, 4, 1, 0.046),
  foreL: () => bone(span.fore, 0.04, 0.034, 0.024, 7, -1, 0.03),
  foreR: () => bone(span.fore, 0.038, 0.032, 0.024, 10, 1, 0.03),
  thighL: () => bone(span.thigh, 0.07, 0.05, 0.036, 13, -1, 0.05),
  thighR: () => bone(span.thigh, 0.068, 0.048, 0.036, 16, 1, 0.052),
  shinL: () => bone(span.shin, 0.045, 0.036, 0.024, 19, -1, 0.03),
  shinR: () => bone(span.shin, 0.044, 0.034, 0.024, 22, 1, 0.03),
  open: () => hand(0.25, 30),
  hook: () => hand(1, 33),
  foot,
  trunk,
  head,
  jaw,
  hair: () => strand('hair', 1),
  wisp: () => strand('wisp', 2),
  hem: () => strand('hem', 3),
  strip: () => strand('strip', 4),
}
export type Bit = keyof typeof makers
export const tenant = (name: Bit) => once(`lodger/${name}`, makers[name])
