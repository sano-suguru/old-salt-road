import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  slab,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { pit, ramps, shade, type Ramp } from './ink.ts'

// 巡礼者の部品。長さは m で、骨は原点から下へ伸びる。
const grain = 0.062
export const span = { thigh: 6, shin: 6.1, upper: 4.3, fore: 4.6, neck: 1.5 } as const
// 乾いた皮、日に焼けた藁、煤けた布。
const hide: Ramp = [0x17131a, 0x5f5145, 0xb5a488]
const sore: Ramp = [0x140c12, 0x3f2a2b, 0x70504a]
const chalk: Ramp = [0x2a2430, 0x9a8f80, 0xf0e8d4]
const straw: Ramp = [0x14110f, 0x564a38, 0xab9a74]
const lichen: Ramp = [0x12130f, 0x3c3c2c, 0x7a7858]
const cloth: Ramp = [0x0d0c12, 0x37323a, 0x7d736c]
const timber: Ramp = [0x100d10, 0x43372e, 0x94806a]
// 皮は骨に沿って縦に張り、くぼみが暗く沈む。
const dried =
  (seed: number, base = 0.5): Ink =>
  (x, y, z, d) => {
    const w = mottle(x, y, z * 0.3, 1.4, seed),
      v = mottle(x, y, z * 0.16, 5, seed + 1)
    if (w > 0.84) return shade(sore, 0.3 + v * 0.4, 2)
    return shade(hide, base + (w - 0.5) * 0.3 + (v - 0.5) * 0.45 - (d > 0.09 ? 0.18 : 0), 1)
  }
const bald =
  (seed: number, base = 0.72): Ink =>
  (x, y, z) =>
    shade(
      chalk,
      base + (mottle(x, y, z, 1.7, seed) - 0.5) * 0.4 + (mottle(x, y, z, 6, seed + 1) - 0.5) * 0.18,
      2,
    )
const weave =
  (ramp: Ramp, seed: number, base: number, holes = 0): Ink =>
  (x, y, z) => {
    if (holes && mottle(x, y, z * 0.6, 2.2, seed + 4) > 1 - holes) return 0
    const fold = mottle(x * 1.8, y * 1.8, z * 0.14, 2.4, seed),
      dirt = mottle(x, y, z, 0.9, seed + 2)
    return shade(ramp, base + (fold - 0.5) * 0.75 + (dirt - 0.5) * 0.3)
  }
const layer = (field: Field, ink: Ink): Layer => ({ field, ink })
const shaft = (seed: number) => (x: number, y: number, z: number) =>
  0.05 * (mottle(x, y, z * 0.5, 1.6, seed) - 0.5)
const rough =
  (f: Field, seed: number): Field =>
  (x, y, z) =>
    f(x, y, z) + shaft(seed)(x, y, z)
// 縄で巻いた所。
const bound = (z: number, r: number, tilt: number): Field =>
  lathe([
    [z - 0.09, r * 0.92, r * 0.92],
    [z, r + 0.05, r + 0.05, tilt],
    [z + 0.09, r * 0.92, r * 0.92],
  ])
