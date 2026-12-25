import { bone, dull, gore, hot, meat, pale, pit, raw, warm } from './rot.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  slab,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'

// 死者の体つき。関節を原点に、骨は下へ伸びる形に彫る。人の体より腕と首を長く、胴を細くする。
export type Shape = {
  // 胴の幅と厚み、腹の出方、背の曲がり。
  wide: number
  deep: number
  belly: number
  hump: number
  // 腕と脚の太さ、長さ。
  arm: number
  leg: number
  thigh: number
  shin: number
  upper: number
  fore: number
  shoulder: number
  apart: number
  head: number
  size: number
  // 位相が一周する間に進む距離（m）。
  pace: number
  lost?: readonly string[]
}
const thin: Shape = {
  wide: 0.96,
  deep: 0.9,
  belly: 0,
  hump: 0,
  arm: 0.95,
  leg: 1,
  thigh: 0.44,
  shin: 0.42,
  upper: 0.29,
  fore: 0.27,
  shoulder: 0.165,
  apart: 0.078,
  head: 1.06,
  size: 1,
  pace: 0.88,
}
export const shapes = {
  // 痩せた体。
  thin,
  // 小柄で肩の狭い体。
  slight: { ...thin, wide: 0.88, deep: 0.84, shoulder: 0.15, pace: 0.72, size: 0.96 },
  // 膨れた体。
  stout: {
    ...thin,
    wide: 1.12,
    deep: 1.25,
    belly: 1,
    arm: 1.35,
    leg: 1.35,
    thigh: 0.41,
    shin: 0.38,
    shoulder: 0.19,
    apart: 0.1,
    pace: 0.95,
  },
  // 背骨の曲がった体。
  bowed: { ...thin, hump: 1 },
  // 大柄な体。肩が広く、腕が膝まで届く。
  broad: {
    ...thin,
    wide: 1.36,
    deep: 1.28,
    arm: 1.5,
    leg: 1.4,
    thigh: 0.46,
    shin: 0.43,
    upper: 0.33,
    fore: 0.31,
    shoulder: 0.225,
    apart: 0.1,
    head: 0.96,
    size: 1.1,
    pace: 1.05,
  },
  // 片腕を肩から失った体。
  maimed: { ...thin, wide: 0.92, lost: ['armL'], pace: 0.8 },
  // 鎧を着たままの体。
  mailed: { ...thin, wide: 1.14, deep: 1.16, arm: 1.12, leg: 1.12, shoulder: 0.19, pace: 0.8 },
  // 皮がなく、手足の長い体。
  flayed: {
    ...thin,
    wide: 1.02,
    deep: 0.95,
    arm: 0.9,
    thigh: 0.47,
    shin: 0.46,
    upper: 0.315,
    fore: 0.31,
  },
} satisfies Record<string, Shape>
export type Frame = keyof typeof shapes
const fleshOf = (f: Frame, seed: number): Ink => (f === 'flayed' ? raw(seed) : pale(seed))
// 倒れている間に血が下がり、手足の先へ向かって暗い紫になる。
const livid =
  (ink: Ink, from: number, to: number, seed: number): Ink =>
  (x, y, z, d) => {
    const t = (from - z) / (from - to) + (mottle(x, y, z, 12, seed) - 0.5) * 0.35
    if (t > 0.72) return dull(0x33202c, 2)
    if (t > 0.4) return dull(0x5b4250, 1)
    return ink(x, y, z, d)
  }

export type Skull = { skull: Field; layers: Layer[] }
// 口は顎が外れて縦に開き、目は黒い穴にする。小さく映っても顔の三つの穴が読める大きさにする。
export function skullOf(f: Frame, seed: number): Skull {
  const flayed = f === 'flayed'
  const slack = flayed ? 0.075 : 0.045
  const ink = fleshOf(f, seed)
  const skull = join(
    0.03,
    ball(-0.005, 0, 0.215, 0.098, 0.075, 0.096),
    ball(0.05, 0, 0.165, 0.052, 0.05, 0.06),
  )
  const jaw = join(
    0.012,
    limb(0.01, 0.05, 0.13, 0.075, 0.03, 0.085 - slack, 0.017, 0.017),
    limb(0.01, -0.05, 0.13, 0.075, -0.03, 0.085 - slack, 0.017, 0.017),
    limb(0.075, 0.03, 0.085 - slack, 0.075, -0.03, 0.085 - slack, 0.02),
  )
  const neck = join(
    0.02,
    limb(-0.03, 0, -0.05, -0.015, 0, 0.15, 0.037, 0.034),
    limb(-0.01, 0.03, -0.03, 0.0, 0.04, 0.13, 0.015),
    limb(-0.01, -0.03, -0.03, 0.0, -0.04, 0.13, 0.015),
  )
  const throat = join(
    0.01,
    ball(0.055, 0, 0.1 - slack * 0.4, 0.046, 0.034, 0.047 + slack * 0.5),
    ball(0.1, 0, 0.11, 0.025, 0.026, 0.035),
  )
  const eyes = [1, -1].map((s) => ball(0.092, 0.034 * s, 0.208, 0.032, 0.0225, 0.025))
  const torn = meat(seed)
  // 頭骨の割れ目の奥で、神の血が光る。
  const cracked: Ink = (x, y, z, d) => {
    const crack = Math.abs(y - 0.02 + Math.sin(x * 38) * 0.014 + Math.sin(x * 91) * 0.006)
    if (z > 0.2 && crack < 0.009) return warm
    if (z > 0.2 && crack < 0.022) return pit
    if (z < 0.2 && x < 0.05) return torn(x, y, z, d)
    return mottle(x, y, z, 13, seed) > 0.66 ? gore(1.3) : bone(0.95)
  }
  return {
    skull,
    layers: [
      { field: neck, ink },
      { field: jaw, ink },
      // 喉の奥で神の血が光る。小さく映っても、生きた人と見分けられる。
      { field: throat, ink: (x) => (x < 0.066 ? hot : x < 0.084 ? warm : pit) },
      { field: carved(skull, ...eyes, throat), ink: flayed ? cracked : ink },
      {
        field: within(join(0, ...eyes.map((e) => swell(e, -0.004))), swell(skull, -0.008)),
        ink: pit,
      },
      {
        field: slab(0.092, 0, 0.128, 0.013, 0.03, 0.0125),
        ink: (_x, y) => (Math.floor((y + 1) * 60) % 2 ? bone(1.3) : pit),
      },
    ],
  }
}

