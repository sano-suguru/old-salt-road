import { once } from '../core/carvings.ts'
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
} from '../core/sculpt.ts'
import type { Volume } from '../core/volume.ts'
import { gore, molten, ramps, shade, tint, type Ramp } from './giant-ink.ts'
import { crag } from './giant-rock.ts'

// バジリスクの部品。背骨の節は前の関節が原点で、体は -x へ伸びる。
const grain = 1 / 34
const hide: Ramp = [0x1b1622, 0x6d6668, 0xc6bba6]
const crust: Ramp = [0x12151f, 0x4b4f55, 0xa8a08c]
// 腹は白くなめらかで、背には石灰の殻が固まっている。
const coat =
  (seed: number, line: number, plate: { id: number; edge: number }): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z, 3, seed)
    if (z + (v - 0.5) * 0.22 > line) {
      if (plate.edge < 0.013 && v > 0.45) return shade(crust, 0.16)
      return shade(crust, 0.3 + plate.id * 0.3 + v * 0.14, 1)
    }
    // 脇には、太い皺だけを縦に入れる。
    const fold = Math.sin(x * 17 + z * 5 + v * 5)
    return shade(hide, (fold < -0.72 ? 0.34 : 0.62) + (v - 0.5) * 0.3, 2)
  }
const shell = (field: Field, seed: number, line: number, size = 0.2): Layer => {
  const { rock, plate } = crag(field, size, seed, 0.05, 0.03)
  // 殻のない脇と腹は、割れていない肌のままにする。
  const f: Field = (x, y, z) => {
    if (z > line - 0.1) return rock(x, y, z)
    plate.edge = 1
    return field(x, y, z)
  }
  return { field: f, ink: coat(seed, line, plate) }
}
const horn = (
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  r: number,
): Layer => ({
  field: limb(ax, ay, az, bx, by, bz, r, 0.017),
  ink: (_x, _y, z) =>
    shade(ramps.ivory, 0.32 + 0.55 * Math.min(1, Math.max(0, (z - az) / (bz - az)))),
})
const chest = (): Volume => {
  const f = join(
    0.12,
    ball(-0.34, 0, 0, 0.62, 0.44, 0.4),
    ball(-0.22, -0.26, 0.05, 0.26, 0.24, 0.24),
    ball(-0.22, 0.26, 0.05, 0.26, 0.24, 0.24),
    ball(-0.72, 0, 0, 0.3, 0.38, 0.36),
  )
  return sculpt(
    grain,
    [-1.06, -0.62, -0.5],
    [0.34, 0.62, 1.0],
    [
      shell(f, 3, 0.1, 0.34),
      horn(-0.12, 0.02, 0.3, -0.36, 0.06, 0.84, 0.1),
      horn(-0.5, -0.02, 0.3, -0.84, -0.06, 0.96, 0.11),
      horn(-0.3, 0.3, 0.2, -0.44, 0.46, 0.42, 0.055),
      horn(-0.36, -0.3, 0.2, -0.52, -0.44, 0.36, 0.05),
    ],
  )
}
const belly = (): Volume => {
  const f = join(0.1, ball(-0.4, 0, -0.02, 0.58, 0.43, 0.38), ball(-0.8, 0, 0, 0.3, 0.36, 0.32))
  // 痩せた脇腹に、肋骨の影だけを三本入れる。
  const ribs = [0.18, 0.4, 0.62].map((x) =>
    join(
      0,
      limb(-x, -0.43, 0.16, -x - 0.1, -0.38, -0.2, 0.03),
      limb(-x, 0.43, 0.16, -x - 0.1, 0.38, -0.2, 0.03),
    ),
  )
  return sculpt(
    grain,
    [-1.14, -0.56, -0.48],
    [0.24, 0.56, 0.86],
    [
      shell(carved(f, ...ribs), 5, 0.13, 0.34),
      horn(-0.1, 0.04, 0.26, -0.4, 0.07, 0.8, 0.1),
      horn(-0.58, -0.03, 0.26, -0.84, -0.06, 0.7, 0.09),
    ],
  )
}
// 尾の節。細くなるほど縮めて使い回す。
const tail = (): Volume => {
  const f = join(0.08, limb(0, 0, 0, -0.6, 0, 0, 0.3, 0.24), ball(-0.24, 0, 0.04, 0.3, 0.31, 0.28))
  return sculpt(
    grain,
    [-0.86, -0.36, -0.34],
    [0.32, 0.36, 0.64],
    [shell(f, 9, 0.06, 0.3), horn(-0.2, 0.02, 0.2, -0.46, 0.03, 0.58, 0.085)],
  )
}
// 尾の先の、骨の瘤と棘。
const club = (): Volume =>
  sculpt(
    grain,
    [-0.62, -0.42, -0.24],
    [0.16, 0.42, 0.44],
    [
      shell(
        join(0.06, limb(0.06, 0, 0, -0.26, 0, 0, 0.11, 0.17), ball(-0.28, 0, 0, 0.2, 0.18, 0.16)),
        13,
        0,
        0.15,
      ),
      horn(-0.24, 0, 0.08, -0.46, 0.02, 0.38, 0.07),
      horn(-0.26, 0.12, 0, -0.44, 0.38, 0.1, 0.06),
      horn(-0.26, -0.12, 0, -0.46, -0.36, 0.08, 0.06),
      horn(-0.36, 0, 0, -0.6, 0.03, 0.04, 0.07),
    ],
  )
