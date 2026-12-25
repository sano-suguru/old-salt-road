import { once } from '../core/carvings.ts'
import {
  ball,
  join,
  limb,
  mottle,
  sculpt,
  slab,
  type Field,
  type Ink,
  type Layer,
} from '../core/sculpt.ts'
import type { Volume } from '../core/volume.ts'
import { molten, ramps, shade } from './giant-ink.ts'
import { crag } from './giant-rock.ts'
import { block, course } from './giant-wall.ts'

// 歩く鐘楼の手足。控え壁の石積みを、神の筋がつないで動かす。骨は原点から -z へ伸びる。
export const span = { upper: 2.4, fore: 2.35, thigh: 1.95, shin: 1.8 }
const grain = 1 / 22
// 四面に積んだ石の柱。wide は高さごとの半幅。
const pier =
  (long: number, wide: (z: number) => number, seed: number): Field =>
  (x, y, z) => {
    const w = wide(-z)
    const a = Math.abs(x) - w,
      b = Math.abs(y) - w * 0.92
    if (Math.max(a, b) > 0.15 || z > 0.4 || z < -long - 0.4) return Math.max(a, b, z, -z - long)
    // 面ごとに横の座標を選び、角で石がつながって見えるようにする。
    const cut = course(
      (a > b ? y : x) + 5,
      -z + 0.01,
      0.4,
      0.62,
      seed + (a > b ? (x > 0 ? 1 : 2) : y > 0 ? 3 : 4),
    )
    const chip = Math.max(0, a + b + 0.13) * 0.9
    return Math.max(Math.max(a, b) + cut + chip, z, -z - long)
  }
const stone =
  (seed: number, moss: number): Ink =>
  (x, y, z) => {
    if (block.joint) return shade(ramps.stone, 0.1)
    if (moss && mottle(x, y, z, 1.6, seed) > 1 - moss)
      return shade(ramps.moss, 0.35 + block.id * 0.45)
    return shade(
      ramps.stone,
      0.42 + block.id * 0.26 + (mottle(x, y, z, 1.2, seed + 2) - 0.5) * 0.3,
      1,
    )
  }
const cap = (z: number, w: number, high: number): Layer => ({
  // 控え壁の段に載る、傾いた笠石。
  field: (x, y, q) => {
    block.id = 0.5
    block.joint = false
    const t = (z - q) / high
    return (
      Math.max(Math.abs(x) - w - 0.07 * t, Math.abs(y) - w - 0.07 * t, q - z, z - high - q) * 0.9
    )
  },
  ink: (x, y, q) => shade(ramps.dressed, 0.52 + mottle(x, y, q, 3, 5) * 0.3),
})
// 石の間からのぞく、束になった筋。
const cords = (z: number, r: number, high: number): Layer => ({
  field: (x, y, q) => {
    const a = Math.atan2(y, x)
    return Math.max(Math.hypot(x, y) - r - 0.05 * Math.sin(a * 6 + q * 2.4), Math.abs(q - z) - high)
  },
  ink: (x, y, q) => {
    const v = Math.sin(Math.atan2(y, x) * 6 + q * 2.4)
    return v < -0.72 ? molten(0.6) : shade(ramps.sinew, 0.45 + v * 0.35, 5)
  },
})
const edge = 0.85
const upper = (): Volume =>
  sculpt(
    grain,
    [-edge, -edge, -span.upper - 0.55],
    [edge, edge, 0.5],
    [
      cords(-span.upper - 0.1, 0.33, 0.42),
      { field: pier(span.upper - 0.18, (z) => (z < 1.3 ? 0.46 : 0.55), 3), ink: stone(3, 0.3) },
      cap(0.42, 0.42, 0.42),
      cap(-1.24, 0.5, 0.2),
    ],
  )
const fore = (): Volume =>
  sculpt(
    grain,
    [-edge, -edge, -span.fore - 0.3],
    [edge, edge, 0.55],
    [
      cords(0.12, 0.33, 0.4),
      cords(-span.fore, 0.4, 0.26),
      {
        field: pier(span.fore - 0.1, (z) => (z < 0.9 ? 0.52 : z < 1.7 ? 0.6 : 0.68), 7),
        ink: stone(9, 0.35),
      },
      cap(-0.84, 0.55, 0.18),
      cap(-1.64, 0.62, 0.18),
    ],
  )
