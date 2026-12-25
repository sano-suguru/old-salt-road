import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  slab,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { molten, pit, ramps, shade, tint, type Ramp } from './ink.ts'

// 声を真似るものの部品。髪の束、吊られた口、奥に隠れた本体の喉。
const grain = 1 / 30
const dark: Ramp = [0x0a0910, 0x382b34, 0x927260]
// 髪は流れに沿った太い筋だけで明暗を付ける。
const strand =
  (seed: number): Ink =>
  (x, y, z) => {
    const v = mottle(Math.atan2(y, x + 0.01) * 1.6 + x * 3, z * 0.5, y * 2, 4.5, seed)
    // 絡んだ紅葉が、髪だと気づくまでの目くらましになる。
    if (mottle(x, y, z, 6, seed + 4) > 0.9) return tint(0x9c3a1c, 0.75 + v * 0.5)
    return shade(dark, v > 0.6 ? 0.72 : v < 0.36 ? 0.14 : 0.42, 3)
  }
const wave = (z: number, seed: number) =>
  0.07 * Math.sin(z * 3.1 + seed) + 0.03 * Math.sin(z * 7 + seed * 2)
// 冠から外へ流れて地面近くまで垂れる束。付け根が原点、外向きが +x。
export const fall = 3.3
const lock = (seed: number, long: number) => (): Volume => {
  const f: Field = (x, y, z) => {
    const d = -z
    const out = 0.55 * (1 - Math.exp(-Math.max(0, d + 0.05) * 2.6)) + 0.1 * d
    const cx = out + wave(z, seed),
      cy = wave(z, seed + 2) * 1.2
    const t = Math.max(0, Math.min(1, d / long))
    // 先へ向かって二股に割れ、細くなる。
    const fork = Math.max(0, t - 0.55) * 0.32
    const wide =
      0.2 * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.15))) * (1 - t * 0.55)
    const px = (x - cx) / 0.62,
      py = Math.abs(y - cy) - fork
    return Math.max(
      (Math.hypot(px, py) - wide) * 0.6,
      -d - 0.12,
      d - long + 0.35 * mottle(x, y, 0, 13, seed),
    )
  }
  return sculpt(grain, [-0.3, -0.42, -long], [1.25, 0.42, 0.16], [{ field: f, ink: strand(seed) }])
}
const twisted: Field = (x, y, z) => {
  const a = Math.atan2(y, x) - z * 11
  return Math.max(Math.hypot(x, y) - 0.092 - 0.022 * Math.cos(a * 3), Math.abs(z + 0.3) - 0.36)
}
// 縒った髪の縄。脚、鞭、口を吊る紐に使う。長さ 0.6 m。
const rope = (): Volume => {
  return sculpt(
    1 / 34,
    [-0.14, -0.14, -0.68],
    [0.14, 0.14, 0.08],
    [
      {
        field: twisted,
        ink: (x, y, z) =>
          shade(dark, Math.cos((Math.atan2(y, x) - z * 11) * 3) > 0.1 ? 0.62 : 0.2, 3),
      },
    ],
  )
}
// 縄の先。髪が解けて鉤のように曲がる。
const barb = (): Volume =>
  sculpt(
    1 / 34,
    [-0.2, -0.2, -0.62],
    [0.3, 0.2, 0.1],
    [
      {
        field: join(
          0.03,
          limb(0, 0, 0.04, 0, 0, -0.2, 0.1, 0.08),
          limb(0, 0, -0.2, 0.09, 0.05, -0.55, 0.06, 0.017),
          limb(0, 0, -0.2, -0.08, -0.06, -0.45, 0.05, 0.017),
          limb(0, 0, -0.2, 0.2, -0.05, -0.38, 0.05, 0.017),
        ),
        ink: strand(5),
      },
    ],
  )
