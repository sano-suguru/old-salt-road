import { build, join, type Shape } from '../bits.ts'
import { chance, clamp, fract } from '../grain.ts'
import type { Floor, Part, Solid } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { braid, mane } from './hair-ties.ts'
import { deck, floorOf, poles, ropes, wraps, type P } from './timberwork.ts'
import { below } from './forest-hang.ts'

const half = Math.PI / 2
const TAU = Math.PI * 2

// 縄の橋。x の向きに 6 m、幅 1.2 m。両端 x=±3 の上面は z=0、中央は 0.38 m 下がる。
export function hangBridge(): Part {
  const sag = 0.38,
    at = (x: number) => -sag * (1 - (x / 3) ** 2),
    n = 24,
    gone = new Set([6, 15])
  const planks: Shape = (x, y, z) => {
    const far = Math.max(Math.abs(x) - 3, Math.abs(y) - 0.65, Math.abs(z - at(x)) - 0.1)
    if (far > 0.4) {
      put(far - 0.1, stuff.plank)
      return
    }
    const i = clamp(Math.floor(((x + 3) / 6) * n), 0, n - 1),
      e = x + 3 - ((i + 0.5) * 6) / n,
      id = chance(i, 3, 8)
    if (gone.has(i)) return
    put(
      Math.max(
        Math.abs(e) - 0.108 - 0.012 * id,
        Math.abs(y - 0.08 * (id - 0.5)) - 0.56 - 0.08 * chance(i, 1, 8),
        Math.abs(z - at(x) + 0.03 - y * (id - 0.5) * 0.08) - 0.032,
      ),
      stuff.plank,
      y,
      x,
      id * 0.85,
    )
  }
  const line = (y: number, up: number, extra: number): P[] =>
    [-3, -1.5, 0, 1.5, 3].map((x): P => [x, y, at(x) + up - extra * (1 - (x / 3) ** 2)])
  const sides = [-1, 1].flatMap((s) => [
    braid(line(s * 0.5, -0.1, 0), 0.075, s + 4),
    braid(line(s * 0.68, 0.95, 0.06), 0.07, s + 7),
  ])
  const ties = ropes(
    [-1, 1].flatMap((s) =>
      Array.from({ length: 9 }, (_, i) => {
        const x = -2.8 + i * 0.7 + 0.1 * (chance(i, s + 2, 5) - 0.5),
          slip = i % 2 ? 0.2 : -0.2
        return {
          a: [x, s * 0.56, at(x) - 0.05] as P,
          b: [x + slip, s * 0.69, at(x) + 0.92] as P,
          r: 0.026,
        }
      }).filter((_, i) => i !== 5 || s < 0),
    ),
  )
  const parts = 6
  const floors: Floor[] = Array.from({ length: parts }, (_, i) => {
    const a = -3 + i,
      b = a + 1
    return {
      x: a + 0.5,
      y: 0,
      w: 1,
      d: 1.15,
      z: (at(a) + at(b)) / 2,
      rise: at(b) - at(a),
      stuff: 'wood',
    }
  })
  return build(
    [-3, -0.95, -1.5],
    [3, 0.95, 1.2],
    [
      {
        form: join(
          planks,
          ...sides,
          ties,
          mane({ x: -1.1, y: 0.5, z0: -1.45, z1: -0.35, r: 0.09, seed: 4, count: 5 }),
          mane({ x: 1.9, y: -0.5, z0: -1.2, z1: -0.25, r: 0.08, seed: 9, count: 5 }),
        ),
        floors,
        solids: [-1, 1].map((s) => ({
          x: 0,
          y: s * 0.69,
          w: 6,
          d: 0.08,
          z0: -0.4,
          z1: 0.75,
          look: false,
          open: true,
          stuff: 'soft',
        })),
      },
    ],
    { moss: 0.25, russet: true, seed: 5 },
    0.08,
  )
}

