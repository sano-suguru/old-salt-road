import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { molten, ramps, shade, tint, type Ramp } from './ink.ts'

// 腸の蛇の部品。節は前の端が原点で、体は -x へ伸びる。内臓そのものには見せず、白く乾いた節と膜で描く。
const grain = 1 / 34
export const pitch = 0.6
const round = 0.44
const pale: Ramp = [0x2a1c26, 0x94847a, 0xe2d8c2]
const fold: Ramp = [0x1c0f18, 0x5a3438, 0x9c6a58]
const angle = (y: number, z: number) => Math.atan2(z, y)
// 節の太りと、その間の深い溝。溝の下側だけに血の光が透ける。
const rings: Field = (x, y, z) => {
  const u = (-x / (pitch / 2)) % 1,
    v = u < 0 ? u + 1 : u
  // 溝は一本おきに浅くし、縞が揃って見えないようにする。
  const shallow = Math.floor(-x / (pitch / 2)) % 2 === 0 ? v > 0.5 : v < 0.5
  const plump = shallow ? 0.75 + 0.25 * Math.sin(Math.PI * v) : Math.sin(Math.PI * v) ** 0.5
  const lump = 0.03 * Math.sin(angle(y, z) * 3 + Math.floor(-x / (pitch / 2)) * 2.1)
  return Math.max(
    Math.sqrt(y * y + z * z) - (round - 0.1 + plump * 0.1 + lump),
    x - 0.1,
    -x - pitch - 0.1,
  )
}
const skinned =
  (seed: number, lit: number): Ink =>
  (x, y, z) => {
    const u = -x / (pitch / 2),
      v = u - Math.floor(u)
    const w = mottle(x, y, z, 3, seed),
      a = angle(y, z)
    const mild = Math.floor(u) % 2 === 0 ? v > 0.5 : v < 0.5
    const seam = Math.min(v, 1 - v)
    if (mild) {
      if (seam < 0.1) return shade(pale, 0.36, 3)
    } else if (seam < 0.1) {
      const glow = Math.abs(Math.sin(a * 0.5 + seed + Math.floor(u) * 1.7))
      return glow < lit ? molten(0.4 + seam * 6) : shade(fold, 0.12)
    } else if (seam < 0.17) return shade(fold, 0.5 + w * 0.3, 3)
    // 縦に走る白い筋。
    if (Math.abs(Math.sin(a * 1.5 + 0.6)) < 0.11) return shade(pale, 0.92, 2)
    // 皮に透ける太い青い血管を一本だけ通す。
    if (Math.abs(a - 2.1 - 0.35 * Math.sin(x * 9 + seed)) < 0.09) return shade(fold, 0.55, 3)
    return shade(pale, 0.56 + (w - 0.5) * 0.4 + (z / round) * 0.12, 3)
  }
// 背に残った裂けた膜。端は塊で欠ける。
const veil = (seed: number): Layer => ({
  field: (x, y, z) => {
    const top =
      round +
      0.12 +
      0.2 * mottle(x, 0, 0, 5, seed) +
      (mottle(x, 1, 0, 9, seed) > 0.62 ? -0.2 : 0.05)
    return Math.max(
      Math.abs(y - 0.06 * Math.sin(x * 9 + z * 6)) - 0.026,
      z - top,
      round - 0.12 - z,
      x - 0.06,
      -x - pitch - 0.06,
    )
  },
  ink: (x, y, z) =>
    z > round + 0.1 ? shade(fold, 0.5 + mottle(x, y, z, 8, seed) * 0.3) : shade(fold, 0.8, 2),
})
const sizes: readonly [readonly [number, number, number], readonly [number, number, number]] = [
  [-pitch - 0.14, -0.62, -0.62],
  [0.14, 0.62, 0.84],
]
const ring = (): Volume =>
  sculpt(grain, sizes[0], sizes[1], [{ field: rings, ink: skinned(3, 0.16) }, veil(5)])
const bare = (): Volume =>
  sculpt(grain, sizes[0], sizes[1], [{ field: rings, ink: skinned(8, 0.3) }])
