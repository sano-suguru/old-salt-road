import { build, join, within, type Bit, type Shape } from '../bits.ts'
import { hit } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import type { Part, Solid } from '../part.ts'
import { box, nearest, put, stuff } from '../shapes.ts'
import { vane } from './emblem.ts'
import { weeds } from './marsh-water.ts'
import { debris } from './cityrubble.ts'
import { blockwork, flags, wall, type Wall } from './stonework.ts'
import { pent, poles, type Pole } from './timberwork.ts'

const half = Math.PI / 2

const lancet = (u: number) => ({ u, z: 2.1, w: 0.85, h: 2.7, arch: 'point', fit: 'lead' }) as const

const x0 = -5.6,
  y = 3.15,
  tall = 6,
  thick = 0.5,
  pitch = 0.74,
  crest = tall + y * Math.tan(pitch)
// 西の妻壁。沼の会衆に破られると、口の開いた形に替わる。
const gable = (o: Partial<Wall>): Bit =>
  wall({
    a: [x0 + thick / 2, -y],
    b: [x0 + thick / 2, y],
    z0: -0.35,
    z1: crest,
    thick,
    seed: 7,
    damp: 4.4,
    tall: 0.46,
    wide: 0.9,
    drop: (u) => Math.max(0, Math.abs(u - y) * Math.tan(pitch) - 0.2),
    ...o,
  })
export const chapelGable = (): Part =>
  build(
    [-6.2, -3.6, -0.35],
    [-4.9, 3.6, crest + 0.4],
    [gable({ holes: [{ u: y, z: 1.9, w: 1.7, h: 3.7, arch: 'point', fit: 'lead' }] })],
    { moss: 0.36, ivy: 0.05, seed: 5 },
  )
// 舟が通れる幅で、水の上は背の高さまで抜けている。石は内側へ崩れ、両脇に寄っている。
export const chapelBreach = (): Part =>
  build(
    [-7.6, -3.7, -0.35],
    [-1.9, 3.7, crest + 0.4],
    [
      gable({
        holes: [{ u: y, z: -0.35, w: 3.5, h: 6.6, arch: 'point', open: true, plain: true }],
        tear: (u, z) =>
          Math.hypot((u - y + 0.12 * (z - 3)) * 1.55, (z - 3.1) * 0.8) -
          2.75 +
          (cloud(u * 1.3, z * 1.3, 31) - 0.5) * 1.9 +
          (cloud(u * 3.4, z * 3.4, 32) - 0.5) * 0.7,
      }),
      {
        form: join(
          debris(-3.5, -1.9, 1.25, 0.75, 0.5, 41, 12, 2),
          debris(-3.4, 2, 1.2, 0.7, 0.45, 43, 11, 2),
          debris(-6.5, -1.9, 0.8, 0.8, 0.35, 47, 7, 1),
          // 倒れ込んだ棟木と、抜けかけた垂木。
          poles([
            { a: [-5.2, 2.5, 6.1], b: [-3.2, 1.7, 0.4], r: 0.12 },
            { a: [-5.5, -2.3, 6.5], b: [-6.7, -1.5, 5.1], r: 0.09 },
            { a: [-5.4, 1.2, 7.4], b: [-6.5, 0.8, 6.3], r: 0.08 },
          ]),
          weeds([
            [-5.3, -1.5, 5.9, 1.3],
            [-5.3, 1.3, 6, 1.6],
          ]),
        ),
      },
    ],
    { moss: 0.3, seed: 6 },
  )