export function trunk(f: Frame): Field {
  const { wide: w, deep: d, belly, hump } = shapes[f]
  const back = hump ? -0.07 : f === 'flayed' ? -0.03 : 0
  const cage = lathe(
    [
      [-0.07, 0.078, 0.112 * w],
      belly ? [0.02, 0.15, 0.16, 0.045] : [0.02, 0.056 * d * 1.1, 0.074 * w, -0.01],
      belly ? [0.1, 0.165, 0.17, 0.045] : [0.1, 0.07 * d, 0.095 * w, back * 0.4],
      [0.24, 0.112 * d, 0.142 * w, back],
      [0.34, 0.08 * d, 0.135 * w, back],
      [0.4, 0.04, 0.05, back * 0.5],
      [0.45, 0.034, 0.036],
    ],
    2.2,
  )
  // 肩は片方だけ落とす。
  const yoke = join(
    0.04,
    limb(back, -0.17 * w, 0.355, back, 0, 0.375, 0.042, 0.038),
    limb(back, 0.17 * w, 0.32, back, 0, 0.375, 0.042, 0.038),
  )
  const spine = [0.02, 0.09, 0.16, 0.23, 0.3, 0.37].map((z) =>
    ball(back * (z > 0.15 ? 1 : 0.4) - 0.088 * d, 0, z, 0.024, 0.02, 0.022),
  )
  const all = join(0.045, cage, yoke, join(0, ...spine))
  return hump ? join(0.08, all, ball(-0.13, 0.02, 0.31, 0.1, 0.12, 0.11)) : all
}
// 胸や腹の裂け目。中で神の血が光る。
export const woundOf = (f: Frame): Field =>
  f === 'flayed'
    ? join(0.01, ball(0.1, -0.02, 0.2, 0.07, 0.045, 0.075), ball(0.08, 0.01, 0.1, 0.05, 0.03, 0.06))
    : f === 'stout'
      ? limb(0.2, -0.05, 0.16, 0.22, 0.04, 0, 0.03, 0.02)
      : limb(0.11 * shapes[f].deep, 0.05, 0.28, 0.12, 0.02, 0.15, 0.03, 0.018)
