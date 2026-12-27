import { crest } from '../../../art/crest.ts'
import { once } from '../../core/carvings.ts'
import {
  ball,
  carved,
  join,
  limb,
  mottle,
  sculpt,
  slab,
  turned,
  within,
  type Field,
  type Ink,
  type Layer,
} from '../../core/sculpt.ts'
import type { Vec } from '../../core/rig.ts'
import type { Volume } from '../../core/volume.ts'
import { person, type Lay } from './crowd.ts'
import { molten, pit, plain, ramps, shade } from './ink.ts'

// 沼の会衆の部品。溺れた村人の体を貼り合わせた胴と腕、背に載った礼拝堂の屋根。
const grain = 1 / 26
const murk: Ink = (x, y, z) => shade(ramps.hair, 0.2 + mottle(x, y, z, 5, 2) * 0.35, 3)
const pile = (list: readonly Lay[]): Layer[] => list.flatMap(person)
const angled = (a: number, r: number, z: number, look: number, spin: number, size = 1.5): Lay => {
  const o: Vec = [Math.cos(a), Math.sin(a), 0.15]
  // 頭の向きを体ごとに変え、同じ姿勢を並べない。
  const t: Vec = [-Math.sin(a) * Math.sin(spin), Math.cos(a) * Math.sin(spin), Math.cos(spin)]
  return {
    p: [Math.cos(a) * r, Math.sin(a) * r, z],
    out: o,
    way: t,
    look,
    size,
    hair: look % 4 !== 2,
  }
}
// 引きずる腰の山。前は低く、後ろへ人の裾が長く伸びる。
const mound = (): Volume => {
  const f = join(0.3, ball(0.05, 0, 0.45, 1.0, 1.05, 0.85), ball(-0.8, 0.1, 0.25, 0.85, 0.8, 0.5))
  const list: Lay[] = [
    angled(0.15, 0.82, 0.55, 1, 0.5),
    angled(1.1, 0.84, 0.5, 3, 2.3),
    angled(2.0, 0.9, 0.62, 4, 1.2),
    angled(-1.0, 0.84, 0.55, 5, -0.8),
    angled(-2.0, 0.92, 0.5, 7, 2.0),
    { p: [-1.15, 0.35, 0.5], out: [-0.3, 0.3, 1], way: [-1, 0.4, 0], look: 6, size: 1.45 },
    { p: [-1.2, -0.3, 0.45], out: [-0.3, -0.3, 1], way: [-1, -0.2, 0], look: 9, size: 1.45 },
    { p: [-0.6, 0.0, 0.85], out: [-0.2, 0, 1], way: [0.3, 1, 0], look: 10, size: 1.5 },
    angled(0.65, 0.95, 0.2, 8, 1.7, 1.35),
    angled(-0.45, 0.95, 0.2, 13, -1.6, 1.35),
  ]
  return sculpt(
    grain,
    [-2.05, -1.45, -0.1],
    [1.35, 1.45, 1.5],
    [{ field: f, ink: murk }, ...pile(list)],
  )
}
const inside: Ink = (x, y, z) => {
  // 裂け目の断面。骨の柵の奥に光がある。
  const rib = Math.abs(((z * 4.2 + x * 0.6) % 1) - 0.5)
  if (rib > 0.36) return shade(ramps.ivory, 0.55)
  const d = Math.hypot(x - 0.05, (z - 0.95) * 0.8)
  return d < 0.42 ? molten(d / 0.42) : d < 0.6 ? molten(1.1) : pit
}
// 胴の左右の半分。split では真ん中から裂け、内側の光が見える。
const half = (side: number) => (): Volume => {
  const whole = join(
    0.25,
    ball(0.05, 0, 0.65, 0.72, 0.85, 0.85),
    ball(-0.1, 0, 1.25, 0.72, 1.05, 0.62),
    ball(0.1, side * 0.85, 1.35, 0.42, 0.42, 0.42),
  )
  const torn: Field = (x, y, z) =>
    0.03 - y * side + 0.07 * Math.sin(z * 9 + x * 5) + 0.03 * Math.sin(z * 23)
  const base = side < 0 ? 20 : 31
  const turn = (a: number) => a * side
  const list: Lay[] = [
    angled(turn(0.55), 0.58, 0.45, base, 0.4 * side),
    angled(turn(1.3), 0.78, 0.7, base + 1, 2.6 * side),
    angled(turn(2.3), 0.72, 0.85, base + 2, 0.5 * side),
    {
      p: [0.42, side * 0.45, 1.18],
      out: [1, side * 0.4, 0.5],
      way: [0.2, side * 0.9, 0.5],
      look: base + 3,
      size: 1.5,
    },
    {
      p: [-0.25, side * 0.55, 1.68],
      out: [-0.1, side * 0.3, 1],
      way: [0.8, side * 0.7, 0],
      look: base + 4,
      size: 1.5,
    },
    {
      p: [0.1, side * 1.12, 1.4],
      out: [0.2, side, 0.4],
      way: [-0.6, 0.2, 0.8],
      look: base + 5,
      size: 1.4,
    },
  ]
  const cut = (l: Layer): Layer => ({ ...l, field: within(l.field, torn) })
  return sculpt(
    grain,
    [-1.15, side < 0 ? -1.75 : -0.2, -0.35],
    [1.2, side < 0 ? 0.2 : 1.75, 2.3],
    [
      {
        field: within(whole, torn),
        ink: (x, y, z, d) =>
          y * side < 0.17 + 0.07 * Math.sin(z * 9 + x * 5) && d > 0.09
            ? inside(x, y, z, d)
            : murk(x, y, z, d),
      },
      ...pile(list).map(cut),
    ],
  )
}
// 縒り合わせた体でできた腕。原点は付け根、骨は -z へ伸びる。
const twist =
  (long: number, r0: number, r1: number, seed: number, end: Layer[] = []) =>
  (): Volume => {
    const core = limb(0, 0, 0, 0, 0, -long, r0 * 0.8, r1 * 0.8)
    const list: Lay[] = [0, 1, 2, 3].map((i) => {
      const a = i * 2.3 + seed,
        z = -long * (0.12 + i * 0.25)
      const r = r0 + (r1 - r0) * (0.12 + i * 0.25)
      return {
        p: [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, z],
        out: [Math.cos(a), Math.sin(a), 0],
        way: [-Math.sin(a) * 0.45, Math.cos(a) * 0.45, i % 2 ? -1 : 1],
        look: seed * 5 + i * 3 + 1,
        size: 1.16,
        hair: i % 2 === 0,
      }
    })
    return sculpt(
      grain,
      [-0.72, -0.72, -long - 0.4],
      [0.72, 0.72, 0.45],
      [{ field: core, ink: murk }, ...pile(list), ...end],
    )
  }
