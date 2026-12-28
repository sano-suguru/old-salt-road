import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  type Field,
  type Ink,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { hot, pit, ramps, shade, warm, type Ramp } from './ink.ts'
import { bald, layer, rough, weave } from './skin.ts'

// 大虱の部品。+x が前。胸から六本の脚が出て、血を溜めた腹を後ろへ引きずる。
const grain = 0.062
const skin: Ramp = [0x18141b, 0x4c4138, 0x8d7a5e]
const blood: Ramp = [0x110c0f, 0x2e201e, 0x574036]
const shell: Ramp = [0x100d12, 0x352d29, 0x746249]
const bristle: Ramp = [0x120f12, 0x3b322a, 0x7d6b50]
const pale: Ramp = [0x2a2026, 0xa09078, 0xefe2c4]
// 薄い皮の下に、溜まった血が黒く透ける。
const sack =
  (seed: number): Ink =>
  (x, y, z, d) => {
    const v = mottle(x, y, z, 1.5, seed),
      w = mottle(x, y, z, 3.2, seed + 1)
    const deep = v + 0.3 * w - 0.12 * z
    if (deep > 0.72) return shade(blood, 0.2 + 0.4 * w, 2)
    if (deep > 0.6) return shade(blood, 0.5 + 0.5 * w, 2)
    return shade(skin, 0.27 + 0.3 * w + 0.12 * z - (d > 0.09 ? 0.25 : 0), 2)
  }
const crust = (seed: number, base = 0.5): Ink => bald(shell, seed, base, 0.9)
export const long = 4.3
// 節の境。左右でずれ、片側では途切れる。
const joints = [-0.75, -1.5, -2.15, -2.85, -3.45] as const
const seam = (x: number, y: number) =>
  Math.min(...joints.map((j, i) => Math.abs(x - j - 0.13 * Math.sin(y * 2.2 + i * 1.7))))
const sacked: Field = (x, y, z) => {
  const u = Math.max(0, Math.min(1, -x / long)),
    // 後ろの三分の一が最も太く、左がわずかに膨れる。
    r =
      (0.42 + 1.18 * Math.sin(Math.min(1, u * 1.12) ** 0.8 * Math.PI) ** 0.72) *
      Math.sqrt(Math.max(0.02, 1 - (Math.max(0, u - 0.84) / 0.16) ** 2)),
    lobe = 0.1 * Math.min(1, seam(x, y) * 4),
    side = y < 0 ? 1.06 : 0.97
  const q = Math.hypot(y / (r * side + lobe), (z - 0.12 * r) / (r * 0.76 + lobe * 0.6))
  const end = Math.max(x - 0.1, -x - long)
  return Math.max((q - 1) * r * 0.7, end) + 0.1 * (mottle(x, y, z, 1.5, 3) - 0.5)
}
// 背に残った、割れた殻の板。大きさも並びも揃わない。
const plates: Field = (x, y, z) => {
  const edge = 0.5 + 0.35 * mottle(x * 0.8, y, 0, 2.2, 8)
  return Math.max(
    sacked(x, y, z) - 0.075,
    Math.abs(y + 0.12 * Math.sin(x * 2)) - edge - 0.12 * Math.sin(-x * 1.1),
    0.1 - seam(x, y),
    0.4 - z,
    mottle(x, y, 1, 0.9, 9) - 0.62,
  )
}
const slit: Field = (x, y, z) =>
  Math.max(
    Math.abs(y - 0.12 * Math.sin(x * 4)) -
      0.36 * Math.sin(Math.max(0, Math.min(1, (-x - 0.35) / 2.5)) * Math.PI),
    z + 0.12,
  )
