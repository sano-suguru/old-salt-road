import { once } from '../../core/carvings.ts'
import { bone, tint } from '../../core/ink.ts'
import type { Vec } from '../../core/rig.ts'
import {
  ball,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  within,
  type Field,
  type Ink,
  type Layer,
  type Ring,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import type { LimbParts } from './rig.ts'

// 獣の形と毛色を作る道具。
// 前後に長い胴や首。輪は [x, 縦の半径, 横の半径, 上下の中心, 左右の中心]。
export function hull(rings: readonly Ring[], square = 2): Field {
  const f = lathe(rings, square)
  return (x, y, z) => f(z, y, x)
}
// 下へ伸びる骨と肉。輪は付け根から先へ [下がった長さ, 前後, 左右, 前後のずれ, 左右のずれ]。
export const shank = (rings: readonly Ring[]): Field =>
  lathe(rings.map(([d, ...r]): Ring => [-d, ...r]).toReversed())
// 点をつないで先へ細くなる、伸びすぎた骨や爪。
export const spur = (points: readonly Vec[], thick: number, thin: number): Field => {
  const width = (i: number) => thick + ((thin - thick) * i) / (points.length - 1)
  return join(
    0,
    ...points.slice(1).map((b, i) => limb(...points[i]!, ...b, width(i), width(i + 1))),
  )
}
export const mirrored = (f: Field, side: number): Field => (side > 0 ? f : (x, y, z) => f(x, -y, z))
const flipped = (layers: readonly Layer[], side: number): Layer[] =>
  side > 0
    ? [...layers]
    : layers.map(({ field, ink }) => ({
        field: mirrored(field, -1),
        ink: typeof ink === 'number' ? ink : (x, y, z, d) => ink(x, -y, z, d),
      }))
type Box = readonly [lo: readonly [number, number, number], hi: readonly [number, number, number]]
export const part =
  (key: string, unit: number, box: Box, layers: () => readonly Layer[]) => (): Volume =>
    once(`beast/${key}`, () => sculpt(unit, box[0], box[1], layers()))
// 左右で一組の部品。右側の形だけを書く。
export const both = (
  key: string,
  unit: number,
  box: Box,
  layers: (side: number) => readonly Layer[],
): readonly [() => Volume, () => Volume] => {
  const [lo, hi] = box
  return [
    part(
      `${key}/l`,
      unit,
      [
        [lo[0], -hi[1], lo[2]],
        [hi[0], -lo[1], hi[2]],
      ],
      () => flipped(layers(-1), -1),
    ),
    part(`${key}/r`, unit, box, () => layers(1)),
  ]
}
// 大きな面を静かにした毛並み。背から腹へ暗くし、流れに沿った太い束だけを見せる。
export type Coat = {
  ink: (v: number) => number
  seed: number
  // 毛束の向き（x に対する z の傾き）と強さ。
  slope?: number
  rough?: number
  dark?: number
}
export const coat =
  ({ ink, seed, slope = 0.5, rough = 0.2, dark = 0 }: Coat): Ink =>
  (x, y, z, d) => {
    const flow = mottle((x * slope + z) * 1.6, y * 1.2, (x - z * slope) * 0.45, 22, seed)
    const wide = mottle(x, y, z, 5, seed + 3)
    const lock = flow > 0.68 ? 1 : flow < 0.28 ? -1.2 : 0
    return ink((d > 0.05 ? 0.8 : 1) * (0.88 + wide * 0.24 + lock * rough - dark))
  }
// 剥がれた皮の下。暗い肉の間に、斜めの肋が並ぶ。
export const ribbed =
  (gap: number, slant: number, wide = 0.5, dark = 0x2c1418): Ink =>
  (x, _y, z) => {
    const u = (x + z * slant) / gap
    const f = u - Math.floor(u)
    return f < wide ? bone(f < 0.12 ? 0.8 : 1.35) : tint(dark, 1, 3)
  }
export const flat =
  (c: number, v = 1, gloss = 0): Ink =>
  (x, y, z) =>
    tint(c, v * (0.88 + mottle(x, y, z, 8, 5) * 0.24), gloss)
// 塊で剥がれた所だけを塗る。
export const patch =
  (field: Field, size: number, seed: number, most: number): Field =>
  (x, y, z) =>
    Math.max(field(x, y, z), (most - mottle(x, y, z, size, seed)) * 0.2)
export const cut = (field: Field, by: Field): Field => within(field, by)
// 脚の四節を、節ごとの輪と色から作る。
export type LegSpec = {
  key: string
  unit: number
  upper: readonly Ring[]
  lower: readonly Ring[]
  cannon: readonly Ring[]
  foot: (side: number) => readonly Layer[]
  ink: (part: 'upper' | 'lower' | 'cannon', side: number) => Ink
  // 節に足す傷や飾り。
  more?: (part: 'upper' | 'lower' | 'cannon', side: number, field: Field) => readonly Layer[]
}
const cap = (r: Ring) => ball(r[3] ?? 0, r[4] ?? 0, -r[0], r[1], r[2], Math.min(r[1], r[2]))
export function legParts(o: LegSpec): LimbParts {
  const make = (name: 'upper' | 'lower' | 'cannon') => {
    const rings = o[name]
    const long = rings.at(-1)![0],
      top = rings[0]![0]
    const wide = Math.max(...rings.map((r) => Math.abs(r[3] ?? 0) + r[1])) + 0.05,
      deep = Math.max(...rings.map((r) => Math.abs(r[4] ?? 0) + r[2])) + 0.05
    const first = rings[0]!,
      end = rings.at(-1)!
    const field = join(0.012, shank(rings), cap(first), cap(end))
    const pad = Math.max(first[1], first[2], end[1], end[2]) + 0.03
    return both(
      `${o.key}/${name}`,
      o.unit,
      [
        [-wide, -deep, -long - pad],
        [wide, deep, -top + pad],
      ],
      (side) => [{ field, ink: o.ink(name, side) }, ...(o.more?.(name, side, field) ?? [])],
    )
  }
  return {
    upper: make('upper'),
    lower: make('lower'),
    cannon: make('cannon'),
    foot: both(
      `${o.key}/foot`,
      o.unit,
      [
        [-0.2, -0.16, -0.16],
        [0.3, 0.16, 0.14],
      ],
      o.foot,
    ),
  }
}
// 指の分かれた足。爪は暗い色で先に付く。
export const paw = (
  pad: number,
  toe: number,
  r: number,
  ink: Ink,
  claw: number,
  splay = 0.35,
): Layer[] => [
  {
    field: join(
      r * 0.6,
      ball(0, 0, 0, r * 1.05, r * 1.05, r),
      ...[-1, 0, 1].map((v) =>
        limb(
          0,
          v * r * 0.6,
          -pad * 0.3,
          toe,
          v * (r * 0.6 + toe * splay),
          -pad + r * 0.55,
          r * 0.75,
          r * 0.6,
        ),
      ),
    ),
    ink,
  },
  ...[-1, 0, 1].map((v) => ({
    field: limb(
      toe,
      v * (r * 0.6 + toe * splay),
      -pad + r * 0.55,
      toe * 1.0 + claw,
      v * (r * 0.6 + (toe + claw) * splay),
      -pad + 0.008,
      0.016,
      0.0149,
    ),
    ink: tint(0x2a2226, 1.1, 3),
  })),
]
// 一枚の細長い布や毛束。根元が原点で、下へ伸びる。
export const lock = (
  key: string,
  unit: number,
  long: number,
  wide: number,
  ink: Ink | number,
  seed: number,
  thick = 0.0135,
  ragged = 0.45,
) =>
  part(
    `lock/${key}`,
    unit,
    [
      [-0.07, -wide - 0.04, -long - 0.05],
      [0.07, wide + 0.04, 0.05],
    ],
    () => [
      {
        field: (x, y, z) => {
          const t = -z / long
          return Math.max(
            -t - 0.1,
            t - (1 - ragged) - mottle(y, 0, 0, 0.9 / wide, seed) * ragged,
            Math.abs(x + Math.sin(y * 40 + seed) * 0.01) - thick,
            Math.abs(y) - wide * (1 - t * 0.35),
          )
        },
        ink,
      },
    ],
  )