export const arms = { upper: 1.45, fore: 1.6 }
const upper = twist(arms.upper, 0.42, 0.34, 2)
const fore = twist(arms.fore, 0.34, 0.3, 5, [
  {
    field: ball(0.04, 0, -arms.fore - 0.05, 0.34, 0.38, 0.27),
    ink: plain(ramps.drowned, 6, 0.6, 0.5, 4, 3),
  },
])
const slope: Field = (x, y, z) => {
  const sag = 0.1 * Math.cos(x * 1.6)
  return Math.max(
    Math.abs(z - 0.82 + sag + Math.abs(y) * 1.12) * 0.67 - 0.05,
    Math.abs(x) - 0.92,
    Math.abs(y) - 0.8,
  )
}
const gable: Field = (x, y, z) =>
  Math.max(Math.abs(x + 0.78) - 0.06, z - 0.7 + Math.abs(y) * 1.12, -z - 0.15)
const shingle: Ink = (x, y, z) => {
  const row = Math.floor((z + 2) / 0.115),
    f = (z + 2) / 0.115 - row
  if (f < 0.24) return shade(ramps.slate, 0.12)
  const cell = Math.floor(x / 0.17 + (row % 2) * 0.5)
  const v = mottle(cell * 1.7, row * 2.3, y > 0 ? 1 : 5, 1, 5)
  if (mottle(x, y, z, 2.4, 8) > 0.62) return shade(ramps.moss, 0.35 + v * 0.45)
  return shade(ramps.slate, 0.4 + v * 0.42, 2)
}
// 傾いた礼拝堂の屋根。破れた板の間から梁が見え、棟に曲がった国の印が残る。
const roof = (): Volume => {
  const gone = join(
    0.05,
    ball(0.62, 0.45, 0.35, 0.36, 0.4, 0.4),
    ball(-0.35, -0.5, 0.3, 0.3, 0.26, 0.4),
    ball(0.95, -0.2, 0.7, 0.24, 0.3, 0.3),
  )
  const rafters = [-0.75, -0.25, 0.25, 0.75].flatMap((x) => [
    limb(x, 0, 0.72, x, 0.76, -0.1, 0.05),
    limb(x, 0, 0.72, x, -0.76, -0.1, 0.05),
  ])
  return sculpt(
    grain,
    [-1.05, -0.95, -0.3],
    [1.05, 0.95, 1.75],
    [
      ...rafters.map((field) => ({ field, ink: plain(ramps.wood, 4, 0.5, 0.5, 8) })),
      {
        field: carved(gable, ball(-0.8, 0, 0.18, 0.2, 0.14, 0.2)),
        ink: (_x, y, z) => shade(ramps.wood, Math.sin(y * 34) > 0.75 ? 0.15 : 0.55 + z * 0.2),
      },
      { field: carved(slope, gone), ink: shingle },
      { field: limb(-0.95, 0, 0.8, 0.8, 0, 0.76, 0.06), ink: shade(ramps.slate, 0.7) },
      // 棟の印は、水の重みで曲がった。
      {
        field: join(
          0.01,
          limb(-0.72, 0, 0.8, -0.76, 0, 1.0, 0.036),
          within(
            (_x, y, z) => crest(y - (z - 1.3) * 0.12, z - 1.32, 0.2, 0.16),
            (x, _y, z) => Math.abs(x + 0.72 + (z - 0.8) * 0.12) - 0.045,
          ),
        ),
        ink: shade(ramps.rust, 0.62, 5),
      },
    ],
  )
}
// 垂れた水草と網。付け根が原点で -z へ垂れる。
const weed = (long: number, seed: number) => (): Volume =>
  sculpt(
    1 / 30,
    [-0.2, -0.26, -long - 0.06],
    [0.2, 0.26, 0.08],
    [
      {
        field: join(
          0.02,
          ...[-0.13, -0.03, 0.08, 0.16].map((y, i) =>
            limb(
              0,
              y * 0.5,
              0,
              0.06 * Math.sin(i * 2 + seed),
              y * 1.25,
              -long * (0.55 + 0.45 * ((i * 0.37 + seed * 0.3) % 1)),
              0.05,
              0.02,
            ),
          ),
        ),
        ink: (x, y, z) =>
          shade(
            seed % 2 ? ramps.moss : ramps.hair,
            0.36 + mottle(x, y * 3, z * 0.5, 9, seed) * 0.5,
            4,
          ),
      },
    ],
  )
