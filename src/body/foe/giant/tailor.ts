import { once } from '../../core/carvings.ts'
import { parts, type Build } from '../../core/figure.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  type Field,
  type Layer,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { pit, ramps, shade } from './ink.ts'
import { cloths, patched, skins, thread } from './patch.ts'
import { bald, hide, layer, rough, weave } from './skin.ts'

// 仕立屋の部品。細い体に、他人の袖を継いだ長い上着を着る。背の瘤には針が並んで刺さっている。
const grain = 0.028,
  fine = 4.4
const upper = 0.5,
  fore = 0.5,
  thigh = 0.52,
  shin = 0.52
const flesh = (seed: number, base = 0.6) => hide(skins.pale, ramps.sinew, seed, base, fine)
const coat = [
  { ramp: cloths.teal },
  { ramp: cloths.drab },
  { ramp: cloths.teal },
  { ramp: cloths.ochre },
  { ramp: cloths.teal },
]
function sleeve(side: number): Volume {
  const f = join(
    0.05,
    ball(0, 0, 0, 0.12, 0.12, 0.12),
    limb(0, 0, 0, 0, 0, -upper, 0.095, 0.075),
    ball(-0.03, 0, -upper + 0.06, 0.1, 0.09, 0.12),
  )
  return sculpt(
    grain,
    [-0.22, -0.2, -upper - 0.12],
    [0.2, 0.2, 0.2],
    [patched(rough(f, 11 + side, 0.05, fine), coat, 13 + side, 0.42, 0.48, fine)],
  )
}
const fingers = (grip: boolean) =>
  join(
    0.02,
    ...[-1.5, -0.5, 0.5, 1.5].flatMap((v) => {
      const long = 0.17 - 0.012 * Math.abs(v - 0.5),
        bend = grip ? 0.1 : 0.03
      return [
        limb(0.01, v * 0.032, -fore - 0.08, 0.02 + bend, v * 0.045, -fore - long, 0.024, 0.02),
        limb(
          0.02 + bend,
          v * 0.045,
          -fore - long,
          grip ? 0.03 : 0.07,
          v * 0.045,
          -fore - long - (grip ? 0.05 : 0.15),
          0.02,
          0.013,
        ),
      ]
    }),
    limb(0.02, 0.04, -fore - 0.02, 0.09, 0.08, -fore - 0.13, 0.024, 0.015),
  )
const palm = (): Field =>
  join(
    0.03,
    limb(0, 0, 0, 0, 0, -fore, 0.055, 0.042),
    ball(0.005, 0, -fore - 0.05, 0.04, 0.065, 0.07),
  )
const cuff = (seed: number): Layer =>
  layer(
    (x, y, z) =>
      Math.max(
        Math.abs(Math.hypot(x, y) - 0.08 + 0.05 * z) - 0.024,
        z - 0.06,
        -z - 0.22 - 0.12 * mottle(x * 2, y * 2, 0, 6, seed),
      ),
    weave(cloths.teal, seed, 0.4, 0.06, fine),
  )
// 左手は手首に血管の糸を巻き、右手は骨の針を握る。
export const point = [0.42, 0, -fore - 0.66] as const
const hand = (side: number, grip: boolean): Volume => {
  const right = side > 0
  const needle = join(
    0.01,
    limb(-0.1, 0, -fore + 0.05, 0.14, 0, -fore - 0.3, 0.03, 0.032),
    limb(0.14, 0, -fore - 0.3, 0.42, 0, -fore - 0.66, 0.032, 0.01),
  )
  const coil: Field = (x, y, z) =>
    Math.max(
      Math.abs(Math.hypot(x, y * 0.95) - 0.075) -
        0.024 -
        0.012 * Math.sin(z * 90 + Math.atan2(y, x)),
      Math.abs(z + fore * 0.72) - 0.1,
    )
  return sculpt(
    0.025,
    [-0.2, -0.2, -fore - (right ? 0.72 : 0.4)],
    [right ? 0.5 : 0.24, 0.2, 0.14],
    [
      layer(
        rough(join(0.02, palm(), fingers(grip || right)), 21 + side, 0.02, fine),
        flesh(22, 0.7),
      ),
      cuff(24 + side),
      right
        ? layer(needle, bald(ramps.ivory, 26, 0.82, fine))
        : layer(coil, hide(thread, ramps.sinew, 27, 0.6, fine)),
    ],
  )
}
const leg = (n: number, a: number, b: number, seed: number) => (): Volume =>
  sculpt(
    grain,
    [-0.16, -0.16, -n - 0.1],
    [0.16, 0.16, 0.12],
    [
      layer(
        rough(limb(0, 0, 0, 0, 0, -n, a, b), seed, 0.04, fine),
        weave(cloths.drab, seed, 0.4, 0, fine),
      ),
    ],
  )