// 吊り階段。(-1.9, 0, 0) から (1.9, 0, 3) へ +x に登る。幅 1.1 m。
export function hangStair(): Part {
  const run = 3.8,
    tall = 3,
    n = 12
  const at = (x: number) => ((x + run / 2) / run) * tall
  const treads: Shape = (x, y, z) => {
    const far = Math.max(Math.abs(x) - run / 2, Math.abs(y) - 0.6, Math.abs(z - at(x)) - 0.3)
    if (far > 0.4) {
      put(far - 0.1, stuff.plank)
      return
    }
    const i = clamp(Math.floor(((x + run / 2) / run) * n), 0, n - 1),
      e = x + run / 2 - ((i + 0.5) * run) / n,
      id = chance(i, 2, 6),
      h = ((i + 1) / n) * tall
    if (i === 7) return
    put(
      Math.max(
        Math.abs(e) - 0.165,
        Math.abs(y) - 0.54 - 0.06 * id,
        Math.abs(z - h + 0.04 - y * (id - 0.5) * 0.14) - 0.036,
      ),
      stuff.plank,
      y,
      x,
      0.2 + 0.6 * id,
    )
  }
  const line = (y: number, up: number, sag: number): P[] =>
    [-1.9, -0.7, 0.6, 1.9].map((x, i): P => [x, y, at(x) + up - (i % 3 ? sag : 0)])
  return build(
    [-2.05, -0.95, -0.35],
    [2.05, 0.95, 4.25],
    [
      {
        form: join(
          treads,
          ...[-1, 1].flatMap((s) => [
            braid(line(s * 0.5, 0.02, 0.03), 0.07, s + 3),
            braid(line(s * 0.66, 1.02, 0.12), 0.065, s + 8),
          ]),
          ropes(
            [-1, 1].flatMap((s) =>
              Array.from({ length: 7 }, (_, i) => {
                const x = -1.75 + i * 0.58
                return {
                  a: [x, s * 0.54, at(x)] as P,
                  b: [x + 0.12, s * 0.67, at(x) + 0.95] as P,
                  r: 0.026,
                }
              }),
            ),
          ),
        ),
        floors: [{ x: 0, y: 0, w: run, d: 1.1, z: tall / 2 + 0.06, rise: tall, stuff: 'wood' }],
        solids: [-1, 1].flatMap((s) =>
          [0, 1, 2, 3].map((i): Solid => {
            const x = -1.9 + (i + 0.5) * 0.95
            return {
              x,
              y: s * 0.68,
              w: 0.95,
              d: 0.08,
              z0: at(x) - 0.4,
              z1: at(x) + 0.75,
              look: false,
              open: true,
              stuff: 'soft',
            }
          }),
        ),
      },
    ],
    { moss: 0.25, russet: true, seed: 9 },
    0.08,
  )
}

// 吊り台。3.2×3.2 m、上面 z=0。四辺の中央へ橋や階段を付けられる。
export function hangPlatform(): Part {
  const w = 1.6,
    top = {
      x0: -w,
      x1: w,
      y0: -w,
      y1: w,
      z: 0.02,
      along: 'x',
      seed: 17,
      short: [2],
      rag: 0.18,
    } as const
  const ends = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const
  return build(
    [-2.1, -2.1, -1.9],
    [2.1, 2.1, 7.1],
    [
      {
        form: join(
          deck(top),
          poles([
            { a: [-1.85, -1.35, -0.18], b: [1.85, -1.35, -0.16], r: 0.11 },
            { a: [-1.85, 0, -0.17], b: [1.85, 0, -0.17], r: 0.09 },
            { a: [-1.85, 1.35, -0.16], b: [1.85, 1.35, -0.18], r: 0.11 },
            { a: [-1.35, -1.85, -0.37], b: [-1.35, 1.85, -0.37], r: 0.1 },
            { a: [1.35, -1.85, -0.37], b: [1.35, 1.85, -0.37], r: 0.1 },
          ]),
          wraps(ends.map(([x, y]) => ({ p: [x * 1.35, y * 1.35, -0.25] as P, r: 0.16, h: 0.3 }))),
          ...ends.map(([x, y], i) =>
            braid(
              [
                [x * 1.5, y * 1.5, -0.3],
                [x * 1.4, y * 1.4, 1.5],
                [x * 0.8, y * 0.8, 3.2],
                [x * 0.12, y * 0.12, 4.5],
              ],
              0.09,
              i + 2,
            ),
          ),
          mane({ x: 0, y: 0, z0: 2.7, z1: 7, r: 0.42, seed: 6, tie: 4.6 }),
          below(
            [
              [-0.8, 0.5, 0.5, 0.22],
              [0.9, -0.4, 1.2, 0],
              [0.2, 0.9, 0.8, 0],
            ],
            12,
          ),
        ),
        floors: [floorOf(top)],
        solids: ends.map(([x, y]) => ({
          x: x * 1.45,
          y: y * 1.45,
          w: 0.26,
          d: 0.26,
          z0: -0.3,
          z1: 2,
          look: false,
          stuff: 'soft',
        })),
      },
    ],
    { moss: 0.35, russet: true, seed: 17 },
  )
}