function thigh(side: number): Volume {
  const n = span.thigh
  return sculpt(
    grain,
    [-0.75, -0.75, -n - 0.55],
    [0.75, 0.75, 0.6],
    [
      layer(
        join(
          0.12,
          limb(0.12, 0.05 * side, 0, 0.18, 0, -n * 0.6, 0.12, 0.09),
          limb(0.18, 0, -n * 0.6, 0.26, -0.05 * side, -n, 0.09, 0.14),
        ),
        bald(31 + side, 0.5),
      ),
      layer(
        rough(
          join(
            0.22,
            limb(0, 0, 0, 0.04, 0, -n, 0.24, 0.17),
            limb(-0.14, 0.06 * side, -0.3, -0.22, 0.02, -n * 0.45, 0.32, 0.22),
            limb(-0.22, 0.02, -n * 0.45, -0.02, 0, -n + 0.3, 0.22, 0.1),
            ball(-0.04, 0, -0.1, 0.4, 0.42, 0.6),
            ball(0.1, 0.04 * side, -n + 0.1, 0.3, 0.27, 0.62),
          ),
          3 + side,
        ),
        dried(5 + side),
      ),
    ],
  )
}
function shin(side: number): Volume {
  const n = span.shin,
    wrap = [-3.1, -3.5, -3.95, -4.3, -4.75].map((z, i) => bound(z, 0.27, i % 2 ? 0.05 : -0.04))
  return sculpt(
    grain,
    [-0.7, -0.6, -n - 0.3],
    [0.7, 0.6, 0.6],
    [
      // 脛当ての布は、片側だけ下がってほどけている。
      layer(join(0.05, ...wrap.slice(side < 0 ? 0 : 2)), weave(timber, 40 + side, 0.62)),
      ...(side < 0
        ? [
            layer(
              rough(
                lathe([
                  [-4.9, 0.3, 0.3],
                  [-3.9, 0.27, 0.26],
                  [-3, 0.24, 0.23],
                ]),
                9,
              ),
              weave(cloth, 41, 0.5, 0.2),
            ),
          ]
        : []),
      layer(
        join(
          0.1,
          limb(0.13, 0, 0.1, 0.17, 0.03 * side, -1.6, 0.16, 0.09),
          limb(0.17, 0.03 * side, -1.6, 0.08, 0, -n, 0.09, 0.08),
        ),
        bald(33 + side, 0.62),
      ),
      layer(
        rough(
          join(
            0.18,
            limb(0, 0, 0, 0, 0, -n, 0.2, 0.13),
            limb(-0.13, 0, -0.5, -0.2, 0.05 * side, -1.9, 0.12, 0.17),
            limb(-0.2, 0.05 * side, -1.9, -0.05, 0, -4.4, 0.17, 0.05),
            ball(0.06, 0, -0.18, 0.27, 0.25, 0.5),
            ball(-0.05, 0, -n + 0.1, 0.18, 0.2, 0.34),
          ),
          7 + side,
        ),
        dried(8 + side, 0.54),
      ),
    ],
  )
}
// 屋根の棟をつかめる長い指。原点は踝、前が指先。
function foot(side: number): Volume {
  const toes = [-1.6, -0.6, 0.4, 1.4].flatMap((v, i): Field[] => {
    const y = v * 0.2 * side,
      n = 1.45 - Math.abs(v - 0.2) * 0.18
    return [
      limb(0.55, y * 0.6, -0.12, 0.6 + n * 0.45, y * 1.25, 0.02 + (i % 2) * 0.07, 0.15, 0.12),
      limb(0.6 + n * 0.45, y * 1.25, 0.02 + (i % 2) * 0.07, 0.55 + n, y * 1.5, -0.34, 0.125, 0.055),
    ]
  })
  return sculpt(
    grain,
    [-0.9, -0.85, -0.5],
    [2.2, 0.85, 0.4],
    [
      layer(
        rough(
          join(
            0.12,
            limb(-0.55, 0, -0.22, 0.65, 0, -0.12, 0.22, 0.24),
            limb(0, 0, 0.1, 0.55, 0, -0.06, 0.2, 0.18),
            limb(-0.3, -0.05 * side, -0.2, -0.75, -0.2 * side, -0.32, 0.12, 0.05),
            ...toes,
          ),
          11 + side,
        ),
        dried(12 + side, 0.6),
      ),
    ],
  )
}
function upper(side: number): Volume {
  const n = span.upper
  return sculpt(
    grain,
    [-0.65, -0.65, -n - 0.45],
    [0.65, 0.65, 0.6],
    [
      layer(limb(0.12, 0.06 * side, -0.2, 0.12, 0, -n + 0.2, 0.09, 0.08), bald(35 + side, 0.46)),
      layer(
        rough(
          join(
            0.2,
            limb(0, 0, 0, 0, 0, -n, 0.2, 0.14),
            limb(0.03, 0.1 * side, -0.2, -0.08, 0.05 * side, -2, 0.2, 0.13),
            ball(0, 0, -0.1, 0.32, 0.34, 0.5),
            ball(-0.06, 0, -n + 0.05, 0.19, 0.21, 0.42),
          ),
          14 + side,
        ),
        dried(15 + side, 0.5),
      ),
    ],
  )
}
function fore(side: number): Volume {
  const n = span.fore
  return sculpt(
    grain,
    [-0.6, -0.6, -n - 0.3],
    [0.6, 0.6, 0.5],
    [
      layer(
        join(
          0.04,
          bound(-n + 0.5, 0.2, 0.03),
          bound(-n + 0.72, 0.21, -0.03),
          bound(-n + 1, 0.2, 0),
        ),
        weave(timber, 44 + side, 0.6),
      ),
      layer(
        join(
          0.06,
          limb(0.09, 0.09, -0.3, 0.05, 0.1, -n + 0.1, 0.1, 0.075),
          limb(-0.02, -0.13, -0.3, 0.02, -0.08, -n + 0.1, 0.1, 0.07),
        ),
        bald(37 + side, 0.56),
      ),
      layer(
        rough(
          join(
            0.16,
            limb(0, 0, 0, 0, 0, -n, 0.16, 0.1),
            limb(-0.06, 0, -0.2, -0.03, 0, -1.7, 0.17, 0.12),
            ball(-0.03, 0, -0.05, 0.2, 0.2, 0.4),
          ),
          17 + side,
        ),
        dried(18 + side, 0.52),
      ),
    ],
  )
}
const palm = () =>
  sculpt(
    grain,
    [-0.35, -0.65, -1.2],
    [0.4, 0.65, 0.3],
    [
      layer(
        rough(
          join(
            0.14,
            ball(0, 0, 0, 0.17, 0.22, 0.2),
            ...[-1.5, -0.5, 0.5, 1.5].map((v) =>
              limb(0, v * 0.08, -0.1, 0.02, v * 0.24, -0.92, 0.14, 0.13),
            ),
          ),
          20,
        ),
        dried(21, 0.6),
      ),
    ],
  )