const rough = (field: Field, seed: number, size: number): Layer => {
  const { rock, plate } = crag(field, size, seed, 0.09, 0.03)
  return {
    field: rock,
    ink: (x, y, z) =>
      plate.edge < 0.03
        ? shade(ramps.stone, 0.12)
        : shade(ramps.stone, 0.36 + plate.id * 0.36 + (mottle(x, y, z, 1.5, seed) - 0.5) * 0.2),
  }
}
// 土の下にあった基礎の石。形が揃わず、泥と根が付く。
const thigh = (): Volume =>
  sculpt(
    grain,
    [-0.95, -0.95, -span.thigh - 0.3],
    [0.95, 0.95, 0.6],
    [
      cords(-span.thigh, 0.42, 0.28),
      rough(
        join(
          0.1,
          limb(0, 0, 0, 0, 0, -span.thigh + 0.25, 0.66, 0.5),
          ball(0, 0, 0, 0.72, 0.72, 0.5),
        ),
        13,
        0.62,
      ),
    ],
  )
const shin = (): Volume =>
  sculpt(
    grain,
    [-0.85, -0.85, -span.shin - 0.25],
    [0.85, 0.85, 0.45],
    [
      cords(0.1, 0.42, 0.26),
      rough(
        join(
          0.1,
          limb(0, 0, -0.2, 0, 0, -span.shin, 0.5, 0.6),
          ball(0.16, 0, -0.1, 0.48, 0.48, 0.36),
        ),
        17,
        0.55,
      ),
    ],
  )
const foot = (): Volume =>
  sculpt(
    grain,
    [-0.85, -0.85, -0.4],
    [1.35, 0.85, 0.4],
    [
      rough(
        join(
          0.06,
          slab(0, 0, -0.06, 0.62, 0.6, 0.32, 0.1),
          ...[-0.42, 0, 0.42].map((y) => slab(0.78, y * 1.15, -0.14, 0.36, 0.19, 0.22, 0.08)),
        ),
        19,
        0.6,
      ),
    ],
  )
const palm = (): Volume =>
  sculpt(
    grain,
    [-0.7, -0.8, -0.75],
    [0.7, 0.8, 0.2],
    [cords(0, 0.42, 0.18), rough(slab(0, 0, -0.36, 0.42, 0.62, 0.34, 0.1), 23, 0.5)],
  )
// 指の節。石一つずつを筋がつなぐ。
const finger = (): Volume =>
  sculpt(
    grain,
    [-0.24, -0.24, -0.82],
    [0.24, 0.24, 0.14],
    [
      {
        field: limb(0, 0, 0, 0, 0, -0.6, 0.1),
        ink: (_x, _y, z) => (Math.abs(z + 0.02) < 0.04 ? molten(0.8) : shade(ramps.sinew, 0.5, 4)),
      },
      {
        field: slab(0, 0, -0.38, 0.17, 0.17, 0.32, 0.06),
        ink: (x, y, z) => shade(ramps.dressed, 0.42 + mottle(x, y, z, 3, 27) * 0.4),
      },
    ],
  )
// 持ち上げた基礎から垂れる根と筋。
const root = (): Volume =>
  sculpt(
    1 / 18,
    [-0.7, -0.7, -1.7],
    [0.7, 0.7, 0.3],
    [0, 1, 2, 3, 4].map((i): Layer => {
      const a = i * 1.9,
        long = 0.8 + 0.7 * Math.abs(Math.sin(i * 2.3))
      return {
        field: join(
          0.05,
          limb(
            Math.cos(a) * 0.4,
            Math.sin(a) * 0.4,
            0.2,
            Math.cos(a) * 0.3 + 0.1,
            Math.sin(a) * 0.36,
            -long * 0.5,
            0.14,
            0.08,
          ),
          limb(
            Math.cos(a) * 0.3 + 0.1,
            Math.sin(a) * 0.36,
            -long * 0.5,
            Math.cos(a) * 0.36,
            Math.sin(a) * 0.3,
            -long,
            0.08,
            0.03,
          ),
        ),
        ink: (x, y, z) =>
          i % 3 === 0 && z < -long * 0.75
            ? molten(0.8)
            : shade(i % 2 ? ramps.sinew : ramps.wood, 0.35 + mottle(x, y, z, 5, i) * 0.4, 3),
      }
    }),
  )
const forms = { upper, fore, thigh, shin, foot, palm, finger, root }
export const pillar = (name: keyof typeof forms) => once(`foe/belfry/${name}`, forms[name])
