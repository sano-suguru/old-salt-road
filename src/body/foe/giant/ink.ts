import { bone, dull, gore, hot, pit, skin, tint, warm } from '../../dead/rot.ts'
import { mottle, type Field, type Ink } from '../../core/sculpt.ts'

export { bone, dull, gore, hot, pit, skin, tint, warm }
// 暗い側を藍、明るい側を暖色へ寄せた三点の帯。建物の配色と同じ考え方で、段を区切って塗る。
export type Ramp = readonly [dark: number, mid: number, light: number]
const channel = (a: number, b: number, t: number, at: number) => {
  const p = (a >> at) & 255,
    q = (b >> at) & 255
  return Math.round(p + (q - p) * t) << at
}
const steps = 9
export function shade([dark, mid, light]: Ramp, v: number, gloss = 0) {
  const t = Math.round(Math.max(0, Math.min(1, v)) * steps) / steps
  const [a, b, u] = t < 0.5 ? [dark, mid, t * 2] : [mid, light, t * 2 - 1]
  return tint(channel(a, b, u, 16) | channel(a, b, u, 8) | channel(a, b, u, 0), 1, gloss)
}
export const ramps = {
  stone: [0x12151f, 0x474d59, 0xa39f92],
  dressed: [0x1a1620, 0x6a5f55, 0xc2b08c],
  corpse: [0x1c1a28, 0x686d72, 0xbdbaae],
  drowned: [0x171c28, 0x5f7472, 0xb9c4b2],
  tube: [0x261a24, 0x8a7a72, 0xd8cdb8],
  ivory: [0x1d191e, 0x786d5e, 0xd9cca9],
  sinew: [0x1a0a12, 0x5e2426, 0xa8604c],
  wood: [0x0e0b10, 0x3a2b24, 0x84603f],
  slate: [0x0c101c, 0x2c394f, 0x6f8298],
  thatch: [0x17131a, 0x5d4e3a, 0xa88d58],
  moss: [0x0b1214, 0x2c3a26, 0x6b7544],
  iron: [0x0d0d16, 0x363843, 0x8f8f98],
  rust: [0x170c13, 0x5a3024, 0xa86a3e],
  bronze: [0x0c1418, 0x33504a, 0x9a8a50],
  hair: [0x08070c, 0x211c26, 0x53474a],
  scale: [0x15141d, 0x5a5a5e, 0xb0a894],
} as const satisfies Record<string, Ramp>
// 神の血。芯が白く、縁へ向かって赤く沈む。t は 0 で芯、1 で縁。
export const molten = (t: number) => (t < 0.45 ? hot : t < 1 ? warm : tint(0x4a1410, 1, 5))
// 大きなむらだけを付けた面。細かな粒は散らさない。
export const plain =
  (ramp: Ramp, seed: number, base = 0.55, vary = 0.35, scale = 4, gloss = 1): Ink =>
  (x, y, z) =>
    shade(ramp, base + (mottle(x, y, z, scale, seed) - 0.5) * vary, gloss)
// 裂け目の奥だけを光らせる。cut は裂け目の形。
export const seep =
  (cut: Field, deep: number): Ink =>
  (x, y, z) =>
    molten(1 + cut(x, y, z) / deep)
