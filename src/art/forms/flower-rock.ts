import { chance, clamp, cloud } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { dye, melt, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { taper } from './fittings.ts'
import { blooms } from './flower.ts'
import { cords, curve, join } from './relics.ts'
import { stones } from './rocks.ts'
import { flags, near, steppers, type P } from './village-kit.ts'

// 岩の隙間の祈りの場の入口。岩は、握られた指の節が石になったように見せる。
// 奥（-y）は開いたままなので、y=-2.2 で次の部屋か岩へつなぐ。
export const rockShrine: Part = (() => {
  // 指の節。根元から先へ、曲がって手前へ被さる。
  const digits: readonly (readonly [readonly P[], number])[] = [
    [
      [
        [-2.05, -1.3, -0.6],
        [-1.95, -0.7, 2.1],
        [-1.25, 0.35, 3.75],
        [-0.35, 0.85, 3.5],
      ],
      1,
    ],
    [
      [
        [1.95, -1.3, -0.6],
        [1.9, -0.8, 2.5],
        [1.25, -0.1, 4.3],
        [0.55, 0.55, 4.55],
      ],
      0.98,
    ],
    [
      [
        [3.35, -0.9, -0.6],
        [3.3, -0.3, 1.5],
        [3, 0.7, 2.4],
        [2.7, 1.35, 1.6],
      ],
      0.82,
    ],
    [
      [
        [-3.4, -0.8, -0.6],
        [-3.45, 0, 1.1],
        [-3.2, 1, 1.5],
        [-3, 1.5, 0.6],
      ],
      0.72,
    ],
  ]
  return {
    lo: [-4.4, -2.4, -0.6],
    hi: [4.3, 2.4, 5.6],
    form: wrap(
      join(
        (x, y, z) => {
          let d = 9,
            joint = 0,
            seam = 9
          digits.forEach(([path, r], n) => {
            for (let i = 0; i < path.length - 1; i++) {
              const a = path[i]!,
                b = path[i + 1]!,
                ux = b[0] - a[0],
                uy = b[1] - a[1],
                uz = b[2] - a[2],
                t = clamp(
                  ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) /
                    (ux * ux + uy * uy + uz * uz),
                ),
                l = Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t)
              // 節の所で太く、間で細い。
              const e = l - r * (0.86 + 0.16 * Math.abs(t * 2 - 1) - (i === 2 ? 0.2 * t : 0))
              if (e < d) {
                joint = Math.min(t, 1 - t) * Math.hypot(ux, uy, uz)
                seam = n * 7 + i
              }
              d = Math.min(d, melt(d, e, 0.16))
            }
          })
          if (d > 1.2) {
            put(d - 0.4, stuff.crag)
            return
          }
          const way = Math.max(
            Math.abs(x - 0.02) - 0.78 + 0.1 * Math.sin(z * 2.2) * clamp(z),
            z - 2.75,
            y - 1.4,
          )
          // 岩の割れ目。節の周りの皺だけは揃えて走る。
          const crack = Math.abs(cloud(x * 0.75, y * 0.75, z * 0.55 + 4) - 0.5),
            fold = joint < 0.34 ? 0.035 * Math.cos(joint * 36) : 0
          const rough =
            (cloud(x * 1.1, y * 1.1, z * 1.1) - 0.5) * 0.42 +
            (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.12 +
            0.12 * clamp(1 - crack * 22) +
            fold
          const id = cloud(x * 1.5 + seam, y * 1.5, z * 1.5)
          put(
            Math.max(d + rough, -way + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.12) * 0.72,
            stuff.crag,
            crack < 0.02 ? 0 : 1,
            id,
          )
        },
        stones([
          { x: -1.55, y: 1.25, z: 0.1, a: 0.5, b: 0.38, c: 0.36, turn: 0.4, seed: 3 },
          { x: 1.75, y: 0.95, z: 0.14, a: 0.62, b: 0.42, c: 0.46, turn: 2, tilt: 0.2, seed: 5 },
          { x: 1.1, y: 1.8, z: 0.03, a: 0.28, b: 0.22, c: 0.2, turn: 1, seed: 8 },
        ]),
        flags(0, -0.75, 0.72, 1.45, 0.06, 14),
        steppers([
          [0.05, 1.05, 0.62, 0.3, 0.05],
          [-0.05, 1.75, 0.5, 0.28, 0.03],
        ]),
        // 隙間に渡した縄と、結ばれた布
        cords([
          {
            path: curve([
              [-1.05, 1.12, 2.8],
              [-0.45, 1.28, 2.5],
              [0.3, 1.25, 2.52],
              [0.95, 0.95, 2.95],
            ]),
            r: 0.032,
            stuff: stuff.rope,
          },
        ]),
        near([-1, 1, 1.9], [1, 1.5, 3], (x, y, z) => {
          for (const [i, u] of [-0.7, -0.42, -0.1, 0.22, 0.48, 0.7].entries()) {
            const top = 2.5 + 0.36 * (u * 1.05 - 0.05) ** 2,
              h = 0.28 + 0.2 * chance(i, 3, 3)
            dye(
              Math.max(
                Math.abs(x - u - 0.03 * Math.sin(z * 9 + i)) - 0.06,
                Math.abs(y - 1.27 + 0.22 * u * u + 0.04 * Math.sin(z * 7 + i * 2)) - 0.028,
                z - top,
                top - h - z,
              ),
              i % 3 === 1 ? tone.cloth : tone.linen,
              0.72,
              0.2,
            )
          }
        }),
        (x, y, z) => {
          if (z > 1 || y < 0) return
          for (const [a, b, c, h] of [
            [-1.45, 1.2, 0.42, 0.18],
            [-1.25, 1.35, 0.32, 0.1],
            [-1.65, 1.42, 0.3, 0.14],
            [1.5, 1.3, 0.05, 0.22],
            [1.36, 1.42, 0.02, 0.13],
          ] as const)
            taper(x - a, y - b, z - c, 0.05, h)
        },
        blooms(
          [
            [-2.2, 1.55, 0, 0.42, 26],
            [2.3, 1.7, 0, 0.4, 24],
            [-0.85, 1.95, 0, 0.24, 11],
            [0.8, 1.45, 0, 0.16, 7],
          ],
          9,
        ),
      ),
    ),
    slack: 0.24,
    growth: {
      moss: 0.5,
      ivy: 0.1,
      seed: 65,
      shelter: (x, y, z) => Math.abs(x) < 0.85 && y < 1 && z < 2.6,
    },
    solids: [
      { x: -2, y: -0.75, w: 2.25, d: 2.9, z0: -0.6, z1: 3 },
      { x: 2, y: -0.75, w: 2.2, d: 2.9, z0: -0.6, z1: 3.4 },
      { x: -1.55, y: 1.2, w: 0.8, d: 0.6, z0: -0.3, z1: 0.4, look: false },
      { x: 1.75, y: 0.95, w: 1, d: 0.6, z0: -0.3, z1: 0.5, look: false },
      { x: 3.2, y: 0.2, w: 1.3, d: 2.4, z0: -0.6, z1: 2.4 },
      { x: -3.3, y: 0.3, w: 1.2, d: 2.4, z0: -0.6, z1: 1.7 },
      { x: 0, y: -0.3, w: 1.6, d: 2, z0: 2.8, z1: 4.2 },
    ],
    floors: [{ x: 0, y: -0.75, w: 1.44, d: 2.9, z: 0.06, stuff: 'stone' }],
    glows: [{ x: -1.3, y: 1.55, z: 0.75, kind: 'candle', power: 0.9, reach: 4, flame: 0 }],
  }
})()
