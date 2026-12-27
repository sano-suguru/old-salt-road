import { once } from '../../core/carvings.ts'
import {
  ball,
  join,
  lathe,
  limb,
  mottle,
  sculpt,
  within,
  type Field,
  type Layer,
} from '../../core/sculpt.ts'
import type { Volume } from '../../core/volume.ts'
import { ramps, shade, type Ramp } from './ink.ts'
import {
  block,
  course,
  stoneInk,
  dressedInk,
  half,
  hollow,
  outline,
  roll,
  void0,
  wall,
  type Hole,
} from './wall.ts'

// 塔の壁の残り。肋骨に突き破られ、骨に引っかかったまま運ばれている。
// 壁の座標は x が横、y が高さ、z が外向き。z=0 が壁の表。
const unit = 1 / 21
// 割れ口。石の段に沿って、不揃いに欠ける。
const ragged =
  (edge: Field, seed: number): Field =>
  (x, y, z) => {
    const row = Math.floor(y / 0.44),
      stone = Math.floor((x + 9) / 0.6 + (row % 2) * 0.5)
    return edge(x, y, z) + (roll(stone, row, seed) - 0.5) * 0.75
  }
const kept = (layers: readonly Layer[], edge: Field): Layer[] =>
  layers.map((l) => ({ ...l, field: within(l.field, edge) }))
const top = ragged(
  (x, y) => Math.max((y - 2.9 + x * 0.75) * 0.8, x - 1.5 - y * 0.12, -x - 1.95, (0.45 - y) * 0.8),
  5,
)
// 正面。閂の折れた扉が残る。右の上は斜めに崩れている。
const front = (): Volume => {
  const door = hollow(-0.1, 0.72, 1.25, 0.1)
  const holes: Hole[] = [
    {
      cut: door,
      frame: outline(-0.1, 0.72, 1.25, 0.1, 0.27),
      back: [
        void0(door, 0.3),
        {
          field: (x, y, z) =>
            Math.max(
              door(x, y, z) + 0.02,
              Math.abs(z + 0.2) - 0.05,
              Math.abs(x + 0.1) < 0.09 + 0.05 * Math.sin(y * 5) ? 1 : -1,
            ),
          ink: (x, y) => {
            const n = Math.floor((x + 5) / 0.19)
            if (Math.abs(y - 0.55) < 0.06 || Math.abs(y - 1.5) < 0.06)
              return shade(ramps.iron, 0.5, 5)
            return shade(ramps.wood, 0.16 + roll(n, 1, 3) * 0.25)
          },
        },
      ],
    },
  ]
  return sculpt(
    unit,
    [-half - 0.24, -0.02, -0.4],
    [half + 0.24, 4.3, 0.3],
    kept(wall(11, holes, 0.6), top),
  )
}
const around = ragged((x, y) => Math.hypot(x * 0.95, y - 1.25) - 1.15, 9)
// 骨に刺さった壁の塊。窓の半分が残る。
const chunk = (): Volume => {
  const slit = hollow(0.35, 0.24, 0.8, 0.5)
  return sculpt(
    unit,
    [-1.65, -0.3, -0.42],
    [1.65, 2.8, 0.3],
    kept(
      [
        void0(slit),
        {
          field: (x, y, z) =>
            Math.max(z + course(x + 9, y + 0.02, 0.44, 0.86, 23), -z - 0.38, -slit(x, y, z)),
          ink: stoneInk(23, 0.4),
        },
        { field: outline(0.35, 0.24, 0.8, 0.5, 0.17), ink: dressedInk },
      ],
      around,
    ),
  )
}
const tiled: Field = (x, y) =>
  Math.max(Math.abs(x) - 1.15, Math.abs(y - 1.3) - 1.2) + (mottle(x, y, 0, 2.2, 17) - 0.5) * 1.1
