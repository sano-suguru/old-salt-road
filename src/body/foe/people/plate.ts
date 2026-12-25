import {
  ball,
  join,
  lathe,
  limb,
  mottle,
  swell,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Cloth } from '../../dead/strips.ts'
import { hung, strip } from '../../dead/strips.ts'
import { dull, pit, tint } from '../../dead/rot.ts'
import { framed, mitt, shaft, type Kit } from './body.ts'

// 騎士の全身鎧。ボスの二人で骨組みを共有し、兜、肩、色、傷で別人にする。
export type Harness = {
  key: string
  unit: number
  steel: (seed: number) => Ink
  // 関節の隙間から見える物。血が残っていれば光る。
  seam: Ink | number
  // 胸当てに重ねる傷や紋。
  chest?: (plate: Field) => Layer[]
  helm: () => Layer[]
  // 肩当ての大きさ。左右で変える。
  shoulder: readonly [number, number]
  hem: Ink
  cloths: readonly Cloth[]
  back?: () => Layer[]
}
const body = join(
  0.05,
  lathe(
    [
      [-0.1, 0.09, 0.125],
      [0.02, 0.085, 0.108],
      [0.15, 0.115, 0.15],
      [0.29, 0.12, 0.18, -0.02],
      [0.38, 0.085, 0.15, -0.03],
      [0.46, 0.05, 0.055, -0.01],
    ],
    2.2,
  ),
  limb(-0.04, -0.19, 0.36, -0.04, 0.19, 0.36, 0.05),
)
export const cuirass: Field = join(0.03, swell(body, 0.026), ball(0.07, 0, 0.19, 0.095, 0.11, 0.16))
// 重なった板の段。間は暗い溝にする。
const lames =
  (steel: Ink, step: number, from = 0): Ink =>
  (x, y, z, d) => {
    const v = (((z - from) % step) + step) % step
    return v < step * 0.24 ? dull(0x16141a, 3) : steel(x, y, z, d)
  }
