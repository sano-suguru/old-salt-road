import { once } from '../../core/carvings.ts'
import { ball, join, limb, mottle, sculpt, type Field, type Ink } from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { molten, pit, ramps, shade, type Ramp } from './ink.ts'

// 城塞の眼の部品。眼の中心が原点で、見ている方が +x。
export const radius = 2.4
const white: Ramp = [0x2a1c28, 0xa08c80, 0xe6dcc6]
const lid: Ramp = [0x100d16, 0x453e47, 0x8a7f78]
const flesh: Ramp = [0x140910, 0x522528, 0x96584a]
// 瞳へ向かって枝分かれする血管。太い幹だけを描き、細い網にしない。
const trunks = Array.from({ length: 9 }, (_, i) => ({
  a: (i / 9) * Math.PI * 2 + Math.sin(i * 4.1) * 0.25,
  reach: 0.42 + 0.3 * Math.abs(Math.sin(i * 2.7)),
  wide: 0.05 + 0.03 * Math.abs(Math.sin(i * 5.3)),
}))
// 眼の面での、最も近い血管までの距離。t は瞳からの角度（0で正面）。
function vessel(x: number, y: number, z: number): number {
  const t = Math.acos(Math.max(-1, Math.min(1, x / radius)))
  const a = Math.atan2(z, y)
  let best = 1
  for (const v of trunks) {
    if (t < v.reach + 0.25) continue
    const u = t - v.reach
    const bend = 0.16 * Math.sin(u * 6 + v.a * 3) + 0.07 * Math.sin(u * 15 + v.a)
    const spread = Math.sin(t) * radius
    const off = (q: number) => {
      const d = a - q
      return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * spread
    }
    const thin = v.wide * Math.min(1, u * 0.9)
    best = Math.min(best, off(v.a + bend) - thin)
    // 途中で二つに分かれる枝。
    if (t < 1.35) best = Math.min(best, off(v.a + bend + (1.35 - t) * 0.42) - thin * 0.6)
  }
  return best
}
const globe =
  (lit: boolean): Ink =>
  (x, y, z) => {
    const v = vessel(x, y, z)
    if (v < 0) return lit ? molten(v < -0.028 ? 0.3 : 0.7) : shade(flesh, 0.5, 5)
    const t = x / radius
    // 虹彩の縁は充血し、後ろほど黄ばんで濁る。
    if (t > 0.79) return shade(flesh, 0.34, 5)
    const w = mottle(x, y, z, 1.1, 3)
    if (v < 0.05) return shade(white, 0.5, 6)
    return shade(white, 0.6 + t * 0.14 + (w - 0.5) * 0.32, 6)
  }
// 前半分。後ろは粗い断面で済ませる。
const front = (lit: boolean) => (): Volume =>
  sculpt(
    1 / 17,
    [0, -radius - 0.1, -radius - 0.1],
    [radius + 0.1, radius + 0.1, radius + 0.1],
    [
      {
        field: (x, y, z) => {
          const r = Math.hypot(x, y, z)
          if (Math.abs(r - radius) > 0.3) return r - radius
          const v = vessel(x, y, z)
          // 血管は浮き出る。正面は虹彩を載せるために平らに切る。
          return Math.max(r - radius - Math.max(0, 0.05 - Math.max(0, v) * 0.6), x - radius * 0.815)
        },
        ink: globe(lit),
      },
    ],
  )
const rear = (): Volume =>
  sculpt(
    1 / 13,
    [-radius - 0.1, -radius - 0.1, -radius - 0.1],
    [0.08, radius + 0.1, radius + 0.1],
    [
      {
        field: (x, y, z) => Math.hypot(x, y, z) - radius,
        ink: (x, y, z) => {
          const w = mottle(x, y, z, 1.4, 5)
          return Math.sin(Math.atan2(z, y) * 5 + x * 2 + w * 4) > 0.72
            ? shade(flesh, 0.5, 4)
            : shade(white, 0.42 + w * 0.2, 4)
        },
      },
    ],
  )
// 虹彩。中心が原点で、表が +z。heat が上がるほど光が外まで届く。
export const ring = 1.42
const iris = (heat: number) => (): Volume =>
  sculpt(
    1 / 22,
    [-ring - 0.05, -ring - 0.05, -0.2],
    [ring + 0.05, ring + 0.05, 0.42],
    [
      {
        field: (x, y, z) => {
          const r = Math.hypot(x, y)
          const a = Math.atan2(y, x)
          const ridge = 0.03 * Math.sin(a * 23 + 3 * Math.sin(r * 5))
          return Math.max(r - ring, z - (0.34 - r * r * 0.17 + ridge), -z - 0.18)
        },
        ink: (x, y) => {
          const r = Math.hypot(x, y) / ring,
            a = Math.atan2(y, x)
          const fibre = Math.sin(a * 23 + 3 * Math.sin(r * 7)) + 0.6 * Math.sin(a * 9 + 1)
          if (r > 0.9) return pit
          const on = [0.36, 0.62, 1.2][heat]! + fibre * 0.09
          if (r < on && fibre > -0.9 + (heat === 2 ? -0.5 : 0.1))
            return molten(heat === 2 ? 0.75 * r - 0.1 + (fibre < -0.55 ? 0.5 : 0) : r / on)
          const amber: Ramp = [0x1c0c10, 0x7a3a1a, 0xd08a38]
          return shade(amber, 0.36 + fibre * 0.14 + (1 - r) * 0.3, 6)
        },
      },
    ],
  )
