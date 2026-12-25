import { swung } from '../core/drape.ts'
import {
  parts,
  type Bobs,
  type Bones,
  type Build,
  type Piece,
  type Placed,
} from '../core/figure.ts'
import { grain, hot, pit, skin, tint, veins, warm } from '../core/ink.ts'
import { scaleOf } from '../core/rig.ts'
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
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import type { Volume } from '../core/volume.ts'
import { once } from '../core/carvings.ts'

// 住民の体。主人公より頭身を下げ、年齢と仕事で骨組みと肉の付き方を変える。
export type Form = {
  // 肩、胸の厚み、腰のくびれ、尻、手足の太さ。1が標準。
  shoulder: number
  depth: number
  waist: number
  hip: number
  limb: number
  belly: number
  chest: number
  // 顎の幅と、鼻の大きさ。
  jaw: number
  nose: number
  head: number
  neck: number
  // 背の丸み（前へ出る首の位置）。
  stoop: number
}
export type Person = {
  key: string
  size: number
  form: Form
  // 肌に重ねる汚れや火傷。part は head, arm, hand。
  mark?: (part: 'head' | 'arm' | 'hand', side: number, base: Ink) => Ink
  torso: (body: Field) => Layer[]
  hips: (base: Field) => Layer[]
  hat: (skull: Field) => Layer[]
  sleeve: (arm: Field, side: number, n: number) => Layer[]
  cuff: (arm: Field, side: number, n: number, hand: Field) => Layer[]
  hose: (leg: Field, side: number, n: number) => Layer[]
  boot: (leg: Field, side: number, n: number) => Layer[]
  shoe: Ink
  drapes?: (p: Placed, bobs: Bobs, dt: number) => readonly Piece[]
}
export const bones: Bones = {
  hip: 0.92,
  ankle: 0.07,
  apart: 0.088,
  thigh: 0.44,
  shin: 0.41,
  waist: 0.12,
  neck: [0, 0, 0.43],
  head: 1,
  shoulders: [
    [0, -0.168, 0.34],
    [0, 0.168, 0.34],
  ],
  upper: 0.275,
  fore: 0.25,
  flow: 0.6,
}
const living: Ink = (x, y, z) => skin(0.98 + (mottle(x, y, z, 20, 7) - 0.5) * 0.12)
// 死後の肌。色が抜け、くぼみに血が沈む。
const cold: Ink = (x, y, z) =>
  mottle(x, y, z, 7, 5) > 0.72 ? tint(0x3d2634, 1.1, 1) : skin(0.6 + mottle(x, y, z, 9, 2) * 0.2)

// 織物。縦の太い襞だけで明暗を付け、大きくくすませる。
export const woven =
  (c: number, folds = 7, seed = 1, wear = 0.2): Ink =>
  (x, y, z) => {
    const f = Math.sin(Math.atan2(y, x) * folds + mottle(x, y, z, 5, seed) * 3)
    return tint(
      c,
      (f > 0.4 ? 1.14 : f < -0.5 ? 0.66 : 0.92) + (mottle(x, y, z, 6, seed + 3) - 0.5) * wear,
    )
  }
export const plain =
  (c: number, gloss = 0, rough = 0.25, seed = 2): Ink =>
  (x, y, z) =>
    tint(c, 1 - rough / 2 + mottle(x, y, z, 13, seed) * rough, gloss)
const trunk = (f: Form): Field => {
  const w = f.shoulder,
    t = f.depth
  const fields: Field[] = [
    lathe(
      [
        [-0.08, 0.1 * t, 0.142 * f.hip],
        [0.03, 0.088 * t * f.waist, 0.114 * f.waist],
        [0.13, 0.1 * t, 0.13 * (0.55 * f.waist + 0.45 * w)],
        [0.25, 0.112 * t, 0.156 * w, -f.stoop * 0.4],
        [0.345, 0.082 * t, 0.15 * w, -f.stoop * 0.3],
        [0.4, 0.05, 0.07 * f.neck],
        [0.45, 0.042, 0.045 * f.neck],
      ],
      2.35,
    ),
    limb(-f.stoop * 0.3, -0.15 * w, 0.338, -f.stoop * 0.3, 0.15 * w, 0.338, 0.052),
  ]
  if (f.belly) fields.push(ball(0.05, 0, 0.03, 0.08 + 0.05 * f.belly, 0.12 + 0.03 * f.belly, 0.13))
  if (f.chest)
    for (const s of [-1, 1]) fields.push(ball(0.052, 0.058 * s, 0.232, 0.052 + 0.02 * f.chest))
  if (f.stoop) fields.push(ball(-0.06, 0, 0.32, 0.07, 0.11 * w, 0.09))
  return join(0.05, ...fields)
}
const pelvis = (f: Form): Field =>
  join(
    0.05,
    lathe([
      [-0.15, 0.1, 0.145 * f.hip],
      [-0.05, 0.112, 0.155 * f.hip],
      [0.12, 0.088 * f.depth, 0.114 * f.waist],
    ]),
    ball(-0.045, 0, -0.07, 0.085, 0.13 * f.hip, 0.085),
  )