const skirt: Field = (x, y, z) => {
  const q = Math.hypot(x / 0.95, y / 1.18)
  const flare = 0.13 + Math.max(0, -z) * 0.36
  // 左右の腿の前で割れた草摺。
  const split = 0.018 + Math.max(0, -z) * 0.12 - Math.abs(y)
  return Math.max(Math.abs(q - flare) - 0.017, -0.27 - z - Math.abs(y) * 0.2, z - 0.04, split)
}
export function harness(o: Harness): Omit<Kit, 'key'> {
  const { steel, seam, unit } = o
  const thigh = 0.46,
    shin = 0.44,
    upper = 0.315,
    fore = 0.29
  return {
    unit,
    bones: framed({
      thigh,
      shin,
      upper,
      fore,
      wide: 0.215,
      tall: [0.37, 0.36],
      neck: [0.005, 0, 0.44],
      head: 1.05,
      apart: 0.105,
    }),
    torso: () => [
      { field: body, ink: seam },
      {
        field: cuirass,
        ink: (x, y, z, d) =>
          z < 0.06 ? lames(steel(2), 0.062, 0.02)(x, y, z, d) : steel(3)(x, y, z, d),
      },
      {
        field: (x, y, z) =>
          Math.max(
            Math.hypot(x + 0.005, y) - 0.105 + (z - 0.43) * 0.3,
            0.072 - Math.hypot(x + 0.005, y),
            Math.abs(z - 0.44) - 0.045,
          ),
        ink: steel(5),
      },
      ...(o.chest?.(cuirass) ?? []),
      ...(o.back?.() ?? []),
    ],
    pelvis: () => {
      const hips = lathe([
        [-0.17, 0.1, 0.14],
        [-0.02, 0.105, 0.145],
        [0.12, 0.095, 0.12],
      ])
      return [
        { field: hips, ink: pit },
        { field: swell(hips, 0.014), ink: o.hem },
        { field: skirt, ink: lames(steel(7), 0.075) },
        {
          field: within(swell(hips, 0.036), (_x, _y, z) => Math.abs(z - 0.05) - 0.024),
          ink: dull(0x2a1e1a, 2),
        },
      ]
    },
    head: o.helm,
    arm: (side) => {
      const f = shaft(upper, 0.053, 0.042, 0.056)
      const k = o.shoulder[side < 0 ? 0 : 1]
      const cap = within(
        ball(0, 0.015 * side, 0.01, 0.1 * k, 0.108 * k, 0.1 * k),
        (_x, y, z) => -0.085 * k - z + y * side * 0.35,
      )
      return [
        { field: f, ink: seam },
        {
          field: within(swell(f, 0.02), (_x, _y, z) => Math.max(-upper + 0.055 - z, z + 0.05)),
          ink: steel(9 + side),
        },
        { field: cap, ink: lames(steel(11 + side), 0.066, 0.01) },
        // 肘当て。外側へ翼のように張り出す。
        {
          field: join(
            0.01,
            ball(0, 0, -upper, 0.056, 0.06, 0.05),
            limb(-0.02, 0.05 * side, -upper, -0.05, 0.095 * side, -upper + 0.02, 0.03, 0.017),
          ),
          ink: steel(13 + side),
        },
      ]
    },
    hand: (side, grip) => {
      const { palm, fingers } = mitt(fore, side, grip, 0.12, 1.3)
      const cone: Field = (x, y, z) => {
        const q = Math.hypot(x, y)
        return Math.max(
          Math.abs(q - 0.05 - (z + fore) * 0.42) - 0.016,
          Math.abs(z + fore - 0.03) - 0.048,
        )
      }
      return [
        { field: shaft(fore, 0.04, 0.033), ink: seam },
        {
          field: within(shaft(fore, 0.056, 0.045, 0.058), (_x, _y, z) =>
            Math.max(z + 0.055, -fore + 0.03 - z),
          ),
          ink: steel(17 + side),
        },
        { field: cone, ink: steel(19 + side) },
        { field: palm, ink: steel(21) },
        {
          field: fingers,
          ink: (x, y, z, d) => (Math.sin(z * 170) > 0.6 ? pit : steel(23)(x, y, z, d)),
        },
      ]
    },
    thigh: () => {
      const f = shaft(thigh, 0.08, 0.05, 0.078)
      return [
        { field: f, ink: seam },
        {
          field: within(swell(f, 0.02), (_x, _y, z) => Math.max(z + 0.06, -thigh + 0.06 - z)),
          ink: steel(25),
        },
      ]
    },
    shin: (side) => {
      const f = shaft(shin, 0.046, 0.034, 0.05, -0.012)
      return [
        { field: f, ink: seam },
        { field: within(swell(f, 0.022), (_x, _y, z) => z + 0.055), ink: steel(27 + side) },
        {
          field: join(
            0.01,
            ball(0.02, 0, 0, 0.054, 0.056, 0.056),
            limb(0, 0.05 * side, 0, -0.02, 0.088 * side, 0.01, 0.024, 0.0149),
          ),
          ink: steel(29),
        },
      ]
    },
    foot: () => [
      {
        field: join(
          0.015,
          limb(-0.05, 0, -0.036, 0.12, 0, -0.045, 0.04, 0.022),
          limb(0, 0, 0.03, 0, 0, -0.03, 0.044),
        ),
        ink: (x, y, z, d) => (Math.sin(x * 100) > 0.72 ? pit : steel(31)(x, y, z, d)),
      },
    ],
    trail: hung(o.cloths.map((c, i) => strip(`${o.key}/${i}`, i * 3 + 2, c))),
  }
}
// 縦の襞だけで陰を付けた布。裾へ向かって暗くし、穴は大きく抜く。
export const drape =
  (c: number, seed: number, holes = 0.1): Ink =>
  (x, y, z) => {
    if (mottle(x, y, z * 0.6, 8, seed) > 1 - holes) return 0
    const fold = Math.sin(y * 62 + mottle(x, y, z, 5, seed + 2) * 3)
    return tint(
      c,
      (fold > 0.4 ? 1.2 : fold < -0.45 ? 0.5 : 0.82) *
        (mottle(x, y, z, 4, seed + 5) < 0.3 ? 0.65 : 1),
      1,
    )
  }