export const knuckle = 0.78
const finger = (last: boolean) =>
  sculpt(
    grain,
    [-0.25, -0.25, -knuckle - 0.25],
    [0.25, 0.25, 0.25],
    [
      ...(last
        ? [
            layer(
              limb(0.07, 0, -knuckle + 0.12, 0.03, 0, -knuckle - 0.14, 0.09, 0.03),
              bald(23, 0.4),
            ),
          ]
        : []),
      layer(
        join(
          0.08,
          limb(0, 0, 0, 0, 0, -knuckle, last ? 0.105 : 0.12, last ? 0.05 : 0.1),
          ball(0, 0, 0, 0.145, 0.145, 0.13),
        ),
        dried(24, 0.62),
      ),
    ],
  )
// 腰から肩まで。前へ丸まり、肋骨の間の皮が落ちくぼむ。
export const nape = [1.05, 0, 4.35] as const
export const shoulder = [0.55, 1.35, 3.95] as const
function trunk(): Volume {
  const ribs: Field[] = [],
    knobs: Field[] = []
  for (let i = 0; i < 7; i++) {
    const z = 1.75 + i * 0.36,
      r = 0.95 + 0.33 * Math.sin((i + 1.4) * 0.42)
    for (const s of [-1, 1]) {
      const drop = 0.34 + 0.05 * ((i * 3 + s) % 4)
      ribs.push(
        limb(-0.62, 0.15 * s, z + 0.12, -0.35, r * 0.86 * s, z - 0.02, 0.1, 0.1),
        limb(-0.35, r * 0.86 * s, z - 0.02, 0.45, r * 0.8 * s, z - drop, 0.1, 0.09),
        limb(0.45, r * 0.8 * s, z - drop, 0.92, 0.22 * s, z - drop - 0.12, 0.09, 0.07),
      )
    }
  }
  for (let i = 0; i < 11; i++)
    knobs.push(
      ball(-0.72 + 0.09 * Math.sin(i * 0.5), 0.03 * (i % 3), 0.2 + i * 0.4, 0.17, 0.13, 0.14),
    )
  const shell = rough(
    lathe([
      [0.9, 0.5, 0.62, -0.25],
      [1.6, 0.72, 0.92, -0.05],
      [2.8, 0.86, 1.12, 0.05],
      [3.7, 0.74, 1.15, 0.1],
      [4.3, 0.42, 0.7, 0.35],
    ]),
    26,
  )
  const hollow = join(0.2, ball(0.75, 0, 1.15, 0.6, 0.62, 0.7), ball(0.9, 0, 4.2, 0.3, 0.26, 0.4))
  return sculpt(
    grain,
    [-1.2, -1.75, -0.6],
    [1.5, 1.75, 4.9],
    [
      layer(join(0.06, ...ribs), bald(50, 0.56)),
      layer(join(0.05, ...knobs), bald(52, 0.6)),
      layer(
        join(
          0.1,
          limb(0.55, 0, 4.1, 0.5, 1.4, 4, 0.12, 0.17),
          limb(0.55, 0, 4.1, 0.5, -1.4, 4, 0.12, 0.17),
          limb(-0.55, 0.3, 4, -0.5, 1.15, 3.3, 0.16, 0.12),
          limb(-0.55, -0.3, 4, -0.5, -1.15, 3.3, 0.16, 0.12),
        ),
        bald(54, 0.5),
      ),
      layer(
        carved(
          join(
            0.25,
            shell,
            limb(-0.4, 0, 0, -0.35, 0, 1.6, 0.4, 0.42),
            // 腰骨。
            limb(-0.1, -0.2, 0.1, 0, -0.85, 0.25, 0.3, 0.26),
            limb(-0.1, 0.2, 0.1, 0, 0.85, 0.25, 0.3, 0.26),
            limb(0.2, 0, 4, 0.95, 0, 4.4, 0.34, 0.26),
            ball(0.4, 1.3, 3.95, 0.36, 0.34, 0.34),
            ball(0.4, -1.3, 3.95, 0.36, 0.34, 0.34),
          ),
          hollow,
        ),
        dried(56, 0.4),
      ),
    ],
  )
}
const neck = () =>
  sculpt(
    grain,
    [-0.4, -0.4, -span.neck - 0.25],
    [0.45, 0.4, 0.3],
    [
      layer(
        rough(
          join(
            0.08,
            limb(0, 0, 0, 0, 0, -span.neck, 0.2, 0.25),
            limb(0.16, 0.12, 0, 0.12, 0.2, -span.neck, 0.075, 0.075),
            limb(0.16, -0.12, 0, 0.12, -0.2, -span.neck, 0.075, 0.075),
            ball(-0.2, 0, -0.35, 0.12, 0.1, 0.12),
            ball(-0.22, 0, -0.8, 0.13, 0.1, 0.12),
            ball(-0.22, 0, -1.25, 0.13, 0.1, 0.12),
          ),
          28,
        ),
        dried(29, 0.52),
      ),
    ],
  )
