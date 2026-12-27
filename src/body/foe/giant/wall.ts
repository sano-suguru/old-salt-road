import { mottle, type Field, type Ink, type Layer } from '../../core/sculpt.ts'
import { pit, ramps, shade } from './ink.ts'

// 弔いの鐘の壁と石積み。壁の座標は x が横、y が高さ、z が外向き。z=0 が壁の表。
export const half = 2.1
const shaft = 4.7
export const roll = (a: number, b: number, s: number) => {
  let h = Math.imul(a, 0x1f1f1f1f) ^ Math.imul(b, 0x5bd1e995) ^ Math.imul(s, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}
// 積んだ石。目地のへこみと、石ごとの番号を返す。
export const block = { id: 0, joint: false }
export function course(u: number, v: number, high: number, wide: number, seed: number) {
  const row = Math.floor(v / high),
    k = u / wide + ((row * 0.5 + roll(row, 3, seed) * 0.3) % 1),
    c = Math.floor(k)
  block.id = roll(c, row, seed + 7)
  const a = (k - c) * wide,
    b = v - row * high
  const edge = Math.min(a, wide - a, b, high - b)
  block.joint = edge < 0.036
  return block.joint ? 0.05 : (block.id - 0.5) * 0.04 + Math.max(0, 0.09 - edge) * 0.35
}
export const arch = (u: number, v: number, r: number, spring: number) => {
  // 二つの円弧で作る尖頭形。spring までは真っ直ぐ立つ。
  const x = Math.abs(u)
  if (v < spring) return x - r
  return Math.hypot(x + r * 0.55, (v - spring) * 0.98) - r * 1.55
}
export const stoneInk =
  (seed: number, moss: number): Ink =>
  (x, y, z) => {
    if (block.joint) return shade(ramps.stone, 0.1)
    const wash = mottle(x, y, 0, 0.9, seed),
      damp = mottle(x, y, 1, 1.7, seed + 3)
    // 苔は下と段の上に大きくまとめる。
    if (moss && damp > 0.66 - moss * Math.max(0, 1 - y / 3) && z > -0.03 && wash > 0.35)
      return shade(ramps.moss, 0.16 + block.id * 0.3)
    if (block.id > 0.93) return shade(ramps.dressed, 0.3)
    // 上から垂れた雨の筋で、広い面に縦の明暗を付ける。
    const streak = mottle(x, y * 0.18, 5, 2.4, seed + 9)
    return shade(
      ramps.stone,
      0.26 + block.id * 0.2 + (wash - 0.5) * 0.3 - (streak > 0.62 ? 0.12 : 0),
      1,
    )
  }
export const dressedInk: Ink = (x, y, z) =>
  shade(ramps.dressed, 0.28 + block.id * 0.2 + mottle(x, y, z, 3, 8) * 0.2, 1)
// 隅石。長い石と短い石を交互に積む。
const quoin: Layer = {
  field: (x, y, z) => {
    const row = Math.floor(y / 0.44)
    const wide = row % 2 ? 0.62 : 0.36
    const edge = Math.min(
      half - Math.abs(x) + 0.05,
      (y / 0.44 - row) * 0.44,
      (row + 1 - y / 0.44) * 0.44,
    )
    block.id = roll(row, x > 0 ? 1 : 2, 5)
    block.joint = false
    return Math.max(
      half - wide - Math.abs(x),
      Math.abs(x) - half - 0.05,
      z - 0.055 + Math.max(0, 0.05 - edge),
      -z - 0.3,
      -y,
      y - shaft,
    )
  },
  ink: dressedInk,
}
export type Hole = { cut: Field; frame: Field; back: Layer[] }
export const wall = (seed: number, holes: readonly Hole[], moss: number): Layer[] => {
  const base: Field = (x, y, z) => {
    if (z < -0.42 || Math.abs(x) > half + 0.1) return Math.max(-z - 0.36, Math.abs(x) - half)
    let d = Math.max(
      z + course(x + 9, y + 0.02, 0.44, 0.86, seed),
      Math.abs(x) - half,
      -z - 0.36,
      -y,
      y - shaft,
    )
    for (const h of holes) d = Math.max(d, -h.cut(x, y, z))
    return d
  }
  return [
    ...holes.flatMap((h) => h.back),
    { field: base, ink: stoneInk(seed, moss) },
    quoin,
    ...holes.map((h) => ({
      field: h.frame,
      ink: dressedInk,
    })),
  ]
}
export const outline =
  (u: number, r: number, spring: number, base: number, band: number): Field =>
  (x, y, z) => {
    const a = arch(x - u, y - base, r, spring)
    const along = Math.atan2(y - base - spring, x - u) * 3.2 + (y < base + spring ? y * 2.4 : 0)
    const f = along - Math.floor(along)
    block.id = roll(Math.floor(along), 4, 9)
    block.joint = false
    return Math.max(a - band, -a, z - 0.09 + (f < 0.12 ? 0.045 : 0), -z - 0.2, base - y)
  }
export const hollow =
  (u: number, r: number, spring: number, base: number): Field =>
  (x, y) =>
    Math.max(arch(x - u, y - base, r, spring), base - y)
export const void0 = (cut: Field, deep = 0.3): Layer => ({
  field: (x, y, z) => Math.max(cut(x, y, z), z + deep - 0.02, -z - deep - 0.06),
  ink: pit,
})