function head(p: Person, risen: boolean): Volume {
  const f = p.form
  const skull = join(
    0.035,
    ball(0.008, 0, 0.2, 0.096, 0.079, 0.097),
    ball(0.045, 0, 0.125, 0.054, 0.05 * f.jaw, 0.06),
  )
  const neck = limb(-0.02, 0, -0.03, 0.002, 0, 0.12, 0.049 * f.neck, 0.045 * f.neck)
  const face = join(
    0.016,
    skull,
    limb(0.1, 0, 0.196, 0.114 + 0.012 * f.nose, 0, 0.155, 0.01, 0.014 * f.nose),
    ball(0.088, 0, 0.094, 0.024, 0.028 * f.jaw, 0.02),
    ball(0.012, 0.08, 0.178, 0.022, 0.014, 0.026),
    ball(0.012, -0.08, 0.178, 0.022, 0.014, 0.026),
  )
  const base = risen ? cold : living
  const own = p.mark?.('head', 1, base) ?? base
  const eye = (s: number): Layer => ({
    field: ball(
      0.097,
      0.034 * s,
      0.192,
      risen ? 0.026 : 0.018,
      risen ? 0.019 : 0.0135,
      risen ? 0.021 : 0.0115,
    ),
    ink: risen ? pit : tint(0x2a1c1a, 1, 3),
  })
  const maw = join(
    0.01,
    ball(0.1, 0, 0.1, 0.03, 0.024, 0.036),
    ball(0.06, 0, 0.09, 0.04, 0.026, 0.03),
  )
  return sculpt(
    grain,
    [-0.28, -0.27, -0.2],
    [0.28, 0.27, 0.42],
    [
      { field: neck, ink: own },
      { field: risen ? carved(face, maw) : face, ink: own },
      // 眉の影。
      { field: slab(0.094, 0, 0.212, 0.022, 0.05, 0.0115), ink: skin(risen ? 0.4 : 0.72) },
      eye(-1),
      eye(1),
      // 起き上がった者の喉の奥は、神の血で光る。
      risen
        ? { field: swell(maw, 0.004), ink: (x) => (x < 0.07 ? hot : x < 0.088 ? warm : pit) }
        : { field: slab(0.1, 0, 0.11, 0.014, 0.022, 0.0105), ink: skin(0.62) },
      ...p.hat(skull),
    ],
  )
}
function hand(p: Person, side: number, grip: boolean, risen: boolean): Volume {
  const n = bones.fore,
    r = p.form.limb
  const arm = join(
    0.02,
    limb(0, 0, 0, 0, 0, -0.1, 0.04 * r, 0.038 * r),
    limb(0, 0, -0.1, 0, 0, -n, 0.038 * r, 0.026 * r),
  )
  const k = 0.85 + r * 0.15
  const fingers = grip
    ? [
        ball(0.026, 0, -n - 0.062, 0.035 * k, 0.04 * k, 0.037),
        limb(0.02, -0.03 * side, -n - 0.03, 0.05, -0.02 * side, -n - 0.05, 0.014),
      ]
    : [
        ...[-1.4, -0.5, 0.45, 1.3].map((f, i) =>
          limb(
            0.006,
            f * 0.02 * k,
            -n - 0.08,
            0.03 + (i % 2) * 0.014,
            f * 0.023 * k,
            -n - 0.145 + (i === 0 || i === 3 ? 0.018 : 0),
            0.0125,
            0.01,
          ),
        ),
        limb(0.01, -0.03 * side, -n - 0.02, 0.042, -0.052 * side, -n - 0.075, 0.013, 0.011),
      ]
  const fist = join(
    0.012,
    slab(0.004, 0, -n - 0.045, 0.023 * k, 0.035 * k, 0.045, 0.018),
    ...fingers,
  )
  const base = risen ? cold : living
  return sculpt(
    grain,
    [-0.11, -0.12, -n - 0.2],
    [0.13, 0.12, 0.08],
    [
      { field: arm, ink: p.mark?.('arm', side, base) ?? base },
      { field: fist, ink: p.mark?.('hand', side, base) ?? base },
      ...p.cuff(arm, side, n, fist),
    ],
  )
}
const made = new Map<string, Build>()
export function peopled(p: Person, risen = false): Build {
  const key = `${p.key}${risen ? '/risen' : ''}`
  let out = made.get(key)
  if (!out) made.set(key, (out = compose(key, p, risen)))
  return out
}
function compose(key: string, p: Person, risen: boolean): Build {
  const f = p.form
  const flesh = risen ? cold : living
  const wound: Layer[] = risen
    ? [{ field: ball(0.1, 0.03, 0.2, 0.05, 0.03, 0.06), ink: (x) => (x < 0.1 ? hot : warm) }]
    : []
  return {
    bones: {
      ...bones,
      apart: 0.083 * f.hip,
      neck: [f.stoop * 0.5, 0, 0.43],
      head: f.head,
      shoulders: [
        [-f.stoop * 0.2, -0.168 * f.shoulder, 0.34],
        [-f.stoop * 0.2, 0.168 * f.shoulder, 0.34],
      ],
    },
    parts: parts(key, {
      torso: () => {
        const body = trunk(f)
        return sculpt(
          grain,
          [-0.3, -0.33, -0.16],
          [0.33, 0.33, 0.52],
          [{ field: body, ink: flesh }, ...p.torso(body), ...wound],
        )
      },
      pelvis: () => {
        const base = pelvis(f)
        return sculpt(
          grain,
          [-0.27, -0.29, -0.24],
          [0.27, 0.29, 0.16],
          [{ field: base, ink: flesh }, ...p.hips(base)],
        )
      },
      head: () => head(p, risen),
      arm: (side) => {
        const n = bones.upper,
          r = f.limb
        const arm = join(
          0.03,
          limb(0, 0, 0, 0, 0, -n, 0.05 * r, 0.04 * r),
          ball(0, 0.008 * side, -0.035, 0.054 * r, 0.054 * r, 0.062),
          ball(0.012, 0, -0.15, 0.043 * r, 0.042 * r, 0.075),
        )
        return sculpt(
          grain,
          [-0.14, -0.16, -n - 0.09],
          [0.14, 0.16, 0.13],
          [{ field: arm, ink: p.mark?.('arm', side, flesh) ?? flesh }, ...p.sleeve(arm, side, n)],
        )
      },
      hand: (side, grip) => hand(p, side, grip, risen),
      thigh: (side) => {
        const n = bones.thigh,
          r = 0.55 + 0.45 * f.limb
        const leg = join(
          0.04,
          limb(0, 0, 0, 0.004, 0, -n, 0.086 * r, 0.052 * r),
          ball(0.008, 0, -0.13, 0.088 * r, 0.085 * r, 0.15),
        )
        return sculpt(
          grain,
          [-0.14, -0.14, -n - 0.07],
          [0.14, 0.14, 0.11],
          [{ field: leg, ink: flesh }, ...p.hose(leg, side, n)],
        )
      },
      shin: (side) => {
        const n = bones.shin,
          r = 0.4 + 0.6 * f.limb
        const leg = join(
          0.03,
          limb(0.004, 0, 0, -0.012, 0, -n, 0.046 * r, 0.03 * r),
          ball(-0.02, 0, -0.13, 0.042 * r, 0.043 * r, 0.11),
        )
        return sculpt(
          grain,
          [-0.13, -0.12, -n - 0.05],
          [0.13, 0.12, 0.1],
          [{ field: leg, ink: flesh }, ...p.boot(leg, side, n)],
        )
      },
      foot: () => {
        const f0 = join(
          0.03,
          limb(-0.045, 0, -0.035, 0.105, 0, -0.045, 0.037, 0.027),
          limb(0, 0, 0.03, 0, 0, -0.03, 0.04),
        )
        return sculpt(
          grain,
          [-0.11, -0.08, -0.085],
          [0.17, 0.08, 0.1],
          [{ field: f0, ink: p.shoe }],
        )
      },
    }),
    trail: p.drapes ?? (() => []),
  }
}
// 首や腕に浮く琥珀の血管。
export const amber = (field: Field, seed: number, cut: Field): Layer => {
  const vein = veins(field, seed, 0.6, false, 0.006)
  return { field: within(vein.field, cut), ink: vein.ink }
}