// 目の落ちくぼんだ長い顔。原点は首の付け根、前が顔。
function head(): Volume {
  const skull = join(
    0.18,
    ball(-0.05, 0, 0.75, 0.62, 0.52, 0.62),
    limb(0.3, 0, 0.55, 0.4, 0, 0.0, 0.36, 0.3),
    limb(0.45, 0.3, 0.42, 0.2, 0.42, 0.5, 0.12, 0.12),
    limb(0.45, -0.3, 0.42, 0.2, -0.42, 0.5, 0.12, 0.12),
    limb(0.52, 0, 0.85, 0.7, 0.02, 0.32, 0.1, 0.12),
    limb(0.5, -0.36, 0.86, 0.5, 0.36, 0.82, 0.11, 0.11),
  )
  const eyes = join(
    0,
    ball(0.66, 0.26, 0.62, 0.24, 0.17, 0.15),
    ball(0.66, -0.25, 0.6, 0.24, 0.16, 0.17),
  )
  const holes = join(
    0,
    ball(0.78, 0.06, 0.22, 0.1, 0.05, 0.08),
    ball(0.78, -0.06, 0.22, 0.1, 0.05, 0.08),
  )
  const cheeks = join(
    0,
    ball(0.55, 0.45, 0.12, 0.22, 0.17, 0.26),
    ball(0.55, -0.45, 0.12, 0.22, 0.17, 0.26),
  )
  return sculpt(
    0.05,
    [-0.8, -0.65, -0.45],
    [0.95, 0.65, 1.45],
    [
      layer(join(0, eyes, holes), () => pit),
      layer(carved(skull, eyes, holes, cheeks), (x, y, z) => {
        // 額と頬に深いしわを刻む。
        const crease = Math.abs(
          ((z + 0.22 * Math.abs(y) + 0.05 * mottle(x, y, z, 3, 61)) * 5.5) % 1,
        )
        return shade(
          chalk,
          0.86 +
            (mottle(x, y, z, 3, 62) - 0.5) * 0.34 -
            (x > 0.35 && crease < 0.2 ? 0.26 : 0) -
            (x < 0 ? 0.3 : 0),
          2,
        )
      }),
    ],
  )
}
// 下顎。原点は顎の付け根。歯は不揃いに残る。
const jaw = () =>
  sculpt(
    0.05,
    [-0.25, -0.5, -0.6],
    [0.95, 0.5, 0.35],
    [
      layer(
        join(
          0,
          ...[-0.17, -0.07, 0.08, 0.16].map((y, i) =>
            limb(
              0.62 - Math.abs(y) * 0.6,
              y,
              -0.1,
              0.66 - Math.abs(y) * 0.6,
              y,
              0.05 + (i % 3) * 0.05,
              0.04,
              0.03,
            ),
          ),
        ),
        bald(66, 0.6),
      ),
      layer(
        join(
          0.1,
          limb(0, 0.36, 0, 0.45, 0.22, -0.22, 0.09, 0.12),
          limb(0, -0.36, 0, 0.45, -0.22, -0.22, 0.09, 0.12),
          limb(0.45, 0.22, -0.22, 0.45, -0.22, -0.22, 0.12, 0.12),
          limb(0.5, 0, -0.24, 0.62, 0, -0.38, 0.16, 0.13),
        ),
        bald(67, 0.74),
      ),
    ],
  )
