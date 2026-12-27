import { once } from '../../core/carvings.ts'
import {
  ball,
  limb,
  mottle,
  sculpt,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import { bone, dull, grain, rust, tint } from '../../dead/rot.ts'

// 死んだ兵士と騎士の武器。握る所が原点で、先は +x、盾は表が +x を向く。
const rod = (from: number, to: number, a: number, b = a) => limb(from, 0, 0, to, 0, 0, a, b)
const wood: Ink = (x, y, z) => tint(0x40352c, 0.75 + mottle(x * 0.2, y, z, 40, 2) * 0.6, 1)
// 刃は錆の間に、研いだ縁の光だけが残る。
const edged =
  (seed: number, wide: (x: number) => number): Ink =>
  (x, y, z, d) => {
    if (Math.abs(y) > wide(x) - 0.021) return tint(0xa0a2a6, 1.1, 7)
    return rust(seed)(x, y, z, d)
  }
const spread = (x: number) => (x < 1.12 ? 0.024 + (x - 0.98) * 0.24 : 0.058 - (x - 1.12) * 0.17)
export const pike = () =>
  once('foe/arms/pike', () => {
    const leaf: Field = (x, y, z) =>
      Math.max(0.96 - x, x - 1.42, Math.abs(y) - spread(x), Math.abs(z) - 0.0155)
    return sculpt(
      grain,
      [-0.92, -0.14, -0.12],
      [1.45, 0.14, 0.12],
      [
        { field: rod(-0.9, 1, 0.0195, 0.017), ink: wood },
        { field: rod(-0.9, -0.8, 0.026), ink: rust(2) },
        { field: rod(0.78, 1.0, 0.026, 0.022), ink: rust(3) },
        // 穂先の根元の横棒。突いた後、相手を止める。
        { field: limb(0.96, -0.1, 0, 0.96, 0.1, 0, 0.0165), ink: rust(4) },
        { field: leaf, ink: edged(5, spread) },
        // 乾いて固まった血と、結んだ布の残り。
        {
          field: within(
            ball(0.7, 0, -0.02, 0.09, 0.034, 0.06),
            (x, y, z) => mottle(x, y, z, 30, 4) - 0.62,
          ),
          ink: dull(0x4a1a1c, 2),
        },
      ],
    )
  })
// 胸から膝までを覆う大盾。上を平らに、下を尖らせ、左の縁が欠けている。
const outline = (y: number, z: number) => {
  const half = 0.255 - Math.max(0, -z - 0.05) ** 1.6 * 0.62
  const chip = Math.min(
    Math.hypot(y + 0.27, z - 0.2) - 0.085,
    Math.hypot(y - 0.19, z - 0.45) - 0.07,
    Math.hypot(y - 0.24, z + 0.16) - 0.045,
  )
  return Math.max(Math.abs(y) - half, z - 0.42, -0.58 - z, -chip)
}
const curve = (y: number) => 0.05 - y * y * 0.9
const plank: Field = (x, y, z) => Math.max(outline(y, z), Math.abs(x - curve(y)) - 0.0175)
const rim: Field = (x, y, z) =>
  Math.max(outline(y, z), -0.03 - outline(y, z), Math.abs(x - curve(y)) - 0.025)
const crest =
  (black: boolean): Ink =>
  (x, y, z) => {
    if (x < curve(y) - 0.004) return wood(x, y, z, 0)
    const worn = mottle(x, y, z, 12, 7)
    if (worn > 0.68) return tint(0x5b4a3a, 0.9, 1)
    if (Math.abs(((y + 0.6) % 0.13) - 0.065) < 0.008) return tint(0x231c1a, 1, 0)
    // 楔と、それに貫かれた輪。騎士団の印。
    const ring = Math.abs(Math.hypot(y, z - 0.08) - 0.115) < 0.021
    const wedge = Math.abs(y) < 0.018 + Math.max(0, z + 0.2) * 0.06 && z > -0.3 && z < 0.3
    if (ring || wedge) return bone(black ? 0.7 : 1.15)
    return black ? tint(0x25232a, 0.8 + worn * 0.5, 3) : tint(0x5e2826, 0.7 + worn * 0.55, 1)
  }
export const pavise = (black = false) =>
  once(`foe/arms/pavise${black}`, () => {
    const layers: Layer[] = [
      { field: plank, ink: crest(black) },
      { field: rim, ink: rust(6) },
      { field: ball(0.055, 0, 0.08, 0.045, 0.055, 0.055), ink: rust(8) },
      { field: limb(-0.005, -0.09, 0, -0.005, 0.09, 0, 0.0175), ink: dull(0x2b211c) },
    ]
    return sculpt(grain, [-0.05, -0.29, -0.62], [0.12, 0.29, 0.45], layers)
  })
// 坑夫の足枷から外れて残った鎖。短い節を並べて、手首から垂らす。
export const chainLinks = () =>
  once('foe/arms/chain', () =>
    sculpt(
      1 / 56,
      [-0.06, -0.06, -0.62],
      [0.06, 0.06, 0.04],
      [0, 1, 2, 3, 4, 5].map((i) => ({
        field: (x: number, y: number, z: number) => {
          const a = i % 2 ? x : y,
            b = i % 2 ? y : x
          const q = Math.max(0, Math.abs(z + 0.05 + i * 0.095) - 0.03)
          return Math.hypot(Math.hypot(a, q) - 0.033, b) - 0.0165
        },
        ink: rust(i),
      })),
    ),
  )
