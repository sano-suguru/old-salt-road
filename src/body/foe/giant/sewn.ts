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
import { molten, pit, ramps, shade } from './ink.ts'
import { cloths, patched, skins, thread } from './patch.ts'
import { bald, hide, layer, rough, weave } from './skin.ts'

// 縫い合わせた遺体の部品。三人の胴を斜めに重ね、右腕は三本を束ねて一本にしてある。
const grain = 0.034,
  fine = 3.2
const upper = 0.46,
  fore = 0.46,
  thigh = 0.38,
  shin = 0.38
const pieces = [
  { ramp: skins.grey, skin: true },
  { ramp: cloths.drab },
  { ramp: skins.dark, skin: true },
  { ramp: cloths.rust },
  { ramp: cloths.teal },
  { ramp: cloths.ochre },
]
const flesh = (seed: number, own: keyof typeof skins = 'grey') =>
  hide(skins[own], skins.dark, seed, 0.36, fine)
// 巻いて縛った糸の束。
const lash = (z: number, r: number, tilt: number, seed: number): Layer =>
  layer(
    (x, y, h) =>
      Math.max(
        Math.abs(Math.hypot(x, y) - r) - 0.03 - 0.012 * Math.sin(h * 70 + Math.atan2(y, x) * 2),
        Math.abs(h - z - tilt * y) - 0.05,
      ),
    weave(cloths.ochre, seed, 0.4, 0, fine),
  )
const digits = (x: number, y: number, z: number, side: number, curl: number) =>
  join(
    0.02,
    ball(x, y, z, 0.05, 0.075, 0.07),
    ...[-1.2, -0.4, 0.4, 1.2].map((v) =>
      limb(x, y + v * 0.045, z - 0.04, x + curl, y + v * 0.075, z - 0.2, 0.028, 0.018),
    ),
    limb(x, y + 0.05 * side, z, x + 0.09, y + 0.12 * side, z - 0.08, 0.028, 0.018),
  )
function arm(side: number): Volume {
  const f =
    side > 0
      ? join(
          0.03,
          ball(0, 0.02, 0, 0.19, 0.18, 0.18),
          limb(0.04, 0.06, 0, 0.07, 0.05, -upper, 0.1, 0.085),
          limb(-0.07, 0, 0, -0.06, 0.02, -upper, 0.1, 0.09),
          limb(0.04, -0.07, 0, 0.05, -0.07, -upper, 0.09, 0.08),
        )
      : join(
          0.04,
          ball(0, 0, 0, 0.15, 0.14, 0.15),
          limb(0, 0, 0, 0, 0, -upper, 0.1, 0.075),
          ball(0.02, 0, -0.2, 0.11, 0.1, 0.13),
        )
  return sculpt(
    grain,
    [-0.28, -0.28, -upper - 0.14],
    [0.28, 0.28, 0.24],
    [
      patched(rough(f, 11 + side, 0.05, fine), pieces, 14 + side, 0.36, 0.34, fine),
      ...(side > 0 ? [lash(-upper + 0.08, 0.17, 0.3, 16)] : [lash(-0.3, 0.13, 0.4, 17)]),
    ],
  )
}
// 束ねた手は指を広げたまま固まり、左は手首に別の前腕を継いである。
const hand = (side: number, grip: boolean): Volume => {
  const curl = grip ? 0.12 : 0.04
  const f =
    side > 0
      ? join(
          0.02,
          limb(0.07, 0.06, 0.02, 0.12, 0.1, -fore - 0.05, 0.085, 0.055),
          limb(-0.06, 0.03, 0.02, -0.13, 0.05, -fore + 0.04, 0.09, 0.055),
          limb(0.04, -0.07, 0.02, 0.05, -0.14, -fore - 0.12, 0.085, 0.055),
          digits(0.13, 0.12, -fore - 0.12, 1, curl + 0.04),
          digits(-0.15, 0.06, -fore - 0.04, 1, -0.08),
          digits(0.05, -0.17, -fore - 0.2, -1, curl),
        )
      : join(
          0.02,
          limb(0, 0, 0.02, 0.02, 0, -fore, 0.085, 0.05),
          digits(0.02, 0, -fore - 0.08, -1, curl + 0.05),
        )
  return sculpt(
    0.032,
    [-0.36, -0.36, -fore - 0.48],
    [0.38, 0.36, 0.18],
    [
      layer(rough(f, 21 + side, 0.03, fine), flesh(23 + side, side > 0 ? 'grey' : 'pale')),
      ...(side > 0 ? [lash(-fore * 0.35, 0.18, -0.2, 26)] : [lash(-fore * 0.55, 0.09, 0.3, 27)]),
    ],
  )
}
const pair = (n: number, a: number, b: number, seed: number) => (): Volume =>
  sculpt(
    grain,
    [-0.26, -0.26, -n - 0.12],
    [0.26, 0.26, 0.16],
    [
      patched(
        rough(
          join(
            0.02,
            limb(0.05, 0.06, 0, 0.05, 0.05, -n, a, b),
            limb(-0.05, -0.06, 0, -0.04, -0.05, -n, a, b),
          ),
          seed,
          0.05,
          fine,
        ),
        pieces.slice(1, 5),
        seed + 1,
        0.36,
        0.32,
        fine,
      ),
      lash(-n * 0.75, b + 0.08, 0.3, seed + 2),
    ],
  )