// 藁屋根の面の高さ。片側へ傾いている。
const slope = (x: number, y: number) => {
  const r = Math.hypot(x, y * 1.08)
  return 1.35 - r * 0.42 - 0.085 * r * r - 0.2 * Math.max(0, x) + 0.12 * Math.max(0, -y)
}
const cone: Field = (x, y, z) => {
  const a = Math.atan2(y, x),
    r = Math.hypot(x, y * 1.08),
    lump = 0.55 * (mottle(x, y, 0, 0.75, 71) - 0.5) + 0.22 * (mottle(x, y, 0, 2.1, 72) - 0.5),
    // 葺き重ねた束の段。段の高さは所ごとにずれる。
    tier = ((r + 0.6 * mottle(Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0, 2, 73)) / 0.92) % 1,
    up = slope(x, y) + lump + 0.17 * (tier - 0.4),
    edge =
      2.95 -
      0.75 * mottle(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0, 1.5, 70) -
      0.35 * mottle(Math.cos(a) * 6, Math.sin(a) * 6, 0, 2, 69)
  return Math.max((z - up) * 0.75, (up - 0.5 - 0.17 * r - z) * 0.75, r - edge)
}
const hoop: Field = (x, y, z) =>
  Math.hypot(Math.hypot(x, y * 1.08) - 1.85, z - slope(x, y) + 0.38) - 0.075
