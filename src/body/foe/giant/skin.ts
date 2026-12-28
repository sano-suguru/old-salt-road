import { mottle, type Field, type Ink, type Layer } from '../../core/sculpt.ts'
import { shade, type Ramp } from './ink.ts'

// 彫った面に付ける、むらのある下地。fine は 1 m あたりの細かさで、体が小さいほど大きくする。
export const layer = (field: Field, ink: Ink): Layer => ({ field, ink })
export const rough =
  (f: Field, seed: number, by = 0.05, fine = 1.6): Field =>
  (x, y, z) =>
    f(x, y, z) + by * (mottle(x, y, z * 0.5, fine, seed) - 0.5)
// 骨に沿って縦に張った皮。くぼみは暗く沈み、所々が傷んでいる。
export const hide =
  (ramp: Ramp, sore: Ramp, seed: number, base = 0.5, fine = 1): Ink =>
  (x, y, z, d) => {
    const w = mottle(x, y, z * 0.3, 1.4 * fine, seed),
      v = mottle(x, y, z * 0.16, 5 * fine, seed + 1)
    if (w > 0.84) return shade(sore, 0.3 + v * 0.4, 2)
    return shade(ramp, base + (w - 0.5) * 0.3 + (v - 0.5) * 0.45 - (d > 0.09 / fine ? 0.18 : 0), 1)
  }
export const bald =
  (ramp: Ramp, seed: number, base = 0.72, fine = 1): Ink =>
  (x, y, z) =>
    shade(
      ramp,
      base +
        (mottle(x, y, z, 1.7 * fine, seed) - 0.5) * 0.4 +
        (mottle(x, y, z, 6 * fine, seed + 1) - 0.5) * 0.18,
      2,
    )
// 縦のしわと汚れのある布や木。holes は破れの多さ。
export const weave =
  (ramp: Ramp, seed: number, base: number, holes = 0, fine = 1): Ink =>
  (x, y, z) => {
    if (holes && mottle(x, y, z * 0.6, 2.2 * fine, seed + 4) > 1 - holes) return 0
    const fold = mottle(x * 1.8, y * 1.8, z * 0.14, 2.4 * fine, seed),
      dirt = mottle(x, y, z, 0.9 * fine, seed + 2)
    return shade(ramp, base + (fold - 0.5) * 0.75 + (dirt - 0.5) * 0.3)
  }
