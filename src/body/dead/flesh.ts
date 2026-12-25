import { once } from '../core/carvings.ts'
import { parts, type Build, type Piece } from '../core/figure.ts'
import { chain, frame } from '../core/rig.ts'
import { limb, mottle, sculpt, swell, within, type Layer } from '../core/sculpt.ts'
import { cloth, dull, grain, gore, rag, rust, skin, tint, trim } from './rot.ts'
import {
  armOf,
  chest,
  footOf,
  handOf,
  loins,
  shapes,
  shinOf,
  skullOf,
  thighOf,
  trunk,
  woundOf,
  type Frame,
  type Shape,
} from './shapes.ts'
import { hung, strip, type Cloth } from './strips.ts'
import { trades, type Trade } from './trades.ts'
import type { Garb } from './garb.ts'

// 体つきと仕事から、死者一体の部品を組む。同じ組み合わせは使い回す。
const made = new Map<string, Build>()
export const mold = (f: Frame, variant: number) => 7 + variant * 13 + f.length * 5
export function fleshed(f: Frame, trade: Trade | undefined, variant = 0): Build {
  const key = `dead/${f}/${trade ?? ''}/${variant}`
  let out = made.get(key)
  if (!out) made.set(key, (out = compose(key, f, trade && trades[trade], mold(f, variant))))
  return out
}
function compose(key: string, f: Frame, garb: Garb | undefined, seed: number): Build {
  const shape: Shape = shapes[f]
  const mailed = f === 'mailed'
  const cover = garb?.sleeve ?? cloth
  const plate = (field: Layer['field'], from: number, to: number): Layer => ({
    field: within(swell(field, 0.02), (_x, _y, z) => Math.max(z - from, to - z)),
    ink: rust(seed + 9),
  })
  const strips = garb ? garb.strips(seed) : flayedStrips
  return {
    bones: {
      hip: shape.thigh + shape.shin + 0.065,
      ankle: 0.065,
      apart: shape.apart,
      thigh: shape.thigh,
      shin: shape.shin,
      waist: 0.11,
      neck: [0, 0, 0.42],
      head: shape.head,
      shoulders: [
        [-0.005, -shape.shoulder, 0.35],
        [-0.005, shape.shoulder, 0.325],
      ],
      upper: shape.upper,
      fore: shape.fore,
      flow: 0,
    },
    parts: parts(key, {
      pelvis: () => {
        const { base, layers } = loins(f, seed)
        layers.push(
          ...(garb
            ? garb.hip(base, seed)
            : [
                {
                  field: within(swell(base, 0.013), (x, y, z) =>
                    Math.max(z - 0.055 - y * 0.25, -0.085 - z - x * 0.4),
                  ),
                  ink: tint(0x4d4438, 0.9),
                },
              ]),
        )
        return sculpt(grain, [-0.22, -0.24, -0.16], [0.22, 0.24, 0.13], layers)
      },
      torso: () => {
        const body = trunk(f),
          cut = woundOf(f)
        return sculpt(
          grain,
          [-0.3, -0.34, -0.13],
          [0.3, 0.34, 0.49],
          [...chest(f, seed, body, cut), ...(garb?.top(body, cut, seed) ?? [])],
        )
      },
      head: () => {
        const { skull, layers } = skullOf(f, seed)
        return sculpt(
          grain,
          [-0.26, -0.24, -0.3],
          [0.25, 0.24, 0.44],
          [...layers, ...(garb?.hat(skull, seed) ?? [])],
        )
      },
      arm: (side) => {
        const n = shape.upper
        const { field, layers } = armOf(f, seed, side)
        const long = Math.min(1.08, garb?.sleeves[side < 0 ? 0 : 1] ?? 0)
        if (long > 0)
          layers.push({
            field: within(
              limb(0, 0, 0.01, -0.01, 0, -n, 0.036 * shape.arm + 0.02, 0.03 * shape.arm + 0.02),
              (x, y, z) => -n * long + mottle(x, y, 0, 30, seed) * 0.05 - z,
            ),
            ink: rag(cover, seed + 31 + side, 0.14),
          })
        if (mailed) layers.push(plate(field, 0.08, -0.13))
        return sculpt(grain, [-0.13, -0.13, -n - 0.08], [0.13, 0.13, 0.12], layers)
      },
      hand: (side, grip) => {
        const n = shape.fore
        const { field, layers } = handOf(f, seed, side, grip)
        const long = (garb?.sleeves[side < 0 ? 0 : 1] ?? 0) - 1
        if (long > 0.1)
          layers.push({
            // 袖口は広がって垂れる。
            field: within(
              limb(0, 0, 0.02, 0, 0, -n, 0.032 * shape.arm + 0.016, 0.052),
              (x, y, z) => -n * long + mottle(x, y, 0, 30, seed + 2) * 0.05 - z,
            ),
            ink: rag(cover, seed + 33 + side, 0.12),
          })
        if (mailed) layers.push(plate(field, -0.03, -n * 0.8))
        return sculpt(grain, [-0.11, -0.11, -n - 0.22], [0.13, 0.11, 0.08], layers)
      },
      thigh: (side) => {
        const n = shape.thigh
        const { field, layers } = thighOf(f, seed, side)
        const long = Math.min(1.05, garb?.hose[side < 0 ? 0 : 1] ?? 0)
        if (long > 0)
          layers.push({
            field: within(
              swell(field, 0.012),
              (x, y, z) => -n * long + mottle(x, y, 0, 26, seed) * 0.06 - z,
            ),
            ink: rag((v) => trim(v * 0.75), seed + 51 + side, 0.08),
          })
        if (mailed) layers.push(plate(field, -n + 0.06, -n - 0.05))
        return sculpt(grain, [-0.13, -0.13, -n - 0.08], [0.13, 0.13, 0.11], layers)
      },
      shin: (side) => {
        const n = shape.shin
        const { field, layers } = shinOf(f, seed, side)
        const long = (garb?.hose[side < 0 ? 0 : 1] ?? 0) - 1
        if (long > 0.1)
          layers.push({
            field: within(
              swell(field, 0.013),
              (x, y, z) => -n * long + mottle(x, y, 0, 26, seed) * 0.06 - z,
            ),
            ink: rag((v) => trim(v * 0.75), seed + 53 + side, 0.08),
          })
        if (garb?.shod)
          layers.push({
            field: within(swell(field, 0.016), (_x, _y, z) => z + n * (mailed ? 0.05 : 0.45)),
            ink: mailed
              ? rust(seed + 12)
              : (x, y, z) => tint(0x2c2023, 1 + mottle(x, y, z, 6, seed) * 0.5, 2),
          })
        return sculpt(grain, [-0.11, -0.11, -n - 0.05], [0.12, 0.11, 0.08], layers)
      },
      foot: () => sculpt(grain, [-0.09, -0.07, -0.08], [0.17, 0.07, 0.06], footOf(f, !!garb?.shod)),
    }),
    trail: hangings(key, seed, strips, garb),
  }
}
function hangings(
  key: string,
  seed: number,
  cloths: readonly Cloth[],
  garb: Garb | undefined,
): Build['trail'] {
  const hang = hung(cloths.map((c, i) => strip(`${key}/${i}`, seed, c)))
  const gear = garb?.gear
  return gear ? (p, bobs, dt) => [...hang(p, bobs, dt), ...gear(p, bobs, dt)] : hang
}
const wetHair = tint(0x17131a, 1.2, 4)
// 走る死者に残った髪と、剥がれて垂れた背中の皮。走ると後ろへ流れる。
const flayedStrips: Cloth[] = [
  {
    on: 'head',
    from: [-0.07, 0.03, 0.25],
    to: [-0.13, 0.05, -0.17],
    wide: 0.035,
    ink: wetHair,
    pull: 30,
    most: 1.9,
  },
  {
    on: 'head',
    from: [-0.03, -0.055, 0.24],
    to: [-0.07, -0.09, -0.06],
    wide: 0.02,
    ink: wetHair,
    pull: 38,
    most: 1.9,
  },
  {
    from: [-0.08, 0.03, 0.02],
    to: [-0.12, 0.05, -0.36],
    wide: 0.06,
    ink: dull(0x4d4438),
    pull: 40,
  },
  {
    on: 'torso',
    from: [-0.11, 0.05, 0.3],
    to: [-0.16, 0.08, -0.14],
    wide: 0.055,
    ink: (_x, y) => (Math.abs(y) > 0.035 ? gore(1.2) : skin(0.8)),
    pull: 40,
  },
]
// 腰から下を失った切り口。背骨の先と裂けた服だけを残す。
export const severed = () =>
  once('dead/severed', () =>
    sculpt(
      grain,
      [-0.16, -0.17, -0.42],
      [0.16, 0.17, 0.08],
      [
        {
          field: limb(0, 0, 0, 0, 0, -0.03, 0.11, 0.07),
          ink: (x, y, z) => (mottle(x, y, z, 14, 3) > 0.6 ? dull(0x120a12) : gore(1)),
        },
        ...[0, 1, 2, 3, 4].map((i) => ({
          field: limb(
            -0.02 + i * 0.004,
            i * 0.008,
            -0.05 - i * 0.055,
            -0.02,
            i * 0.01,
            -0.07 - i * 0.055,
            0.024 - i * 0.002,
          ),
          ink: tint(0x9c9076, 1.2 - i * 0.08, 1),
        })),
      ],
    ),
  )
export const severedAt = (hips: number[]): Piece => [severed(), chain(hips, frame(0, 0, 0.02))]
