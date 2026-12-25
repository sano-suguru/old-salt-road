import { mottle, type Field, type Ink, type Layer } from '../core/sculpt.ts'
import { molten, shade, type Ramp } from './giant-ink.ts'

// 骨と筋の塗り方。
const bony: Ramp = [0x2a2430, 0x9c9184, 0xf0e8d2]
export const meat: Ramp = [0x0e0a12, 0x35212a, 0x6e4a48]
// 骨は縦に長い筋で明暗を付け、少ない割れ目だけを黒くする。
export const osseous =
  (seed: number, base = 0.66): Ink =>
  (x, y, z) => {
    const w = mottle(x, y, z * 0.4, 6, seed),
      v = mottle(x, y, z * 0.35, 19, seed + 1)
    if (Math.abs(w - 0.55) < 0.012) return shade(bony, 0.16)
    return shade(bony, base + (w - 0.5) * 0.35 + (v - 0.5) * 0.3, 3)
  }
export const sinew =
  (seed: number): Ink =>
  (x, y, z) =>
    shade(meat, 0.3 + mottle(x * 2, y * 2, z * 0.5, 13, seed) * 0.5, 5)
export const bones = (field: Field, seed: number, base?: number): Layer => ({
  field,
  ink: osseous(seed, base),
})
export const cords = (field: Field, seed: number): Layer => ({ field, ink: sinew(seed) })
export const lit = (field: Field, t: number): Layer => ({ field, ink: molten(t) })