// 縄の籠。床は z=0.08、径 1.9 m。+y の側の幅 1 m が開く。綱は z=5 まで。
export function hangLift(): Part {
  const r = 0.95
  const weave: Shape = (x, y, z) => {
    const l = Math.hypot(x, y)
    if (l > r + 0.6 || z > 1.7 || z < -0.6) return
    const a = Math.atan2(y, x),
      open = Math.abs(a - half) < 0.56 && z > 0.12,
      wall = r + 0.06 * Math.sin(z * 2.6)
    if (!open) {
      // 縦の枝へ髪を交互に通す。
      const n = 26,
        i = Math.floor((a / TAU + 0.5) * n),
        e = (fract((a / TAU + 0.5) * n) - 0.5) * ((TAU * l) / n),
        row = Math.floor(z / 0.085),
        weft = ((i + row) & 1 ? 0.03 : -0.03) * Math.cos((e / 0.115) * half)
      put(
        Math.max(Math.hypot(e, l - wall) - 0.033, Math.abs(z - 0.5) - 0.62),
        stuff.timber,
        z,
        a,
        0.8,
      )
      put(
        Math.max(
          Math.hypot(l - wall - weft, (fract(z / 0.085) - 0.5) * 0.085) - 0.042,
          Math.abs(z - 0.45) - 0.5,
        ) * 0.9,
        row % 5 === 2 ? stuff.rope : stuff.hair,
        a * 2,
        z,
        chance(row, 2, 4),
      )
    }
    put(Math.max(Math.hypot(l - wall, z - (open ? 0.05 : 1.02)) - 0.07, 0), stuff.timber, a, z, 0.9)
    put(Math.max(l - r + 0.02, Math.abs(z + 0.22) - 0.05), stuff.timber, x, y, 0.4)
  }
  const floor = { x0: -r, x1: r, y0: -r, y1: r, z: 0.08, along: 'x', seed: 5, rag: 0 } as const
  return build(
    [-1.3, -1.3, -1.3],
    [1.3, 1.35, 5.1],
    [
      {
        form: join(
          weave,
          (x, y, z) => {
            if (Math.hypot(x, y) < r) deck(floor)(x, y, z)
          },
          ...[0, 1, 2, 3].map((i) => {
            const a = half / 2 + i * half
            return braid(
              [
                [Math.cos(a) * r, Math.sin(a) * r, 0.9],
                [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 2.1],
                [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 3.4],
              ],
              0.055,
              i + 1,
            )
          }),
          mane({ x: 0, y: 0, z0: 2.5, z1: 5, r: 0.2, seed: 8, tie: 3.45, count: 9 }),
          mane({ x: 0.1, y: -0.2, z0: -1.25, z1: -0.2, r: 0.2, seed: 14, count: 9 }),
        ),
        floors: [{ x: 0, y: 0, w: 1.6, d: 1.75, z: 0.08, stuff: 'wood' }],
        solids: [
          { x: 0, y: -0.93, w: 1.5, d: 0.14, z0: 0, z1: 1.05, look: false, stuff: 'soft' },
          { x: -0.92, y: 0, w: 0.14, d: 1.3, z0: 0, z1: 1.05, look: false, stuff: 'soft' },
          { x: 0.92, y: 0, w: 0.14, d: 1.3, z0: 0, z1: 1.05, look: false, stuff: 'soft' },
        ],
      },
    ],
    { moss: 0.2, seed: 5 },
    0.08,
  )
}