const foot = (): Volume =>
  sculpt(
    grain,
    [-0.14, -0.12, -0.12],
    [0.3, 0.12, 0.1],
    [
      layer(
        join(
          0.04,
          limb(-0.06, 0, -0.01, 0.06, 0, -0.03, 0.07, 0.065),
          limb(0.06, 0, -0.04, 0.24, 0, -0.07, 0.055, 0.03),
        ),
        weave(cloths.drab, 41, 0.34, 0, fine),
      ),
    ],
  )
// 上着の裾。前が開き、後ろは膝の下まで垂れる。縁には、空の袖が何本も下がる。
const skirts: Field = (x, y, z) => {
  const d = -z,
    a = Math.atan2(y, x),
    r = 0.19 + 0.2 * d + 0.022 * Math.sin(a * 6 + d * 3),
    low =
      0.62 +
      0.16 * Math.sin(a * 3 + 0.7) +
      (x < 0 ? 0.16 : 0) -
      0.2 * mottle(x * 2, y * 2, 0, 4, 43)
  return Math.max(
    Math.abs(Math.hypot(x * 1.08, y) - r) - 0.028,
    z - 0.14,
    d - low,
    // 前の合わせ。
    x > 0 ? 0.1 + 0.2 * d - Math.abs(y + 0.04) : -1,
  )
}
const pelvis = (): Volume =>
  sculpt(
    grain,
    [-0.44, -0.46, -0.95],
    [0.44, 0.46, 0.3],
    [
      layer(
        join(0.05, ball(0, 0, 0.03, 0.17, 0.2, 0.18), limb(0, 0, 0, 0, 0, -0.16, 0.16, 0.12)),
        weave(cloths.drab, 42, 0.34, 0, fine),
      ),
      patched(skirts, coat, 44, 0.5, 0.5, fine),
      layer(
        join(
          0.03,
          limb(-0.06, 0.27, 0.05, -0.1, 0.36, -0.4, 0.05, 0.045),
          limb(-0.1, 0.36, -0.4, -0.02, 0.37, -0.62, 0.045, 0.055),
          limb(-0.24, -0.16, 0.05, -0.34, -0.24, -0.46, 0.05, 0.045),
          limb(-0.34, -0.24, -0.46, -0.3, -0.27, -0.78, 0.045, 0.06),
        ),
        weave(cloths.ochre, 45, 0.5, 0.05, fine),
      ),
      // 腰に巻いた、寸法の印のある帯。
      layer(
        (x, y, z) =>
          Math.max(Math.abs(Math.hypot(x, y) - 0.2) - 0.035, Math.abs(z - 0.1 - 0.12 * y) - 0.045),
        weave(cloths.linen, 46, 0.6, 0, fine),
      ),
      layer(
        limb(0.2, -0.06, 0.08, 0.27, -0.1, -0.5, 0.03, 0.026),
        weave(cloths.linen, 47, 0.6, 0, fine),
      ),
    ],
  )