// 呑まれた物の形に張った節。
const gorged = (): Volume => {
  const lump = join(
    0.08,
    ball(-0.26, 0.2, 0.08, 0.26, 0.34, 0.32),
    ball(-0.4, -0.22, 0.16, 0.18, 0.28, 0.26),
  )
  return sculpt(grain, sizes[0], sizes[1], [
    { field: rings, ink: skinned(12, 0.42) },
    {
      field: lump,
      ink: (x, y, z) =>
        shade(pale, 0.7 + (mottle(x, y, z, 4, 15) - 0.5) * 0.3 + (z > 0.3 ? 0.14 : -0.06), 4),
    },
  ])
}
// 死んだ節。溝の光が消え、張りを失って潰れ、上を向いた腹に短い疣足が並ぶ。
const dull: Ramp = [0x17121a, 0x4a4246, 0x857a72]
const slack: Field = (x, y, z) => rings(x, y * 0.92, z * 1.12 + 0.05 * mottle(x, y, 0, 4, 31))
const husk = (): Volume => {
  const feet = [-0.1, -0.24, -0.4, -0.54].flatMap((x, i) =>
    [-1, 1].map((side): Layer => ({
      field: limb(x, side * 0.17, 0.34, x - 0.05, side * (0.24 + 0.03 * (i % 2)), 0.5, 0.05, 0.02),
      ink: (u, v, w) => shade(dull, 0.75 + mottle(u, v, w, 9, 33) * 0.3),
    })),
  )
  return sculpt(grain, sizes[0], sizes[1], [
    {
      field: slack,
      ink: (x, y, z) => {
        const v = (((-x / (pitch / 2)) % 1) + 1) % 1,
          w = mottle(x, y, z, 3, 34)
        if (Math.min(v, 1 - v) < 0.1) return shade(dull, 0.06)
        // 腹の中央は薄い膜で、固まった血が黒く透ける。
        if (z > 0.2 && Math.abs(y) < 0.13 + 0.04 * w) return shade(fold, 0.22 + w * 0.25, 4)
        return shade(dull, 0.42 + (w - 0.5) * 0.45 + (z / round) * 0.14, 3)
      },
    },
    ...feet,
  ])
}
// 首。裂けた口の根元で、縁に骨の輪がのぞく。
const collar =
  (live = true) =>
  (): Volume => {
    const f = join(0.06, limb(0, 0, 0, -0.5, 0, 0, 0.4, 0.36), ball(0, 0, 0, 0.3, 0.46, 0.46))
    const mouth = limb(0.3, 0, 0, -0.2, 0, 0, 0.36, 0.2)
    return sculpt(
      grain,
      [-0.8, -0.56, -0.56],
      [0.3, 0.56, 0.56],
      [
        {
          field: carved(f, mouth),
          ink: (x, y, z) =>
            Math.sin(x * 26) < -0.6
              ? shade(fold, 0.3)
              : shade(pale, 0.55 + mottle(x, y, z, 4, 18) * 0.35, 3),
        },
        {
          field: within(mouth, swell(f, -0.02)),
          ink: (x, y, z) => {
            const r = Math.sqrt(y * y + z * z)
            if (x < -0.12) return live ? molten(r < 0.12 ? 0.1 : 0.7) : shade(fold, 0.1)
            return Math.sin(angle(y, z) * 9) > 0.55 ? shade(ramps.ivory, 0.6) : tint(0x3a0f16, 1, 5)
          },
        },
      ],
    )
  }
const petalWide = (x: number) =>
  0.27 * Math.sin(Math.min(1, x / 0.3) * 1.2 + 0.35) * (1 - Math.max(0, x - 0.3) * 1.25)
const flap: Field = (x, y, z) => {
  const w = Math.max(0.02, petalWide(x))
  const curve = 0.12 * Math.sin(Math.min(1, x / 0.8) * Math.PI) - (y / 0.3) ** 2 * 0.09
  const notch = mottle(x, y, 0, 7, 21) > 0.66 && x > 0.4 ? 0.06 : 0
  return Math.max(
    (Math.abs(y) - w + notch) * 0.8,
    Math.abs(z - curve) - 0.055 + x * 0.025,
    -x - 0.05,
    x - 0.86,
  )
}
// 裂けた口の一片。根元が原点で +x へ伸び、内側が -z を向く。
const petal =
  (live = true) =>
  (): Volume => {
    const hooks = [
      [0.14, 0.1],
      [0.2, -0.12],
      [0.34, 0.02],
      [0.46, 0.13],
      [0.5, -0.1],
      [0.66, 0.02],
    ].map(([x = 0, y = 0]): Layer => ({
      field: limb(x, y, 0.06, x - 0.09, y * 0.9, -0.13, 0.034, 0.0149),
      ink: shade(ramps.ivory, 0.78),
    }))
    return sculpt(
      1 / 38,
      [-0.08, -0.34, -0.2],
      [0.9, 0.34, 0.24],
      [
        {
          field: flap,
          ink: (x, y, z) => {
            const curve = 0.12 * Math.sin(Math.min(1, x / 0.8) * Math.PI) - (y / 0.3) ** 2 * 0.09
            if (z > curve + 0.0) return shade(pale, 0.5 + mottle(x, y, z, 5, 22) * 0.4 - x * 0.2, 3)
            if (live && x < 0.16) return molten(0.8)
            return tint(live ? 0x5a181c : 0x34161c, 0.8 + 0.4 * mottle(x, y, z, 7, 23), 6)
          },
        },
        ...hooks,
      ],
    )
  }
// 体が地面を破った所の、盛り上がった土と石。
const spoil = (): Volume => {
  const heap: Layer[] = Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.4,
      r = 0.52 + 0.1 * Math.sin(i * 3.1)
    const size = 0.13 + 0.05 * Math.sin(i * 5.3)
    return {
      field: ball(Math.cos(a) * r, Math.sin(a) * r, 0.02, size * 1.3, size, size),
      ink: (x, y, z) =>
        shade(i % 3 ? ramps.wood : ramps.stone, 0.3 + z * 1.6 + mottle(x, y, z, 6, i) * 0.2),
    }
  })
  return sculpt(1 / 26, [-0.95, -0.95, -0.16], [0.95, 0.95, 0.3], heap)
}
const forms = {
  ring,
  bare,
  gorged,
  husk,
  collar: collar(),
  collarDull: collar(false),
  petal: petal(),
  petalDull: petal(false),
  spoil,
}
export const gut = (name: keyof typeof forms) => once(`foe/bowel/${name}`, forms[name])