// 腰から下の布。前と後ろに分け、脚の振れた分だけ開く。内側に芯を入れ、脇から脚が見えないようにする。
export type Skirt = {
  key: string
  long: number
  flare: number
  hip: number
  ink: Ink
  // 前を開ける幅。0で閉じる。
  open?: number
  grow?: number
  // 裾の乱れの深さ。
  ragged?: number
  lining?: Ink
  over?: (shell: Field) => Layer[]
}
const cone = (o: Skirt, grow: number): Field =>
  lathe([
    [-o.long - 0.02, 0.11 + o.flare + grow, 0.14 * o.hip + o.flare + grow],
    [-0.17, 0.118 + o.flare * 0.3 + grow, 0.162 * o.hip + o.flare * 0.3 + grow],
    [-0.05, 0.116 + grow, 0.158 * o.hip + grow],
    [0.1, 0.092 + grow, 0.12 * o.hip + grow],
  ])
export function skirted(o: Skirt) {
  const { long, flare, open = 0, grow = 0.02, ragged = 0.03 } = o
  const hem = (x: number, y: number) => -long + mottle(x, y, 0, 24, 5) * ragged
  const wide = 0.16 + flare + grow + 0.03
  const cut = (back: boolean) => (): Volume => {
    const shell = carved(cone(o, grow), cone(o, grow - 0.032))
    const field = within(shell, (x, y, z) =>
      Math.max(
        back ? x - 0.03 : -x - 0.012,
        z - 0.08,
        hem(x, y) - z,
        back ? -1 : open - Math.abs(y) + z * open * 0.6,
      ),
    )
    return sculpt(
      grain,
      [back ? -wide : -0.05, -wide - 0.05, -long - 0.03],
      [back ? 0.06 : wide, wide + 0.05, 0.1],
      [
        {
          field,
          ink: (x, y, z, d) =>
            z < hem(x, y) + 0.022 && o.lining ? o.lining(x, y, z, d) : o.ink(x, y, z, d),
        },
        ...(o.over && !back ? o.over(shell) : []),
      ],
    )
  }
  const core = () =>
    sculpt(
      grain,
      [-wide, -wide - 0.05, -long * 0.86],
      [wide, wide + 0.05, 0],
      [
        {
          field: within(cone(o, grow - 0.036), (_x, _y, z) => z),
          ink: (x, y, z, d) => dim(o.ink(x, y, z, d)),
        },
      ],
    )
  const front = cut(false),
    rear = cut(true)
  return (p: Placed, bobs: Bobs, dt: number): Piece[] => {
    const { fore, back, hang } = swung(p.skirt, p.legs, bobs, dt)
    const ahead = Math.min(1.45, Math.max(fore[0]!, fore[1]!)),
      behind = Math.min(1, Math.max(back[0]!, back[1]!))
    const list: Piece[] = [
      [once(`folk/${o.key}/front`, front), hang('front', [0.1, 0, 0], [0.13, 0, -long], -ahead)],
      [
        once(`folk/${o.key}/back`, rear),
        hang('back', [-0.1, 0, 0], [-0.13, 0, -long], behind + p.sway),
      ],
    ]
    // 座る、膝をつくなど腰が低いときは、芯が床を抜けるので外す。
    const high = (p.hips[11]! - p.root[11]!) / scaleOf(p.root)
    if (!open && high > 0.74) list.push([once(`folk/${o.key}/core`, core), p.skirt])
    return list
  }
}
// 固定色を暗くする。
const dim = (c: number) => {
  const half = (shift: number) => (((c >> shift) & 255) * 0.55) << shift
  return c && ((c & 0xff000000) | half(16) | half(8) | half(0)) >>> 0
}
