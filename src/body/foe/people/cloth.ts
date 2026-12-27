import { once } from '../../core/carvings.ts'
import { mottle, sculpt, type Ink } from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { tint } from '../../dead/rot.ts'

// 厚い布。襞は形で見せ、色は大きなむらと裾の泥だけにして、縞を作らない。
export const mantle =
  (c: number, seed: number, long: number): Ink =>
  (x, y, z) => {
    const v = mottle(x, y, z * 0.35, 13, seed),
      w = mottle(x, y, z, 6, seed + 4)
    if (z < -long * 0.45 && mottle(x, y, z * 0.5, 11, seed + 7) > 0.8) return 0
    return tint(c, (0.62 + v * 0.35) * (0.6 + w * 0.7) * (1 + (z / long) * 0.4), 1)
  }
type Sheet = {
  key: string
  seed: number
  // 上端の幅の半分と、長さ。
  half: number
  long: number
  ink: Ink
  // 布に重ねる印。0を返した所は布の色になる。
  sign?: (y: number, z: number, lie: number) => number
}
const folds = (seed: number) => (y: number, z: number) =>
  y * 27 + seed + mottle(y, 0, z, 4, seed) * 3
// 肩や腰から垂れる一枚布。襞は裾ほど深く、縁は不揃いに裂ける。
export const sheet =
  ({ key, seed, half, long, ink, sign }: Sheet) =>
  (): Volume =>
    once(`foe/sheet/${key}`, () => {
      const wave = folds(seed)
      return sculpt(
        1 / 62,
        [-0.1, -half * 1.35 - 0.05, -long - 0.06],
        [0.1, half * 1.35 + 0.05, 0.06],
        [
          {
            field: (x, y, z) => {
              const t = -z / long
              const hem = 0.98 - mottle(y, 0, 0, 7, seed) * 0.34 - mottle(y, 0, 0, 21, seed) * 0.1
              // 裾から縦に裂けた所。
              const rip = 0.03 * (t - 0.45) - Math.abs(y - half * 0.3 - Math.sin(z * 9) * 0.03)
              return Math.max(
                -t - 0.03,
                (t - hem) * long,
                Math.abs(x - Math.sin(wave(y, z)) * 0.034 * Math.min(1, 0.25 + t)) - 0.0165,
                Math.abs(y + Math.sin(z * 7 + seed) * 0.02) - half * (0.8 + 0.5 * t),
                rip,
              )
            },
            ink: (x, y, z, d) => {
              const base = ink(x, y, z, d)
              return base ? sign?.(y, z, Math.cos(wave(y, z))) || base : 0
            },
          },
        ],
      )
    })
