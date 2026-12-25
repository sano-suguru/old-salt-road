import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import type { Solid } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 城塞と心臓の部品を組む道具。壁や階段を1回書くと、形と当たり判定の両方ができる。
export type P = readonly [number, number, number]
export type Shape3 = (x: number, y: number, z: number) => number
export type Shape = (x: number, y: number, z: number) => void
export type Rect = { x0: number; x1: number; y0: number; y1: number }
export type Stuff = NonNullable<Solid['stuff']>
export const TAU = Math.PI * 2
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

// 崩れた所までの距離。lay を通した物だけが欠ける。
let lost = 1e9
export const lose = (d: number) => {
  lost = d
}
export const lay = (d: number, kind: number, u = 0, v = 0, s = 0) =>
  put(d > -lost ? d : -lost, kind, u, v, s)

const cut = { id: 0, bone: false, joint: false, x: 0, z: 0 }
function course(
  along: number,
  z: number,
  tall: number,
  wide: number,
  seed: number,
  bone: (z: number) => number,
) {
  const row = Math.floor(z / tall),
    k = along / wide + fract(row * 0.5 + chance(row, seed, 3) * 0.3),
    c = Math.floor(k)
  const a = fract(k) * wide,
    b = (z / tall - row) * tall,
    edge = Math.min(a, wide - a, b, tall - b)
  cut.id = chance(c, row, seed * 7)
  cut.x = a / wide - 0.5
  cut.z = b / tall - 0.5
  const share = bone(row * tall)
  cut.bone =
    share > 0 &&
    (share >= 1 || cloud(c * 0.2 + seed, row * 0.21, seed) + (cut.id - 0.5) * 0.12 < share)
  cut.joint = edge < 0.026
  // 目地は色で描き、一部の石だけ画素一つ分引っ込める。向きの種類が減って容量が半分になる。
  return cut.id < 0.13 ? 0.042 : 0
}
export type Bond = {
  seed: number
  // 高さごとの、骨の石の割合。残りは青灰の石になる。
  bone?: (z: number) => number
  tall?: number
  wide?: number
  // 上から垂れた雨の跡の強さと、始まる高さ。
  rain?: number
  top?: number
}
const half = () => 0.5
// 石と、削った骨を混ぜて積んだ面。
export function ashlar(d: number, along: number, z: number, b: Bond) {
  if (d > 0.3) {
    lay(d, stuff.stone)
    return
  }
  if (z < -0.12) {
    lay(d, stuff.tint, tone.stone, 0.3, 0)
    return
  }
  const bump = course(along, z, b.tall ?? 0.48, b.wide ?? 0.96, b.seed, b.bone ?? half)
  let wet = 0
  if (b.rain && b.top !== undefined)
    wet =
      b.rain * step(0.52, 0.72, grain(along * 2.1, z * 0.16, b.seed)) * clamp(1 - (b.top - z) / 3.4)
  if (cut.joint) lay(d + bump, stuff.tint, tone.stone, 0.24, 0)
  else if (cut.bone) {
    // 一部は骨を輪切りにした石で、中の目が粗い。
    const ring = cut.id > 0.9 ? Math.hypot(cut.x * 2.2, cut.z * 2.4) : 2,
      marrow = ring < 0.72
    lay(
      d + bump + (marrow ? 0.02 : 0),
      stuff.tint,
      cut.id > 0.3 ? tone.pallor : tone.bone,
      (cut.id > 0.3 ? 0.76 : 0.64) +
        (cut.id - 0.5) * 0.14 +
        (cloud(along * 0.6, z * 0.6, b.seed) - 0.5) * 0.24 -
        wet * 0.3 -
        (marrow ? 0.2 : ring < 0.84 ? 0.08 : 0),
      0,
    )
  } else {
    const s = wet > 0.5 ? cut.id * 0.3 + 0.15 : cut.id
    lay(
      d + bump,
      stuff.tint,
      s > 0.88 ? tone.sandstone : s < 0.14 ? tone.cobble : tone.stone,
      (s > 0.88 ? 0.34 : 0.42 + (s - 0.5) * 0.18) +
        (cloud(along * 0.8, z * 0.8, b.seed + 2) - 0.5) * 0.2,
      0,
    )
  }
}
// 削った骨の一枚物。笠石や楣に使う。
export const carved = (d: number, along: number, s = 0.5, long = 1.3) =>
  lay(
    d + (fract(along / long) < 0.03 ? 0.03 : 0),
    stuff.tint,
    tone.bone,
    fract(along / long) < 0.03
      ? 0.25
      : 0.58 +
          (chance(Math.floor(along / long), 3, Math.floor(s * 99)) - 0.5) * 0.16 +
          (s - 0.5) * 0.2,
    0,
  )

// 丸い下端の瓦。破れはまとまった穴にする。
export function tiles(
  along: number,
  slope: number,
  height: number,
  edge: number,
  seed: number,
  flip: number,
) {
  const lap = 0.34,
    row = Math.floor(slope / lap),
    f = fract(slope / lap),
    k = along / 0.38 + row * 0.5,
    c = Math.floor(k),
    e = fract(k),
    id = chance(c, row * 2 + flip, seed * 3)
  const hole = cloud(along * 0.5, slope * 0.5 + flip * 9, seed) + (id - 0.5) * 0.06,
    gone = hole > 0.68,
    tip = 0.84 - 0.4 * Math.abs(e * 2 - 1) ** 2.8
  // 瓦の段差は影の色で描く。面を平らにすると向きが一つにそろい、容量が大きく減る。
  const up = gone ? -0.1 : 0
  const body = Math.max(height - up - 0.04, -(height + 0.14), edge)
  if (height < -0.1) {
    lay(body, stuff.tint, tone.drift, 0.2, 1)
    return
  }
  if (gone) {
    lay(body, stuff.plank, along, slope, chance(row, 4, seed))
    return
  }
  const v = f / tip,
    light =
      Math.round(
        clamp(0.5 + (id - 0.5) * 0.5 + (cloud(k * 0.15, row * 0.14, seed + 3) - 0.5) * 1.2) * 2,
      ) / 2
  lay(
    body,
    stuff.tint,
    tone.slate,
    f > tip ? 0.1 : 0.34 + light * 0.2 + (v > 0.72 ? 0.22 : 0) - (e < 0.1 ? 0.08 : 0),
    0,
  )
}
