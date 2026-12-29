import { once } from '../core/carvings.ts'
import type { Placed } from '../core/figure.ts'
import { palm } from '../core/figure.ts'
import { along, pointing, type Frame, type Vec } from '../core/rig.ts'
import { ball, join, limb, mottle, sculpt, slab, within } from '../core/sculpt.ts'
import type { Volume } from '../core/volume.ts'
import { bone, dull, grain, rust, tint } from './rot.ts'

// 死者が手放さない、生前の持ち物。握りが原点、先が +x。
const relic = (key: string, make: () => Volume) => () => once(`relic/${key}`, make)
const wood = (v = 1) => tint(0x54402c, v)
const steel = rust(3)
export const sickle = relic('sickle', () =>
  sculpt(
    grain,
    [-0.12, -0.1, -0.05],
    [0.42, 0.2, 0.05],
    [
      { field: limb(-0.09, 0, 0, 0.09, 0, 0, 0.02, 0.018), ink: wood(1.1) },
      {
        // 三日月の刃。
        field: (x, y, z) => {
          const r = Math.hypot(x - 0.21, y - 0.05)
          return Math.max(
            Math.abs(r - 0.125) - 0.022 + Math.max(0, y - 0.05) * 0.06,
            Math.abs(z) - 0.0125,
            -0.02 - y - x * 0.35,
          )
        },
        ink: steel,
      },
    ],
  ),
)
// 柄の途中で折れた槍。
export const halfspear = relic('halfspear', () =>
  sculpt(
    grain,
    [-0.5, -0.06, -0.06],
    [0.72, 0.06, 0.06],
    [
      { field: limb(-0.42, 0, 0, 0.5, 0, 0, 0.018), ink: wood(0.95) },
      { field: join(0, limb(-0.42, 0, 0, -0.48, 0.012, 0.01, 0.016)), ink: wood(1.6) },
      { field: ball(0.6, 0, 0, 0.1, 0.038, 0.014), ink: steel },
      { field: limb(0.44, 0, 0, 0.52, 0, 0, 0.026), ink: steel },
    ],
  ),
)
export const pickHead = relic('pick', () =>
  sculpt(
    grain,
    [-0.2, -0.28, -0.06],
    [0.62, 0.28, 0.06],
    [
      { field: limb(-0.16, 0, 0, 0.56, 0, 0, 0.021), ink: wood(0.9) },
      {
        // 片方の嘴は折れている。
        field: join(
          0.02,
          limb(0.54, 0, 0, 0.46, 0.25, 0, 0.03, 0.015),
          limb(0.54, 0, 0, 0.53, -0.11, 0, 0.03, 0.026),
        ),
        ink: steel,
      },
    ],
  ),
)
// 鎖の先に下がる香炉。手から真下へ垂らす。
export const censer = relic('censer', () =>
  sculpt(
    grain,
    [-0.04, -0.09, -0.09],
    [0.58, 0.09, 0.09],
    [
      {
        field: join(
          0,
          ...Array.from({ length: 8 }, (_, i) =>
            ball(i * 0.047, 0, 0, 0.026, i % 2 ? 0.018 : 0.0149, 0.0149),
          ),
        ),
        ink: tint(0x7a6a44, 1.1, 5),
      },
      {
        field: ball(0.45, 0, 0, 0.09, 0.078, 0.078),
        ink: (x, y, z) =>
          Math.abs(x - 0.45) < 0.013
            ? tint(0xa88a4c, 1.2, 6)
            : Math.floor(Math.atan2(z, y) * 1.6 + 9) % 2 && x < 0.44
              ? dull(0x1a1214)
              : tint(0x6a5630, 1, 5),
      },
      { field: ball(0.55, 0, 0, 0.03), ink: tint(0xa88a4c, 1, 6) },
    ],
  ),
)
// 枯れた花束。布で巻いた柄を握る。
export const posy = relic('posy', () => {
  const stems = [0, 1, 2, 3, 4].map((i) => {
    const a = i * 1.35
    return [0.17 + (i % 2) * 0.05, Math.cos(a) * 0.06, Math.sin(a) * 0.06] as const
  })
  return sculpt(
    grain,
    [-0.12, -0.13, -0.13],
    [0.3, 0.13, 0.13],
    [
      { field: limb(-0.09, 0, 0, 0.06, 0, 0, 0.022, 0.028), ink: dull(0x8a8070) },
      { field: join(0, ...stems.map((s) => limb(0.04, 0, 0, ...s, 0.0149))), ink: dull(0x3a4028) },
      ...stems.map((s, i) => ({
        field: ball(...s, 0.038 - (i % 2) * 0.008),
        ink: i % 3 === 0 ? dull(0x6e2430) : i % 3 === 1 ? dull(0x8d7f6a) : dull(0x4a2c38),
      })),
    ],
  )
})
export const ladle = relic('ladle', () =>
  sculpt(
    grain,
    [-0.1, -0.08, -0.1],
    [0.5, 0.08, 0.07],
    [
      { field: limb(-0.08, 0, 0, 0.36, 0, 0, 0.0155), ink: steel },
      {
        field: within(ball(0.41, 0, -0.03, 0.07, 0.06, 0.055), (_x, _y, z) => z + 0.03),
        ink: steel,
      },
    ],
  ),
)
export const spade = relic('spade', () =>
  sculpt(
    grain,
    [-0.55, -0.12, -0.05],
    [0.8, 0.12, 0.05],
    [
      { field: limb(-0.5, 0, 0, 0.5, 0, 0, 0.019), ink: wood() },
      { field: limb(-0.5, -0.06, 0, -0.5, 0.06, 0, 0.018), ink: wood(1.2) },
      { field: slab(0.62, 0, 0, 0.14, 0.085, 0.0125, 0.01), ink: steel },
    ],
  ),
)
// 腰に下がる革の財布と鍵。
export const purse = relic('purse', () =>
  sculpt(
    grain,
    [-0.07, -0.08, -0.2],
    [0.07, 0.08, 0.03],
    [
      { field: limb(0, 0, 0.01, 0, 0, -0.08, 0.0149), ink: dull(0x2c1d14) },
      {
        field: ball(0, 0, -0.125, 0.045, 0.055, 0.055),
        ink: (_x, _y, z) => tint(0x5a3a20, z > -0.1 ? 0.7 : 1.1, 2),
      },
    ],
  ),
)
// 腰の後ろに下がる、輪に通した大きな鍵。離れていても、鍵だと分かる大きさにする。
export const keys = relic('keys', () => {
  const brass = tint(0xb08a3c, 1.25, 1)
  return sculpt(
    grain,
    [-0.04, -0.12, -0.36],
    [0.04, 0.12, 0.03],
    [
      { field: (x, y, z) => Math.hypot(Math.hypot(y, z + 0.05) - 0.055, x) - 0.013, ink: brass },
      {
        // 握りの輪、軸、歯。
        field: join(
          0,
          (x, y, z) => Math.hypot(Math.hypot(y - 0.02, z + 0.14) - 0.034, x) - 0.013,
          limb(0, 0.02, -0.17, 0, 0.02, -0.33, 0.015),
          slab(0, 0.055, -0.3, 0.012, 0.035, 0.03),
        ),
        ink: brass,
      },
    ],
  )
})
// 体に刺さったままの矢。
export const dart = relic('dart', () =>
  sculpt(
    grain,
    [-0.02, -0.05, -0.05],
    [0.42, 0.05, 0.05],
    [
      { field: limb(0, 0, 0, 0.36, 0, 0, 0.0149), ink: wood(1.3) },
      { field: slab(0.33, 0, 0, 0.05, 0.032, 0.0075), ink: bone(1.2) },
      { field: slab(0.33, 0, 0, 0.05, 0.0075, 0.032), ink: bone(0.9) },
    ],
  ),
)
// 肩に掛けた魚網の束と、木の浮き。
export const net = relic('net', () => {
  const roll = join(
    0.03,
    limb(0.13, 0.13, 0.36, 0, 0.16, 0.42, 0.036, 0.045),
    limb(0, 0.16, 0.42, -0.14, 0.13, 0.36, 0.045, 0.036),
  )
  return sculpt(
    grain,
    [-0.24, 0.04, 0.12],
    [0.24, 0.26, 0.5],
    [
      ...[
        [0.17, 0.09, 0.25],
        [0.19, 0.17, 0.2],
        [-0.17, 0.19, 0.24],
      ].map(([x, y, z]) => ({ field: ball(x!, y!, z!, 0.034), ink: tint(0x8a6a3e, 1.15) })),
      { field: roll, ink: (x, y, z) => tint(0x7d7458, mottle(x, y, z, 26, 2) > 0.5 ? 1.1 : 0.55) },
    ],
  )
})
// 手に提げたまま引きずる物の行列。way は体の座標での向き。
export const dragged = (p: Placed, i: 0 | 1, way: Vec, up: Vec = [0, 1, 0]): Frame =>
  pointing(palm(p.hands[i]), along(p.root, way), along(p.root, up), p.size)