const beam = (): Volume =>
  sculpt(
    grain,
    [-0.14, -0.14, -0.3],
    [0.14, 0.14, 1.65],
    [
      {
        field: turned(slab(0, 0, 0.65, 0.085, 0.085, 0.92, 0.03), [0, 0, 0], 0, 0, 0.3),
        ink: (x, y, z) =>
          z > 1.4 - mottle(x, y, 0, 18, 3) * 0.4 && Math.abs(x) + Math.abs(y) > 0.09
            ? 0
            : shade(
                z > 0.75 && z < 0.95 ? ramps.moss : ramps.wood,
                0.5 + mottle(x, y, z, 7, 9) * 0.3,
              ),
      },
    ],
  )
// 胸の裂け目の奥で光る血。村人の肋骨が格子のように覆う。
const hearth = (): Volume => {
  const f = join(0.12, ball(0, 0, 0, 0.36, 0.3, 0.62), ball(0.05, 0.08, -0.5, 0.26, 0.24, 0.4))
  const bars = [-0.62, -0.36, -0.1, 0.16, 0.4].flatMap((z, i) => [
    limb(
      0.3 - Math.abs(z) * 0.2,
      -0.36,
      z,
      0.44 - Math.abs(z) * 0.28,
      -0.06,
      z - 0.1 - (i % 2) * 0.04,
      0.045,
      0.028,
    ),
    limb(
      0.3 - Math.abs(z) * 0.2,
      0.36,
      z + 0.05,
      0.42 - Math.abs(z) * 0.28,
      0.09,
      z - 0.04,
      0.045,
      0.028,
    ),
  ])
  return sculpt(
    grain,
    [-0.4, -0.42, -0.95],
    [0.56, 0.42, 0.7],
    [
      {
        field: f,
        ink: (x, y, z) => {
          const v = mottle(x, y, z, 5, 41)
          return v > 0.66 ? pit : molten(Math.hypot(y * 2.2, z * 1.1) + v * 0.5)
        },
      },
      ...bars.map((field) => ({ field, ink: shade(ramps.ivory, 0.62) })),
    ],
  )
}
const forms = {
  mound,
  hearth,
  halfL: half(-1),
  halfR: half(1),
  upper,
  fore,
  roof,
  weed: weed(1.25, 1),
  net: weed(0.95, 4),
  beam,
}
export const wreck = (name: keyof typeof forms) => once(`foe/congregation/${name}`, forms[name])