// 小屋からもげた藁屋根。葺いた束が段になってずり落ち、破れから垂木が突き出す。
function hat(): Volume {
  const bite = join(
    0.1,
    ball(-1.2, 2.3, -0.2, 0.95, 0.9, 1.6),
    ball(0.7, -1.35, 0.7, 0.5, 0.38, 0.9),
    ball(2.5, 1.1, -0.6, 0.7, 0.4, 1.2),
    ball(-2.3, -1.2, -0.2, 0.45, 0.5, 1),
  )
  const beams = [0.4, 1.15, 1.7, 2.2, 2.75, 3.7, 4.35, 5.2, 5.9].map((a, i) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      n = 2.55 + 0.75 * Math.sin(i * 2.3 + 0.4)
    return limb(c * 0.3, s * 0.3, 0.95, c * n, s * n, slope(c * n, s * n) - 0.42, 0.085, 0.06)
  })
  // 押さえに載せた石と、結びの切れた頂の束。
  const crest = join(
    0.12,
    limb(-0.5, 0.15, 1.35, 0.45, -0.1, 1.28, 0.3, 0.24),
    limb(-0.5, 0.15, 1.4, -1.05, 0.4, 1.55, 0.2, 0.07),
    limb(0.4, -0.1, 1.3, 0.75, -0.45, 1.5, 0.16, 0.05),
  )
  return sculpt(
    grain,
    [-3.3, -3.3, -1.7],
    [3.3, 3.3, 2.1],
    [
      layer(limb(-0.15, -0.35, 1.45, 0.1, 0.35, 1.45, 0.07, 0.07), weave(timber, 78, 0.6)),
      layer(rough(crest, 79), weave(straw, 74, 0.62)),
      layer(carved(cone, bite), (x, y, z) => {
        const a = Math.atan2(y, x),
          r = Math.hypot(x, y)
        const strand = mottle(Math.cos(a) * 7 + z, Math.sin(a) * 7, r * 0.5, 1.3, 75),
          fine = mottle(x, y, z, 7, 77),
          rot = mottle(x, y, z, 0.7, 76)
        if (rot > 0.7) return shade(lichen, 0.3 + strand * 0.45 + fine * 0.15)
        if (rot < 0.27) return shade(timber, 0.22 + strand * 0.4)
        return shade(straw, 0.56 + (strand - 0.5) * 0.65 + (fine - 0.5) * 0.3 + (rot - 0.5) * 0.5)
      }),
      layer(join(0, hoop, ...beams), weave(timber, 77, 0.6)),
    ],
  )
}
// 杖。上下二本に分けて彫る。上の端は曲がり、鈴を提げる。
export const pole = 7.7
function staff(top: boolean): Volume {
  const n = pole
  const body = top
    ? join(
        0.08,
        limb(0, 0, 0, 0.08, 0.05, n * 0.7, 0.19, 0.15),
        limb(0.08, 0.05, n * 0.7, 0.35, 0, n * 0.88, 0.15, 0.12),
        limb(0.35, 0, n * 0.88, 0.95, -0.1, n * 0.93, 0.12, 0.09),
        limb(0.95, -0.1, n * 0.93, 1.3, -0.12, n * 0.83, 0.09, 0.05),
        limb(0.1, 0.05, n * 0.76, -0.35, 0.2, n * 0.92, 0.09, 0.04),
        limb(0.05, 0.03, n * 0.35, -0.25, -0.25, n * 0.42, 0.08, 0.04),
      )
    : join(
        0.08,
        limb(0, 0, 0, 0, 0, n, 0.13, 0.2),
        limb(0, 0, n * 0.55, 0.3, 0.15, n * 0.61, 0.09, 0.04),
        ball(0, 0.02, n * 0.33, 0.21, 0.2, 0.25),
      )
  return sculpt(
    grain,
    [-0.6, -0.5, -0.2],
    [1.5, 0.5, n],
    [
      ...(top
        ? [
            layer(
              join(
                0.03,
                bound(n * 0.3, 0.19, 0.02),
                bound(n * 0.33, 0.19, -0.02),
                bound(n * 0.63, 0.18, 0),
              ),
              weave(cloth, 80, 0.7),
            ),
          ]
        : []),
      layer(rough(body, 81), weave(timber, 82, 0.6)),
    ],
  )
}
// 杖と荷から下がる鈴の束。原点は結び目。
const bells = (n: number) =>
  sculpt(
    0.05,
    [-0.4, -0.4, -2.2],
    [0.4, 0.4, 0.1],
    [
      layer(
        join(
          0,
          ...Array.from({ length: n }, (_, i): Field => {
            const x = 0.14 * Math.sin(i * 2.4),
              y = 0.14 * Math.cos(i * 1.9),
              z = -0.55 - i * 0.34
            return carved(
              lathe([
                [z - 0.17, 0.15, 0.15, x, y],
                [z, 0.11, 0.11, x, y],
                [z + 0.12, 0.06, 0.06, x, y],
              ]),
              ball(x, y, z - 0.2, 0.09, 0.09, 0.12),
            )
          }),
        ),
        (x, y, z) => shade(ramps.bronze, 0.5 + (mottle(x, y, z, 4, 85) - 0.5) * 0.7, 5),
      ),
      layer(limb(0, 0, 0, 0.05, 0, -0.6 - n * 0.3, 0.035, 0.035), weave(timber, 86, 0.5)),
    ],
  )
const door: Field = (x, y, z) =>
  slab(-1.75, 0.15, 0.1, 0.09, 0.72, 1.55, 0.03)(x + z * 0.12, y - z * 0.16, z)