// 荷を担ぐ所。胴の座標。
export const hump = [-0.22, 0, 0.5] as const
const torso = (): Volume => {
  const trunk = join(
    0.08,
    ball(0.02, 0, 0.12, 0.16, 0.2, 0.22),
    ball(-0.02, 0, 0.36, 0.18, 0.26, 0.22),
    ball(-0.14, 0.02, 0.48, 0.2, 0.22, 0.2),
    limb(-0.02, -0.22, 0.5, -0.02, 0.22, 0.5, 0.1, 0.1),
    limb(0, 0, 0.5, 0.14, 0, 0.62, 0.09, 0.07),
  )
  const pins = join(
    0,
    ...[...Array(10).keys()].map((i) => {
      const a = i * 2.4,
        r = 0.05 + 0.15 * Math.sqrt(i / 10),
        n = 0.12 + ((i * 0.37) % 1) * 0.3,
        y = 0.02 + r * Math.sin(a),
        z = 0.52 + r * Math.cos(a) * 0.9
      return limb(-0.24, y, z, -0.28 - n * 0.75, y * 2.4, z + n * 0.7, 0.022, 0.018)
    }),
  )
  return sculpt(
    grain,
    [-0.72, -0.42, -0.14],
    [0.32, 0.42, 1.1],
    [
      patched(rough(trunk, 51, 0.05, fine), coat, 52, 0.46, 0.5, fine),
      layer(ball(-0.24, 0.02, 0.52, 0.13, 0.17, 0.16), weave(cloths.rust, 53, 0.55, 0, fine)),
      layer(pins, bald(ramps.ivory, 54, 0.75, fine)),
      // 首から下がる、採寸の紐。
      layer(
        join(
          0.01,
          limb(-0.04, -0.12, 0.62, 0.14, -0.13, 0.5, 0.03, 0.026),
          limb(0.14, -0.13, 0.5, 0.2, -0.12, 0.05, 0.026, 0.026),
          limb(-0.04, 0.12, 0.62, 0.14, 0.11, 0.48, 0.03, 0.026),
          limb(0.14, 0.11, 0.48, 0.19, 0.12, 0.2, 0.026, 0.026),
        ),
        weave(cloths.linen, 55, 0.62, 0, fine),
      ),
    ],
  )
}
// 長い顔。瞼と口は自分で縫い閉じてあり、糸の端が顎から垂れる。
const head = (): Volume => {
  const skull = join(
    0.035,
    ball(-0.02, 0, 0.15, 0.125, 0.105, 0.135),
    limb(0.05, 0, 0.09, 0.1, 0.006, -0.1, 0.08, 0.042),
    limb(0.09, 0, 0.16, 0.17, 0.006, 0.05, 0.022, 0.026),
    limb(0.06, 0.06, 0.09, 0.02, 0.085, 0.1, 0.034, 0.03),
    limb(0.06, -0.06, 0.09, 0.02, -0.085, 0.1, 0.034, 0.03),
    limb(-0.04, 0, 0.05, -0.08, 0, -0.1, 0.06, 0.062),
  )
  const face = carved(
    skull,
    ball(0.112, 0.05, 0.14, 0.03, 0.034, 0.024),
    ball(0.112, -0.05, 0.134, 0.03, 0.034, 0.03),
    limb(0.142, -0.05, -0.03, 0.142, 0.055, -0.02, 0.016),
  )
  const stitch = join(
    0,
    ...[-0.045, -0.015, 0.015, 0.045].map((y) =>
      limb(0.146, y, 0, 0.142, y + 0.008, -0.056, 0.012),
    ),
    ...[-1, 1].flatMap((v) =>
      [0.03, 0.062].map((y) => limb(0.118, y * v, 0.165, 0.112, y * v, 0.108, 0.011)),
    ),
    limb(0.142, 0.052, -0.04, 0.15, 0.07, -0.26, 0.012),
  )
  const hair = join(
    0.03,
    limb(-0.1, 0.03, 0.24, -0.17, 0.05, -0.08, 0.05, 0.02),
    limb(-0.08, -0.07, 0.2, -0.12, -0.12, -0.14, 0.045, 0.018),
    limb(-0.06, 0.08, 0.2, -0.09, 0.12, -0.05, 0.04, 0.018),
  )
  return sculpt(
    0.022,
    [-0.26, -0.2, -0.32],
    [0.22, 0.2, 0.34],
    [
      layer(
        (x, y, z) => Math.max(skull(x, y, z) + 0.014, 0.03 - x),
        () => pit,
      ),
      layer(face, bald([0x2a2026, 0xa39784, 0xf4ead2], 62, 0.9, fine)),
      layer(hair, () => shade(ramps.hair, 0.6)),
      layer(stitch, () => shade(thread, 0.45)),
    ],
  )
}
export const tailorBuild: Build = {
  bones: {
    hip: thigh + shin + 0.06,
    ankle: 0.1,
    apart: 0.11,
    thigh,
    shin,
    waist: 0.18,
    neck: [0.15, 0, 0.64],
    head: 1.18,
    shoulders: [
      [-0.02, -0.28, 0.52],
      [-0.02, 0.28, 0.52],
    ],
    upper,
    fore,
    flow: 0.8,
  },
  parts: parts(
    'foe/tailor',
    {
      pelvis,
      torso,
      head,
      arm: sleeve,
      hand,
      thigh: leg(thigh, 0.09, 0.07, 36),
      shin: leg(shin, 0.07, 0.05, 38),
      foot,
    },
    true,
  ),
  trail: () => [],
}
// 脇に縫い付けた、他人の腕。肩が原点で前へ折れ曲がり、布か鋏を持つ。
const spare = (side: number) => (): Volume => {
  const s = side,
    arm = join(
      0.02,
      limb(0, 0, 0, 0.12, 0.2 * s, -0.2, 0.06, 0.05),
      limb(0.12, 0.2 * s, -0.2, 0.42, 0.06 * s, -0.12, 0.05, 0.036),
      ball(0.46, 0.04 * s, -0.11, 0.055, 0.045, 0.04),
      limb(0.48, 0.05 * s, -0.1, 0.56, 0.02 * s, -0.12, 0.02, 0.014),
      limb(0.48, 0.02 * s, -0.1, 0.55, -0.02 * s, -0.09, 0.02, 0.014),
    )
  const tool: Layer =
    side < 0
      ? layer(
          // 開いた裁ち鋏。
          join(
            0.005,
            limb(0.42, 0, -0.1, 0.86, 0.09, -0.08, 0.034, 0.012),
            limb(0.42, 0.06, -0.1, 0.88, -0.06, -0.12, 0.034, 0.012),
          ),
          bald(ramps.iron, 71, 0.75, fine),
        )
      : layer(
          (x, y, z) =>
            Math.max(
              Math.abs(x - 0.52 - 0.05 * Math.sin(z * 14 + y * 9)) - 0.026,
              Math.abs(y + 0.02) - 0.11 - 0.03 * Math.sin(z * 11),
              z + 0.06,
              -z - 0.42 - 0.14 * mottle(0, y * 3, 0, 5, 72),
            ),
          weave(cloths.linen, 73, 0.62, 0.05, fine),
        )
  return sculpt(
    0.025,
    [-0.12, -0.34, -0.62],
    [0.94, 0.34, 0.12],
    [
      layer(
        rough(arm, 74 + s, 0.02, fine),
        hide(side < 0 ? skins.dark : skins.grey, ramps.sinew, 75, 0.62, fine),
      ),
      // 付け根を縫い止めた糸。
      layer(
        (x, y, z) =>
          Math.max(
            Math.abs(Math.hypot(x - 0.04, z + 0.07) - 0.075) - 0.014,
            Math.abs(y - 0.06 * s) - 0.02,
          ),
        () => shade(thread, 0.6),
      ),
      tool,
    ],
  )
}
// 背に負った、縫いかけの遺体。n は人数で、増えるほど横へ張り出す。
const load = (n: 1 | 2 | 3) => (): Volume => {
  const bodies = join(
    0.05,
    limb(-0.06, -0.5, 0.16, -0.08, 0.46, 0.3, 0.17, 0.16),
    ...(n > 1 ? [limb(-0.24, 0.56, 0.02, -0.26, -0.42, 0.14, 0.17, 0.18)] : []),
    ...(n > 2 ? [limb(-0.18, -0.6, 0.42, -0.2, 0.5, 0.5, 0.17, 0.15)] : []),
  )
  const hung = join(
    0.03,
    limb(-0.08, -0.52, 0.12, -0.06, -0.72, -0.2, 0.06, 0.05),
    limb(-0.06, -0.72, -0.2, -0.02, -0.74, -0.52, 0.05, 0.035),
    limb(-0.1, 0.48, 0.24, -0.12, 0.7, 0.02, 0.075, 0.06),
    limb(-0.12, 0.7, 0.02, -0.18, 0.72, -0.4, 0.06, 0.05),
    ...(n > 1
      ? [
          limb(-0.26, 0.56, -0.02, -0.3, 0.5, -0.5, 0.055, 0.035),
          limb(-0.28, -0.42, 0.08, -0.34, -0.5, -0.36, 0.055, 0.036),
        ]
      : []),
    ...(n > 2
      ? [
          limb(-0.2, -0.62, 0.42, -0.24, -0.86, 0.14, 0.06, 0.036),
          limb(-0.2, 0.5, 0.5, -0.2, 0.8, 0.3, 0.06, 0.04),
        ]
      : []),
  )
  const heads = join(
    0.02,
    ball(0.02, -0.62, 0.26, 0.1, 0.09, 0.11),
    ...(n > 1 ? [ball(-0.3, 0.68, 0.06, 0.09, 0.09, 0.11)] : []),
    ...(n > 2 ? [ball(-0.14, 0.6, 0.6, 0.1, 0.09, 0.11)] : []),
  )
  return sculpt(
    0.034,
    [-0.56, -1, -0.7],
    [0.24, 1, 0.86],
    [
      patched(
        rough(bodies, 81 + n, 0.06, fine),
        [
          { ramp: cloths.rust },
          { ramp: cloths.linen },
          { ramp: skins.grey, skin: true },
          { ramp: cloths.drab },
        ],
        82 + n,
        0.32,
        0.5,
        fine,
      ),
      layer(rough(hung, 85, 0.03, fine), flesh(86, 0.5)),
      layer(heads, bald(skins.grey, 87, 0.66, fine)),
    ],
  )
}
// 糸の一節。長さ1で -z へ伸びる。
const strand = (): Volume =>
  sculpt(
    0.03,
    [-0.08, -0.08, -1.06],
    [0.08, 0.08, 0.06],
    [layer(limb(0, 0, 0, 0, 0, -1, 0.032), hide(thread, ramps.sinew, 91, 0.66, fine))],
  )
const made = {
  spare0: spare(-1),
  spare1: spare(1),
  load1: load(1),
  load2: load(2),
  load3: load(3),
  strand,
}
export const kit = (name: keyof typeof made) => once(`foe/tailor/${name}`, made[name])
