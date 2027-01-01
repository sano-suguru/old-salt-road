import { flesh, grain, skin, tint, veins } from '../core/ink.ts'
import { parts, type Bobs, type Bones, type Build, type Piece } from '../core/figure.ts'
import type { Frame, Vec } from '../core/rig.ts'
import {
  ball,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import type { Volume } from '../core/volume.ts'

// 主人公4人に共通の素体。約8頭身の大人の体に、職ごとの衣装を重ねる。
// 頭身を上げるため、膝から上と下を同じ割合で伸ばしてある。
const stature = 1.08
export const bones: Bones = {
  hip: 0.988,
  ankle: 0.07,
  apart: 0.09,
  thigh: 0.44 * stature,
  shin: 0.41 * stature,
  waist: 0.12,
  neck: [0, 0, 0.43],
  head: 0.97,
  shoulders: [
    [0, -0.141, 0.34],
    [0, 0.141, 0.34],
  ],
  upper: 0.275,
  fore: 0.25,
  flow: 0.6,
}
// 肩幅、胸の厚み、腰の細さ、尻、手足の太さ。1が標準。
export type Form = {
  shoulder: number
  depth: number
  waist: number
  hip: number
  limb: number
  // 神の血が回った段階（0〜4）と、脈に合わせて血管が光っているか。
  vein: number
  lit: boolean
}
// 段階が進むほど、左腕、右腕と首、顔の順に血管を広げる。
export const seep = (b: Form, field: Field, from: number, seed: number, grow = 0.005): Layer[] =>
  b.vein < from ? [] : [veins(field, seed, Math.min(1, (b.vein - from + 1) / 3), b.lit, grow)]
export const bare = (b: Form, field: Field, from: number, seed: number, ink: Ink = flesh) => [
  { field, ink },
  ...seep(b, field, from, seed),
]
export type Outfit = {
  key: string
  form: Omit<Form, 'vein' | 'lit'>
  // 体の大きさ。1が身長約1.76 m。
  size: number
  torso: (b: Form) => Volume
  skirt: (b: Form) => Volume
  upperArm: (b: Form, side: number) => Volume
  bracer: (arm: Field, side: number, hand: Field) => Layer[]
  thigh: (b: Form) => Volume
  shin: (b: Form) => Volume
  foot: (b: Form) => Volume
  crown: (skull: Field) => Layer[]
  drapes: (
    b: Form,
    hips: Frame,
    legs: readonly (readonly [Vec, Vec])[],
    sway: number,
    bobs: Bobs,
    dt: number,
  ) => readonly Piece[]
  tail: (head: Frame, bobs: Bobs, dt: number) => readonly Piece[]
}

const glove: Ink = (x, y, z) => tint(0x3d2c20, 1.02 + mottle(x, y, z, 24, 83) * 0.54, 2)
// 前腕と手袋の手。握りと、力なく開いた形の二つを作る。
function forearm(b: Form, o: Outfit, side: number, grip: boolean): Volume {
  const n = bones.fore,
    r = b.limb
  const arm = join(
    0.02,
    limb(0, 0, 0, 0, 0, -0.1, 0.037 * r, 0.036 * r),
    limb(0, 0, -0.1, 0, 0, -n, 0.036 * r, 0.024 * r),
  )
  const fingers: Field[] = grip
    ? [
        ball(0.026, 0, -n - 0.062, 0.034, 0.038, 0.036),
        limb(0.02, -0.03 * side, -n - 0.03, 0.05, -0.02 * side, -n - 0.05, 0.013),
      ]
    : [
        ...[-1.4, -0.5, 0.45, 1.3].map((f, i) =>
          limb(
            0.006,
            f * 0.02,
            -n - 0.08,
            0.03 + (i % 2) * 0.014,
            f * 0.022,
            -n - 0.145 + (i === 0 || i === 3 ? 0.018 : 0),
            0.0115,
            0.009,
          ),
        ),
        limb(0.01, -0.03 * side, -n - 0.02, 0.04, -0.052 * side, -n - 0.075, 0.0125, 0.01),
      ]
  const hand = join(0.012, slab(0.004, 0, -n - 0.045, 0.022, 0.034, 0.045, 0.018), ...fingers)
  const from = side < 0 ? 1 : 2
  return sculpt(
    grain,
    [-0.1, -0.1, -n - 0.2],
    [0.12, 0.1, 0.07],
    [
      { field: arm, ink: flesh },
      { field: hand, ink: glove },
      ...o.bracer(arm, side, hand),
      // 籠手の革も透けて見えるよう、いちばん外へ重ねる。
      ...seep(b, join(0.012, arm, hand), from, 11 + side, 0.022),
    ],
  )
}
// 首の付け根が原点。目鼻は描かず、前髪が落とす影だけで表情を出す。
function head(b: Form, o: Outfit): Volume {
  const skull = join(
    0.035,
    ball(0.01, 0, 0.2, 0.094, 0.076, 0.094),
    ball(0.045, 0, 0.128, 0.052, 0.05, 0.058),
  )
  const neck = limb(
    -0.012,
    0,
    -0.03,
    0.002,
    0,
    0.12,
    0.046 * (0.6 + 0.4 * b.limb),
    0.043 * (0.6 + 0.4 * b.limb),
  )
  const face = join(
    0.018,
    skull,
    limb(0.1, 0, 0.195, 0.116, 0, 0.158, 0.009, 0.014),
    ball(0.088, 0, 0.098, 0.022, 0.026, 0.018),
  )
  return sculpt(
    grain,
    [-0.26, -0.26, -0.28],
    [0.27, 0.26, 0.42],
    [
      ...bare(b, neck, 2, 21),
      ...bare(b, face, 3, 22),
      { field: slab(0.092, 0, 0.19, 0.024, 0.052, 0.012), ink: skin(0.75) },
      ...o.crown(skull),
    ],
  )
}
export function dressed(o: Outfit, vein = 0, lit = false): Build {
  const b: Form = { ...o.form, vein, lit }
  const own: Bones = {
    ...bones,
    apart: 0.083 * b.hip,
    shoulders: [
      [0, -0.168 * b.shoulder, 0.34],
      [0, 0.168 * b.shoulder, 0.34],
    ],
  }
  return {
    bones: own,
    parts: parts(
      `${o.key}/${vein}${lit ? 'lit' : ''}`,
      {
        pelvis: () => o.skirt(b),
        torso: () => o.torso(b),
        head: () => head(b, o),
        arm: (side) => o.upperArm(b, side),
        hand: (side, grip) => forearm(b, o, side, grip),
        thigh: () => o.thigh(b),
        shin: () => o.shin(b),
        foot: () => o.foot(b),
      },
      true,
    ),
    trail: (p, bobs, dt) => [
      ...o.drapes(b, p.skirt, p.legs, p.sway, bobs, dt),
      ...o.tail(p.head, bobs, dt),
    ],
  }
}

export const figure = (b: Form) => {
  const w = b.shoulder,
    t = b.depth
  return join(
    0.05,
    lathe(
      [
        [-0.08, 0.1 * t, 0.142 * b.hip],
        [0.03, 0.084 * t * b.waist, 0.112 * b.waist],
        [0.13, 0.1 * t, 0.13 * (0.55 * b.waist + 0.45 * w)],
        [0.25, 0.112 * t, 0.156 * w],
        [0.345, 0.082 * t, 0.15 * w],
        [0.4, 0.05, 0.07],
        [0.45, 0.042, 0.045],
      ],
      2.35,
    ),
    limb(0, -0.15 * w, 0.338, 0, 0.15 * w, 0.338, 0.052),
    ball(0.06, 0.056, 0.236, 0.072),
    ball(0.06, -0.056, 0.236, 0.072),
  )
}
