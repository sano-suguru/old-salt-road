import { once } from '../../core/carvings.ts'
import {
  ball,
  join,
  limb,
  mottle,
  sculpt,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import { bone, dull, grain, hot, pit, rust, tint, warm } from '../../dead/rot.ts'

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
const broad = (x: number) => 0.05 - Math.max(0, x - 0.1) * 0.012 - Math.max(0, x - 1.12) * 0.23
const chips: Field = (x, y) =>
  Math.min(
    Math.hypot(x - 0.62, y - 0.055) - 0.026,
    Math.hypot(x - 0.93, y + 0.052) - 0.022,
    Math.hypot(x - 0.38, y + 0.058) - 0.02,
  )
const blade: Field = (x, y, z) =>
  Math.max(
    0.08 - x,
    x - 1.31,
    Math.abs(y) - broad(x),
    Math.abs(z) - 0.0185 + Math.abs(y) * 0.12,
    -chips(x, y, z),
  )
// 騎士団長ヴォルフラムの両手剣。鍔は下へ折れ曲がり、刃の溝に神の血が焼き付いている。
export const greatsword = () =>
  once('foe/arms/greatsword', () => {
    return sculpt(
      grain,
      [-0.4, -0.24, -0.06],
      [1.34, 0.24, 0.06],
      [
        {
          field: rod(-0.3, 0.1, 0.0215),
          ink: (x) => (Math.sin(x * 90) > 0.2 ? dull(0x241a1a, 1) : dull(0x3a2a26, 1)),
        },
        { field: ball(-0.33, 0, 0, 0.045, 0.045, 0.034), ink: tint(0x4a484c, 1, 7) },
        {
          field: join(
            0.01,
            limb(0.09, 0, 0, 0.12, 0.17, 0, 0.026, 0.02),
            limb(0.09, 0, 0, 0.12, -0.17, 0, 0.026, 0.02),
            limb(0.12, 0.17, 0, 0.18, 0.2, 0, 0.02),
            limb(0.12, -0.17, 0, 0.18, -0.2, 0, 0.02),
          ),
          ink: tint(0x48464c, 1, 7),
        },
        {
          field: blade,
          ink: (x, y, z, d) => {
            if (Math.abs(y + Math.sin(x * 14) * 0.006) < 0.0105 && x < 0.98)
              return x < 0.5 ? hot : warm
            if (Math.abs(y) > broad(x) - 0.0205) return tint(0xa8aab0, 1.15, 7)
            return mottle(x, y, z, 14, 3) > 0.66 ? rust(3)(x, y, z, d) : tint(0x3c3c44, 1.1, 7)
          },
        },
      ],
    )
  })
// 旗竿。人の丈を超える長さで、先に折れた槍の穂、その下に旗を吊る横木がある。
export const crossbar = 1.46
const shaftInk =
  (charred: boolean): Ink =>
  (x, y, z, d) =>
    charred && x > 0.9
      ? mottle(x, y, z, 20, 3) > 0.72
        ? warm
        : tint(0x17130f, 1, 0)
      : wood(x, y, z, d)
export const staff = (charred = false) =>
  once(`foe/arms/staff${charred}`, () => {
    return sculpt(
      grain,
      [-1.02, -0.5, -0.09],
      [1.94, 0.5, 0.09],
      [
        { field: rod(-0.98, 1.62, 0.03, 0.026), ink: shaftInk(charred) },
        { field: rod(-1.0, -0.84, 0.04, 0.03), ink: rust(4) },
        { field: limb(crossbar, -0.43, 0, crossbar, 0.45, 0, 0.0235), ink: shaftInk(charred) },
        { field: ball(crossbar, 0, 0, 0.05), ink: dull(0x2e2420) },
        { field: rod(1.56, 1.66, 0.036, 0.03), ink: rust(6) },
        {
          field: (x, y, z) =>
            Math.max(
              1.62 - x,
              x - 1.9 + Math.abs(y - 0.02) * 0.6,
              Math.abs(y) - 0.062 + Math.max(0, x - 1.74) * 0.3,
              Math.abs(z) - 0.017,
            ),
          ink: (x, y, z, d) => (Math.abs(y) > 0.036 ? tint(0x9a9a9c, 1, 7) : rust(7)(x, y, z, d)),
        },
        // 竿を握り続けて癒着した肉と、巻き付いた布。
        {
          field: join(
            0.02,
            ball(0.02, 0, 0, 0.13, 0.044, 0.044),
            ball(-0.14, 0.01, 0, 0.06, 0.038, 0.04),
          ),
          ink: (x, y, z) => (mottle(x, y, z, 20, 5) > 0.55 ? dull(0x5a1a1c, 3) : pit),
        },
      ],
    )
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