const foot = (): Volume =>
  sculpt(
    grain,
    [-0.2, -0.22, -0.14],
    [0.38, 0.22, 0.14],
    [
      layer(
        rough(
          join(
            0.02,
            limb(-0.06, 0.06, 0, 0.26, 0.11, -0.06, 0.08, 0.05),
            limb(-0.06, -0.06, 0, 0.2, -0.12, -0.06, 0.08, 0.05),
          ),
          41,
          0.03,
          fine,
        ),
        flesh(42, 'dark'),
      ),
    ],
  )
const pelvis = (): Volume =>
  sculpt(
    grain,
    [-0.46, -0.5, -0.7],
    [0.46, 0.5, 0.36],
    [
      patched(
        rough(
          join(
            0.05,
            ball(0, 0, 0.05, 0.27, 0.33, 0.22),
            limb(0, -0.14, 0, 0, -0.18, -0.24, 0.18, 0.16),
            limb(0, 0.14, 0, 0, 0.18, -0.22, 0.18, 0.16),
          ),
          43,
          0.06,
          fine,
        ),
        pieces.slice(1),
        44,
        0.4,
        0.44,
        fine,
      ),
      // 縫い残されて垂れた布と、余った片腕。
      layer(
        (x, y, z) =>
          Math.max(
            Math.abs(x - 0.27 + 0.1 * z - 0.04 * Math.sin(y * 13)) - 0.028,
            Math.abs(y - 0.08) - 0.2,
            z - 0.12,
            -z - 0.4 - 0.24 * mottle(0, y * 2.4, 0, 4, 45),
          ),
        (x, y, z) => shade(cloths.linen, 0.42 + 0.4 * mottle(x * 2, y * 2, z * 0.3, 4, 46)),
      ),
      layer(
        join(
          0.02,
          limb(-0.1, -0.32, 0.1, -0.12, -0.4, -0.2, 0.07, 0.055),
          limb(-0.12, -0.4, -0.2, -0.02, -0.4, -0.48, 0.055, 0.04),
          ball(-0.01, -0.4, -0.55, 0.045, 0.04, 0.07),
        ),
        flesh(47, 'pale'),
      ),
    ],
  )