const neck = (): Volume =>
  sculpt(
    grain,
    [-0.5, -0.3, -0.3],
    [0.24, 0.3, 0.46],
    [
      shell(limb(0, 0, 0, -0.3, 0, 0, 0.2, 0.27), 17, 0.08, 0.17),
      horn(-0.1, 0, 0.18, -0.26, 0.02, 0.42, 0.06),
    ],
  )
// 目のない頭。眼窩のあった所は、薄い皮が張って窪んでいる。首の付け根が原点。
const skull = (): Volume => {
  const f = join(
    0.08,
    ball(0.12, 0, 0.06, 0.3, 0.28, 0.19),
    limb(0.2, 0, 0.05, 0.74, 0, -0.01, 0.2, 0.1),
    slab(0.42, 0, 0.0, 0.34, 0.15, 0.07, 0.05),
  )
  const hollows = join(
    0,
    ball(0.4, -0.2, 0.14, 0.13, 0.08, 0.08),
    ball(0.4, 0.2, 0.14, 0.13, 0.08, 0.08),
  )
  const palate = slab(0.5, 0, -0.14, 0.38, 0.13, 0.08, 0.04)
  const base = carved(f, hollows, palate)
  const crown = [-2, -1, 0, 1, 2].map((v): Layer => {
    const long = [0.36, 0.56, 0.62, 0.38, 0.44][v + 2]!
    return horn(
      0.06 - Math.abs(v) * 0.03,
      v * 0.11,
      0.16,
      -0.12 - long * 0.5,
      v * 0.2 + 0.02,
      0.2 + long,
      0.06,
    )
  })
  return sculpt(
    1 / 40,
    [-0.5, -0.5, -0.24],
    [0.98, 0.5, 0.9],
    [
      {
        field: base,
        ink: (x, y, z) => {
          const v = mottle(x, y, z, 4, 21)
          if (hollows(x, y, z) < 0.025) return shade(hide, 0.24, 2)
          // 頭の皮は骨に張りつき、鼻先だけ嘴のように剥けている。
          if (x > 0.68 + v * 0.1) return shade(ramps.ivory, 0.72, 2)
          if (z > 0.13 + v * 0.06 && x < 0.24) return shade(crust, 0.5 + v * 0.3)
          return shade(hide, 0.62 + (v - 0.5) * 0.3, 2)
        },
      },
      { field: within(palate, swell(f, -0.01)), ink: (x) => (x < 0.36 ? molten(0.5) : gore(1)) },
      { field: ball(0.83, 0, -0.04, 0.09, 0.07, 0.11), ink: shade(ramps.ivory, 0.6, 2) },
      ...[-1, 1].flatMap((v) =>
        [0.4, 0.55, 0.69].map((x) => ({
          field: limb(x, v * 0.12, -0.05, x + 0.02, v * 0.125, -0.17, 0.026, 0.0149),
          ink: shade(ramps.ivory, 0.75),
        })),
      ),
      ...crown,
    ],
  )
}
const jaw = (): Volume => {
  const f = join(
    0.05,
    limb(0, 0, 0, 0.62, 0, 0.0, 0.17, 0.075),
    slab(0.3, 0, 0, 0.32, 0.13, 0.05, 0.04),
  )
  const bed = slab(0.36, 0, 0.09, 0.36, 0.1, 0.07, 0.03)
  return sculpt(
    1 / 40,
    [-0.2, -0.22, -0.2],
    [0.74, 0.22, 0.2],
    [
      {
        field: carved(f, bed),
        ink: (x, y, z) => shade(hide, 0.55 + (mottle(x, y, z, 4, 23) - 0.5) * 0.3, 2),
      },
      { field: within(bed, swell(f, -0.01)), ink: (x) => (x < 0.24 ? molten(0.5) : gore(1.1)) },
      ...[-1, 1].flatMap((v) =>
        [0.32, 0.47, 0.6].map((x) => ({
          field: limb(x, v * 0.095, 0.02, x + 0.02, v * 0.1, 0.12, 0.024, 0.0149),
          ink: shade(ramps.ivory, 0.7),
        })),
      ),
    ],
  )
}
// 喉の袋。溜めるほど皮が薄く張り、奥の光が広がる。heat は 0〜3。
const sac = (heat: number) => (): Volume => {
  const f = join(0.08, ball(0, 0, 0, 0.32, 0.27, 0.27), ball(-0.2, 0, 0.05, 0.24, 0.22, 0.2))
  const amber: Ramp = [0x2a0f10, 0x8a4220, 0xe09a48]
  return sculpt(
    grain,
    [-0.48, -0.3, -0.3],
    [0.34, 0.3, 0.28],
    [
      {
        field: f,
        ink: (x, y, z) => {
          // 皮に透ける太い血管。光が強まると、血管の間まで埋まる。
          const w = mottle(x, y, z, 5, 27)
          const a = Math.abs(Math.sin(Math.atan2(z, y) * 2.5 + x * 8 + w * 4))
          if (heat && a < [0, 0.2, 0.5, 1][heat]! && z < 0.16)
            return molten(a / (0.16 * heat * heat))
          if (heat === 3) return molten(0.3)
          return shade(amber, 0.36 + heat * 0.09 + (0.5 - w) * 0.3, 4)
        },
      },
    ],
  )
}
const long = 0.62,
  low = 0.62