// 瞳。人の目のように丸くなく、縦に裂けている。
const pupil = (): Volume =>
  sculpt(
    1 / 22,
    [-0.5, -1.05, -0.24],
    [0.5, 1.05, 0.26],
    [
      {
        field: (x, y, z) => {
          const w = 0.42 * Math.max(0, 1 - (Math.abs(y) / 1.0) ** 1.6) + 0.02 * Math.sin(y * 11)
          return Math.max((Math.abs(x) - w) * 0.7, Math.abs(z - (0.1 - y * y * 0.17)) - 0.12)
        },
        ink: pit,
      },
    ],
  )
// 濡れた眼に映る光。
const glint = (): Volume =>
  sculpt(
    1 / 22,
    [-0.4, -0.3, -0.08],
    [0.4, 0.3, 0.08],
    [
      {
        field: join(0, ball(0, 0, 0, 0.3, 0.13, 0.05), ball(0.26, -0.18, 0, 0.09, 0.07, 0.04)),
        ink: shade(ramps.ivory, 1, 7),
      },
    ],
  )
// まぶた。眼の横軸を中心に回る厚い皮で、縁に睫毛の代わりの硬い髪が生える。上下で同じ形を使う。
const cover = (): Volume => {
  const out = radius + 0.4
  const skin: Field = (x, y, z) => {
    const r = Math.hypot(x, y, z)
    const heavy =
      0.26 * Math.sin(Math.atan2(z, x) * 7 + 0.5 * Math.sin(y * 1.7)) * Math.min(1, z * 0.9)
    const thick = r - out + heavy * 0.5 + 0.05 * (mottle(x, y, z, 1.6, 8) - 0.5)
    return Math.max(thick, radius + 0.11 - r, -z + 0.1 * Math.sin(y * 2.1), -x - 0.7)
  }
  const lashes = Array.from({ length: 13 }, (_, i) => {
    const y = -1.8 + i * 0.3 + 0.09 * Math.sin(i * 3.3)
    const x = Math.sqrt(Math.max(0.05, out * out - y * y)) - 0.08
    const n = 0.55 + 0.4 * Math.abs(Math.sin(i * 1.9))
    const mid = [x + n * 0.6, y * 1.08, 0.02 + n * 0.12] as const
    return join(
      0.03,
      limb(x - 0.05, y, 0.1, ...mid, 0.1, 0.065),
      limb(...mid, x + n * 0.95, y * 1.16 + 0.07 * Math.sin(i * 2), 0.1 + n * 0.62, 0.065, 0.024),
    )
  })
  return sculpt(
    1 / 14,
    [-0.75, -out - 0.3, -0.15],
    [out + 0.95, out + 0.3, out + 0.15],
    [
      {
        field: skin,
        ink: (x, y, z) => {
          const edge = z < 0.16
          if (edge) return shade(flesh, 0.62, 5)
          const fold = Math.sin(Math.atan2(z, x) * 7 + 0.5 * Math.sin(y * 1.7))
          const w = mottle(x, y, z, 1.3, 11)
          if (Math.abs(Math.sin(y * 1.9 + z * 1.3 + w * 3)) < 0.05) return shade(flesh, 0.4, 3)
          return shade(lid, (fold < -0.55 ? 0.26 : 0.54) + (w - 0.5) * 0.34, 3)
        },
      },
      { field: join(0, ...lashes), ink: shade(ramps.hair, 0.42, 3) },
    ],
  )
}
// 床に張った根。眼を支える筋と、壁へ伸びる太い血管。
const socket = (): Volume => {
  const ropes = Array.from({ length: 9 }, (_, i): Field => {
    const a = i * 0.7 + 0.25 * Math.sin(i * 3),
      r = 2.35 + 0.35 * Math.sin(i * 2.2)
    const x = Math.cos(a),
      y = Math.sin(a)
    return join(
      0.2,
      limb(x * 0.7, y * 0.7, 1.15, x * 1.5, y * 1.5, 0.42, 0.34, 0.24),
      limb(x * 1.5, y * 1.5, 0.42, x * r, y * r + 0.1, 0.06, 0.24, 0.11),
    )
  })
  const f = join(0.35, ball(0, 0, 0.45, 1.5, 1.5, 0.85), ...ropes)
  return sculpt(
    1 / 15,
    [-2.85, -2.85, -0.05],
    [2.85, 2.85, 1.6],
    [
      {
        field: f,
        ink: (x, y, z) => {
          const a = Math.atan2(y, x),
            w = mottle(x, y, z, 1.7, 14)
          const cord = Math.sin(a * 13 + Math.hypot(x, y) * 1.6 + w * 3)
          if (cord > 0.9 && w > 0.56) return molten(0.75)
          return cord < -0.5
            ? shade(flesh, 0.2, 4)
            : shade(w > 0.58 ? lid : flesh, 0.42 + w * 0.28, 5)
        },
      },
    ],
  )
}
// 眼の後ろから壁へ張る管。付け根が原点で -z へ伸びる。長さ 1 m。
const nerve = (): Volume =>
  sculpt(
    1 / 18,
    [-0.36, -0.36, -1.1],
    [0.36, 0.36, 0.1],
    [
      {
        field: (x, y, z) =>
          Math.max(
            Math.hypot(x, y) - 0.24 - 0.045 * Math.sin(Math.atan2(y, x) * 4 + z * 5),
            Math.abs(z + 0.5) - 0.56,
          ),
        ink: (x, y, z) => {
          const v = Math.sin(Math.atan2(y, x) * 4 + z * 5)
          return v < -0.93 && Math.sin(z * 9 + x * 5) > 0.1
            ? molten(0.8)
            : shade(v > 0.3 ? lid : flesh, v > 0.3 ? 0.5 : 0.34, 4)
        },
      },
    ],
  )