// 肩から背を覆う布と、背の荷。家の戸板、巻いた寝具、揺りかご、骨を縄でくくる。原点は肩の中央。
function pack(): Volume {
  const roll = (x: number, z: number, r: number, n: number, seed: number) =>
    layer(
      rough(limb(x, -n, z, x - 0.05, n, z + 0.12, r, r * 0.92), seed),
      weave(seed % 2 ? cloth : hide, seed, 0.56),
    )
  const crib = carved(
    slab(-1.35, -0.75, 1.5, 0.42, 0.72, 0.3, 0.05),
    slab(-1.35, -0.75, 1.7, 0.33, 0.62, 0.34, 0.05),
  )
  const ropes = join(
    0,
    limb(-0.4, 0.9, 1.35, -1.95, 0.75, 0.5, 0.06),
    limb(-1.95, 0.75, 0.5, -1.3, -1.2, -0.7, 0.06),
    limb(-0.4, -0.9, 1.3, -1.95, -0.5, 0.35, 0.06),
    limb(-1.95, -0.5, 0.35, -1.3, 1.1, -0.9, 0.06),
  )
  return sculpt(
    grain,
    [-2.4, -1.9, -2.3],
    [0.6, 1.9, 2.5],
    [
      layer(ropes, weave(timber, 90, 0.75)),
      layer(door, (x, y, z) =>
        Math.abs(((y - z * 0.16) * 2.2 + 10) % 1) < 0.14
          ? shade(timber, 0.12)
          : weave(timber, 91, 0.72)(x, y, z, 0),
      ),
      layer(crib, weave(timber, 92, 0.85)),
      layer(
        join(
          0.03,
          limb(-1.1, 0.5, 0.9, -1.35, 1.35, 2.25, 0.09, 0.07),
          limb(-1.25, 0.2, 1, -1.7, 0.65, 2.3, 0.08, 0.06),
          ball(-1.35, 1.35, 2.25, 0.15, 0.13, 0.12),
        ),
        bald(93, 0.6),
      ),
      roll(-1.1, 1.05, 0.42, 1.25, 94),
      roll(-1.25, -0.75, 0.46, 1.1, 95),
      roll(-1.2, 0.15, 0.55, 1.4, 96),
      roll(-0.95, -1.5, 0.36, 0.85, 97),
    ],
  )
}
// 肩から腰へ垂れる布。原点は上の縁の中央、下へ伸びる。
const rags = { long: 5.6, wide: 4.2, thin: 6.6, short: 2.6 } as const
export type Rag = keyof typeof rags
export const ragged = (name: Rag) => rags[name]
const rag = (name: Rag, seed: number): Volume => {
  const n = rags[name],
    w = { long: 0.62, wide: 0.95, thin: 0.3, short: 0.7 }[name]
  const sheet: Field = (x, y, z) => {
    const t = -z / n,
      wave = 0.16 * Math.sin(y * 3.4 + z * 0.8 + seed) + 0.1 * Math.sin(z * 1.7 + seed * 2),
      half = w * (1 - 0.35 * t) * (0.86 + 0.3 * mottle(0, y > 0 ? 9 : 0, z, 1.1, seed)),
      hem = -n * (0.72 + 0.28 * mottle(0, y, 0, 2.6, seed + 3))
    return Math.max(Math.abs(x - wave) - 0.075, Math.abs(y) - half, z, hem - z)
  }
  return sculpt(
    grain,
    [-0.5, -1.3, -n],
    [0.5, 1.3, 0.1],
    [
      layer(
        sheet,
        weave(name === 'thin' ? hide : cloth, 100 + seed, name === 'wide' ? 0.62 : 0.5, 0.13),
      ),
    ],
  )
}
const makers = {
  thighL: () => thigh(-1),
  thighR: () => thigh(1),
  shinL: () => shin(-1),
  shinR: () => shin(1),
  footL: () => foot(-1),
  footR: () => foot(1),
  upperL: () => upper(-1),
  upperR: () => upper(1),
  foreL: () => fore(-1),
  foreR: () => fore(1),
  palm,
  finger: () => finger(false),
  tip: () => finger(true),
  trunk,
  neck,
  head,
  jaw,
  hat,
  staffLow: () => staff(false),
  staffTop: () => staff(true),
  bellsLong: () => bells(4),
  bellsShort: () => bells(2),
  pack,
  long: () => rag('long', 1),
  wide: () => rag('wide', 2),
  thin: () => rag('thin', 3),
  short: () => rag('short', 4),
} satisfies Record<string, () => Volume>
export type Limb = keyof typeof makers
export const relic = (name: Limb) => once(`pilgrim/${name}`, makers[name])
