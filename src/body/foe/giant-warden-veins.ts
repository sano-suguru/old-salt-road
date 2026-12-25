import { ball, join, limb, mottle, sculpt, type Field } from '../core/sculpt.ts'
import type { Volume } from '../core/volume.ts'
import { meat, osseous } from './giant-bone.ts'
import { molten, shade } from './giant-ink.ts'

// 心臓を守るものの、心臓と血管と膜。
const grain = 1 / 72
const muscle = join(
  0.03,
  ball(0.0, -0.02, 0.02, 0.085, 0.095, 0.1),
  ball(0.01, 0.035, -0.06, 0.07, 0.065, 0.09),
  limb(0, -0.03, 0.08, -0.02, -0.06, 0.2, 0.035, 0.025),
  limb(0, 0.03, 0.08, -0.02, 0.07, 0.18, 0.03, 0.02),
)
// 胸の中の心臓。縦に長く、太い管が上へ抜ける。中心が原点。
const heart = (alive: boolean) => (): Volume => {
  return sculpt(
    1 / 60,
    [-0.12, -0.14, -0.18],
    [0.12, 0.14, 0.22],
    [
      {
        field: muscle,
        ink: (x, y, z) => {
          const w = Math.sin(y * 34 + z * 21 + 5 * mottle(x, y, z, 9, 4))
          return alive ? molten(0.42 - w * 0.4) : shade(meat, 0.3 + w * 0.15, 3)
        },
      },
    ],
  )
}
const twig = (x: number, y: number, z: number, dx: number, dz: number, r: number) =>
  join(
    0.008,
    limb(x, y, z, x + dx * 0.6, y, z + dz * 0.45, r, r * 0.75),
    limb(x + dx * 0.6, y, z + dz * 0.45, x + dx * 0.8, y, z + dz, r * 0.75, 0.0145),
  )
// 背から立つ血管の枝。根元が原点で +z へ伸びる。
const branch =
  (n: number, alive = true) =>
  (): Volume => {
    // 枝は横（y）へ開き、光輪のように見せる。
    const stem = join(
      0.015,
      limb(0, 0, -0.04, -0.05, 0.02, 0.28, 0.044, 0.034),
      limb(-0.05, 0.02, 0.28, -0.03, -0.03, 0.6, 0.034, 0.024),
      limb(-0.03, -0.03, 0.6, 0.03, 0.02, 0.98, 0.024, 0.0145),
    )
    const side = n
      ? [turnY(twig(0, 0, 0.3, 0.2, 0.36, 0.026), 1), turnY(twig(0, 0, 0.55, 0.16, 0.26, 0.02), -1)]
      : [
          turnY(twig(0, 0, 0.24, 0.17, 0.3, 0.026), -1),
          turnY(twig(0, 0, 0.44, 0.22, 0.34, 0.022), 1),
          turnY(twig(0, 0, 0.66, 0.1, 0.2, 0.018), -1),
        ]
    const f = join(0.012, stem, ...side)
    return sculpt(
      1 / 66,
      [-0.12, -0.24, -0.08],
      [0.08, 0.24, 1.02],
      [
        {
          field: f,
          ink: (x, y, z) => {
            const w = mottle(x, y, z, 8, 90 + n)
            // 根元は骨に覆われ、先へ行くほど生の血管になる。
            if (z < 0.24 + w * 0.2) return osseous(91, 0.6)(x, y, z, 0)
            return alive && Math.sin(z * 7 + y * 26 + w * 9) > 0.35
              ? molten(0.25 + z * 0.55)
              : shade(meat, 0.4 + w * 0.5, 5)
          },
        },
      ],
    )
  }
const turnY =
  (f: Field, s: number): Field =>
  (x, y, z) =>
    f(y * s, x, z)
// 背から床へ引きずる膜。上端が原点。
const train = (n: number) => {
  const f: Field = (x, y, z) => {
    const d = -z
    const cx = -0.1 * Math.sin(d * 1.1) - 0.09 * d * d,
      w = 0.06 + 0.05 * Math.sin(d * 1.5 + 0.3) - Math.max(0, d - 1.2) * 0.1
    const cy = 0.03 * Math.sin(d * 4 + n * 2)
    const hole = mottle(0, y * 1.6, z * 0.7, 6, 101 + n) > 0.7 && d > 0.5 ? 0.02 : -1
    return Math.max(
      Math.abs(x - cx - 0.02 * Math.sin((y - cy) * 50 + d * 3)) - 0.019,
      Math.abs(y - cy) - w,
      z - 0.03,
      d - 1.66,
      hole,
    )
  }
  return (): Volume =>
    sculpt(
      1 / 54,
      [-0.42, -0.17, -1.7],
      [0.06, 0.17, 0.06],
      [
        {
          field: f,
          ink: (_x, y, z) => {
            const c = y - 0.03 * Math.sin(-z * 4 + n * 2)
            if (n === 0 && Math.abs(c + 0.03 * Math.sin(z * 7)) < 0.012 && z > -1.3)
              return molten(0.55 - z * 0.35)
            return shade(meat, 0.36 + 0.24 * Math.sin(c * 50 - z * 3) + (z < -1.4 ? -0.15 : 0), 4)
          },
        },
      ],
    )
}
const coil =
  (o: number): Field =>
  (x, y, z) => {
    const a = z * 9 + o + 0.6 * Math.sin(z * 17)
    const r = 0.092 + 0.012 * Math.sin(z * 11)
    return Math.max(
      (Math.hypot(x - Math.cos(a) * r, y - Math.sin(a) * r) - 0.02) * 0.75,
      Math.abs(z + 0.25) - 0.26,
    )
  }
// 使った血の量に応じて手足へ巻き付く管。長さ 0.5 の骨に沿う。
const vine = (): Volume => {
  return sculpt(
    grain,
    [-0.14, -0.14, -0.53],
    [0.14, 0.14, 0.03],
    [
      {
        field: join(0, coil(0), coil(2.6)),
        ink: (_x, _y, z) => molten(0.35 + 0.3 * Math.sin(z * 30)),
      },
    ],
  )
}
export const vessels = {
  heart: heart(true),
  still: heart(false),
  branch0: branch(0),
  branch1: branch(1),
  withered: branch(0, false),
  train0: train(0),
  train1: train(1),
  vine,
}
