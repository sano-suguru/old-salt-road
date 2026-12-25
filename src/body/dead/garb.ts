import type { Bobs, Piece, Placed } from '../core/figure.ts'
import { type Vec } from '../core/rig.ts'
import {
  join,
  limb,
  mottle,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import { trail } from '../core/sway.ts'
import type { Dress } from '../core/volume.ts'
import type { Way } from './gait.ts'
import { hair, rag, tint, trim } from './rot.ts'
import type { Frame } from './shapes.ts'
import type { Cloth } from './strips.ts'

// 生前の仕事ごとの服と持ち物。影絵では頭の形と裾の長さ、近くでは色と道具で見分ける。
export type Garb = {
  frames: readonly Frame[]
  // 仕事に合う歩き方。体つきの歩き方と合わせて個体で選ぶ。
  ways?: readonly Way[]
  hues: readonly Dress[]
  hat: (skull: Field, seed: number) => Layer[]
  top: (body: Field, cut: Field, seed: number) => Layer[]
  hip: (base: Field, seed: number) => Layer[]
  // 袖と股引の長さ。1が肘と膝、2が手首と足首。左右で破れ方を変える。
  sleeves: readonly [number, number]
  sleeve?: (v: number) => number
  hose: readonly [number, number]
  shod: boolean
  strips: (seed: number) => Cloth[]
  gear?: (p: Placed, bobs: Bobs, dt: number) => readonly Piece[]
  // 物を握っている手。
  grip?: readonly [boolean, boolean]
}
export const hip =
  (ink: (v: number) => number, holes = 0.06) =>
  (base: Field, seed: number): Layer[] => [
    {
      field: within(swell(base, 0.013), (_x, y, z) => z - 0.055 - y * 0.25),
      ink: rag(ink, seed + 21, holes),
    },
  ]
export const coat = (body: Field, grow: number, cut: Field, ink: Ink | number): Layer => ({
  field: within(swell(body, grow), cut),
  ink,
})
// 濡れて束になった髪が、片側だけ残る。
export const lank = (skull: Field): Layer => ({
  field: join(
    0.012,
    within(swell(skull, 0.012), (x, y, z) => Math.max(0.235 - z - y * 0.8, x - 0.06)),
    limb(-0.06, 0.05, 0.25, -0.07, 0.075, 0.03, 0.026, 0.015),
    limb(0, 0.07, 0.25, 0.03, 0.082, 0.07, 0.021, 0.015),
  ),
  ink: (x, y, z) => hair(Math.sin(Math.atan2(y, x) * 9 + z * 6) > 0.2 ? 1.25 : 0.7),
})
// 顔の半分に張り付く長い髪。背へ垂れる分は tresses で揺らす。
const strand: Ink = (x, y, z) =>
  hair(Math.sin(Math.atan2(y, x + 0.03) * 11 + z * 9) > 0.1 ? 1.2 : 0.6)
export const long = (skull: Field): Layer => ({
  field: join(
    0.015,
    within(swell(skull, 0.017), (x, _y, z) => Math.max(0.15 - z, x - 0.085)),
    limb(-0.075, 0, 0.24, -0.09, 0, 0.1, 0.055, 0.045),
    limb(0.03, 0.068, 0.25, 0.07, 0.066, -0.04, 0.025, 0.015),
    limb(0.09, 0.03, 0.27, 0.112, 0.03, 0.06, 0.02, 0.015),
  ),
  ink: strand,
})
const lock: Ink = (_x, y, z) => hair(Math.sin(y * 150 + z * 9) > 0 ? 1.15 : 0.6)
export const tresses: Cloth[] = [
  {
    on: 'head',
    from: [-0.1, 0.035, 0.18],
    to: [-0.13, 0.05, -0.24],
    wide: 0.05,
    ink: lock,
    pull: 45,
  },
  {
    on: 'head',
    from: [-0.09, -0.04, 0.18],
    to: [-0.12, -0.06, -0.32],
    wide: 0.045,
    ink: lock,
    pull: 38,
  },
]
// 裾を何枚かに分けた長い衣。from は腰の周りの位置と幅。
export const gown = (
  seed: number,
  depth: number,
  ink: (v: number) => number,
  holes = 0.12,
): Cloth[] =>
  (
    [
      [0.1, 0.03, 0.12],
      [0.02, -0.12, 0.1],
      [0.02, 0.13, 0.1],
      [-0.1, 0, 0.13],
    ] as const
  ).map(([x, y, wide], i) => ({
    from: [x, y, 0.02],
    to: [x * 1.5, y * 1.3, -depth - (i % 2) * 0.12],
    wide,
    ink: rag(ink, seed + i * 3, holes),
    pull: 70,
    most: 1,
  }))
export const tunic = (seed: number, ink: (v: number) => number, depth = 0.32): Cloth[] => [
  { from: [0.085, 0.03, 0.02], to: [0.1, 0.04, -depth], wide: 0.1, ink: rag(ink, seed, 0.14) },
  {
    from: [-0.085, -0.03, 0.02],
    to: [-0.12, -0.04, -depth - 0.12],
    wide: 0.11,
    ink: rag(ink, seed + 3, 0.14),
  },
]
export const robeTop =
  (ink: (v: number) => number, holes: number) =>
  (body: Field, _cut: Field, seed: number): Layer[] => [
    coat(body, 0.018, (_x, _y, z) => z - 0.4, rag(ink, seed + 12, holes)),
  ]
export const straw: Ink = (x, y, z) =>
  tint(0x8c7446, Math.sin(Math.atan2(y, x) * 26 + z * 30) > 0 ? 1 : 0.62)
export const brim =
  (r: number, tilt: number, z0: number): Field =>
  (x, y, z) => {
    const q = Math.hypot(x + 0.005, y)
    return Math.max(q - r, Math.abs(z - z0 + x * tilt - y * 0.18) - 0.0145)
  }
// 魚網。太い目だけを残して、間を抜く。
export const mesh: Ink = (_x, y, z) => {
  const a = (z + y) / 0.075,
    b = (z - y) / 0.075
  const near = Math.min(Math.abs(a - Math.round(a)), Math.abs(b - Math.round(b)))
  return near < 0.17 ? tint(0x8a8060, 0.95) : 0
}
export const leather = (v: number) => tint(0x3b271a, v, 2)
export const sway = (
  model: Piece[0],
  m: readonly number[],
  key: string,
  to: Vec,
  bobs: Bobs,
  dt: number,
): Piece => [model, trail(bobs, key, [...m], [0, 0, 0], to, dt, 40, 3, 1.2)]

export const furry: Ink = (x, y, z) => trim(0.7 + mottle(x, y, z, 26, 3) * 0.9)