export const leg = { long, low }
const thigh = (): Volume => {
  const f = join(0.06, limb(0, 0, 0, 0, 0, -long, 0.15, 0.1), ball(0, 0, -0.18, 0.18, 0.17, 0.22))
  return sculpt(
    grain,
    [-0.24, -0.24, -long - 0.14],
    [0.24, 0.24, 0.2],
    [
      {
        field: f,
        ink: (x, y, z) => {
          const v = mottle(x, y, z, 4, 31)
          return x > 0.02 + v * 0.06 ? shade(crust, 0.4 + v * 0.45) : shade(hide, 0.4 + v * 0.4, 2)
        },
      },
      // 膝の外へ突き出た骨。
      {
        field: limb(0.02, 0, -long + 0.02, 0.2, 0, -long + 0.14, 0.07, 0.02),
        ink: shade(ramps.ivory, 0.66),
      },
    ],
  )
}
// 脛と、鶏のように開いた三本の爪。
const shank = (): Volume => {
  const f = limb(0, 0, 0, 0, 0, -low, 0.1, 0.065)
  const toes = [
    [0.36, 0],
    [0.27, -0.25],
    [0.27, 0.25],
    [-0.2, 0.03],
  ] as const
  return sculpt(
    grain,
    [-0.3, -0.34, -low - 0.14],
    [0.46, 0.34, 0.12],
    [
      {
        field: join(
          0.03,
          f,
          ...toes.flatMap(([x, y]) => [
            limb(0, 0, -low + 0.04, x * 0.5, y * 0.5, -low + 0.03, 0.06, 0.05),
            limb(x * 0.5, y * 0.5, -low + 0.03, x * 0.85, y * 0.85, -low - 0.05, 0.05, 0.035),
          ]),
        ),
        ink: (x, y, z) => {
          const v = mottle(x, y, z, 5, 33)
          return Math.sin(z * 34 + v * 3) < -0.75 && z > -low + 0.1
            ? shade(hide, 0.25)
            : shade(hide, 0.4 + v * 0.36, 2)
        },
      },
      ...toes.map(([x, y]) => ({
        field: limb(
          x * 0.82,
          y * 0.82,
          -low - 0.04,
          x * 1.12,
          y * 1.12,
          -low - 0.08,
          0.034,
          0.0149,
        ),
        ink: tint(0x2a2024, 1.1, 4),
      })),
    ],
  )
}
const forms = { chest, belly, tail, club, neck, skull, jaw, thigh, shank }
export const wyrm = (name: keyof typeof forms) => once(`foe/basilisk/${name}`, forms[name])
export const throat = (heat: number) => once(`foe/basilisk/sac${heat}`, sac(heat))