// 本体。髪の結び目の正面に、縦に裂けた喉がある。
const knot = (lit: boolean) => (): Volume => {
  const f = join(
    0.12,
    ball(0, 0, 0, 0.72, 0.68, 0.86),
    ball(-0.1, 0.1, 0.62, 0.5, 0.46, 0.42),
    ball(0.05, -0.15, -0.6, 0.45, 0.42, 0.4),
  )
  const matted: Field = (x, y, z) =>
    f(x, y, z) + 0.05 * Math.sin(Math.atan2(y, x) * 9 + z * 5 + 3 * mottle(x, y, z, 2, 3))
  const maw = join(
    0.04,
    ball(0.72, 0.02, 0.05, 0.42, 0.2, 0.62),
    ball(0.7, -0.04, -0.38, 0.3, 0.12, 0.3),
  )
  const teeth = [-0.42, -0.2, 0.02, 0.24, 0.44].flatMap((z, i): Layer[] => [
    {
      field: limb(0.6, -0.21, z, 0.62, 0.0, z - 0.03, 0.05, 0.0175),
      ink: shade(ramps.ivory, 0.72),
    },
    {
      field: limb(0.6, 0.23, z + 0.1, 0.61, 0.05 + 0.02 * (i % 2), z + 0.08, 0.048, 0.0175),
      ink: shade(ramps.ivory, 0.6),
    },
  ])
  return sculpt(
    grain,
    [-0.92, -0.88, -1.12],
    [0.98, 0.88, 1.12],
    [
      { field: carved(matted, maw), ink: strand(11) },
      {
        // 裂け目を縁取る歯茎。
        field: within(swell(maw, 0.085), swell(f, 0.03)),
        ink: (x, y, z) =>
          maw(x, y, z) < 0 ? 0 : shade(ramps.sinew, 0.5 + mottle(x, y, z, 6, 6) * 0.4, 5),
      },
      {
        field: within(maw, swell(f, -0.14)),
        ink: (_x, y, z) => (lit ? molten(Math.abs(y) * 4.2 + Math.abs(z) * 0.9) : pit),
      },
      ...teeth,
    ],
  )
}
// 冠。上の枝へ絡んでいた束が、切れたまま空へ伸びる。
const crown = (): Volume => {
  const arms = [
    [0.5, 0.3, 1.5],
    [-0.62, 0.12, 1.75],
    [0.05, -0.6, 1.25],
  ].map(([x = 0, y = 0, z = 0]) =>
    join(
      0.06,
      limb(0, 0, 0.1, x * 0.25, y * 0.25, z * 0.5, 0.2, 0.12),
      limb(x * 0.25, y * 0.25, z * 0.5, x, y, z, 0.12, 0.03),
    ),
  )
  const mass = join(0.16, ball(0, 0, -0.1, 0.56, 0.56, 0.38), ...arms)
  return sculpt(
    grain,
    [-0.75, -0.75, -0.5],
    [0.65, 0.65, 1.8],
    [
      {
        field: (x, y, z) => mass(x, y, z) + 0.035 * Math.sin(Math.atan2(y, x) * 8 + z * 7),
        ink: strand(17),
      },
    ],
  )
}
// 口。頬から下だけの顔で、上と下を別に彫る。唇の付け根が原点、正面が +x。
type Lips = { wide: number; plump: number; skin: number; beard: boolean }
const kinds: readonly Lips[] = [
  { wide: 1, plump: 0.03, skin: 0.6, beard: false },
  { wide: 1.25, plump: 0.02, skin: 0.5, beard: true },
  { wide: 0.86, plump: 0.034, skin: 0.7, beard: false },
]
const flesh: Ramp = [0x1c1a28, 0x77696e, 0xc2b7a8]
// 頬の外は裂けた皮で終わる。丸い頭に見えないよう、面のように薄く彫る。
const torn = (y: number, z: number, seed: number) =>
  0.05 * mottle(0, y, z, 13, seed) + 0.02 * mottle(0, y, z, 31, seed)
