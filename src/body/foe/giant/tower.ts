import { crest } from '../../../art/crest.ts'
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
import { molten, pit, ramps, shade } from './ink.ts'
import {
  block,
  course,
  stoneInk,
  box,
  crack,
  dressedInk,
  grain,
  half,
  hollow,
  outline,
  roll,
  tall,
  void0,
  wall,
  type Hole,
} from './wall.ts'

const rose: Field = (x, y) => Math.hypot(x, y - 3.36) - 0.62
const roseRing: Field = (x, y, z) => {
  const r = Math.hypot(x, y - 3.36)
  const a = (Math.atan2(y - 3.36, x) / Math.PI) * 6
  block.id = roll(Math.floor(a), 2, 3)
  block.joint = false
  return Math.max(
    Math.abs(r - 0.73) - 0.13,
    z - 0.1 + (a - Math.floor(a) < 0.14 ? 0.04 : 0),
    -z - 0.2,
  )
}
const tracery: Field = (x, y, z) => {
  const r = Math.hypot(x, y - 3.36),
    a = Math.atan2(y - 3.36, x)
  // 花形の桟。左上だけ割れ落ちている。
  if (a > 1.7 && a < 2.9 && r > 0.2) return 1
  const s = Math.abs((((a / Math.PI) * 4 + 8.5) % 1) - 0.5) * r * 0.78
  return Math.max(
    Math.min(s - 0.042, Math.abs(r - 0.25) - 0.05),
    r - 0.64,
    Math.abs(z + 0.1) - 0.06,
  )
}
// 歩く鐘楼の建物。壁と屋根は一面ずつ寝かせて彫り、四方へ立てて使い回す。
// 壁の座標は x が横、y が高さ、z が外向き。z=0 が壁の表。
// 正面。閂の折れた扉と、割れた丸窓がある。
const front = (): Volume => {
  const door = hollow(0, 0.72, 1.25, 0.1)
  const holes: Hole[] = [
    {
      cut: door,
      frame: outline(0, 0.72, 1.25, 0.1, 0.27),
      back: [
        void0(door, 0.3),
        {
          field: (x, y, z) =>
            Math.max(
              door(x, y, z) + 0.02,
              Math.abs(z + 0.2) - 0.05,
              Math.abs(x) < 0.09 + 0.05 * Math.sin(y * 5) ? 1 : -1,
            ),
          ink: (x, y) => {
            const n = Math.floor((x + 5) / 0.19)
            if (Math.abs(y - 0.55) < 0.06 || Math.abs(y - 1.5) < 0.06)
              return shade(ramps.iron, 0.5, 5)
            return (x + 5) / 0.19 - n < 0.2
              ? shade(ramps.wood, 0.12)
              : shade(ramps.wood, 0.42 + roll(n, 1, 3) * 0.35)
          },
        },
        {
          field: (x, y, z) => Math.max(door(x, y, z), z + 0.22, -z - 0.3, y - 1.7),
          ink: (_x, y) => molten(0.35 + y * 0.45),
        },
      ],
    },
    {
      cut: rose,
      frame: roseRing,
      back: [
        { field: tracery, ink: dressedInk },
        {
          field: (x, y, z) => Math.max(rose(x, y, z), z + 0.2, -z - 0.32),
          ink: (x, y) => {
            const r = Math.hypot(x, y - 3.36)
            return r < 0.27 ? molten(r * 2.4) : r < 0.42 ? molten(0.9) : pit
          },
        },
      ],
    },
  ]
  return sculpt(
    grain,
    ...box(tall.shaft + 0.02),
    wall(11, holes, [crack(1.05, 1.0, 4.62, 0.13, 5)], 0.5),
  )
}
// 側面と背面。細い窓、塗り直した壁、大きな裂け目を持つ。
const side = (): Volume => {
  const slit = hollow(-0.7, 0.19, 0.85, 2.55)
  const low = hollow(0.75, 0.17, 0.7, 1.35)
  const patch: Layer = {
    // 古い漆喰が塊で残る。
    field: (x, y, z) => {
      const e =
        Math.hypot((x + 0.75) * 0.8, y - 1.55) - 0.72 + (mottle(x, y, 0, 2.4, 14) - 0.5) * 0.9
      return Math.max(e, z - 0.035, -z - 0.1)
    },
    ink: (x, y, z) => shade(ramps.dressed, 0.6 + (mottle(x, y, z, 2, 15) - 0.5) * 0.3),
  }
  const layers = wall(
    23,
    [
      { cut: slit, frame: outline(-0.7, 0.19, 0.85, 2.55, 0.17), back: [void0(slit)] },
      { cut: low, frame: outline(0.75, 0.17, 0.7, 1.35, 0.15), back: [void0(low)] },
    ],
    [crack(0.75, 2.2, 4.65, 0.15, 9)],
    0.75,
  )
  return sculpt(grain, ...box(tall.shaft + 0.02), [...layers, patch])
}
const slats: Field = (x, y, z) => {
  // 鎧戸は所々だけ残って傾く。
  const u = x < 0 ? x + 0.92 : x - 0.92
  const row = Math.floor(y / 0.3)
  if (roll(row, x < 0 ? 1 : 2, 6) < 0.52) return 1
  return Math.max(
    Math.abs(y - (row + 0.5) * 0.3 - z * 0.7 + u * 0.12) - 0.04,
    Math.abs(u) - 0.56,
    Math.abs(z + 0.15) - 0.12,
    y - 1.5,
    0.35 - y,
  )
}
// 鐘の階。二つ並ぶ窓は開いたままで、鐘が見える。
const stage = (): Volume => {
  const holes = [-0.92, 0.92].map((u) => ({
    cut: hollow(u, 0.56, 0.78, 0.28),
    frame: outline(u, 0.56, 0.78, 0.28, 0.2),
  }))
  return sculpt(
    grain,
    [-half - 0.24, -0.02, -0.4],
    [half + 0.24, tall.stage + 0.02, 0.3],
    [
      { field: slats, ink: (x, y, z) => shade(ramps.wood, 0.4 + mottle(x, y, z, 5, 4) * 0.4) },
      {
        field: (x, y, z) => {
          let d = Math.max(
            z + 0.04 + course(x + 5, y, 0.39, 0.8, 41),
            Math.abs(x) - half + 0.03,
            -z - 0.36,
            -y,
            y - tall.stage,
          )
          for (const h of holes) d = Math.max(d, -h.cut(x, y, z))
          return d
        },
        ink: stoneInk(43, 0),
      },
      ...holes.map((h) => ({ field: h.frame, ink: dressedInk })),
      {
        // 軒の持ち送り。
        field: (x, y, z) => {
          const k = (x + 10) / 0.42,
            f = Math.abs(k - Math.floor(k) - 0.5)
          block.id = roll(Math.floor(k), 1, 2)
          block.joint = false
          const eave = Math.max(Math.abs(y - tall.stage + 0.1) - 0.1, z - 0.22)
          const corbel = Math.max(
            f - 0.26,
            y - tall.stage + 0.18,
            tall.stage - 0.46 - y,
            z - 0.18 + (tall.stage - 0.18 - y) * 0.6,
          )
          return Math.max(Math.min(eave, corbel), -z - 0.3, Math.abs(x) - half - 0.2)
        },
        ink: dressedInk,
      },
    ],
  )
}
const slope = Math.hypot(half + 0.35, tall.roof)
export const rake = Math.atan2(tall.roof, half + 0.35)
const fallen: Field = (x, y) =>
  Math.min(
    Math.hypot((x - 0.75) * 0.9, y - 1.0) - 0.52,
    Math.hypot(x + 0.55, (y - 2.35) * 0.8) - 0.3,
  ) +
  (mottle(x, y, 0, 3, 17) - 0.5) * 0.5
