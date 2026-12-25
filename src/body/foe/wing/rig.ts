import { clamp, mix, smooth } from '../../../core/math.ts'
import { trait } from '../../../core/rng.ts'
import type { Puppet } from '../../core/puppet.ts'
import {
  along,
  at,
  blend,
  chain,
  cross,
  frame,
  norm,
  sub,
  type Frame,
  type Vec,
} from '../../core/rig.ts'
import { ball, join, limb, mottle, type Field, type Ink, type Layer } from '../../core/sculpt.ts'
import type { Dress, Volume, Volumes } from '../../core/volume.ts'
import type { Subject } from '../../subject.ts'
import { sideFell, type Memo } from '../beast/pose.ts'
import type { Built } from '../beast/rig.ts'
import { both } from '../beast/shape.ts'

// 翼。上腕、前腕、指の骨ごとに膜か羽の面を付け、面は骨に遅れて撓む。
// 右の翼は y が外、x が前縁。左は形ごと裏返して彫る。
type Pair = readonly [() => Volume, () => Volume]
export type Wing = {
  // 付け根（胸の座標、右側）。
  root: Vec
  upper: number
  fore: number
  // 指ごとの、開いたときと閉じたときの後ろへの角度。
  fan: readonly number[]
  shut: readonly number[]
  arm: Pair
  forearm: Pair
  fingers: readonly Pair[]
}
export type Spread = {
  // 付け根の上げ、後ろへの引き、前縁の下げ。
  raise: number
  sweep: number
  twist: number
  // 肘と手首の畳み。
  elbow: number
  wrist: number
  // 指の開き（0〜1）と、肘から先、指先の反り（上が正）。
  open: number
  bow: number
  tip: number
}
export const between = (a: Spread, b: Spread, t: number): Spread => ({
  raise: mix(a.raise, b.raise, t),
  sweep: mix(a.sweep, b.sweep, t),
  twist: mix(a.twist, b.twist, t),
  elbow: mix(a.elbow, b.elbow, t),
  wrist: mix(a.wrist, b.wrist, t),
  open: mix(a.open, b.open, t),
  bow: mix(a.bow, b.bow, t),
  tip: mix(a.tip, b.tip, t),
})
export const shut: Spread = {
  raise: -0.35,
  sweep: 1.15,
  twist: 0,
  elbow: 2.35,
  wrist: 2.55,
  open: 0,
  bow: 0,
  tip: 0,
}
export const wide: Spread = {
  raise: 0.12,
  sweep: 0.22,
  twist: 0,
  elbow: 0.5,
  wrist: 0.42,
  open: 1,
  bow: -0.05,
  tip: 0.1,
}
// 羽ばたき。a が位相で、正弦が翼の高さ。打ち下ろしは翼を張り、上げるときは手首から畳む。
export function flap(a: number, power: number): Spread {
  const up = Math.max(0, Math.cos(a)),
    speed = Math.cos(a - 0.35),
    late = Math.cos(a - 0.85)
  return {
    raise: 0.16 + power * (0.62 * Math.sin(a) + 0.08),
    sweep: 0.2 + 0.2 * up * power - 0.12 * power * Math.max(0, -Math.sin(a)),
    twist: -0.32 * speed * power,
    elbow: 0.5 + 0.55 * up * power,
    wrist: 0.42 + 0.6 * up * power,
    open: 1 - 0.3 * up * power,
    // 先へ行くほど動きが遅れ、打ち下ろしで反り返り、上げるとき垂れる。
    bow: -0.42 * speed * power,
    tip: -0.55 * late * power + 0.06,
  }
}
// 羽ばたきの位相を進める。体は打ち下ろしの後に持ち上がる。
export function beating(k: Memo, m: Puppet, rate: number) {
  const a = (k.values['flap'] ?? m.seed * 1.7) + m.dt * rate * Math.PI * 2
  k.values['flap'] = a
  return a
}
// 上腕、前腕、手の行列。
export type Bones = { arm: Frame; forearm: Frame; hand: Frame }
export function spread(holder: Frame, w: Wing, s: Spread, side: number): Bones {
  const root = chain(holder, frame(w.root[0], w.root[1] * side, w.root[2]))
  const arm = chain(root, frame(0, 0, 0, side * s.sweep, s.twist, -side * s.raise))
  const forearm = chain(
    arm,
    frame(0, side * w.upper, 0, -side * s.elbow, s.twist * 0.3, -side * s.bow),
  )
  const hand = chain(
    forearm,
    frame(0, side * w.fore, 0, side * s.wrist, s.twist * 0.3, -side * s.tip),
  )
  return { arm, forearm, hand }
}
export function feathered(out: Volumes, w: Wing, b: Bones, s: Spread, side: number, dress: Dress) {
  const j = side > 0 ? 1 : 0
  out.put(w.arm[j](), b.arm, dress)
  out.put(w.forearm[j](), b.forearm, dress)
  w.fingers.forEach((f, i) => {
    const turn = mix(w.shut[i]!, w.fan[i]!, s.open)
    // 閉じた指どうしの面が重なって裂けて見えないよう、少しずつ高さを変える。
    const lift = frame(
      0,
      0,
      -0.004 * i * (1 - s.open),
      side * turn,
      0,
      -side * s.tip * (0.35 - i * 0.12),
    )
    out.put(f[j](), chain(b.hand, lift), dress)
  })
}
export const unfold = (
  out: Volumes,
  holder: Frame,
  w: Wing,
  s: Spread,
  side: number,
  dress: Dress,
) => feathered(out, w, spread(holder, w, s, side), s, side, dress)
// 骨の両端と、膜の張る向きから行列を作る。
export function spar(from: Vec, to: Vec, back: Vec, side: number, size: number): Frame {
  const d = norm(sub(to, from))
  const y: Vec = [d[0] * side, d[1] * side, d[2] * side]
  const z = norm(cross(y, back)),
    x = cross(y, z)
  return [...x, ...y, ...z].map((v) => v * size).concat(from)
}
// 倒れた体の翼。下になった翼は背の側へ、上の翼は腹の側へ、骨ごとに地面へ落ちて広がる。
export function laid(b: Built, w: Wing, s: Subject, side: number, size: number): Bones {
  const since = s.dead ?? 9,
    fell = sideFell(s),
    under = side === fell
  const fall = smooth(0.12, 0.62, since) ** 1.5
  const from = spread(b.chest, w, between(shut, wide, 0.7 * smooth(0, 0.3, since)), side)
  const top = at(from.arm, [0, 0, 0])
  const way = (x: number, y: number): Vec =>
    norm(along(b.root, [x, y * fell * (under ? 1 : -1), 0]))
  // 骨の長さを保ったまま、次の関節を高さ z まで落とす。
  const drop = (a: Vec, dir: Vec, long: number, z: number): Vec => {
    const h = clamp(s.z + z - a[2], -long, long)
    const flat = Math.sqrt(long * long - h * h)
    return [a[0] + dir[0] * flat, a[1] + dir[1] * flat, a[2] + h]
  }
  const thin = 0.05 * size,
    q = trait(s.seed, 31) - 0.5
  const elbow = drop(
    top,
    way(0.35 + q * 0.5, 1),
    w.upper * size,
    under ? thin : w.upper * 0.3 * size,
  )
  const wrist = drop(elbow, way(under ? 0.75 : 0.5, 1), w.fore * size, thin)
  const tip = drop(wrist, way(-0.45 + q * 0.5, 1), size, thin)
  const rear = along(b.root, [-1, 0, 0])
  const mix3 = (f: Frame, g: Frame): Frame => {
    const y = norm(blend([f[3]!, f[4]!, f[5]!], [g[3]!, g[4]!, g[5]!], fall)),
      x = norm(blend([f[0]!, f[1]!, f[2]!], [g[0]!, g[1]!, g[2]!], fall))
    const start = blend(at(f, [0, 0, 0]), at(g, [0, 0, 0]), fall)
    const to: Vec = [start[0] + y[0] * side, start[1] + y[1] * side, start[2] + y[2] * side]
    return spar(start, to, [-x[0], -x[1], -x[2]], side, size)
  }
  return {
    arm: mix3(from.arm, spar(top, elbow, rear, side, size)),
    forearm: mix3(from.forearm, spar(elbow, wrist, rear, side, size)),
    hand: mix3(from.hand, spar(wrist, tip, rear, side, size)),
  }
}
// 膜の面。骨は y に沿い、膜は後ろ（-x）へ張る。縁は指の間で深くえぐれる。
export type Web = {
  long: number
  next: number
  gap: number
  bone: number
  sag: number
  bite?: number
}
const thin = (z: number, middle: number, unit: number) => Math.abs(z - middle) - unit * 0.62
export function fingerWeb(
  key: string,
  unit: number,
  o: Web,
  ink: Ink,
  rib: Ink | number,
  torn: Field,
): Pair {
  const { long, next, gap, bone: r, sag, bite = 0.24 } = o
  const back = Math.max(long, next) * Math.sin(Math.min(1.5, gap)) + 0.08
  return both(
    key,
    unit,
    [
      [-back, -0.08, -sag - 0.12],
      [0.1, Math.max(long, next) + 0.12, sag + 0.1],
    ],
    () => [
      {
        field: join(
          0.01,
          limb(0, 0, 0, 0, long * 0.55, 0.01, r, r * 0.7),
          limb(0, long * 0.55, 0.01, -0.03, long, -0.015, r * 0.7, r * 0.4),
          ball(0, long * 0.55, 0.01, r * 1.05),
        ),
        ink: rib,
      },
      {
        field: (x, y, z) => {
          const a = Math.atan2(-x, y) / gap,
            d = Math.hypot(x, y)
          if (a < -0.03 || a > 1.12) return 0.05
          const q = clamp(a)
          const edge = mix(long, next, q) * (1 - bite * Math.sin(Math.PI * q) ** 0.8)
          return Math.max(
            thin(z, sag * Math.sin(Math.PI * q) * (d / long), unit),
            d - edge + (mottle(x, y, 0, 9, 4) - 0.5) * 0.05,
            -torn(x, y, z),
          )
        },
        ink,
      },
    ],
  )
}
// 上腕と前腕の後ろの膜。a は付け根側、b は先側の幅。
export function armWeb(
  key: string,
  unit: number,
  o: {
    long: number
    a: number
    b: number
    thick: readonly [number, number]
    sag: number
    slant?: number
    wedge?: number
  },
  flesh: Ink,
  ink: Ink,
  torn: Field,
  more: readonly Layer[] = [],
): Pair {
  const { long, a, b, thick, sag, slant = 0, wedge = 0 } = o
  return both(
    key,
    unit,
    [
      [-Math.max(a, b) - 0.1, -0.16 - wedge * Math.max(a, b), -sag - thick[0] - 0.05],
      [thick[0] + 0.06, long + 0.16, sag + thick[0] + 0.05],
    ],
    () => [
      ...more,
      {
        field: join(
          0.03,
          limb(0, 0, 0, 0, long, 0, thick[0], thick[1]),
          ball(0, 0, 0, thick[0] * 1.15),
          ball(0, long, 0, thick[1] * 1.2),
          ball(0.01, long * 0.3, 0, thick[0] * 1.15, long * 0.24, thick[0] * 1.1),
        ),
        ink: flesh,
      },
      {
        field: (x, y, z) => {
          const q = clamp(y / long)
          const deep = mix(a, b, q) * (1 - 0.16 * Math.sin(Math.PI * q))
          const u = clamp(-x / deep)
          return Math.max(
            thin(z, sag * Math.sin(Math.PI * u) - slant * u, unit),
            x,
            -x - deep + (mottle(x, y, 0, 9, 7) - 0.5) * 0.06,
            // 肘を曲げると後ろに開く隙間を、付け根側へ広げた膜で塞ぐ。
            -0.12 - y + x * wedge,
            y - long - 0.12 * u,
            -torn(x, y, z),
          )
        },
        ink,
      },
    ],
  )
}
// 羽を並べた面。n 枚の羽が後ろへ伸び、先が一枚ずつ分かれる。
export type Quills = {
  // 骨の長さと太さ。
  long: number
  bone: number
  // 羽の長さ（付け根側、先側）と枚数、先へ行くほど外へ傾く角度。
  a: number
  b: number
  n: number
  lean: readonly [number, number]
  // 羽一枚の半分の幅。
  wide: number
}
export function quills(
  key: string,
  unit: number,
  o: Quills,
  ink: (i: number, along: number) => number,
  cover: Ink,
  missing: readonly number[] = [],
): Pair {
  const { long, bone: r, a, b, n, lean, wide: half } = o
  const reach = Math.max(a, b) + 0.06
  const out = Math.max(0, Math.sin(Math.max(...lean))) * reach
  const vanes = Array.from({ length: n }, (_, i) => {
    const q = n > 1 ? i / (n - 1) : 0.5
    const turn = mix(lean[0], lean[1], q),
      len = mix(a, b, q)
    const y0 = long * (0.04 + 0.94 * q)
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    return { i, y0, c, s, len }
  }).filter((v) => !missing.includes(v.i))
  const box = [
    [-reach, -0.12 - half, -0.09],
    [r + 0.07, long + out + 0.1, r + 0.07],
  ] as const
  // 羽は前の羽の下へ少しずつ重なる。
  const vane =
    (v: (typeof vanes)[number]): Field =>
    (x, y, z) => {
      const p = -x * v.c + (y - v.y0) * v.s,
        q = x * v.s + (y - v.y0) * v.c
      const t = p / v.len
      if (t < -0.08 || t > 1.02) return 0.05
      const w =
        half *
        (0.75 + 0.35 * Math.sin(Math.PI * clamp(t * 0.9))) *
        (t > 0.78 ? Math.sqrt(Math.max(0, 1 - ((t - 0.78) / 0.24) ** 2)) : 1)
      return Math.max(
        Math.abs(q) - w,
        Math.abs(z + 0.03 * t - ((v.i % 2) - 0.5) * unit * 0.8) - unit * 0.62,
      )
    }
  return both(key, unit, box, () => [
    {
      field: join(0.02, limb(0, 0, 0, 0, long, 0, r, r * 0.7), ball(0, 0, 0, r * 1.1)),
      ink: cover,
    },
    // 前縁を覆う短い羽。
    {
      field: (x, y, z) => {
        const q = clamp(y / long)
        const deep = mix(a, b, q) * 0.36
        return Math.max(
          Math.abs(z - 0.012 * (1 + x / deep)) - r * 0.55 * (1 + x / deep) - unit * 0.6,
          x - 0.01,
          -x - deep + (mottle(y, 0, 0, 26, 3) - 0.5) * 0.08,
          -0.05 - y,
          y - long - 0.02,
        )
      },
      ink: cover,
    },
    ...vanes.map((v) => {
      const f = vane(v)
      return {
        field: f,
        ink: (x: number, y: number) => ink(v.i, (-x * v.c + (y - v.y0) * v.s) / v.len),
      }
    }),
  ])
}