// 屋根の残り。垂木に瓦が塊で付いたまま、棟から垂れる。
const roof = (): Volume => {
  return sculpt(
    unit,
    [-1.6, -0.4, -0.18],
    [1.6, 3, 0.2],
    [
      {
        field: (x, y, z) =>
          Math.max(
            Math.abs((((x + 9) / 0.62) % 1) - 0.5) * 0.62 - 0.08,
            Math.abs(z + 0.08) - 0.07,
            Math.abs(x) - 1.3,
            Math.abs(y - 1.3) - 1.25 - 0.3 * roll(Math.floor((x + 9) / 0.62), 1, 4),
          ),
        ink: (x, y, z) => shade(ramps.wood, 0.4 + mottle(x, y * 0.4, z, 5, 4) * 0.4),
      },
      {
        field: (x, y, z) => {
          const row = Math.floor(y / 0.26),
            up = y / 0.26 - row,
            k = x / 0.34 + (row & 1) * 0.5,
            f = k - Math.floor(k)
          block.id = roll(Math.floor(k), row, 13)
          block.joint = up < 0.14 || f < 0.1
          return Math.max(tiled(x, y, z), z - 0.1 + up * 0.06 + (f < 0.1 ? 0.03 : 0), -z - 0.01)
        },
        ink: (x, y) =>
          block.joint
            ? shade(ramps.slate, 0.12)
            : shade(ramps.slate, 0.1 + block.id * 0.22 + mottle(x, y, 0, 1.1, 19) * 0.2, 2),
      },
    ],
  )
}
// 撫でられた所だけが光る青銅。緑青は大きなむらで残る。
const brass: Ramp = [0x0b090b, 0x2b2219, 0x64503a]
// 青銅の鐘。吊り手が原点で、舌は別に描く。
const bell = (): Volume => {
  const shell = lathe([
    [-1.3, 0.8, 0.8],
    [-1.16, 0.69, 0.69],
    [-0.75, 0.52, 0.52],
    [-0.34, 0.45, 0.45],
    [-0.16, 0.24, 0.24],
  ])
  const inner = lathe([
    [-1.4, 0.72, 0.72],
    [-1.1, 0.6, 0.6],
    [-0.7, 0.43, 0.43],
    [-0.4, 0.32, 0.32],
  ])
  const chip: Field = ball(0.72, 0.3, -1.3, 0.2)
  return sculpt(
    1 / 24,
    [-0.84, -0.84, -1.34],
    [0.84, 0.84, 0.14],
    [
      {
        field: (x, y, z) => Math.max(shell(x, y, z), -inner(x, y, z), -chip(x, y, z)),
        ink: (x, y, z) => {
          const v = mottle(x, y, z, 4, 3)
          if (Math.abs(z + 0.98) < 0.035 || Math.abs(z + 0.42) < 0.03) return shade(brass, 0.22, 6)
          return v > 0.7 ? shade(ramps.bronze, 0.3, 3) : shade(brass, 0.45 + v * 0.3, 6)
        },
      },
      {
        field: join(
          0.03,
          limb(-0.14, 0, -0.14, -0.1, 0, 0.06, 0.06),
          limb(0.14, 0, -0.14, 0.1, 0, 0.06, 0.06),
          limb(-0.1, 0, 0.06, 0.1, 0, 0.06, 0.06),
        ),
        ink: shade(brass, 0.4, 6),
      },
    ],
  )
}
const clapper = (): Volume =>
  sculpt(
    1 / 24,
    [-0.16, -0.16, -1.42],
    [0.16, 0.16, 0.05],
    [
      { field: limb(0, 0, 0, 0, 0, -1.2, 0.05), ink: shade(ramps.iron, 0.5, 5) },
      { field: ball(0, 0, -1.25, 0.14, 0.14, 0.16), ink: shade(ramps.iron, 0.8, 6) },
    ],
  )
const beam = (): Volume =>
  sculpt(
    1 / 20,
    [-0.16, -1.85, -0.16],
    [0.16, 1.85, 0.16],
    [
      {
        field: within(
          limb(0, -1.8, 0, 0, 1.8, 0, 0.15),
          (x, _y, z) => Math.max(Math.abs(x), Math.abs(z)) - 0.13,
        ),
        ink: (x, y, z) => shade(ramps.wood, 0.45 + mottle(x * 2, y * 0.5, z, 6, 2) * 0.4),
      },
    ],
  )
const forms = { front, chunk, roof, bell, clapper, beam }
export const tower = (name: keyof typeof forms) => once(`foe/knell/${name}`, forms[name])