const upper = (k: Lips) => (): Volume => {
  const w = 0.17 * k.wide
  const plate = ball(-0.02, 0, 0.06, 0.11, w + 0.05, 0.22)
  const nose = join(
    0.03,
    limb(0.05, 0, 0.24, 0.12, 0, 0.13, 0.026, 0.036),
    ball(0.09, -0.035, 0.12, 0.03),
    ball(0.09, 0.035, 0.12, 0.03),
  )
  const f = join(0.04, plate, nose)
  const inside = ball(0.04, 0, -0.03, 0.2, w * 0.86, 0.075)
  const holes = join(0, ball(0.125, -0.024, 0.1, 0.018), ball(0.125, 0.026, 0.1, 0.018))
  return sculpt(
    1 / 44,
    [-0.16, -0.3, -0.06],
    [0.24, 0.3, 0.3],
    [
      {
        field: carved(
          f,
          inside,
          holes,
          (_x, _y, z) => z + 0.01,
          (_x, y, z) => 0.27 - torn(y, 0, 3) * 0.7 - z - y * y * 4,
        ),
        ink: (x, y, z) => {
          if (x < -0.03) return pit
          // 口の脇の皺だけを彫る。
          const crease = Math.abs(Math.abs(y) - w * 0.72 - (0.1 - z) * 0.35) < 0.013 && z < 0.13
          return shade(flesh, (crease ? 0.36 : k.skin) + (mottle(x, y, z, 7, 4) - 0.5) * 0.25, 2)
        },
      },
      { field: holes, ink: pit },
      {
        field: join(
          0.02,
          limb(0.05, -w * 0.92, -0.01, 0.105, -0.025, 0.045, k.plump * 0.8),
          limb(0.05, w * 0.92, -0.01, 0.105, 0.025, 0.045, k.plump * 0.8),
        ),
        ink: tint(0x5c3236, 1, 5),
      },
      ...[-2, -1, 0, 1, 2].map((i): Layer => ({
        field: slab(
          0.085 - Math.abs(i) * 0.014,
          i * w * 0.32,
          0.0 - Math.abs(i) * 0.008,
          0.018,
          w * 0.13,
          0.042,
          0.01,
        ),
        ink: shade(ramps.ivory, 0.85 - (i % 2) * 0.12),
      })),
    ],
  )
}
const lower = (k: Lips, lit: boolean) => (): Volume => {
  const w = 0.165 * k.wide
  const f = join(
    0.05,
    ball(-0.01, 0, -0.08, 0.1, w + 0.04, 0.13),
    ball(0.05, 0, -0.17, 0.07, 0.08, 0.07),
  )
  const inside = ball(0.02, 0, 0.02, 0.16, w * 0.84, 0.1)
  return sculpt(
    1 / 44,
    [-0.2, -0.3, -0.46],
    [0.24, 0.3, 0.08],
    [
      {
        field: within(inside, swell(f, 0.02)),
        ink: lit ? (x) => molten(x > 0.03 ? 0.8 : 0.2) : tint(0x3a0f16, 1, 6),
      },
      {
        field: carved(f, inside, (_x, _y, z) => -z - 0.0),
        ink: (x, y, z) =>
          x < -0.05 ? pit : shade(flesh, k.skin - 0.06 + (mottle(x, y, z, 7, 5) - 0.5) * 0.25, 2),
      },
      {
        field: join(
          0.02,
          limb(0.04, -w * 0.92, -0.01, 0.095, 0, -0.055, k.plump),
          limb(0.04, w * 0.92, -0.01, 0.095, 0, -0.055, k.plump),
        ),
        ink: tint(0x542c30, 1, 5),
      },
      ...[-1, 0, 1].map((i): Layer => ({
        field: slab(
          0.075 - Math.abs(i) * 0.014,
          i * w * 0.38,
          -0.02 + Math.abs(i) * 0.012,
          0.016,
          w * 0.15,
          0.03,
          0.01,
        ),
        ink: shade(ramps.ivory, 0.7),
      })),
      ...(k.beard
        ? [
            {
              field: join(
                0.04,
                ball(0.04, 0, -0.2, 0.1, 0.13, 0.1),
                limb(0.05, 0, -0.24, 0.02, 0.02, -0.43, 0.08, 0.02),
              ),
              ink: shade(ramps.hair, 0.6),
            },
          ]
        : []),
    ],
  )
}
const forms = {
  lock0: lock(1, fall),
  lock1: lock(5, 2.6),
  lock2: lock(8, 1.9),
  rope,
  barb,
  knot: knot(true),
  husk: knot(false),
  crown,
}
export const tress = (name: keyof typeof forms) => once(`foe/mimic/${name}`, forms[name])
export const lips = (i: number) => once(`foe/mimic/upper${i}`, upper(kinds[i % 3]!))
export const chin = (i: number, lit: boolean) =>
  once(`foe/mimic/lower${i}${lit ? 'lit' : ''}`, lower(kinds[i % 3]!, lit))