// 胸の継ぎ目。裂けると、ここから血が光る。
const seams: Field = join(
  0.01,
  limb(0.33, -0.3, 0.62, 0.34, 0.02, 0.36, 0.034, 0.04),
  limb(0.34, 0.02, 0.36, 0.3, 0.3, 0.18, 0.04, 0.03),
  limb(0.34, 0.02, 0.36, 0.3, -0.14, 0.06, 0.034, 0.03),
)
const skull = (x: number, y: number, z: number, s: number): Field =>
  carved(
    join(
      0.03 * s,
      ball(x, y, z, 0.13 * s, 0.115 * s, 0.14 * s),
      limb(x + 0.05 * s, y, z - 0.05 * s, x + 0.1 * s, y, z - 0.18 * s, 0.085 * s, 0.05 * s),
    ),
    ball(x + 0.13 * s, y + 0.052 * s, z, 0.045 * s, 0.034 * s, 0.03 * s),
    ball(x + 0.13 * s, y - 0.052 * s, z - 0.006, 0.045 * s, 0.034 * s, 0.03 * s),
    ball(x + 0.15 * s, y + 0.008, z - 0.15 * s, 0.04 * s, 0.03 * s, 0.05 * s),
  )
const torso = (open: boolean) => (): Volume => {
  const trunk = join(
    0.05,
    // 腹、右胸、左の背の三人。
    ball(0.04, 0, 0.1, 0.32, 0.36, 0.26),
    ball(0.04, 0.15, 0.4, 0.3, 0.3, 0.27),
    ball(-0.04, -0.2, 0.5, 0.28, 0.28, 0.28),
    ball(-0.2, 0.06, 0.64, 0.24, 0.32, 0.2),
    ball(0.02, 0.4, 0.5, 0.16, 0.16, 0.16),
    ball(0, -0.42, 0.52, 0.15, 0.15, 0.15),
  )
  const spare = join(
    0.02,
    // 背から突き出た、縫い込まれた者の腕と膝。
    limb(-0.2, -0.2, 0.76, -0.42, -0.46, 0.92, 0.085, 0.066),
    limb(-0.42, -0.46, 0.92, -0.16, -0.66, 0.66, 0.066, 0.045),
    limb(-0.16, -0.66, 0.66, -0.08, -0.68, 0.48, 0.04, 0.02),
    limb(-0.16, -0.66, 0.66, -0.14, -0.72, 0.46, 0.036, 0.02),
    limb(-0.3, 0.26, 0.6, -0.56, 0.36, 0.7, 0.1, 0.085),
    limb(-0.56, 0.36, 0.7, -0.52, 0.42, 0.34, 0.08, 0.055),
  )
  const sunk = skull(0.24, 0.24, 0.5, 0.95),
    hang = skull(0.1, -0.3, 0.72, 0.8)
  const stitches = join(
    0,
    ...[-0.24, -0.12, 0, 0.12, 0.24].map((y) =>
      limb(0.4, y - 0.05, 0.36 - y * 0.72 - 0.07, 0.4, y + 0.05, 0.36 - y * 0.72 + 0.07, 0.022),
    ),
  )
  return sculpt(
    grain,
    [-0.74, -0.8, -0.22],
    [0.52, 0.66, 1.1],
    [
      patched(
        rough(open ? carved(trunk, seams) : trunk, 51, 0.07, fine),
        pieces,
        52,
        0.4,
        0.34,
        fine,
      ),
      layer(rough(spare, 53, 0.03, fine), flesh(54, 'pale')),
      layer(sunk, bald(skins.grey, 55, 0.42, fine)),
      layer(hang, bald(skins.grey, 56, 0.4, fine)),
      ...(open
        ? [
            {
              field: (x: number, y: number, z: number) =>
                Math.max(seams(x, y, z), trunk(x, y, z) + 0.02),
              ink: (x: number, y: number, z: number) => molten(0.3 + mottle(x, y, z, 8, 57) * 0.9),
            },
          ]
        : [layer(stitches, () => shade(thread, 0.55))]),
    ],
  )
}
// 前へ継いだ首。頬から耳へ、別人の皮を継いである。
const head = (): Volume => {
  const face = skull(0.02, 0, 0.17, 1)
  const neck = limb(-0.12, 0, -0.1, 0, 0, 0.1, 0.1, 0.085)
  const flap: Field = (x, y, z) => Math.max(Math.abs(face(x, y, z)) - 0.012, 0.045 - y, z - 0.17)
  // 後ろ頭には、髪の残る別人の皮をかぶせてある。
  const scalp: Field = (x, y, z) =>
    Math.max(Math.abs(face(x, y, z)) - 0.02, x - 0.02 - 0.05 * Math.sin(y * 24) - 0.3 * (z - 0.2))
  const tufts = join(
    0,
    ...[...Array(11).keys()].map((i) => {
      const y = -0.1 + ((i * 0.38) % 1) * 0.2,
        z = 0.12 + ((i * 0.62) % 1) * 0.17,
        x = -0.08 + (z - 0.12) * 0.35
      return limb(x, y, z, x - 0.05, y * 1.35, z - 0.12 - ((i * 0.29) % 1) * 0.1, 0.022, 0.012)
    }),
  )
  const jaw = join(
    0,
    ...[-0.05, -0.018, 0.018, 0.05].map((y) => limb(0.155, y, 0.075, 0.15, y, 0, 0.012)),
    limb(0.13, 0.03, 0.26, 0.15, 0.03, 0.17, 0.012),
    limb(0.1, 0.09, 0.2, 0.13, 0.075, 0.12, 0.012),
  )
  return sculpt(
    0.026,
    [-0.26, -0.2, -0.24],
    [0.26, 0.2, 0.38],
    [
      layer(neck, flesh(61, 'grey')),
      layer(
        (x, y, z) => Math.max(ball(0.03, 0, 0.14, 0.115, 0.1, 0.15)(x, y, z), 0.02 - x),
        () => pit,
      ),
      layer(face, bald([0x2a2026, 0xa89c88, 0xf2e8d0], 62, 0.88, fine)),
      layer(flap, bald(skins.dark, 63, 0.6, fine)),
      layer(scalp, bald(skins.dark, 64, 0.45, fine)),
      layer(tufts, () => shade(ramps.hair, 0.55)),
      layer(jaw, () => shade(thread, 0.5)),
    ],
  )
}
const compose = (open: boolean): Build => ({
  bones: {
    hip: thigh + shin + 0.06,
    ankle: 0.12,
    apart: 0.2,
    thigh,
    shin,
    waist: 0.2,
    neck: [0.32, -0.02, 0.62],
    head: 1.32,
    shoulders: [
      [0, -0.46, 0.52],
      [0.02, 0.46, 0.5],
    ],
    upper,
    fore,
    flow: 0.4,
  },
  parts: parts(
    `foe/sewn${open ? '/open' : ''}`,
    {
      pelvis,
      torso: torso(open),
      head,
      arm,
      hand,
      thigh: pair(thigh, 0.12, 0.1, 31),
      shin: pair(shin, 0.1, 0.075, 34),
      foot,
    },
    true,
  ),
  trail: () => [],
})
const made: Partial<Record<'whole' | 'open', Build>> = {}
export const sewnBuild = (open: boolean): Build => (made[open ? 'open' : 'whole'] ??= compose(open))
// 肩の切れた糸と、垂れた皮。右腕が落ちた跡に付ける。
export const stub = () =>
  once('foe/sewn/stub', () =>
    sculpt(
      0.03,
      [-0.2, -0.2, -0.4],
      [0.2, 0.2, 0.2],
      [
        layer(rough(ball(0, 0, 0, 0.15, 0.14, 0.13), 71, 0.06, fine), flesh(72, 'grey')),
        { field: ball(0.02, 0.05, -0.08, 0.1, 0.1, 0.08), ink: () => molten(0.8) },
        layer(
          join(
            0,
            limb(0.05, 0.05, -0.05, 0.08, 0.08, -0.34, 0.022, 0.016),
            limb(-0.06, 0.04, -0.05, -0.05, 0.08, -0.26, 0.022, 0.016),
            limb(0, -0.07, -0.05, 0.03, -0.06, -0.3, 0.022, 0.016),
          ),
          () => shade(thread, 0.6),
        ),
      ],
    ),
  )
