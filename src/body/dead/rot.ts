import { bone, cloth, gore, grain, hair, hot, pit, skin, tint, trim, warm } from '../core/ink.ts'
import { mottle, type Ink } from '../core/sculpt.ts'

// 死者の肌と布の色。
export { bone, cloth, gore, grain, hair, hot, pit, skin, tint, trim, warm }
export const dull = (c: number, gloss = 0) => tint(c, 1, gloss)
// 冷えた肌。くぼみに血が沈んで紫になり、大きな痣だけが浮く。細かい斑点は散らさない。
export const pale =
  (seed: number): Ink =>
  (x, y, z) => {
    const rot = mottle(x, y, z, 7, seed)
    return rot > 0.74 ? tint(0x3d2634, 1.1, 1) : skin(0.82 + rot * 0.34)
  }
// 皮のない体。白い腱が手足を縦に覆い、間から赤黒い肉がのぞく。
// 赤い肉を主にすると、夜の地面と神の血の溝に紛れるため、腱の白を広く取る。
export const raw =
  (seed: number): Ink =>
  (x, y, z) => {
    const cord = Math.sin(Math.atan2(y, x) * 3 + mottle(x, y, z, 5, seed) * 4)
    return cord < -0.45 ? tint(0x6e1d1c, 1, 5) : skin(cord > 0.4 ? 1.12 : 0.88, 3)
  }
export const meat =
  (seed: number): Ink =>
  (x, y, z) =>
    tint(0x641a1c, 0.75 + mottle(x, y, z, 9, seed) * 0.6, 5)
// 布は縦の太い襞だけで明暗を付け、破れは大きな穴にする。
export const rag =
  (ink: (v: number) => number, seed: number, holes: number): Ink =>
  (x, y, z) => {
    if (mottle(x, y, z * 0.7, 9, seed) > 1 - holes) return 0
    const fold = Math.sin(Math.atan2(y, x) * 7 + mottle(x, y, z, 5, seed + 2) * 4)
    const wet = mottle(x, y, z, 5, seed + 7)
    if (wet > 0.7) return tint(0x3a1418, 0.95, 2)
    // 泥と湿りで大きくくすんだ所を作る。
    return ink((wet < 0.3 ? 0.62 : 1) * (fold > 0.35 ? 1.12 : fold < -0.5 ? 0.56 : 0.86))
  }
export const fixed =
  (c: number, gloss = 0) =>
  (v: number) =>
    tint(c, v, gloss)
// 錆びた鉄。縁だけが光る。
export const rust =
  (seed: number): Ink =>
  (x, y, z, d) => {
    const v = mottle(x, y, z, 11, seed)
    if (v > 0.62) return tint(0x5a3522, 0.8 + v * 0.5, 2)
    return tint(0x59595c, d < 0.006 ? 1.2 : 0.85 + v * 0.3, 7)
  }
