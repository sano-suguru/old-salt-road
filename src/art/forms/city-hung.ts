import type { Form } from '../bake.ts'
import { chance } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { put, rod, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { offering } from './prayer.ts'
import { lashing, rags, sag } from './limb.ts'
import { curve, join } from './relics.ts'
import { sinew } from './sinew.ts'
import { boards, deck, pent, poles } from './timberwork.ts'
import { sacks } from './tools.ts'
import { crate, ribcage } from './town.ts'
import { sac, vessel } from './veins.ts'
import type { P } from './village-kit.ts'

// 白い柱から綱で吊った家。土地が尽きた後に、上へ増やした街区。
type House = {
  // 柱の中心から床までの深さと、綱を回す柱の太さ。
  drop: number
  round: number
  w: number
  d: number
  tall: number
  seed: number
  roof?: 'shingle' | 'hide' | 'plank'
}
// 原点は吊り元の柱の真下。床は z=under、柱の中心は z=under+drop。
export const under = 2
export function hungHouse(o: House): Part {
  const { drop, round, w, d, tall, seed, roof } = o,
    floor = under,
    top = under + drop,
    eave = floor + tall,
    ridge = eave + (roof ? 0.95 : 0),
    ring: P = [0, 0, Math.min(top - round - 0.5, ridge + 1.3)],
    corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const,
    wood = { rag: 0.18, wide: 0.24 },
    forms: Form[] = [
      deck({
        x0: -w,
        x1: w,
        y0: -d - 0.35,
        y1: d + 0.45,
        z: floor,
        along: 'x',
        seed,
        rag: 0.4,
        short: [3],
      }),
      poles(
        [
          ...[-0.8, 0.8].map((q) => ({
            a: [-w - 0.45, d * q, floor - 0.14] as P,
            b: [w + 0.45, d * q, floor - 0.14] as P,
            r: 0.1,
          })),
          ...corners.map(([a, b]) => ({
            a: [a * w, b * d, floor - 0.35] as P,
            b: [a * w, b * d, eave + 0.1] as P,
            r: 0.09,
          })),
          ...[-1, 1].map((q) => ({
            a: [-w - 0.3, d * q, eave] as P,
            b: [w + 0.3, d * q, eave] as P,
            r: 0.09,
          })),
          ...[-1, 1].map((q) => ({
            a: [w * q, -d - 0.25, eave + 0.05] as P,
            b: [w * q, d + 0.25, eave + 0.05] as P,
            r: 0.08,
          })),
        ],
        seed,
      ),
      // 柱へ回した綱と、床の四隅へ下ろす綱。
      (x, y, z) => {
        const l = Math.hypot(y, z - top)
        put(
          Math.max(Math.hypot(l - round, (Math.abs(x) - 0.13) * 1.2) - 0.09, Math.abs(x) - 0.32),
          stuff.tint,
          tone.bone,
          0.36 + 0.2 * Math.sin(Math.atan2(z - top, y) * 20 + x * 30),
          1,
        )
      },
      sinew([[0, 0, top - round], ring], 0.1, seed),
      lashing(ring, 0.13, 0.16),
      ...corners.flatMap(([a, b], i) => {
        const eaves: P = [a * (w + 0.02), b * (d + 0.02), eave + 0.12],
          line = [ring, eaves]
        return [
          sinew(line, 0.055, seed + i),
          lashing(eaves, 0.13, 0.1),
          rags(sag(ring, eaves, 0.05, 4), 0.62, seed + i, 0.55),
        ]
      }),
      // 床下から下げた袋の灯り。
      (x, y, z) => sac(x - w * 0.55, y - d * 0.5, z - floor + 1.05, 0.21, false, seed),
      sinew(
        [
          [w * 0.55, d * 0.5, floor - 0.1],
          [w * 0.55, d * 0.5, floor - 0.75],
        ],
        0.035,
        3,
      ),
    ]
  if (roof) {
    const half = {
      x0: -w - 0.35,
      x1: w + 0.35,
      y0: 0,
      z0: ridge,
      z1: eave - 0.1,
      cover: roof,
      seed,
    }
    forms.push(
      pent({ ...half, y1: d + 0.45 }),
      pent({ ...half, y1: -d - 0.45, holes: [[w * 0.4, 0.7, 0.32]] }),
      boards({ ...wood, a: [-w, -d], b: [w, -d], z0: floor, z1: eave, seed, gone: [4] }),
      boards({ ...wood, a: [-w, d], b: [-w * 0.25, d], z0: floor, z1: eave, seed: seed + 1 }),
      boards({ ...wood, a: [w * 0.55, d], b: [w, d], z0: floor, z1: eave, seed: seed + 2 }),
      boards({
        ...wood,
        a: [-w * 0.25, d],
        b: [w * 0.55, d],
        z0: floor,
        z1: floor + 0.85,
        seed: seed + 3,
      }),
      boards({ ...wood, a: [-w, -d], b: [-w, d], z0: floor, z1: eave, seed: seed + 4, gone: [3] }),
      boards({ ...wood, a: [w, -d], b: [w, d], z0: floor, z1: eave, seed: seed + 5, gone: [2, 6] }),
      // 窓の奥に残る、小さな火の色。
      (x, y, z) => {
        const u = x - w * 0.15,
          h = z - floor - 1.35
        put(
          Math.max(Math.abs(u) - w * 0.36, Math.abs(h) - 0.42, Math.abs(y - d + 0.12) - 0.04),
          stuff.tint,
          chance(Math.floor(u / 0.21), Math.floor(h / 0.28), seed) < 0.22
            ? special.ember
            : tone.timber,
          0.06,
          1,
        )
        for (const q of [-0.36, 0, 0.36])
          put(
            Math.max(Math.abs(u - w * q) - 0.035, Math.abs(h) - 0.46, Math.abs(y - d) - 0.045),
            stuff.timber,
            h,
            u,
            0.5,
          )
        put(
          Math.max(
            Math.abs(u) - w * 0.42,
            Math.abs(Math.abs(h) - 0.45) - 0.045,
            Math.abs(y - d) - 0.06,
          ),
          stuff.timber,
          u,
          h,
          0.8,
        )
      },
    )
  } else
    // 壁も屋根もない床。欄干の内に、供え物の台だけがある。
    forms.push(
      ...[-1, 1].map((s) =>
        poles(
          [0.45, 0.9].map((h) => ({
            a: [-w - 0.1, s * d, floor + h] as P,
            b: [w + 0.1, s * d, floor + h] as P,
            r: 0.045,
            bow: 0.05,
          })),
          seed + s,
        ),
      ),
      (x, y, z) => offering(x + w * 0.3, y, z - floor, seed),
      (x, y, z) => sac(x, y, z - floor - 1.75, 0.3, true, seed),
      sinew([ring, [0, 0, floor + 2.2]], 0.045, 4),
    )
  forms.push((x, y, z) => knotted(x - w, y - d, z - floor - 1.2, 0.12, 0.6, seed, seed % 2 > 0))
  return {
    lo: [-w - 0.7, -d - 0.9, 0],
    hi: [w + 0.7, d + 0.9, top + round + 0.2],
    form: wrap(join(...forms)),
    growth: { moss: 0.3, seed },
    slack: 0.14,
  }
}
// 吊った床の間へ渡した板。原点は手前の端の under だけ下で、+x へ伸びる。
export function hungBridge(long: number, seed: number): Part {
  const low = 0.075 * long,
    at = (x: number) => under - low * 4 * (x / long) * (1 - x / long),
    n = Math.round(long / 0.34),
    side = (y: number, up: number, dip: number) =>
      sag([0, y, under + up], [long, y, under + up], low + dip, 14),
    rails = [-0.52, 0.52].map((y) => side(y, 1.05, 0.12))
  return {
    lo: [-0.2, -0.8, under - low - 1],
    hi: [long + 0.2, 0.8, under + 1.3],
    form: wrap(
      join(
        ...[-0.45, 0.45].map((y, i) => sinew(side(y, -0.05, 0), 0.06, seed + i)),
        ...rails.map((q, i) => sinew(q, 0.045, seed + i + 4)),
        ...rails.map((q, i) => rags(q, 0.8, seed + i, 0.7)),
        (x, y, z) => {
          const i = Math.floor(x / 0.34),
            id = chance(i, 2, seed)
          // 抜けた板。
          if (i < 0 || i >= n || id < 0.13) return
          const c = (i + 0.5) * 0.34,
            h = z - at(c) - y * (chance(i, 3, seed) - 0.5) * 0.12
          put(
            Math.max(
              Math.abs(x - c) - 0.135,
              Math.abs(y + 0.1 * (id - 0.5)) - 0.58 - 0.12 * chance(i, 4, seed),
              Math.abs(h) - 0.03,
            ),
            stuff.plank,
            y,
            x,
            id,
          )
          // 手すりの綱から床の綱へ下ろした細い綱。
          if (i % 4 === 1)
            for (const s of [-1, 1])
              put(
                rod(x, y, z, [c, s * 0.46, at(c)], [c, s * 0.52, at(c) + 0.95], 0.025),
                stuff.rope,
                z,
                0,
                0.4,
              )
        },
      ),
    ),
    growth: { moss: 0.35, seed },
    slack: 0.15,
  }
}
// 上の家へ荷を上げる台。途中で止まったまま、人の頭の少し上で揺れている。原点は下端。
// top は吊り元の柱の中心までの高さ。
export function hungLoad(top: number, round: number): Part {
  const floor = 1.1,
    ring: P = [0, 0, floor + 2.3],
    corners = [
      [-0.85, -0.6],
      [0.85, -0.6],
      [0.85, 0.6],
      [-0.85, 0.6],
    ] as const,
    tail = sag([0.95, 0.5, floor - 0.05], [1.02, 0.52, 0.05], 0, 5)
  return {
    lo: [-1.5, -1.6, 0],
    hi: [1.5, 1.6, top + round + 0.2],
    form: wrap(
      join(
        deck({ x0: -1, x1: 1, y0: -0.72, y1: 0.72, z: floor, along: 'x', seed: 4, rag: 0.25 }),
        poles(
          [-0.6, 0.6].map((x) => ({
            a: [x, -0.85, floor - 0.12] as P,
            b: [x, 0.85, floor - 0.12] as P,
            r: 0.08,
          })),
          3,
        ),
        ...corners.map(([x, y], i) => sinew([ring, [x, y, floor]], 0.045, i + 2)),
        lashing(ring, 0.12, 0.15),
        sinew([ring, [0, 0, top - round]], 0.085, 5),
        rags([ring, [0, 0, floor + 4.6]], 0.5, 7, 0.7),
        // 柱へ回した綱。
        (x, y, z) =>
          put(
            Math.max(
              Math.hypot(Math.hypot(y, z - top) - round, Math.max(0, Math.abs(x) - 0.12)) - 0.08,
              Math.abs(x) - 0.26,
            ),
            stuff.tint,
            tone.bone,
            0.36 + 0.2 * Math.sin(Math.atan2(z - top, y) * 18 + x * 30),
            1,
          ),
        (x, y, z) => sacks(x + 0.35, y + 0.05, z - floor),
        (x, y, z) => {
          if (Math.hypot(x - 0.5, y + 0.1, z - floor - 0.3) < 1.2)
            crate((x - 0.5) * 1.35, (y + 0.12) * 1.35, (z - floor) * 1.35)
        },
        sinew(tail, 0.035, 6),
        rags(tail, 0.4, 3, 0.4),
      ),
    ),
    growth: { moss: 0.2, seed: 5 },
    slack: 0.15,
  }
}
// 柱から下げたままの綱。上の家の者が、帰る前に布を結んでいった。原点は下端。
export function hungLines(top: number, round: number): Part {
  const list = [
    [-0.35, 0, 5.2],
    [0.05, 0.9, 7],
    [0.4, 0.35, 3],
  ] as const
  return {
    lo: [-0.9, -1.6, 0],
    hi: [0.9, 1.6, top + round + 0.2],
    form: wrap(
      join(
        ...list.flatMap(([x, low, high], i) => {
          const path: P[] = [
            [x, 0.2 - 0.2 * i, top - round],
            [x + 0.05, 0.1 - 0.2 * i, (top + low) / 2],
            [x, 0.12 - 0.18 * i, low + 0.1],
          ]
          return [
            sinew(path, 0.045, i + 2),
            rags(path.toReversed(), 0.55 + 0.1 * (high % 3), i + 5, 0.75),
            (px, py, pz) =>
              knotted(px - path[2]![0], py - path[2]![1], pz - low - 0.3, 0.07, 0.28, i, i === 1),
          ] satisfies Form[]
        }),
        (x, y, z) =>
          put(
            Math.max(
              Math.hypot(Math.hypot(y, z - top) - round, 0) - 0.07,
              Math.abs(Math.abs(x) - 0.2) - 0.24,
            ),
            stuff.tint,
            tone.bone,
            0.34 + 0.2 * Math.sin(Math.atan2(z - top, y) * 18 + x * 30),
            1,
          ),
      ),
    ),
    growth: { moss: 0, shelter: () => true },
    slack: 0.12,
  }
}
// 柱の側面を這い上がる血管と、そこから下げた灯り。原点と形は柱と同じ。
const { path, radius } = ribcage(20.1, 12.5, 1.1, 0.42, 1)
const beside = (i: number, side = 0.86): P => {
  const p = path[i]!,
    r = radius[i]!
  return [p[0] + r * side + 0.1, p[1], p[2] - r * 0.42]
}
const hang = [8, 13, 17] as const
export const ribVein: Part = (() => {
  const main = curve(
      [
        [path[1]![0] + 2.5, 1.2, -0.25],
        [path[1]![0] + 1.6, 0.7, 0.1],
        ...Array.from({ length: 18 }, (_, i) => beside(i + 2)),
      ],
      2,
    ),
    drops = hang.map((i): P => {
      const p = beside(i)
      return [p[0] + 0.1, p[1], p[2] - 1.15]
    })
  return {
    lo: [-0.5, -17.5, -0.3],
    hi: [5, 2.4, 13.6],
    form: wrap(
      join(
        vessel({ path: main, r: 0.15, end: 0.07, seed: 3, tie: 'band' }),
        ...hang.map((i, k) =>
          vessel({ path: [beside(i), drops[k]!], r: 0.05, seed: k, tie: 'band' }),
        ),
        ...drops.map(
          (p, k): Form =>
            (x, y, z) =>
              sac(x - p[0], y - p[1], z - p[2] + 0.5, 0.3, true, k + 2),
        ),
      ),
    ),
    growth: { moss: 0 },
    slack: 0.16,
    glows: drops.map(([x, y, z]) => ({
      x,
      y,
      z: z - 0.5,
      kind: 'blood' as const,
      power: 0.9,
      reach: 10,
      flame: 0,
    })),
  }
})()
