import { build, dwelling, join, type Shape } from '../bits.ts'
import { chance, clamp, cloud, fract, step } from '../grain.ts'
import type { Part, Solid } from '../part.ts'
import { box, put, rod, slab, stuff } from '../shapes.ts'
import { taper } from './fittings.ts'
import { braid, mane } from './hair-ties.ts'
import { footing, ore, pile } from './mine.ts'
import { tress } from './relics.ts'
import { wall } from './stonework.ts'
import {
  beam,
  boards,
  deck,
  floorOf,
  poles,
  ropes,
  wallOf,
  wraps,
  type P,
  type Pole,
} from './timberwork.ts'
import { skullAt } from './tools.ts'

// 猟師小屋。地面に立つ丸太の家。前に屋根付きの縁側、右に薪と皮の下屋。
export function lodge(): Part {
  const long = 3.3,
    deep = 2.4
  const veranda = {
    x0: -3.4,
    x1: 1.5,
    y0: 2.4,
    y1: 3.95,
    z: 0.16,
    along: 'x',
    seed: 5,
    gone: [13],
    short: [4],
  } as const
  const shelter = {
    a: [5, -1.9],
    b: [5, 0.9],
    z0: -0.2,
    z1: 1.5,
    seed: 8,
    rag: 0.3,
    gone: [2, 3, 8],
  } as const
  return build(
    [-4.2, -3.2, -0.6],
    [5.6, 4.6, 7.8],
    [
      dwelling({
        long,
        deep,
        floors: 1,
        tall: 2.65,
        pitch: 0.86,
        sag: 0.24,
        seed: 52,
        base: 'log',
        upper: 'log',
        roof: 'thatch',
        chimney: true,
        hearth: { side: 1, u: -0.4 },
        plan: [{ cut: 'x', at: 0.9, door: 0.9, wide: 1.15, a: '猟師の居間', b: '毛皮の部屋' }],
        openings: [
          { side: 0, u: -0.6, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
          { side: 0, u: -2.2, z: 1, w: 0.95, h: 0.85, fit: 'open' },
          { side: 0, u: 2.2, z: 1.05, w: 0.8, h: 0.75, fit: 'open' },
          { side: 2, u: 1.2, z: 1.05, w: 0.9, h: 0.75, fit: 'boarded' },
          { side: 3, u: -0.15, z: 0.1, w: 1.15, h: 2.05, fit: 'open' },
        ],
      }),
      footing(long, deep),
      {
        form: join(
          deck(veranda),
          // 縁側の屋根は丸太の柱で受ける。
          deck({
            x0: -3.6,
            x1: 1.75,
            y0: 2.3,
            y1: 4.15,
            z: 2.5,
            along: 'x',
            seed: 9,
            wide: 0.3,
            gone: [6, 7],
            rag: 0.3,
          }),
          poles([
            { a: [-3.25, 3.8, -0.6], b: [-3.2, 3.8, 2.4], r: 0.12 },
            { a: [-0.95, 3.8, -0.6], b: [-0.95, 3.8, 2.4], r: 0.11 },
            { a: [1.35, 3.8, -0.6], b: [1.35, 3.8, 2.4], r: 0.12 },
            { a: [-3.7, 3.8, 2.36], b: [1.85, 3.8, 2.34], r: 0.11 },
            { a: [-3.7, 2.6, 2.42], b: [1.85, 2.6, 2.4], r: 0.08 },
            { a: [-3.25, 3.8, 0.95], b: [-2, 3.8, 0.98], r: 0.05 },
            { a: [-2, 3.8, 0.1], b: [-2, 3.8, 1.05], r: 0.06 },
          ]),
          wraps([
            { p: [-3.2, 3.8, 2.3], r: 0.15 },
            { p: [-0.95, 3.8, 2.3], r: 0.14 },
            { p: [1.35, 3.8, 2.3], r: 0.15 },
          ]),
          // 戸の上の、神の口から取った歯と獣の頭骨。
          (x, y, z) => {
            if (Math.hypot(x + 0.95, y - 4, z - 2.35) < 1.1)
              skullAt(x + 0.95, y - 4.0, z - 2.12, 1.3)
          },
          ropes(
            [-2.6, -2.3, -1.6, 0.1, 0.5].map((x, i) => ({
              a: [x, 3.85, 2.3],
              b: [x, 3.85, 1.55 - 0.25 * chance(i, 1, 3)],
              r: 0.02,
            })),
          ),
          (x, y, z) => {
            ;[-2.6, -2.3, -1.6, 0.1, 0.5].forEach((q, i) => {
              const top = 1.5 - 0.25 * chance(i, 1, 3)
              put(
                rod(x, y, z, [q, 3.85, top], [q + 0.05, 3.87, top - 0.32], 0.055, 0.012),
                stuff.bone,
                z,
                1,
              )
            })
          },
          boards(shelter),
          deck({
            x0: 3.35,
            x1: 5.25,
            y0: -2.2,
            y1: 1.2,
            z: 2.15,
            along: 'y',
            wide: 0.3,
            seed: 12,
            tilt: -0.24,
            rag: 0.24,
            gone: [4],
          }),
          poles([
            { a: [4.95, -1.95, -0.5], b: [4.95, -1.95, 1.7], r: 0.1 },
            { a: [4.95, 1, -0.5], b: [4.95, 1, 1.7], r: 0.1 },
            { a: [4.95, -2.2, 1.62], b: [4.95, 1.2, 1.62], r: 0.085 },
          ]),
          // 積んだ薪。
          (x, y, z) => {
            if (x < 3.4 || x > 4.95 || y < -2.05 || y > -0.75 || z > 1.35) {
              put(Math.max(3.4 - x, x - 4.95, -2.05 - y, y + 0.75, z - 1.35) + 0.02, stuff.bark)
              return
            }
            const row = Math.floor(z / 0.21),
              u = (x + (row & 1) * 0.12) / 0.235,
              i = Math.floor(u),
              id = chance(i, row, 7),
              l = Math.hypot((fract(u) - 0.5) * 0.235, (fract(z / 0.21) - 0.5) * 0.21)
            const d = Math.max(
              l - 0.1 - 0.012 * id,
              Math.abs(y + 1.4) - 0.52 - 0.08 * id,
              z - 1.2 + 0.5 * chance(i, 3, 2) * (x > 4.4 ? 1 : 0),
            )
            put(d, l < 0.075 ? stuff.wood : stuff.bark, y > -1.4 ? l * 6 : y, i, 0.6 + 0.4 * id)
          },
          // 張って乾かす皮。
          poles([
            { a: [2.05, 3.05, -0.3], b: [2.1, 2.75, 2.1], r: 0.06 },
            { a: [3.35, 3.05, -0.3], b: [3.3, 2.75, 2.05], r: 0.06 },
            { a: [1.95, 2.8, 1.9], b: [3.45, 2.8, 1.88], r: 0.055 },
            { a: [1.95, 3.02, 0.35], b: [3.45, 3.02, 0.37], r: 0.05 },
          ]),
          (x, y, z) => {
            const p = x - 2.7,
              q = z - 1.12,
              a = Math.atan2(q, p),
              edge = 0.56 + 0.1 * Math.cos(a * 4 + 0.7) + 0.05 * Math.sin(a * 9)
            put(
              Math.max(
                Math.hypot(p, q * 0.86) - edge,
                Math.abs(y - 3.06 + 0.13 * z + 0.05 * Math.sin(p * 4)) - 0.045,
              ) * 0.8,
              stuff.skin,
              p * 2,
              q * 2,
            )
          },
        ),
        floors: [floorOf(veranda)],
        solids: [
          wallOf(shelter),
          { x: 4.18, y: -1.4, w: 1.5, d: 1.15, z0: 0, z1: 1.2, stuff: 'wood', look: false },
          { x: 2.7, y: 2.95, w: 1.5, d: 0.3, z0: 0, z1: 1.8, stuff: 'soft' },
          ...[-3.25, -0.95, 1.35].map((x): Solid => ({
            x,
            y: 3.8,
            w: 0.24,
            d: 0.24,
            z0: 0,
            z1: 2.4,
            look: false,
            stuff: 'wood',
          })),
          {
            x: -2.6,
            y: 3.8,
            w: 1.3,
            d: 0.12,
            z0: 0,
            z1: 1,
            look: false,
            open: true,
            stuff: 'wood',
          },
        ],
      },
    ],
    { moss: 0.5, ivy: 0.14, russet: true, seed: 52 },
  )
}

// 炭焼き窯。土と石の丸い窯。口は +y、煙の穴は上。中へは入れない。
export function kiln(): Part {
  const r = 1.75
  const dome: Shape = (x, y, z) => {
    const l = Math.hypot(x, y),
      a = Math.atan2(y, x),
      wide = r * (1 - 0.02 * Math.sin(a * 3)),
      tall = 2.35
    const n = Math.hypot(l / wide, Math.max(0, z) / tall),
      d = (n - 1) * 1.45 + (cloud(x * 1.6, y * 1.6, z * 1.6) - 0.5) * 0.16
    if (d > 0.5) {
      put(d - 0.1, stuff.earth)
      return
    }
    const row = Math.floor(z / 0.34),
      k = (a * wide) / 0.52 + (row & 1) * 0.5,
      id = chance(Math.floor(k), row, 9),
      edge = Math.min(
        Math.abs(fract(k) - 0.5) < 0.44 ? 1 : 0,
        Math.abs(fract(z / 0.34) - 0.5) < 0.42 ? 1 : 0,
      )
    // 下は石積み、上は土で塗り固めてある。剥げた所に石が覗く。
    const stony =
      z < 0.62 + 0.5 * cloud(a * 1.4, 2, 5) || cloud(x * 1.1 + 4, y * 1.1, z * 1.1) > 0.66
    const mouth = Math.max(Math.abs(x) - 0.47, z - 0.75 - Math.sqrt(Math.max(0, 0.22 - x * x)), -y),
      hole = Math.hypot(x + 0.1, y) - 0.24
    const open = Math.min(mouth, z > 1.6 ? hole : 9)
    const out = Math.max(
      d - (stony ? 0.02 * edge + 0.05 * (id - 0.5) : 0.05),
      -0.6 - z,
      0.06 - open,
    )
    if (stony) put(out, stuff.stone, x, z, edge ? id * 0.86 : -1)
    else put(out, stuff.earth)
    if (d > -0.4) return
    put(
      Math.max(d + 0.45, z - 0.3 - 0.25 * cloud(x * 3, y * 3, 2)),
      cloud(x * 4, y * 4, z * 4) > 0.5 ? stuff.vein : stuff.hide,
    )
  }
  return build(
    [-2.7, -2.2, -0.6],
    [2.7, 3, 3.1],
    [
      {
        form: join(
          dome,
          // 口の石枠。
          ...[-0.62, 0.62].map((x) =>
            beam(x - 0.17, 1.3, -0.4, x + 0.17, 1.95, 0.78, stuff.stone, x > 0 ? 0.6 : 0.95),
          ),
          (x, y, z) => {
            const l = Math.hypot(x, z - 0.74),
              a = Math.atan2(z - 0.74, x),
              k = Math.floor((a / Math.PI) * 5)
            put(
              Math.max(
                Math.abs(l - 0.62) - 0.17 - 0.03 * chance(k, 2, 4),
                Math.abs(y - 1.62) - 0.32,
                0.72 - z,
                0.035 - Math.abs(fract((a / Math.PI) * 5) - 0.0) * 0.4,
              ),
              stuff.stone,
              x,
              y,
              0.2 + 0.7 * chance(k, 1, 4),
            )
          },
          poles(
            [0, 1, 2, 3, 4, 5].map((i): Pole => {
              const y = 0.55 - (i % 3) * 0.24 + (i > 2 ? -0.12 : 0),
                z = 0.12 + (i > 2 ? 0.21 : 0)
              return {
                a: [1.65 + 0.1 * chance(i, 1, 2), y - 1.2, z],
                b: [2.5, y + 0.2, z + 0.02],
                r: 0.105,
                stuff: stuff.bark,
              }
            }),
          ),
          ore(pile(-1.05, 2.25, 0.5, 0.4, 0.28, 16, 4, { size: 0.75, lit: [] })),
          // 灰を掻く鋤。
          poles([
            { a: [1.05, 2.35, 0], b: [1, 1.72, 1.6], r: 0.035, s: 0.9 },
            { a: [1.05, 2.37, 0], b: [1.04, 2.27, 0.3], r: 0.09, t: 0.07, stuff: stuff.iron },
          ]),
        ),
        solids: [
          { x: 0, y: 0, w: 3.2, d: 2.4, z0: 0, z1: 2, stuff: 'stone' },
          { x: 0, y: 0, w: 2.4, d: 3.3, z0: 0, z1: 2, stuff: 'stone' },
          { x: 2.1, y: -0.4, w: 0.9, d: 1.6, z0: 0, z1: 0.45, stuff: 'wood', look: false },
        ],
        glows: [{ x: 0, y: 1.7, z: 0.5, kind: 'fire', power: 1.4, reach: 6 }],
      },
    ],
    { moss: 0.4, grass: 0.2, russet: true, seed: 8 },
  )
}

const mound: Shape = (x, y, z) => {
  const far = Math.max(Math.abs(x) - 3.2, Math.abs(y + 0.4) - 2.3, z - 3.3)
  if (far > 0.5) {
    put(far - 0.1, stuff.earth)
    return
  }
  const h =
      3.05 - 0.36 * x * x - (y > -0.6 ? 0.6 : 0.42) * (y + 0.6) ** 2 + (cloud(x, y, 4) - 0.5) * 0.6,
    bore = Math.max(Math.abs(x) - 1.12, z - 2.35 + 0.35 * x * x, -2.05 - y)
  put(Math.max((z - h) * 0.45, -0.5 - z, 0.02 - bore, Math.abs(y + 0.4) - 2.3), stuff.earth)
  put(Math.max(box(x, y + 1.98, z - 1.1, 1.3, 0.08, 1.5), (z - h) * 0.45 + 0.05), stuff.dark)
}
// 根元の洞窟への下り口。入口は +y、幅 2 m。縁の石段を二段上がり、中で下りる。奥 y=-1.9 で地下へつなぐ。
export function rootStair(): Part {
  const roots: Shape = join(
    ...(
      [
        [
          [-2.9, 1.9, -0.4],
          [-2.2, 1.2, 0.9],
          [-1.55, 0.5, 2.3],
          [-0.6, 0, 3.35],
          [0.1, -0.4, 4.4],
        ],
        [
          [2.8, 1.7, -0.4],
          [2.1, 1.15, 1.1],
          [1.5, 0.45, 2.45],
          [0.7, 0, 3.4],
          [0.2, -0.4, 4.4],
        ],
        [
          [-3.3, 0.1, -0.4],
          [-2.5, -0.1, 1],
          [-1.5, -0.4, 2.5],
          [-0.3, -0.5, 3.6],
          [0, -0.5, 4.5],
        ],
        [
          [3.3, 0, -0.4],
          [2.45, -0.2, 1.2],
          [1.5, -0.5, 2.6],
          [0.4, -0.6, 3.6],
          [0.1, -0.5, 4.5],
        ],
        [
          [-2.7, -2, -0.4],
          [-1.9, -1.6, 1.2],
          [-1, -1.1, 2.7],
          [-0.1, -0.7, 4.2],
        ],
        [
          [2.6, -2.1, -0.4],
          [1.8, -1.6, 1.3],
          [0.9, -1.1, 2.7],
          [0.2, -0.7, 4.2],
        ],
        [
          [-1.75, 1.35, 2],
          [-0.7, 1, 2.75],
          [0.5, 0.95, 2.7],
          [1.7, 1.3, 1.9],
        ],
        [
          [-1.5, 1.2, -0.3],
          [-1.42, 1.05, 1.1],
          [-1.05, 0.8, 2.4],
          [-0.2, 0.3, 3.2],
        ],
        [
          [1.5, 1.15, -0.3],
          [1.38, 1, 1.2],
          [1.1, 0.75, 2.4],
          [0.4, 0.2, 3.2],
        ],
      ] as const satisfies readonly (readonly P[])[]
    ).map((q, i) => braid(q, 0.36 - 0.022 * i, i + 2, 0.55)),
  )
  // 縁へ上がり、中へ下りる石段。
  const treads = [
    { y: 1.95, d: 0.42, z: 0.2 },
    { y: 1.5, d: 0.52, z: 0.4 },
    { y: 0.95, d: 0.6, z: 0.4 },
    { y: 0.38, d: 0.54, z: 0.2 },
  ]
  const tread: Shape = (x, y, z) => {
    treads.forEach((t, k) => {
      const i = Math.floor((x + 0.2 * k) / 0.72),
        e = Math.abs(fract((x + 0.2 * k) / 0.72) - 0.5) * 0.72,
        id = chance(i, k, 6)
      put(
        Math.max(
          slab(0, y - t.y, z - (t.z - 0.45) / 2 - 0.0, 1, t.d / 2, (t.z + 0.45) / 2, 0.03),
          Math.abs(x) - 1.12,
          e - 0.345,
        ) +
          0.03 * id * (z > t.z - 0.05 ? 1 : 0),
        stuff.stone,
        x,
        y,
        id * 0.86,
      )
    })
    put(
      Math.max(Math.abs(x) - 1.15, Math.abs(y + 0.9) - 1.1, z - 0.02, -0.4 - z),
      stuff.rubble,
      x,
      y,
      0.1,
    )
  }
  return build(
    [-3.9, -3, -0.6],
    [3.9, 2.8, 5],
    [
      {
        form: join(
          mound,
          roots,
          tread,
          mane({ x: 0.1, y: -0.5, z0: 3.4, z1: 5, r: 0.5, seed: 5, count: 12 }),
          mane({ x: -0.75, y: 1.02, z0: 1.6, z1: 2.8, r: 0.12, seed: 8, count: 6 }),
          mane({ x: 0.45, y: 1, z0: 1.95, z1: 2.8, r: 0.1, seed: 11, count: 6 }),
        ),
        floors: treads.map((t) => ({
          x: 0,
          y: t.y,
          w: 2.1,
          d: t.d + 0.06,
          z: t.z,
          stuff: 'stone' as const,
        })),
        // 中は暗いので、ツタを生やさない。
        shelter: (x, y, z) => Math.abs(x) < 1.25 && y < 0.7 && y > -2.2 && z < 2.6,
        solids: [
          { x: -1.85, y: -0.3, w: 1.4, d: 3.4, z0: -0.6, z1: 2.6, stuff: 'stone' },
          { x: 1.85, y: -0.3, w: 1.4, d: 3.4, z0: -0.6, z1: 2.6, stuff: 'stone' },
          { x: 0, y: -0.7, w: 2.6, d: 2.4, z0: 2.45, z1: 3.6, stuff: 'stone' },
          { x: 0, y: -2.2, w: 3, d: 0.4, z0: -0.6, z1: 2.8, stuff: 'stone' },
          { x: -2.4, y: 1.4, w: 0.9, d: 0.5, z0: 0, z1: 1, turn: 0.75, stuff: 'soft', look: false },
          {
            x: 2.35,
            y: 1.35,
            w: 0.9,
            d: 0.5,
            z0: 0,
            z1: 1,
            turn: -0.75,
            stuff: 'soft',
            look: false,
          },
        ],
      },
    ],
    { moss: 0.5, ivy: 0.12, grass: 0.24, russet: true, seed: 9 },
  )
}

// 幹に抱かれた祠。髪の幹の裂け目に、石の小さな正面が埋まっている。正面は +y、棚の高さ z=1。
export function chapelTree(): Part {
  const r = 1.5,
    front = 1.72
  const hair = tress({ r, tall: 6.4, seed: 14, locks: 5 })
  const trunk: Shape = (x, y, z) => {
    // 龕の奥行きを空ける。芯は見えないので塗りつぶす。
    const hollow = Math.min(0.6 - Math.abs(x), y - 0.85, z - 0.95, 3.1 - z)
    if (hollow > 0) put(hollow + 0.02, stuff.hair)
    else if (Math.hypot(x, y + 0.3) < 0.85 && z < 6) put(-0.3, stuff.dark)
    else hair(x, y, z)
  }
  const niche: Shape = (x, y, z) => {
    // 尖った屋根と、石の葺き板。
    const p = Math.abs(x),
      slope = (z - 3.85 + p * 1.25) * 0.625
    const row = Math.floor((p * 0.78 + 4) / 0.3),
      k = y / 0.34 + (row & 1) * 0.5,
      id = chance(Math.floor(k), row, x > 0 ? 3 : 5)
    put(
      Math.max(
        Math.abs(slope) - 0.07 - 0.03 * fract((p * 0.78 + 4) / 0.3),
        y - front - 0.42,
        0.4 - y,
        p - 1.35,
      ),
      stuff.slate,
      fract(k),
      fract((p * 0.78 + 4) / 0.3),
      clamp(0.3 + 0.6 * id),
    )
    put(
      Math.max(Math.abs(slope + 0.16) - 0.07, Math.abs(y - front - 0.32) - 0.07, p - 1.3),
      stuff.timber,
      p,
      z,
      0.8,
    )
    // 中の龕。青く塗られ、奥に骨の像が立つ。
    if (p < 0.62 && z > 0.9 && z < 3 && y > 0.7 && y < front + 0.1) {
      put(Math.max(Math.abs(y - 0.95) - 0.06, p - 0.6), stuff.plaster, x, z, 0.4)
      const h = z - 1.02
      put(
        Math.max(
          Math.hypot(x, y - 1.28) -
            0.2 +
            0.09 * step(0.2, 0.8, h) -
            0.04 * Math.cos(Math.atan2(y - 1.28, x) * 7),
          -h,
          h - 0.82,
        ),
        stuff.bone,
        z,
        1,
      )
      skullAt(x, y - 1.3, z - 1.8, 0.95)
      put(
        Math.max(Math.abs(Math.hypot(x, z - 1.98) - 0.27) - 0.025, Math.abs(y - 1.18) - 0.03),
        stuff.iron,
        0,
        0,
        1,
      )
    }
  }
  const step1 = { x: 0, y: 2.45, w: 2, d: 0.7, z: 0.2 }
  return build(
    [-3.2, -3.1, -0.4],
    [3.2, 3.5, 6.6],
    [
      wall({
        a: [-1.05, front - 0.2],
        b: [1.05, front - 0.2],
        z0: -0.4,
        z1: 3.75,
        thick: 0.5,
        seed: 6,
        tall: 0.4,
        wide: 0.62,
        drop: (u) => Math.abs(u - 1.05) * 1.25 + 0.1,
        holes: [{ u: 1.05, z: 1, w: 1.05, h: 1.95, arch: 'point', open: true }],
      }),
      {
        form: join(
          trunk,
          niche,
          // 正面を抱え込む髪。
          braid(
            [
              [-1.9, 1.3, -0.2],
              [-1.45, 1.75, 1.2],
              [-1.35, 1.7, 2.5],
              [-1.5, 1.2, 4],
              [-0.7, 1, 5.2],
            ],
            0.24,
            3,
            0.7,
          ),
          braid(
            [
              [1.9, 1.25, -0.2],
              [1.4, 1.75, 1],
              [1.42, 1.7, 2.3],
              [1.2, 1.35, 4.1],
              [0.5, 1.05, 5.4],
            ],
            0.26,
            6,
            0.7,
          ),
          braid(
            [
              [-1.4, 1.75, 2.9],
              [-0.6, 2.05, 3.65],
              [0.3, 1.95, 4.05],
              [1.2, 1.5, 4.5],
            ],
            0.12,
            8,
          ),
          beam(-0.72, front - 0.05, 0.86, 0.72, front + 0.34, 1, stuff.dressed, 0.7),
          beam(-1, 2.1, -0.3, 1, 2.8, 0.2, stuff.stone, 0.5),
          (x, y, z) => {
            if (Math.abs(x) > 1 || Math.abs(y - 2) > 0.8 || z > 1.6) return
            for (const [a, b, h] of [
              [-0.52, 1.88, 0.26],
              [-0.36, 1.95, 0.16],
              [0.45, 1.9, 0.22],
              [0.58, 1.8, 0.12],
              [0.24, 1.97, 0.1],
            ] as const)
              taper(x - a, y - b, z - 1, 0.035, h)
          },
          // 供えられた髪の輪と布。
          braid(
            [
              [-0.85, 2.02, 2.4],
              [-0.5, 2.1, 2.05],
              [0, 2.12, 2.0],
              [0.5, 2.1, 2.1],
              [0.85, 2.02, 2.45],
            ].map(([x, y, z]) => [x!, y!, z! + 1.0] as const),
            0.05,
            2,
          ),
          (x, y, z) => {
            for (const [a, l, id] of [
              [-0.35, 0.62, 0.9],
              [0.3, 0.45, 0.3],
            ] as const) {
              const w = 3.02 - z
              if (w > -0.1 && w < 1)
                put(
                  Math.max(
                    Math.abs(x - a - 0.03 * Math.sin(w * 8)) - 0.06,
                    -w,
                    w - l,
                    Math.abs(y - 2.13 - 0.03 * Math.sin(w * 6)) - 0.02,
                  ) * 0.8,
                  id > 0.5 ? stuff.cloth : stuff.linen,
                  x,
                  z,
                  0.8,
                )
            }
          },
        ),
        floors: [{ ...step1, stuff: 'stone' }],
        solids: [
          { x: 0, y: 0, w: 3, d: 3, z0: -0.4, z1: 7, stuff: 'soft' },
          { x: 0, y: 1.6, w: 2.7, d: 0.7, z0: -0.4, z1: 3.4, stuff: 'stone' },
        ],
        // 龕の前にツタを生やさない。
        shelter: (x, y, z) => Math.abs(x) < 0.95 && y > 0.6 && y < 2.9 && z > 0.15 && z < 3.3,
        glows: [
          { x: -0.4, y: 2.05, z: 1.35, kind: 'candle', power: 1.2, reach: 5 },
          { x: 0.5, y: 2, z: 1.3, kind: 'candle', power: 0.8, reach: 4 },
        ],
      },
    ],
    { moss: 0.4, ivy: 0.14, russet: true, seed: 14 },
  )
}