const abdomen = (): Volume => {
  const bristles = join(
    0,
    ...[...Array(19).keys()].map((i) => {
      const x = -0.5 - ((i * 0.613) % 1) * 3.5,
        s = i % 2 ? 1 : -1,
        r = 0.42 + 1.18 * Math.sin(Math.min(1, (-x / long) * 1.12) ** 0.8 * Math.PI) ** 0.72,
        a = 0.15 + ((i * 0.37) % 1) * 1.1,
        n = 0.35 + ((i * 0.71) % 1) * 0.35
      const y = s * r * Math.cos(a),
        z = 0.12 * r + r * 0.76 * Math.sin(a)
      return limb(
        x,
        y * 0.95,
        z * 0.95,
        x - n * 0.7,
        y * 1.05 + s * n * 0.5,
        z + n * 0.55,
        0.075,
        0.05,
      )
    }),
  )
  // 刺さったまま折れた槍と、絡んだ軍旗の切れ端。
  const shafts = join(
    0,
    limb(-1.5, 0.5, 1, -2.2, 0.95, 2.35, 0.05, 0.045),
    limb(-2.5, -0.5, 1.1, -2.75, -0.85, 1.95, 0.05, 0.045),
    limb(-3.1, 0.3, 0.8, -3.95, 0.5, 1.5, 0.05, 0.045),
  )
  const flag: Field = (x, y, z) => {
    const f = sacked(x, y, z)
    return Math.max(
      Math.abs(f - 0.1 - 0.04 * Math.sin(x * 9 + z * 5)) - 0.045,
      Math.abs(x + 2.35 - 0.3 * z) - 0.42 - 0.2 * mottle(x, y, z, 3, 21),
      0.25 - y,
      -0.35 - 0.5 * mottle(x * 2, y, 0, 2, 22) - z,
    )
  }
  return sculpt(
    grain,
    [-long - 0.6, -1.95, -1.4],
    [0.3, 1.95, 2.45],
    [
      layer(sacked, sack(5)),
      layer(plates, crust(11, 0.46)),
      layer(flag, weave([0x15111a, 0x3d2c2c, 0x6d5346], 23, 0.5, 0.1, 1.2)),
      layer(bristles, () => shade(bristle, 0.5)),
      layer(shafts, weave(ramps.wood, 24, 0.66, 0, 1)),
      // 腹の横に産み付けた卵。
      layer(
        join(
          0.02,
          ...(
            [
              [-2.7, -1.45, 0.35, 0.2],
              [-2.95, -1.5, 0.1, 0.17],
              [-2.45, -1.55, 0.05, 0.18],
              [-3.2, -1.3, 0.42, 0.15],
              [-2.72, -1.6, -0.15, 0.15],
            ] as const
          ).map(([x, y, z, r]) => limb(x, y, z, x - r * 0.8, y - r * 0.5, z + r * 0.4, r, r * 0.6)),
        ),
        bald(pale, 25, 0.62, 1.4),
      ),
      {
        field: (x, y, z) => Math.max(slit(x, y, z), sacked(x, y, z) - 0.02),
        ink: (x, y, z) =>
          mottle(x, y, z, 5, 26) > 0.52 ? shade(blood, 0.75, 6) : shade(blood, 0.2, 4),
      },
    ],
  )
}
// 焼けて裂けた腹の下側。弱っている間だけ重ねる。焦げた肉の、細い割れ目の奥だけが光る。
const char: Ramp = [0x0d080b, 0x3c1c19, 0x8a4a38]
const split = (): Volume =>
  sculpt(
    grain,
    [-3.1, -0.6, -1.5],
    [-0.2, 0.6, 0],
    [
      {
        field: (x, y, z) =>
          Math.max(
            slit(x, y, z) + 0.34 * (mottle(x, y, z, 3.2, 29) - 0.35),
            Math.abs(sacked(x, y, z)) - 0.05 - 0.05 * mottle(x, y, z, 6, 30),
          ),
        ink: (x, y, z) => {
          const crack = Math.abs(mottle(x, y, z, 5, 27) - 0.5) + 0.05 * slit(x, y, z)
          return crack < 0.012
            ? hot
            : crack < 0.04
              ? warm
              : shade(char, 0.15 + 0.75 * mottle(x, y, z, 5, 28), 3)
        },
      },
    ],
  )
const thorax = (): Volume => {
  const f = join(
    0.16,
    ball(-0.1, 0, 0, 0.85, 0.7, 0.52),
    ball(0.35, 0.02, 0.06, 0.5, 0.55, 0.42),
    ...[-1, 1].flatMap((v) =>
      [0.5, 0, -0.5].map((x) => ball(x, 0.55 * v, -0.06, 0.26, 0.24, 0.26)),
    ),
  )
  const hump: Field = (x, y, z) =>
    Math.max(
      f(x, y, z) - 0.09,
      0.12 - z + 0.18 * Math.sin(y * 3),
      Math.abs(x + 0.05 + 0.1 * Math.sin(y * 5)) - 0.62,
      0.055 - Math.abs(y - 0.08 - 0.12 * Math.sin(x * 3)),
    )
  const hairs = join(
    0,
    ...[...Array(12).keys()].map((i) => {
      const x = -0.6 + i * 0.11,
        y = (i % 2 ? 1 : -1) * (0.2 + ((i * 0.43) % 1) * 0.35)
      return limb(x, y, 0.4, x - 0.14, y * 1.5, 0.82 + ((i * 0.29) % 1) * 0.2, 0.07, 0.045)
    }),
  )
  return sculpt(
    0.055,
    [-1.05, -0.95, -0.7],
    [0.98, 0.95, 1.1],
    [
      layer(rough(f, 31, 0.1, 1.6), sack(32)),
      layer(rough(hump, 33, 0.08, 2), crust(34, 0.55)),
      layer(hairs, () => shade(bristle, 0.55)),
    ],
  )
}
// 楔形の白い頭。目は濁った瘤が残るだけで、口の先から針を出す。
const head = (): Volume => {
  const f = join(
    0.09,
    ball(0.1, 0, 0.04, 0.42, 0.36, 0.3),
    limb(0.3, 0, 0, 0.95, 0.02, -0.12, 0.25, 0.13),
    ball(0.2, -0.3, 0.05, 0.2, 0.15, 0.15),
    ball(0.16, 0.31, 0.08, 0.17, 0.14, 0.17),
  )
  const cut = carved(
    f,
    limb(0.45, 0.24, 0.02, 0.85, 0.16, -0.12, 0.05),
    limb(0.42, -0.25, 0, 0.85, -0.14, -0.12, 0.05),
    limb(0.25, 0, 0.36, 0.8, 0.02, 0.1, 0.04),
    ball(1.03, 0.02, -0.16, 0.13, 0.07, 0.08),
  )
  // 口の周りの、短い鉤。
  const hooks = join(
    0.01,
    ...[-1, 1].flatMap((v) => [
      limb(0.86, 0.12 * v, -0.12, 1.06, 0.24 * v, -0.26, 0.06, 0.045),
      limb(1.06, 0.24 * v, -0.26, 1.2, 0.12 * v, -0.4, 0.045, 0.018),
    ]),
  )
  return sculpt(
    0.045,
    [-0.4, -0.56, -0.52],
    [1.3, 0.56, 0.5],
    [
      layer(
        (x, y, z) => f(x, y, z) + 0.05,
        () => pit,
      ),
      layer(rough(cut, 41, 0.05, 3), bald(pale, 42, 0.82, 1.8)),
      layer(hooks, bald(shell, 43, 0.5, 2)),
      layer(
        join(0, ball(0.33, -0.4, 0.13, 0.09, 0.07, 0.1), ball(0.28, 0.4, 0.16, 0.07, 0.07, 0.08)),
        () => shade(pale, 1, 6),
      ),
    ],
  )
}
// 触角の一節。
const feeler = (): Volume =>
  sculpt(
    0.045,
    [-0.1, -0.1, -0.5],
    [0.1, 0.1, 0.1],
    [layer(limb(0, 0, 0, 0.01, 0, -0.42, 0.075, 0.05), crust(51, 0.7))],
  )