export function chest(f: Frame, seed: number, body: Field, cut: Field): Layer[] {
  const flayed = f === 'flayed'
  const own = flayed ? meat(seed) : fleshOf(f, seed)
  const ribbed: Ink = (x, y, z, d) => {
    if (f !== 'stout' && z > 0.08 && z < 0.31 && Math.abs(y) > 0.018) {
      // 肋は体の向きへ弧を描く、太い線で見せる。
      const v = (z + Math.abs(y) * 0.35 + (x < 0 ? 0.02 : 0)) / 0.052
      if (v - Math.floor(v) < 0.42) return flayed ? pit : dull(0x35222f, 1)
      if (flayed) return bone(1.45)
    }
    return own(x, y, z, d)
  }
  return [
    { field: carved(body, cut), ink: ribbed },
    {
      field: within(swell(cut, 0.014), swell(body, 0.002)),
      ink: (x, y, z) => (cut(x, y, z) < -0.004 ? 0 : gore(1.2)),
    },
    {
      field: within(swell(cut, 0.004), swell(body, -0.022)),
      ink: (x, y, z) => (cut(x, y, z) < -0.016 ? hot : warm),
    },
  ]
}
export function loins(f: Frame, seed: number): { base: Field; layers: Layer[] } {
  const { belly, wide } = shapes[f]
  const fat = belly * 0.05 + Math.max(0, wide - 1.1) * 0.05
  const base = join(
    0.05,
    lathe([
      [-0.13, 0.07 + fat * 0.6, 0.1 + fat * 0.6],
      [-0.03, 0.088 + fat, 0.125 + fat],
      [0.1, 0.062 + fat, 0.085 + fat],
    ]),
    ball(0.035, 0.09, 0.02, 0.035, 0.03, 0.045),
    ball(0.035, -0.09, 0.02, 0.035, 0.03, 0.045),
  )
  return { base, layers: [{ field: base, ink: fleshOf(f, seed + 20) }] }
}
type Limb = { field: Field; layers: Layer[] }
export function armOf(f: Frame, seed: number, side: number): Limb {
  const { arm: r, upper: n } = shapes[f]
  const field = join(
    0.02,
    limb(0, 0, 0, 0, 0, -n, 0.036 * r, 0.027 * r),
    ball(0, 0, 0, 0.05 * r),
    ball(0, 0, -n, 0.034 * r),
  )
  return { field, layers: [{ field, ink: fleshOf(f, seed + 30 + side) }] }
}
// 指は長く、爪の先を暗くする。
export function handOf(f: Frame, seed: number, side: number, grip: boolean): Limb {
  const { arm, fore: n } = shapes[f]
  const r = arm > 1.2 ? 1.3 : 0.95
  const flayed = f === 'flayed'
  const field = join(
    0.014,
    limb(0, 0, 0, 0, 0, -0.1, 0.031 * r, 0.029 * r),
    limb(0, 0, -0.1, 0, 0, -n, 0.029 * r, 0.02),
    slab(0.004, 0, -n - 0.035, 0.018, 0.035, 0.04, 0.015),
  )
  const fingers = join(
    0.004,
    ...[-1.5, -0.5, 0.5, 1.5].map((v, i) =>
      grip
        ? join(
            0,
            limb(0.006, v * 0.02, -n - 0.06, 0.05, v * 0.022, -n - 0.075, 0.0149),
            limb(0.05, v * 0.022, -n - 0.075, 0.048, v * 0.02, -n - 0.03, 0.0149),
          )
        : join(
            0,
            limb(0.006, v * 0.02, -n - 0.065, 0.035, v * 0.029, -n - 0.125, 0.0149),
            limb(
              0.035,
              v * 0.029,
              -n - 0.125,
              0.022 + (i % 2) * 0.018,
              v * 0.033,
              -n - 0.19 + (i % 3) * 0.015,
              0.0149,
            ),
          ),
    ),
    limb(0.01, -0.03 * side, -n - 0.02, 0.05, -0.055 * side, -n - 0.09, 0.0149),
  )
  const own = fleshOf(f, seed + 40 + side)
  return {
    field,
    layers: [
      {
        field,
        // 皮のない死者の手は、肘の先から血に浸かっている。
        ink: flayed
          ? (x, y, z, d) => (z < -n * 0.62 ? gore(1.3) : own(x, y, z, d))
          : livid(own, -0.1, -n - 0.12, seed),
      },
      {
        field: fingers,
        ink: (_x, _y, z) =>
          z < -n - 0.14 ? dull(0x2a1a20, 2) : flayed ? gore(1.5) : dull(0x523b48, 1),
      },
    ],
  }
}
export function thighOf(f: Frame, seed: number, side: number): Limb {
  const { leg: r, thigh: n } = shapes[f]
  const field = join(
    0.03,
    limb(0, 0, 0, 0, 0, -n, 0.062 * r, 0.036 * r),
    ball(0.006, 0, -n, 0.044 * r, 0.041 * r, 0.044),
  )
  return { field, layers: [{ field, ink: fleshOf(f, seed + 50 + side) }] }
}
export function shinOf(f: Frame, seed: number, side: number): Limb {
  const { leg: r, shin: n } = shapes[f]
  const field = join(
    0.02,
    limb(0, 0, 0, -0.008, 0, -n, 0.036 * r, 0.022 * r),
    ball(-0.02, 0, -0.12, 0.034 * r, 0.034 * r, 0.09),
  )
  const own = fleshOf(f, seed + 60 + side)
  const layers: Layer[] = [{ field, ink: f === 'flayed' ? own : livid(own, -0.02, -n - 0.1, seed) }]
  // 折れた脛の骨が突き出す。
  if ((f === 'flayed' || f === 'thin') && side > 0)
    layers.push(
      { field: ball(0.02, 0.02, -n * 0.6, 0.032), ink: gore(1.1) },
      {
        field: limb(0.01, 0.01, -n * 0.66, 0.07, 0.05, -n * 0.46, 0.017, 0.0149),
        ink: bone(1.4),
      },
    )
  return { field, layers }
}
export function footOf(f: Frame, shod: boolean): Layer[] {
  const field = join(
    0.02,
    limb(-0.045, 0, -0.04, 0.09, 0, -0.045, 0.027, 0.022),
    limb(0, 0, 0.02, 0, 0, -0.03, 0.026),
    ...[-1, 0, 1].map((v) => limb(0.09, v * 0.02, -0.045, 0.14, v * 0.03, -0.052, 0.0149)),
  )
  return [
    {
      field: shod ? swell(field, 0.012) : field,
      ink: shod ? dull(0x2c2023, 2) : f === 'flayed' ? gore(1.2) : dull(0x3a2630, 2),
    },
  ]
}
