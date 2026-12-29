import { clamp } from '../../../core/math.ts'
import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  type Field,
  type Ink,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { shade, tint, type Ramp } from './ink.ts'
import { bald as bare, hide, layer, rough, weave } from './skin.ts'

// 屋根葺きの部品。長さは m で、骨は原点から下へ伸びる。
const grain = 0.062
export const span = { thigh: 6, shin: 6.1, upper: 4.3, fore: 4.6, neck: 1.5 } as const
// 煤けて締まった皮と、白い骨。
const leather: Ramp = [0x0e0c12, 0x37323a, 0x85797a]
const sore: Ramp = [0x100a10, 0x33232a, 0x5c4348]
const chalk: Ramp = [0x2a2430, 0x9a8f80, 0xf0e8d4]
const dried = (seed: number, base = 0.5) => hide(leather, sore, seed, base)
const bald = (seed: number, base = 0.72) => bare(chalk, seed, base)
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
  const n = span.shin
  return sculpt(
    grain,
    [-0.7, -0.6, -n - 0.3],
    [0.7, 0.6, 0.6],
    [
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
// 棟をつかむ足。前へ三本、後ろへ一本の長い指が、踝から弓なりに下りる。原点は踝、前が指先。
function foot(side: number): Volume {
  const toes = (
    [
      [0.62, 1.5],
      [0.05, 1.85],
      [-0.55, 1.6],
      [Math.PI + 0.25, 1.15],
    ] as const
  ).flatMap(([a, n]): Field[] => {
    const c = Math.cos(a * side),
      s = Math.sin(a * side)
    return [
      limb(0, 0, -0.02, c * n * 0.5, s * n * 0.5, 0.1, 0.17, 0.13),
      limb(c * n * 0.5, s * n * 0.5, 0.1, c * n * 0.86, s * n * 0.86, -0.18, 0.13, 0.1),
      limb(c * n * 0.86, s * n * 0.86, -0.18, c * n, s * n, -0.42, 0.09, 0.025),
    ]
  })
  return sculpt(
    grain,
    [-1.4, -1.25, -0.5],
    [2.05, 1.25, 0.6],
    [
      layer(
        rough(join(0.1, limb(0, 0, 0.35, 0, 0, -0.05, 0.16, 0.2), ...toes), 11 + side),
        dried(12 + side, 0.62),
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
// 縦に長い黒い面。目も鼻も口もなく、額から顎へ通る裂け目が一本だけある。
// 原点は首の付け根、前が顔。open は0〜5で、裂け目の開き。
const husk: Ramp = [0x08070c, 0x26222c, 0x8d8390]
// 裂け目の中心から縁までを1とした、横の隔たり。
const cleft = (y: number, z: number, open: number) => {
  const v = (z + 0.08) / 1.12,
    mid = 0.05 * Math.sin(z * 3.1 + 0.6) + 0.03 * Math.sin(z * 7.3),
    wide = (0.03 + 0.026 * open) * Math.sqrt(Math.max(0, 1 - v * v))
  return wide < 0.012 ? 9 : Math.abs(y - mid) / wide
}
function head(open: number): Volume {
  const wedge = join(
    0.14,
    ball(-0.1, 0, 0.75, 0.6, 0.5, 0.66),
    limb(0.24, 0, 0.95, 0.42, 0, 0.1, 0.38, 0.34),
    limb(0.42, 0, 0.1, 0.46, 0, -1.25, 0.32, 0.07),
  )
  // 裂け目を挟んで顎の先まで通る稜と、両脇の張り出し。
  const ridges = join(
    0.05,
    ...[-1, 1].flatMap((s) => [
      limb(0.62, 0.1 * s, 1.12, 0.74, 0.22 * s, 0.2, 0.07, 0.08),
      limb(0.74, 0.22 * s, 0.2, 0.58, 0.05 * s, -1.2, 0.08, 0.03),
      limb(0.62, 0.05 * s, 1, 0.45, 0.4 * s, 0.86, 0.06, 0.09),
      limb(0.45, 0.4 * s, 0.86, 0.5, 0.36 * s, 0.05, 0.09, 0.06),
      limb(0.5, 0.36 * s, 0.05, 0.54, 0.14 * s, -0.8, 0.06, 0.04),
    ]),
  )
  return sculpt(
    0.05,
    [-0.85, -0.65, -1.4],
    [1, 0.65, 1.5],
    [
      layer(join(0.05, wedge, ridges), (x, y, z) => {
        const d = x > 0.3 ? cleft(y, z, open) : 9
        if (d < 1.4) {
          if (!open || d > 1) return shade(husk, 0)
          // 奥ほど明るい、地面の血脈と同じ火。
          const heat = 1 - d + (mottle(x, y, z, 5, 64) - 0.5) * 0.9
          return tint(heat > 0.85 ? 0xf0a860 : heat > 0.45 ? 0xb4511f : 0x5a1c10, 1, 5)
        }
        const rim = Math.max(0, 1 + ridges(x, y, z) / -0.05 - 0.6),
          crack = Math.abs(mottle(x, y * 1.4, z * 0.7, 3.2, 62) - 0.5) < 0.035
        if (crack) return shade(husk, 0.02)
        const worn = (mottle(x, y, z, 2.6, 63) - 0.5) * 0.3
        return shade(husk, 0.36 + 0.3 * Math.min(1, rim) + worn, 3)
      }),
    ],
  )
}
// 背負った予備の針。原点は根元、上へ伸びる。
const spare = (n: number, seed: number) =>
  sculpt(
    grain,
    [-0.3, -0.3, 0],
    [0.3, 0.3, n + 0.05],
    [
      layer(
        rough(
          lathe([
            [0, 0.12, 0.1],
            [n * 0.3, 0.16, 0.12, 0.05],
            [n * 0.8, 0.1, 0.07, 0.08],
            [n, 0.015, 0.015],
          ]),
          seed,
          0.04,
        ),
        (x, y, z) =>
          shade(
            chalk,
            0.3 + 0.55 * clamp(z / n) + (mottle(x, y, z * 0.2, 3, seed) - 0.5) * 0.35,
            3,
          ),
      ),
    ],
  )
// 森の草と同じ、髪のように細く黒い束。
const sable: Ramp = [0x06060a, 0x1a1822, 0x4a4759]
const strands =
  (seed: number, base = 0.46): Ink =>
  (x, y, z) => {
    const a = mottle(x * 1.5, y * 6, z * 0.12, 1.6, seed),
      b = mottle(x * 2, y * 11, z * 0.2, 1.6, seed + 1),
      sheen = 0.16 * Math.sin(z * 0.9 + 2.2 * mottle(0, y, 0, 1.4, seed + 2) + seed)
    return shade(sable, base + (a - 0.5) * 0.85 + (b - 0.5) * 0.35 + sheen, 3)
  }
const cell = (i: number, seed: number) => {
  const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453
  return v - Math.floor(v)
}
// 垂れる束。原点は上の縁の中央。一筋ずつ長さが違い、先は尖る。
const locks = {
  fall: { n: 5.6, w: 1.05, thick: 0.3, count: 9, short: 0.35 },
  train: { n: 7.6, w: 1, thick: 0.24, count: 8, short: 0.6 },
  fringe: { n: 3.8, w: 0.46, thick: 0.17, count: 5, short: 0.55 },
  wisp: { n: 6.8, w: 0.4, thick: 0.17, count: 4, short: 0.6 },
} as const
export type Lock = keyof typeof locks
export const length = (name: Lock) => locks[name].n
const lock = (name: Lock, seed: number): Volume => {
  const { n, w, thick, count, short } = locks[name],
    pitch = (w * 2) / count
  const sheet: Field = (x, y, z) => {
    const drift = 0.16 * Math.sin(z * 0.6 + seed) + 0.05 * Math.sin(z * 1.9 + seed * 3)
    let best = 9
    const mid = Math.floor((y - drift + w) / pitch)
    for (let i = mid - 1; i <= mid + 1; i++) {
      if (i < 0 || i >= count) continue
      const long = n * (1 - short * cell(i, seed)),
        u = clamp(-z / long),
        lean = (cell(i, seed + 7) - 0.5) * 0.5 * u,
        cy = drift - w + (i + 0.5) * pitch + lean,
        cx =
          0.18 * Math.sin(z * 0.7 + seed) +
          (cell(i, seed + 3) - 0.5) * 0.3 +
          0.1 * Math.sin(z * 1.3 + i * 2.1),
        // 付け根も細くして、背の草に紛れさせる。
        r = (1 - u ** 2.2) ** 0.8 * (0.35 + 0.65 * clamp(-z / 0.9)),
        dx = (x - cx) / thick,
        dy = (y - cy) / (pitch * 0.72)
      best = Math.min(best, (Math.hypot(dx, dy) - r) * Math.min(thick, pitch * 0.72), 9)
      if (-z > long) best = Math.max(best, -z - long)
    }
    return Math.max(best, z)
  }
  return sculpt(
    grain,
    [-0.8, -w * 1.35, -n],
    [0.8, w * 1.35, 0.05],
    [layer(sheet, strands(100 + seed))],
  )
}
// 背を覆う草。首から腰へ寝て流れ、両脇で束に分かれる。原点は腰、上が首。
function mane(): Volume {
  const bed = lathe([
    [-0.7, 0.5, 0.75, -0.75],
    [0.2, 0.75, 1.05, -0.5],
    [1.6, 1.0, 1.35, -0.25],
    [2.9, 1.2, 1.66, -0.16],
    [3.9, 1.2, 1.88, -0.06],
    [4.6, 1, 1.35, 0.12],
    [5.05, 0.45, 0.6, 0.4],
  ])
  const field: Field = (x, y, z) => {
    const a = Math.atan2(y, -(x - 0.2)),
      // 筋は背骨から両脇へ、下がりながら流れる。
      flow = a * 7 + z * 0.9 * Math.sign(y || 1),
      ridge = Math.abs(((flow + 40 + 0.8 * mottle(0, y, z, 0.9, 61)) % 1) - 0.5),
      edge = 1.9 + 0.55 * mottle(0, y * 3, z * 2.4, 1.3, 62)
    return Math.max(bed(x, y, z) + 0.3 * ridge - 0.1, (Math.abs(a) - edge) * 0.8)
  }
  return sculpt(
    grain,
    [-1.7, -2.2, -1],
    [1.3, 2.2, 5.1],
    [
      layer(field, (x, y, z) => {
        const a = Math.atan2(y, -(x - 0.2)),
          s = mottle(a * 6, z * 0.35, 0, 1.6, 63),
          f = mottle(a * 16, z * 0.6, 0, 1.6, 64)
        return shade(sable, 0.46 + (s - 0.5) * 0.85 + (f - 0.5) * 0.4, 3)
      }),
    ],
  )
}
// 頭から背へ被さる草。前だけが開き、奥に顔がある。原点は首の付け根、前が顔。
function hood(): Volume {
  const dome = lathe([
    [-2.1, 1.3, 1.75, -1.0],
    [-1.1, 1.22, 1.5, -0.72],
    [0, 1.05, 1.16, -0.4],
    [0.9, 0.86, 0.9, -0.16],
    [1.5, 0.52, 0.56, -0.1],
    [1.85, 0.16, 0.18, -0.2],
  ])
  const ridged: Field = (x, y, z) => {
    const a = Math.atan2(y, x + 0.4)
    return (
      dome(x, y, z) +
      0.13 * (mottle(Math.cos(a) * 11, Math.sin(a) * 11, z * 0.14, 1.5, 71) - 0.5) +
      0.16 * (mottle(Math.cos(a) * 2.4, Math.sin(a) * 2.4, z * 0.3, 1.2, 72) - 0.5)
    )
  }
  const opening = join(
    0.2,
    limb(0.95, 0, 1.15, 1.1, 0, -2.6, 0.5, 0.85),
    ball(0.1, 0, 0.4, 0.75, 0.6, 0.8),
  )
  return sculpt(
    grain,
    [-2.5, -2, -2.2],
    [1.3, 2, 2.1],
    [
      layer(carved(ridged, opening), (x, y, z) => {
        const a = Math.atan2(y, x + 0.4),
          s = mottle(Math.cos(a) * 9, Math.sin(a) * 9, z * 0.16, 1.7, 73),
          f = mottle(Math.cos(a) * 20, Math.sin(a) * 20, z * 0.3, 1.7, 74)
        return shade(sable, 0.46 + (s - 0.5) * 0.9 + (f - 0.5) * 0.35 + 0.1 * Math.sin(z * 1.6), 3)
      }),
    ],
  )
}
// 屋根を留める骨の針。長い骨を二本継いで削った物で、下の端が刃、上の端に関節の玉が残る。
export const pole = 8.4
const ivory: Ramp = [0x2c2630, 0xa3978a, 0xf7efdf]
function needle(top: boolean): Volume {
  const n = pole,
    // 全体がわずかに反る。
    bow = (z: number) => 0.34 * Math.sin((Math.PI * (top ? z + n : z)) / (n * 2)) - (top ? 0.34 : 0)
  const shaft = lathe(
    (top
      ? [
          [0, 0.2, 0.16],
          [n * 0.4, 0.17, 0.15],
          [n * 0.8, 0.19, 0.17],
          [n * 0.9, 0.26, 0.24],
          [n, 0.1, 0.1],
        ]
      : [
          [0, 0.015, 0.015],
          [1.1, 0.1, 0.07],
          [2.6, 0.26, 0.09],
          [3.5, 0.24, 0.13],
          [4.3, 0.16, 0.15],
          [n, 0.2, 0.16],
        ]
    ).map(([z, a, b]) => [z!, a!, b!, bow(z!)] as const),
  )
  const ends = top
    ? join(
        0.1,
        shaft,
        ball(bow(n) - 0.2, 0.1, n * 0.95, 0.24, 0.24, 0.3),
        ball(bow(n) + 0.22, -0.06, n * 0.94, 0.22, 0.22, 0.26),
      )
    : shaft
  // 血が流れるための溝。
  const cut = top
    ? undefined
    : join(
        0,
        limb(0.1, 0.12, 1.4, 0.2, 0.17, 3.6, 0.035, 0.07),
        limb(0.1, -0.12, 1.4, 0.2, -0.17, 3.6, 0.035, 0.07),
      )
  const wraps = top ? [0.4, 0.62, 0.84, 1.06, 1.28, 1.5, 1.72, 1.94] : [n - 0.2, n - 0.42, n - 0.64]
  return sculpt(
    0.068,
    [-0.7, -0.45, -0.1],
    [0.8, 0.45, n + 0.15],
    [
      layer(
        join(
          0.03,
          ...wraps.map((v, i) =>
            lathe([
              [v - 0.1, 0.17, 0.15, bow(v)],
              [v, 0.235, 0.2, bow(v), i % 2 ? 0.02 : -0.02],
              [v + 0.1, 0.17, 0.15, bow(v)],
            ]),
          ),
        ),
        weave(sable, 80, 0.75),
      ),
      layer(rough(cut ? carved(ends, cut) : ends, 81, 0.03), (x, y, z) => {
        const v = mottle(x, y, z * 0.14, 3, 82),
          stain = top ? 0 : clamp((mottle(x, y, z * 0.3, 1.2, 83) - 0.55) * 3) * clamp((5 - z) / 3)
        // 刃は使い込まれて明るく、握る所は暗い。
        return shade(
          ivory,
          0.62 + (z < 3 && !top ? 0.2 : -0.06) + (v - 0.5) * 0.4 - stain * 0.45,
          4,
        )
      }),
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
  head0: () => head(0),
  head1: () => head(1),
  head2: () => head(2),
  head3: () => head(3),
  head4: () => head(4),
  head5: () => head(5),
  spareLong: () => spare(7.4, 90),
  spareShort: () => spare(5.2, 91),
  hood,
  mane,
  needleLow: () => needle(false),
  needleTop: () => needle(true),
  fall: () => lock('fall', 1),
  train: () => lock('train', 2),
  fringe: () => lock('fringe', 3),
  wisp: () => lock('wisp', 4),
} satisfies Record<string, () => Volume>
export type Limb = keyof typeof makers
export const relic = (name: Limb) => once(`thatcher/${name}`, makers[name])