// 管の先。枝分かれして細くなり、壁に爪を立てる。
const claw = (): Volume => {
  const f = join(
    0.05,
    limb(0, 0, 0.06, 0.05, 0, -0.4, 0.26, 0.17),
    limb(0.05, 0, -0.4, -0.12, 0.05, -1.0, 0.16, 0.04),
    limb(0.05, 0, -0.35, 0.34, 0.2, -0.85, 0.12, 0.035),
    limb(0.0, 0, -0.45, 0.1, -0.36, -0.95, 0.12, 0.035),
  )
  return sculpt(
    1 / 18,
    [-0.4, -0.5, -1.1],
    [0.5, 0.4, 0.3],
    [
      {
        field: f,
        ink: (x, y, z) => {
          const v = Math.sin(Math.atan2(y, x) * 4 + z * 5)
          return v < -0.93 && z < -0.3 && z > -0.62
            ? molten(0.9)
            : shade(v > 0.3 ? lid : flesh, v > 0.3 ? 0.5 : 0.34, 4)
        },
      },
    ],
  )
}
// 眼窩の縁の骨。眼を囲む輪の一片で、輪の中心が原点、片は +z の側にある。回して並べる。
export const orbit = { radius: 3.0, span: 0.62 }
const ridge: Field = (x, y, z) => {
  const a = Math.atan2(y, z),
    r = Math.hypot(y, z)
  const w = mottle(x, y, z, 1.4, 21)
  // 外へ向かって薄く反り、割れた端が棘になる。
  const tall =
    0.34 +
    0.26 * w +
    0.4 * Math.max(0, mottle(x, y, z, 4.5, 24) - 0.5) +
    0.5 * Math.exp(-(((a - 0.19) / 0.075) ** 2)) +
    0.22 * Math.exp(-(((a + 0.12) / 0.05) ** 2))
  const u = (r - orbit.radius) / tall,
    v = (x + 0.18 * u) / (0.36 - 0.1 * Math.max(0, u))
  return Math.max(
    (Math.hypot(u, v) - 1) * 0.3,
    (Math.abs(a) - orbit.span / 2 - 0.1 * (w - 0.3)) * r,
  )
}
const rim = (): Volume => {
  return sculpt(
    1 / 15,
    [-0.6, -1.5, 2.3],
    [0.6, 1.5, 4.4],
    [
      {
        field: ridge,
        ink: (x, y, z) => {
          const w = mottle(x, y, z, 2.1, 22),
            grain = mottle(x * 0.6, Math.atan2(y, z) * 1.2, Math.hypot(y, z) * 2, 7, 23)
          if (Math.abs(w - 0.5) < 0.018) return pit
          return shade(ramps.ivory, 0.34 + w * 0.22 + (grain - 0.5) * 0.26, 2)
        },
      },
    ],
  )
}
const forms = {
  front: front(false),
  swollen: front(true),
  rear,
  pupil,
  glint,
  cover,
  socket,
  nerve,
  claw,
  rim,
}
export const orb = (name: keyof typeof forms) => once(`foe/eye/${name}`, forms[name])
export const lens = (heat: number) => once(`foe/eye/iris${heat}`, iris(heat))