// 口の針。三本が束になり、先が開いている。長さ1で -z へ伸びる。
const needle = (): Volume =>
  sculpt(
    0.036,
    [-0.14, -0.14, -1.06],
    [0.14, 0.14, 0.06],
    [
      layer(
        join(
          0.01,
          limb(0.02, 0, 0, 0.02, 0, -1, 0.05, 0.026),
          limb(-0.03, 0.04, 0, -0.06, 0.05, -0.92, 0.04, 0.02),
          limb(-0.03, -0.04, 0, -0.03, -0.08, -0.86, 0.04, 0.02),
        ),
        bald(ramps.ivory, 52, 0.66, 2),
      ),
    ],
  )
export const leg = { thigh: 1.35, shank: 1.5 } as const
const thigh = (fat: number) => (): Volume =>
  sculpt(
    0.05,
    [-0.42, -0.42, -leg.thigh - 0.2],
    [0.42, 0.42, 0.25],
    [
      layer(
        rough(
          join(
            0.06,
            limb(0, 0, 0, 0.03, 0, -leg.thigh, 0.19 * fat, 0.13 * fat),
            ball(0.05, 0, -0.5, 0.24 * fat, 0.2 * fat, 0.42),
          ),
          61,
          0.08,
          2.4,
        ),
        (x, y, z, d) =>
          mottle(x, y, z, 2.4, 62) > 0.4 ? crust(63, 0.55)(x, y, z, d) : sack(64)(x, y, z, d),
      ),
      layer(
        join(
          0,
          limb(0.12, 0.1, -0.35, 0.4, 0.2, -0.55, 0.035, 0.02),
          limb(0.12, -0.08, -0.7, 0.38, -0.2, -0.95, 0.035, 0.02),
          limb(0.1, 0.05, -1, 0.34, 0.14, -1.2, 0.035, 0.02),
        ),
        () => shade(bristle, 0.55),
      ),
    ],
  )
// 脛と、毛を掴むための鉤爪。先は内側へ曲がり、親指の瘤と噛み合う。
const shank = (fat: number) => (): Volume => {
  const n = leg.shank
  return sculpt(
    0.05,
    [-0.75, -0.36, -n - 0.12],
    [0.42, 0.36, 0.24],
    [
      layer(
        rough(
          join(
            0.05,
            limb(0, 0, 0, 0, 0, -n * 0.62, 0.13 * fat, 0.17 * fat),
            ball(0, 0, -n * 0.62, 0.2 * fat, 0.17 * fat, 0.2),
            limb(-0.05, 0, -n * 0.6, -0.3 * fat, 0, -n * 0.8, 0.12 * fat, 0.07),
          ),
          71,
          0.07,
          2.6,
        ),
        crust(72, 0.5),
      ),
      layer(
        join(
          0.03,
          limb(0.06, 0, -n * 0.62, 0.16 * fat, 0, -n * 0.82, 0.12 * fat, 0.09),
          limb(0.16 * fat, 0, -n * 0.82, 0, 0, -n, 0.09, 0.035),
        ),
        bald(ramps.ivory, 73, 0.52, 2),
      ),
    ],
  )
}
const made = {
  abdomen,
  split,
  thorax,
  head,
  feeler,
  needle,
  thigh: thigh(1),
  shank: shank(1),
  arm: thigh(1.3),
  hook: shank(1.55),
}
export const bug = (name: keyof typeof made) => once(`foe/louse/${name}`, made[name])