// 屋根の一面。y は軒から棟への長さ。瓦は塊で落ち、下の板がのぞく。
const roof = (): Volume => {
  const wide = (y: number) => (half + 0.38) * (1 - y / slope)
  return sculpt(
    grain,
    [-half - 0.42, -0.06, -0.16],
    [half + 0.42, slope + 0.08, 0.2],
    [
      {
        field: (x, y, z) => Math.max(Math.abs(x) - wide(y), Math.abs(z + 0.07) - 0.05, -y),
        ink: (x, y) => {
          const n = (x + 7) / 0.24,
            f = n - Math.floor(n)
          return f < 0.22
            ? pit
            : shade(ramps.wood, 0.3 + roll(Math.floor(n), Math.floor(y), 4) * 0.3)
        },
      },
      {
        field: (x, y, z) => {
          const row = Math.floor(y / 0.2),
            up = y / 0.2 - row
          const k = x / 0.25 + (row % 2) * 0.5,
            f = k - Math.floor(k)
          block.id = roll(Math.floor(k), row, 13)
          const slip = block.id > 0.9 ? 0.03 : 0
          block.joint = up < 0.16 || f < 0.12
          const top = 0.09 - up * 0.05 + slip - (f < 0.12 ? 0.03 : 0)
          return Math.max(
            Math.abs(x) - wide(y) + 0.02,
            z - top,
            -z - 0.02,
            -y - 0.03,
            0.02 - fallen(x, y, z),
          )
        },
        ink: (x, y) => {
          if (block.joint) return shade(ramps.slate, 0.12)
          const wash = mottle(x, y, 0, 1.1, 19)
          if (wash > 0.62 && y < 2.2) return shade(ramps.moss, 0.3 + block.id * 0.5)
          return shade(ramps.slate, 0.34 + block.id * 0.3 + (wash - 0.5) * 0.4, 2)
        },
      },
      {
        // 隅棟の瓦。
        field: (x, y, z) => {
          const n = y / 0.34,
            f = n - Math.floor(n)
          block.id = roll(Math.floor(n), 2, 2)
          block.joint = f < 0.16
          return Math.max(
            Math.abs(Math.abs(x) - wide(y) + 0.07) - 0.1,
            z - 0.16 + f * 0.05,
            -z - 0.1,
            -y - 0.04,
          )
        },
        ink: () => shade(ramps.slate, block.joint ? 0.15 : 0.62 + block.id * 0.22, 3),
      },
    ],
  )
}
// 棟の先。曲がった国の印。
const finial = (): Volume =>
  sculpt(
    1 / 28,
    [-0.5, -0.3, -0.36],
    [0.5, 0.3, 1.5],
    [
      { field: ball(0, 0, 0, 0.25, 0.25, 0.18), ink: shade(ramps.dressed, 0.6) },
      {
        field: join(
          0.02,
          limb(0, 0, 0, 0, 0, 0.5, 0.05, 0.035),
          within(
            (x, _y, z) => crest(x - (z - 0.9) * 0.08, z - 0.95, 0.27, 0.15),
            (_x, y) => Math.abs(y) - 0.05,
          ),
          ball(0.02, 0, 0.3, 0.1),
        ),
        ink: (x, y, z) => shade(ramps.rust, 0.45 + mottle(x, y, z, 6, 2) * 0.4, 5),
      },
    ],
  )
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
          if (Math.abs(z + 0.98) < 0.035 || Math.abs(z + 0.42) < 0.03)
            return shade(ramps.bronze, 0.3, 6)
          return shade(ramps.bronze, v > 0.62 ? 0.34 : 0.62 + v * 0.4, 6)
        },
      },
      {
        field: join(
          0.03,
          limb(-0.14, 0, -0.14, -0.1, 0, 0.06, 0.06),
          limb(0.14, 0, -0.14, 0.1, 0, 0.06, 0.06),
          limb(-0.1, 0, 0.06, 0.1, 0, 0.06, 0.06),
        ),
        ink: shade(ramps.bronze, 0.5, 6),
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
// 鐘を吊る梁と、鐘の階の床。床は血の光で満ち、鐘を下から照らす。glow は 0〜2。
const loft = (glow: number) => (): Volume =>
  sculpt(
    1 / 16,
    [-half + 0.2, -half + 0.2, -0.2],
    [half - 0.2, half - 0.2, 0.14],
    [
      {
        field: (x, y, z) =>
          Math.max(Math.abs(x) - half + 0.3, Math.abs(y) - half + 0.3, Math.abs(z) - 0.1),
        ink: (x, y) => {
          const r = Math.hypot(x, y) + (mottle(x, y, 0, 2, 6) - 0.5) * 1.1
          const on = [0, 0.75, 1.55][glow]!
          if (r < on) return molten(r / on - 0.1)
          return shade(ramps.wood, 0.24 + roll(Math.floor((x + 5) / 0.3), 0, 2) * 0.2)
        },
      },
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
const forms = { front, side, stage, roof, finial, bell, clapper, beam }
export const tower = (name: keyof typeof forms) => once(`foe/belfry/${name}`, forms[name])
export const floor = (glow: number) => once(`foe/belfry/loft${glow}`, loft(glow))