// 沈んだ礼拝堂。床は z=0、身廊の天井は 6 m。水がある間は塔の上の戸口 z=6.5 から入り、
// 石段を下りて身廊へ出る。身廊の中央は楔のために空ける。
export function chapelSunken(): Part {
  const x1 = 2
  const tx = x1 + 2.35,
    r = 2.35,
    high = 9.25,
    belfry = 6.55
  const nave: Bit[] = [
    wall({
      a: [x0, y - thick / 2],
      b: [x1, y - thick / 2],
      z0: -0.35,
      z1: tall,
      thick,
      seed: 3,
      damp: 4.4,
      tall: 0.46,
      wide: 0.9,
      holes: [
        lancet(1.2),
        { u: 3.6, z: 0, w: 1.3, h: 2.5, arch: 'point', open: true },
        lancet(5.4),
      ],
    }),
    wall({
      a: [x1, -y + thick / 2],
      b: [x0, -y + thick / 2],
      z0: -0.35,
      z1: tall,
      thick,
      seed: 5,
      damp: 4.4,
      tall: 0.46,
      wide: 0.9,
      holes: [1.8, 4.2, 6].map(lancet),
    }),
    wall({
      a: [x1 - thick / 2, y],
      b: [x1 - thick / 2, -y],
      z0: -0.35,
      z1: crest,
      thick,
      seed: 9,
      damp: 4.4,
      tall: 0.46,
      wide: 0.9,
      holes: [{ u: y, z: 0, w: 1.5, h: 2.6, arch: 'point', open: true }],
      drop: (u) => Math.max(0, Math.abs(u - y) * Math.tan(pitch) - 0.2),
    }),
  ]
  const pier: Shape[] = []
  for (const s of [1, -1])
    for (const x of [-5.3, -3.1, -1.1, 1.05])
      if (!(s > 0 && x === -3.1) && !(s > 0 && x === -1.1))
        pier.push(
          blockwork(
            x - 0.3,
            x + 0.3,
            s > 0 ? y - 0.05 : -y - 0.75,
            s > 0 ? y + 0.75 : -y + 0.05,
            -0.35,
            2.6,
            12,
          ),
          blockwork(
            x - 0.26,
            x + 0.26,
            s > 0 ? y - 0.05 : -y - 0.42,
            s > 0 ? y + 0.42 : -y + 0.05,
            2.6,
            4.8,
            14,
          ),
        )
  const slate = (s: number): Shape =>
    pent({
      x0: x0 - 0.25,
      x1: x1 + 0.05,
      y0: 0,
      z0: crest + 0.18,
      y1: s * (y + 0.4),
      z1: tall - 0.4 * Math.tan(pitch) + 0.18,
      cover: 'slate',
      seed: 6 + s,
      holes:
        s > 0
          ? [
              [-3.2, 2.6, 1.7],
              [-1.9, 3.7, 1.1],
            ]
          : [[-0.4, 1.4, 0.9]],
    })
  // 穴の周りを除き、屋根の裏は暗い面にまとめる。
  const attic =
    (form: Shape): Shape =>
    (x, wy, z) => {
      form(x, wy, z)
      if (hit.d >= 0 || nearest() !== stuff.slate) return
      if (z > crest + 0.1 - Math.abs(wy) * Math.tan(pitch)) return
      if (
        Math.hypot(x + 2.8, wy - 2, z - 7.2) < 2.3 ||
        Math.hypot(x + 0.4, wy + 0.9, z - 8.1) < 1.2
      )
        return
      put(hit.d - 1e-4, stuff.dark)
    }
  const truss = (x: number): Pole[] => [
    { a: [x, -y + 0.3, tall - 0.1], b: [x, y - 0.3, tall - 0.1], r: 0.13 },
    { a: [x, -y + 0.3, tall], b: [x, -0.05, crest - 0.25], r: 0.1 },
    { a: [x, y - 0.3, tall], b: [x, 0.05, crest - 0.25], r: 0.1 },
    { a: [x, 0, tall], b: [x, 0, crest - 0.4], r: 0.1 },
  ]
  // 塔。四隅の踊り場をつないで、壁沿いに5回曲がって登る。
  const q = r - thick,
    l = tx - r,
    e = tx + r,
    c = q - 0.48,
    run = 2 * c - 0.96,
    pace = belfry / 5
  const corners = [
    [-c, c],
    [c, c],
    [c, -c],
    [-c, -c],
  ] as const
  const flight = (i: number): Bit => {
    const own = landing(i)
    return {
      ...own,
      form: within([l + thick, -q, i * pace - 0.4], [e - thick, q, (i + 1) * pace + 0.1], own.form),
    }
  }
  const landing = (i: number): Bit => {
    const [ax, ay] = corners[i % 4]!,
      [bx, by] = corners[(i + 1) % 4]!,
      ux = Math.sign(bx - ax),
      uy = Math.sign(by - ay),
      turn = Math.atan2(uy, ux),
      z0 = i * pace,
      n = 6
    const sx = tx + ax + ux * 0.48,
      sy = ay + uy * 0.48
    return {
      form: (x, wy, z) => {
        const p = (x - sx) * ux + (wy - sy) * uy,
          v = (wy - sy) * ux - (x - sx) * uy,
          h = z - z0
        const line = (p / run) * pace
        const far = Math.max(
          -p - 0.96,
          p - run - 0.96,
          Math.abs(v) - 0.5,
          Math.abs(h - pace / 2) - pace,
        )
        if (far > 0.5) {
          put(far, stuff.stone)
          return
        }
        const k = clamp(Math.floor((p / run) * n), -1, n),
          up = k < 0 ? 0 : k >= n ? pace : ((k + 1) / n) * pace
        const worn = 0.03 * (1 - Math.min(1, Math.abs(v) / 0.3))
        const slab = i && p < 0 ? 0.28 : 0.34
        put(
          Math.max(
            h - up + worn,
            p < 0 ? (i ? -slab - h : 1) : Math.min(line, pace) - 0.36 - h,
            -p - (i ? 0.96 : 0),
            p - run - 0.96,
            Math.abs(v) - 0.49,
          ) * 0.9,
          stuff.stone,
          v,
          p,
          k >= 0 && k < n && fract((p / run) * n) < 0.12 ? -1 : 0.2 + 0.5 * chance(k, i, 4),
        )
      },
      floors: [
        {
          x: sx + (ux * run) / 2,
          y: sy + (uy * run) / 2,
          w: run,
          d: 0.98,
          z: z0 + pace / 2 + 0.06,
          rise: pace,
          turn,
          stuff: 'stone',
        },
        { x: tx + bx, y: by, w: 0.98, d: 0.98, z: z0 + pace, stuff: 'stone' },
      ],
    }
  }
  const gate = { u: r, z: belfry, w: 1.2, h: 2.3, arch: 'point', open: true } as const,
    louver = { u: r, z: 7.2, w: 1.1, h: 1.8, arch: 'point' } as const
  const side = (
    a: readonly [number, number],
    b: readonly [number, number],
    seed: number,
    holes: NonNullable<Parameters<typeof wall>[0]['holes']>,
    drop: (u: number) => number,
  ) =>
    wall({ a, b, z0: -0.35, z1: high, thick, seed, damp: 4.4, tall: 0.46, wide: 0.9, holes, drop })
  const i = thick / 2
  const tower: Bit[] = [
    side(
      [l, r - i],
      [e, r - i],
      21,
      [gate, { u: r, z: 3.4, w: 0.4, h: 1.3, arch: 'point' }],
      (u) => 0.4 * Math.max(0, u - 3),
    ),
    side(
      [e - i, r],
      [e - i, -r],
      23,
      [gate, { u: r, z: 3, w: 0.4, h: 1.3, arch: 'point' }],
      (u) => 1.3 * Math.max(0, u - 2.4),
    ),
    side([e, -r + i], [l, -r + i], 25, [louver], (u) => Math.max(0, 1.7 - Math.abs(u - 0.6) * 1.2)),
    side(
      [l + i, -r],
      [l + i, r],
      27,
      [{ u: r, z: 0, w: 1.5, h: 2.6, arch: 'point', open: true, plain: true }, louver],
      () => 0,
    ),
  ]
  const top: Bit = {
    form: join(
      // 鐘楼の床。階段の上は開ける。
      (x, wy, z) => {
        const p = x - tx
        const d = box(p, wy, z - belfry + 0.1, q + 0.05, q + 0.05, 0.1)
        if (d > 0.5) return
        const open = Math.min(
          Math.max(-(wy - c + 0.5), p - c + 0.5),
          Math.max(-(-p - c + 0.5), -(wy + c - 0.5)),
        )
        const n = Math.floor(wy / 0.3)
        put(
          Math.max(d, -open) + (fract(wy / 0.3) < 0.1 ? 0.03 : 0),
          stuff.plank,
          p,
          wy,
          0.2 + 0.6 * chance(n, 3, 2),
        )
      },
      // 尖った屋根は骨組みを残して片側が落ちている。
      (x, wy, z) => {
        const p = x - tx,
          h = z - high + 0.15
        if (h < -0.8 || h > 4.4) return
        const a = Math.max(Math.abs(p), Math.abs(wy)),
          roof = (a - (r + 0.25) * (1 - h / 4.2)) * 0.84,
          across = Math.abs(p) > Math.abs(wy) ? wy : p
        if (roof > 0.3 || roof < -0.5) {
          put(Math.max(roof, -roof - 0.12), stuff.slate)
          return
        }
        const row = Math.floor(h / 0.3),
          k = across / 0.36 + row * 0.5,
          f = 1 - fract(h / 0.3),
          id = chance(Math.floor(k), row, 7)
        const lost = 2.3 + (cloud(p, wy, h) - 0.5) * 1.8 - Math.hypot(p - 1.4, wy + 0.4, h - 1.8)
        put(
          Math.max(roof - 0.03 * f, -roof - 0.12, -h, lost),
          stuff.slate,
          fract(k),
          f,
          clamp(0.5 + (id - 0.5) * 0.6),
        )
        // 裏は、落ちた所の周りだけ見える。
        if (lost < -0.7 && roof < -0.05 && hit.d < 0 && nearest() === stuff.slate)
          put(hit.d - 1e-4, stuff.dark)
      },
      poles([
        ...(
          [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ] as const
        ).map(([a, b]): Pole => ({
          a: [tx + a * (r + 0.05), b * (r + 0.05), high - 0.2],
          b: [tx, 0, high + 3.9],
          r: 0.09,
          t: 0.07,
        })),
        { a: [tx + r, 0, high - 0.1], b: [tx + 0.2, 0, high + 3.4], r: 0.07 },
        { a: [tx - q, 0.35, 8.9], b: [tx + q, 0.35, 8.9], r: 0.12 },
      ]),
      (px, py, pz) => vane(px - tx - 0.03, py, pz - high - 3.75, 0.27, 3),
    ),
    floors: [
      { x: tx + 0.48, y: -0.48, w: 2 * q - 0.96, d: 2 * q - 0.96, z: belfry, stuff: 'wood' },
    ],
  }
  const inside: Bit = {
    form: join(
      flags(x0 + 0.3, x1 - 0.1, -y + 0.3, y - 0.3, 0.02, 0.35, 4),
      flags(l + 0.1, e - 0.3, -r + 0.3, r - 0.3, 0.02, 0.35, 5, 0.7),
      // 奥の段と、割れた祭壇。
      blockwork(x0 + 0.4, x0 + 2.1, -y + 0.45, y - 0.45, -0.1, 0.22, 8, 0.3, 0.9),
      (x, wy, z) => {
        const p = x - x0 - 1.25,
          d = box(p, wy + 0.1 + z * 0.06, z - 0.65, 0.42, 1, 0.42)
        if (d > 0.6) return
        const crack = Math.abs(wy - 0.35 - 0.2 * Math.sin(z * 5)) - 0.05
        put(Math.max(d, -crack), stuff.dressed, wy, z, 0.3)
        put(
          Math.max(box(p, wy + 0.16, z - 1.12, 0.52, 1.14, 0.06), -crack),
          stuff.dressed,
          wy,
          z,
          0.7,
        )
      },
      // 水が引いた後の泥と、垂木から垂れた水草。
      (x, wy, z) => {
        const edge = Math.min(x - x0 - 0.5, x1 - 0.5 - x, y - 0.5 - Math.abs(wy))
        if (z > 1 || edge < -0.4) return
        const h = 0.34 * clamp(0.9 - edge) + (cloud(x * 0.9, wy * 0.9, 3) - 0.62) * 0.7
        put(Math.max(z - h, -edge - 0.1, -0.1 - z) * 0.7, stuff.rubble, x, wy, 0.3)
      },
      poles([...truss(-4.3), ...truss(-2), ...truss(0.3)]),
      weeds([
        [-4.3, -1.6, 5.9, 1.7],
        [-4.3, 0.9, 5.9, 2.4],
        [-2, 2, 5.9, 1.9],
        [-2, -2.2, 5.9, 2.6],
        [0.3, 0.6, 5.9, 2.1],
      ]),
    ),
    floors: [
      { x: (x0 + x1) / 2, y: 0, w: x1 - x0 - 0.6, d: 2 * y - 0.8, z: 0.03, stuff: 'stone' },
      { x: x1 + 0.05, y: 0, w: 1.4, d: 1.5, z: 0.03, stuff: 'stone' },
      { x: tx, y: 0, w: 2 * q, d: 2 * q, z: 0.03, stuff: 'stone' },
      { x: x0 + 1.25, y: 0, w: 1.7, d: 2 * y - 0.9, z: 0.22, stuff: 'stone' },
      { x: x0 + 3.6, y: y - 0.2, w: 1.3, d: 0.9, z: 0.03, stuff: 'stone' },
      { x: tx, y: r - 0.2, w: 1.1, d: 0.9, z: belfry, stuff: 'stone' },
      { x: e - 0.2, y: 0, w: 0.9, d: 1.1, z: belfry, stuff: 'stone' },
    ],
    solids: [
      { x: x0 + 1.25, y: -0.1, w: 0.95, d: 2.2, z0: 0, z1: 1.15, stuff: 'stone', look: false },
      ...[-5.3, 1.05].map((x): Solid => ({
        x,
        y: y + 0.3,
        w: 0.6,
        d: 0.8,
        z0: -0.6,
        z1: 4.5,
        stuff: 'stone',
      })),
      ...[-5.3, -3.1, -1.1, 1.05].map((x): Solid => ({
        x,
        y: -y - 0.3,
        w: 0.6,
        d: 0.8,
        z0: -0.6,
        z1: 4.5,
        stuff: 'stone',
      })),
    ],
    rooms: [
      { name: '身廊', x: (x0 + x1) / 2, y: 0, w: x1 - x0 - 1, d: 2 * y - 1, z: 0, tall },
      { name: '塔の階段', x: tx, y: 0, w: 2 * q, d: 2 * q, z: 0, tall: belfry - 0.2 },
      { name: '鐘のあった部屋', x: tx, y: 0, w: 2 * q, d: 2 * q, z: belfry, tall: 3 },
    ],
    gaps: [
      { kind: 'door', x: x0 + 3.6, y: y - 0.25, z: 0, w: 1.3, h: 2.4, turn: half },
      { kind: 'door', x: x1 - 0.05, y: 0, z: 0, w: 1.5, h: 2.5, turn: 0, fit: 'inner' },
      { kind: 'door', x: tx, y: r - 0.25, z: belfry, w: 1.2, h: 2.1, turn: half },
      { kind: 'door', x: e - 0.25, y: 0, z: belfry, w: 1.2, h: 2.1, turn: 0 },
    ],
    nooks: [
      { x: -1.6, y: 0, z: 0, turn: 0, room: '身廊', use: 'middle' },
      ...[-3.3, -2, -0.7, 0.6].map((x) => ({ x, y: -y + 0.95, z: 0, turn: half, room: '身廊' })),
      ...[-3.6, -0.4, 0.8].map((x) => ({ x, y: y - 0.95, z: 0, turn: -half, room: '身廊' })),
      { x: tx + 1.2, y: -1.2, z: belfry, turn: Math.PI, room: '鐘のあった部屋' },
    ],
    shelter: (x, wy, z) =>
      z < tall - 0.6 &&
      z > -0.05 &&
      Math.abs(wy) < y - 0.6 &&
      x > x0 + 0.6 &&
      x < e - 0.6 &&
      (x < x1 || Math.abs(wy) < q),
  }
  return build(
    [-6.2, -4.4, -0.35],
    [7.1, 4.4, 14.7],
    [
      ...nave,
      { form: within([-6.2, -4.3, -0.7], [1.5, 4.3, 5], join(...pier)) },
      { form: within([-6.2, -4.3, 5], [2.4, 4.3, crest + 0.5], attic(join(slate(1), slate(-1)))) },
      ...tower,
      ...[0, 1, 2, 3, 4].map(flight),
      top,
      inside,
    ],
    { moss: 0.36, ivy: 0.05, seed: 5 },
  )
}
