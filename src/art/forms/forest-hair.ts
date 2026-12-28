import { build, join, within, type Shape } from '../bits.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import type { Part } from '../part.ts'
import { egg, put, rod, stuff } from '../shapes.ts'
import { braid, mane } from './hair-ties.ts'
import { ore } from './mine.ts'
import { cords, curtain, curve, type Cord } from './relics.ts'
import { poles, wraps, type P } from './timberwork.ts'
import { skullAt } from './tools.ts'

const half = Math.PI / 2
const TAU = Math.PI * 2

// 髪が編まれて塞いだ道。幅 4 m、高さ 3.9 m。
export function hairGate(): Part {
  const n = 7
  // 斜めの束を交互に前後へ通して編む。
  const weave: Cord[] = [-1, 1].flatMap((way) =>
    Array.from({ length: n + 3 }, (_, i): Cord => {
      const start = -2 + ((i - 1.5) * 4) / n,
        q = (k: number) => chance(i, k, way + 6)
      const points: P[] = []
      for (let k = 0; k <= 8; k++) {
        const t = k / 8,
          x = start + way * (t - 0.5) * 3.1 + 0.12 * Math.sin(k * 1.7 + i),
          z = 0.02 + t * (3.2 + 0.5 * q(2))
        points.push([
          clamp(x, -2.05, 2.05),
          way * 0.13 * (k & 1 ? 1 : -1) * (i & 1 ? 1 : -1) + 0.08 * (q(k + 5) - 0.5),
          z,
        ])
      }
      return {
        path: curve(points, 2),
        r: 0.13 + 0.05 * q(1),
        end: 0.085,
        stuff: stuff.hair,
        s: q(3),
      }
    }),
  )
  return build(
    [-2.7, -0.95, -0.4],
    [2.7, 0.95, 4.2],
    [
      {
        form: join(
          cords(weave, 0.05),
          braid(
            [
              [-2.1, 0, -0.3],
              [-2.2, 0.08, 1.4],
              [-2, 0, 3],
              [-1.1, 0, 3.7],
              [0.2, 0.05, 3.5],
              [1.4, 0, 3.75],
              [2.05, 0, 2.9],
              [2.2, -0.05, 1.3],
              [2.1, 0, -0.3],
            ],
            0.25,
            3,
            0.8,
          ),
          braid(
            [
              [-2, 0.18, 1.15],
              [-0.7, 0.32, 1.5],
              [0.6, 0.3, 1.2],
              [2, 0.2, 1.6],
            ],
            0.13,
            6,
          ),
          braid(
            [
              [-2, 0.18, 2.5],
              [-0.5, 0.3, 2.15],
              [0.8, 0.32, 2.45],
              [2, 0.2, 2.2],
            ],
            0.12,
            9,
          ),
          mane({ x: -1.1, y: 0.28, z0: 1.7, z1: 3.55, r: 0.2, seed: 5, count: 9 }),
          mane({ x: 0.9, y: 0.3, z0: 2, z1: 3.5, r: 0.18, seed: 8, count: 8 }),
          mane({ x: 1.7, y: 0.26, z0: 1, z1: 3.3, r: 0.2, seed: 12, count: 9 }),
          // 結び目に編み込まれた骨と、赤い布。
          (x, y, z) => {
            if (Math.hypot(x + 0.15, y - 0.4, z - 1.85) < 0.9)
              skullAt(x + 0.15, y - 0.42, z - 1.68, 1.15)
            for (const [a, b, h] of [
              [-1.35, 1.35, 0.3],
              [1.1, 1.3, -0.35],
              [0.75, 2.35, 0.5],
            ] as const)
              put(
                rod(x, y, z, [a - 0.22, 0.42, b - h * 0.4], [a + 0.22, 0.42, b + h * 0.4], 0.042),
                stuff.bone,
                x,
                1,
              )
            for (const [a, b] of [
              [-0.75, 1.42],
              [1.45, 1.45],
            ] as const) {
              const w = b - z
              put(
                Math.max(
                  Math.abs(x - a - 0.05 * Math.sin(w * 6)) - 0.075,
                  -w,
                  w - 0.8 + 0.12 * Math.sin(x * 40),
                  Math.abs(y - 0.42 - 0.04 * Math.sin(w * 5)) - 0.022,
                ) * 0.8,
                stuff.cloth,
                x,
                z,
                0.7,
              )
            }
          },
        ),
        solids: [{ x: 0, y: 0, w: 4.4, d: 0.6, z0: 0, z1: 3.6, stuff: 'soft' }],
      },
    ],
    { moss: 0.3, ivy: 0.05, russet: true, seed: 7 },
    0.08,
  )
}
const loop = (seed: number, r: number, thick: number): Shape => {
  const a = seed * 2.1,
    tilt = 0.5 + 0.9 * chance(seed, 1, 4)
  const points = Array.from({ length: 9 }, (_, i): P => {
    const t = (i / 8) * TAU,
      x = Math.cos(t) * r,
      y = Math.sin(t) * r * Math.cos(tilt),
      z = Math.sin(t) * r * Math.sin(tilt)
    return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0.68 + z * 0.8]
  })
  return braid(points, thick, seed, 0.8)
}
// 結び目。ほどけない髪の玉。径 1.7 m。
export function hairKnot(): Part {
  return build(
    [-1.5, -1.5, -0.3],
    [1.5, 1.5, 1.85],
    [
      {
        form: join(
          (x, y, z) => put(egg(x, y, z - 0.62, 0.56, 0.56, 0.56), stuff.hair, z, x, 0.3),
          ...[1, 2, 3, 4, 5, 6].map((i) =>
            loop(i, 0.55 + 0.07 * chance(i, 2, 3), 0.17 + 0.04 * chance(i, 3, 3)),
          ),
          ...[0, 2, 3].map((i) => {
            const a = i * 1.3 + 0.4,
              c = Math.cos(a),
              s = Math.sin(a)
            return braid(
              [
                [c * 0.5, s * 0.5, 0.55],
                [c * 0.82, s * 0.82, 0.12],
                [c * 1.1 + s * 0.2, s * 1.1 - c * 0.2, 0.05],
                [c * 1.15 + s * 0.6, s * 1.15 - c * 0.6, 0.03],
              ],
              0.065,
              i,
            )
          }),
        ),
        solids: [{ x: 0, y: 0, w: 1.4, d: 1.4, z0: 0, z1: 1.3, stuff: 'soft', look: false }],
      },
    ],
    { moss: 0.3, russet: true, seed: 6 },
    0.08,
  )
}
// 垂れて道を隠す髪。幅 3 m、高さ 3.6 m。間を掻き分けて通れるので、体は止めない。
export const hairCurtain = (): Part =>
  build(
    [-2, -1, -0.1],
    [2, 1.1, 4],
    [
      {
        form: join(
          curtain(1.45, 3.55, 46, 0.07, 7),
          braid(
            [
              [-1.85, 0, 3.75],
              [-0.7, 0.05, 3.55],
              [0.6, -0.04, 3.6],
              [1.85, 0, 3.8],
            ],
            0.17,
            4,
          ),
          braid(
            [
              [-1.6, 0.1, 3.6],
              [-0.8, 0.22, 3.05],
              [0, 0.18, 3.5],
            ],
            0.08,
            7,
          ),
          braid(
            [
              [0.2, 0.18, 3.5],
              [0.9, 0.24, 2.95],
              [1.6, 0.1, 3.6],
            ],
            0.08,
            9,
          ),
        ),
      },
    ],
    { moss: 0.25, russet: true, seed: 4 },
    0.08,
  )

const hoop = (y: number, i: number): Shape => {
  const q = (k: number) => chance(i, k, 5) - 0.5
  return braid(
    [
      [-1.85 + q(1) * 0.2, y + q(2) * 0.3, -0.4],
      [-1.62, y + q(3) * 0.2, 1.1],
      [-1.2, y + q(4) * 0.4, 2.35 + q(5) * 0.2],
      [0.05 + q(6) * 0.3, y + q(7) * 0.4, 3.02 + q(8) * 0.2],
      [1.22, y + q(9) * 0.4, 2.3],
      [1.64, y + q(10) * 0.2, 1.05],
      [1.88 + q(11) * 0.2, y + q(12) * 0.3, -0.4],
    ],
    0.2 + 0.07 * (q(13) + 0.5),
    i,
    0.7,
  )
}
// 腰から下は、束の後ろを土が埋める。
const bank: Shape = (x, y, z) => {
  const h =
    1.3 +
    1.1 * (cloud(y * 0.9, x * 0.9, 3) - 0.5) -
    Math.max(0, Math.abs(x) - 1.75) * (1.5 + 1.2 * cloud(y * 0.7, x, 8))
  put(Math.max(1.62 - Math.abs(x), z - h, Math.abs(y) - 2.02, -0.5 - z) * 0.7, stuff.earth)
}
// 髪の根のトンネル。通路は y の向きに 4 m、内側の幅 2.5 m、高さ 2.7 m。端 y=±2 で継げる。
export function hairTunnel(): Part {
  const ribs = [-1.75, -1.02, -0.3, 0.42, 1.12, 1.78]
  const along: Cord[] = Array.from({ length: 17 }, (_, i) => {
    const t = (i + 0.5) / 17,
      a = Math.PI * (1.02 - 1.04 * t),
      q = (k: number) => chance(i, k, 9) - 0.5
    const at = (y: number, k: number): P => {
      const b = a + q(k) * 0.16,
        lift = 1.05,
        x = Math.cos(b) * 1.78,
        z = lift + Math.sin(b) * 1.95
      return [
        x,
        y,
        z < lift
          ? lift * (1 - 1.1 * Math.abs(b - (b > half ? Math.PI : 0))) - 0.2 * Math.abs(q(k + 5))
          : z,
      ]
    }
    return {
      path: curve([at(-2, 20), at(-1, 1), at(0, 2), at(1, 3), at(2, 20)], 2),
      r: 0.17 + 0.09 * (q(4) + 0.5),
      stuff: stuff.hair,
      s: q(6) + 0.5,
    }
  })
  return build(
    [-2.7, -2, -0.4],
    [2.7, 2, 3.7],
    [
      {
        form: join(
          within([-2.2, -2.2, -0.4], [2.2, 2.2, 3.5], cords(along, 0.06)),
          ...ribs.map(hoop),
          bank,
          mane({ x: -0.5, y: 0.7, z0: 1.95, z1: 2.95, r: 0.12, seed: 3, count: 6 }),
          mane({ x: 0.75, y: -0.9, z0: 1.9, z1: 2.7, r: 0.12, seed: 6, count: 6 }),
        ),
        solids: [
          { x: -1.85, y: 0, w: 0.95, d: 4, z0: -0.4, z1: 2.2, stuff: 'soft' },
          { x: 1.85, y: 0, w: 0.95, d: 4, z0: -0.4, z1: 2.2, stuff: 'soft' },
          { x: 0, y: 0, w: 2.6, d: 4, z0: 2.72, z1: 3.3, stuff: 'soft' },
        ],
      },
    ],
    { moss: 0.4, ivy: 0.08, russet: true, seed: 11 },
  )
}

// 髪に吊られた口の房。唇が開き、歯の奥は暗い。いちばん低い口は z=0.9。
type Mouth = { x: number; y: number; z: number; r: number; turn: number; open: number; top: number }
export function mouthCluster(): Part {
  const list: Mouth[] = [
    { x: 0, y: 0.32, z: 1.72, r: 0.5, turn: 0.1, open: 0.55, top: 4.3 },
    { x: -0.78, y: 0.15, z: 2.35, r: 0.38, turn: -0.6, open: 0.35, top: 4.4 },
    { x: 0.76, y: 0.2, z: 2.45, r: 0.41, turn: 0.55, open: 0.7, top: 4.35 },
    { x: 0.45, y: 0.45, z: 1.02, r: 0.28, turn: 0.4, open: 0.4, top: 4.2 },
    { x: -0.5, y: 0.4, z: 1.18, r: 0.24, turn: -0.35, open: 0.2, top: 4.2 },
    { x: 0.05, y: -0.45, z: 2.1, r: 0.46, turn: Math.PI, open: 0.5, top: 4.4 },
    { x: 0.02, y: 0.1, z: 3.05, r: 0.36, turn: 0.2, open: 0.25, top: 4.4 },
    { x: -0.65, y: -0.35, z: 1.55, r: 0.3, turn: 2.6, open: 0.6, top: 4.3 },
  ]
  const lips: Shape = (x, y, z) => {
    for (const m of list) {
      const a = x - m.x,
        b = y - m.y,
        h = z - m.z,
        far = Math.hypot(a, b, h) - m.r * 1.35
      if (far > 0.3) {
        put(far, stuff.flesh)
        continue
      }
      // 口は turn=0 で +y を向く。
      const c = Math.cos(m.turn),
        s = Math.sin(m.turn),
        p = (a * c - b * s) / m.r,
        q = (b * c + a * s) / m.r,
        w = h / m.r
      const gap = m.open * 0.5 * Math.sqrt(Math.max(0, 1 - (p / 0.78) ** 2)),
        slit = Math.max(Math.abs(p) - 0.78, Math.abs(w) - gap),
        body = Math.hypot(p, q * 1.25, w * 1.12 + (w > 0 ? 0 : 0.05)) - 1
      const lip = Math.max(0, 1 - Math.abs(slit - 0.13) / 0.16),
        front = q > 0
      const skin = front
        ? body - 0.13 * lip * (1 - 0.35 * Math.abs(p)) + 0.02 * Math.sin(p * 26) * lip
        : body
      const line = cloud(p * 2.4, w * 2.4, m.r * 9)
      if (front && slit < 0) {
        put(Math.max(body + 0.42, slit) * m.r, stuff.dark)
        // 上下の歯。
        const i = Math.floor(p / 0.17),
          e = (fract(p / 0.17) - 0.5) * 0.17,
          long = 0.13 + 0.12 * chance(i, 1, Math.round(m.r * 99)),
          t = gap - Math.abs(w)
        if (chance(i, w > 0 ? 3 : 4, Math.round(m.r * 77)) > 0.14)
          put(
            Math.max(
              Math.abs(e) - 0.065 * (1 - (0.5 * t) / long),
              t - long,
              -t - 0.1,
              Math.abs(q - 0.66 * Math.sqrt(Math.max(0.1, 1 - p * p))) - 0.07,
            ) * m.r,
            stuff.bone,
            z,
            1,
          )
      } else if (lip > 0.15 && front) put(skin * m.r * 0.7, stuff.flesh, w * 2, p * 1.5, 0.3)
      else put(skin * m.r * 0.7, line > 0.62 ? stuff.gore : stuff.skin, p * 2, w * 2)
      // 結ばれた首。
      put(
        Math.max(Math.hypot(p, q) - 0.3 - Math.max(0, 1.25 - w) * 0.5, Math.abs(w - 1.12) - 0.2) *
          m.r *
          0.7,
        stuff.flesh,
        z,
        p,
        0.6,
      )
    }
  }
  return build(
    [-1.6, -1.35, -0.1],
    [1.6, 1.35, 5.2],
    [
      {
        form: join(
          lips,
          ...list.map((m, i) =>
            braid(
              [
                [m.x, m.y, m.z + m.r * 1.05],
                [m.x * 0.85, m.y * 0.8, (m.z + m.top) / 2],
                [m.x * 0.35, m.y * 0.35, m.top],
              ],
              0.055 + 0.03 * m.r,
              i + 1,
            ),
          ),
          mane({ x: 0, y: 0, z0: 2.6, z1: 5.1, r: 0.5, seed: 4, tie: 4.4, count: 14 }),
          mane({ x: 0.3, y: 0, z0: 0.35, z1: 1.4, r: 0.12, seed: 9, count: 6 }),
          mane({ x: -0.3, y: 0.05, z0: 0.2, z1: 1.3, r: 0.12, seed: 13, count: 6 }),
          wraps(list.map((m) => ({ p: [m.x, m.y, m.z + m.r * 1.2] as P, r: m.r * 0.32, h: 0.09 }))),
          // 垂れた涎と血。
          (x, y, z) => {
            put(rod(x, y, z, [0.02, 0.72, 1.45], [0.03, 0.74, 1.0], 0.028, 0.012), stuff.gore)
            put(rod(x, y, z, [0.92, 0.5, 2.15], [0.93, 0.52, 1.7], 0.026, 0.012), stuff.gore)
            put(
              Math.max(
                Math.hypot(x, (y - 0.7) * 1.3) - 0.42 - 0.12 * Math.sin(Math.atan2(y, x) * 5),
                Math.abs(z) - 0.025,
              ),
              stuff.gore,
            )
          },
        ),
        solids: [{ x: 0, y: 0, w: 1.5, d: 1.2, z0: 0.8, z1: 3.4, stuff: 'flesh', look: false }],
      },
    ],
    { moss: 0.05, seed: 3 },
    0.08,
  )
}

const straw = (a: P, b: P, r: number, t: number, seed: number): Shape => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  return (x, y, z) => {
    const d = rod(x, y, z, a, b, r, t)
    if (d > 0.3) {
      put(d - 0.08, stuff.thatch)
      return
    }
    const e =
        ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / l,
      turn = Math.atan2(y - a[1], x + z * 0.5 - a[0]) * 6
    const strand = chance(Math.floor(turn * 2.2), 3, seed)
    put(
      Math.max(d - 0.05 * strand - 0.035 * Math.sin(e * 9), e - l - 0.1 * strand + 0.02),
      stuff.thatch,
      e,
      turn * 0.2,
      0.2 + 0.6 * strand,
    )
  }
}
// 藁と髪の人形。杭に縛られ、顔に皮の袋を被る。高さ 2.5 m。
export function effigy(): Part {
  return build(
    [-1.35, -0.7, -0.5],
    [1.35, 0.8, 2.95],
    [
      {
        form: join(
          poles([
            { a: [0, -0.16, -0.5], b: [0.05, -0.16, 2.75], r: 0.085 },
            { a: [0.02, -0.14, 1.35], b: [-0.98, -0.12, 2.3], r: 0.055 },
            { a: [0.03, -0.14, 1.5], b: [0.94, -0.12, 2.5], r: 0.05 },
          ]),
          straw([0, 0, 1.0], [0, 0, 1.75], 0.3, 0.24, 2),
          straw([0, 0, 1.08], [-0.17, 0.06, 0.22], 0.19, 0.12, 5),
          straw([0.02, 0, 1.08], [0.2, 0.02, 0.36], 0.19, 0.11, 7),
          straw([-0.2, 0, 1.68], [-0.86, 0.02, 2.2], 0.14, 0.09, 9),
          straw([0.2, 0, 1.7], [0.82, 0.02, 2.38], 0.14, 0.09, 12),
          wraps([
            { p: [0, 0, 1.2], r: 0.3, h: 0.12 },
            { p: [0, 0, 1.55], r: 0.3, h: 0.1 },
            { p: [-0.68, 0, 2.05], u: [-0.78, 0, 0.62], r: 0.12, h: 0.1 },
            { p: [0.66, 0, 2.2], u: [0.67, 0, 0.74], r: 0.12, h: 0.1 },
            { p: [-0.13, 0.04, 0.48], r: 0.16, h: 0.08 },
            { p: [0.03, -0.04, 1.9], r: 0.15, h: 0.1 },
          ]),
          // 皮の袋の顔。縫った目と口。
          (x, y, z) => {
            const p = x - 0.06 - 0.12 * (z - 2.1),
              q = y - 0.02,
              h = z - 2.17
            const d = egg(p, q, h, 0.2, 0.2, 0.26)
            if (d > 0.3) return
            put(d * 0.9, stuff.skin, p * 3 + 4, h * 3)
            if (q > 0) {
              const eye = Math.min(
                Math.abs(Math.abs(p) - 0.085 + (h - 0.05)),
                Math.abs(Math.abs(p) - 0.085 - (h - 0.05)),
              )
              put(Math.max(d - 0.012, eye - 0.018, Math.abs(h - 0.05) - 0.045), stuff.dark)
              put(
                Math.max(
                  d - 0.012,
                  Math.min(
                    Math.abs(h + 0.09 - p * 0.2) - 0.014,
                    Math.max(
                      Math.abs(fract(p / 0.05) - 0.5) * 0.05 - 0.01,
                      Math.abs(h + 0.09) - 0.04,
                    ),
                  ),
                  Math.abs(p) - 0.11,
                ),
                stuff.dark,
              )
            }
          },
          // 頭から垂れる神の髪。
          ...[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const a = Math.PI + (i / 6) * Math.PI + 0.1,
              c = Math.cos(a),
              s = Math.sin(a) * 0.8
            return cords([
              {
                path: curve(
                  [
                    [0.06, 0, 2.42],
                    [0.07 + c * 0.2, s * 0.2, 2.3],
                    [0.05 + c * 0.27, s * 0.26, 1.9],
                    [0.05 + c * 0.3, s * 0.3, 1.2 + 0.4 * chance(i, 2, 4)],
                  ],
                  3,
                ),
                r: 0.06,
                end: 0.02,
                stuff: stuff.hair,
                s: chance(i, 1, 4),
              },
            ])
          }),
          // 胸に刺した釘と赤い布。
          (x, y, z) => {
            for (const [a, b] of [
              [0.05, 1.42],
              [-0.12, 1.36],
              [0.14, 1.32],
            ] as const)
              put(
                rod(x, y, z, [a, 0.2, b], [a * 1.4, 0.48, b + 0.06], 0.022),
                stuff.iron,
                0,
                0,
                0.9,
              )
            const w = 1.5 - z
            put(
              Math.max(
                Math.abs(x + 0.02 + 0.03 * Math.sin(w * 7)) - 0.1 - w * 0.05,
                -w,
                w - 0.62 + 0.1 * Math.sin(x * 38),
                Math.abs(y - 0.335 - 0.03 * Math.sin(w * 6)) - 0.022,
              ) * 0.8,
              stuff.cloth,
              x,
              z,
              0.6,
            )
          },
          ore([
            { x: -0.2, y: 0.15, z: 0, r: 0.17, seed: 3 },
            { x: 0.22, y: -0.1, z: 0, r: 0.2, seed: 8 },
            { x: 0.02, y: -0.36, z: 0, r: 0.16, seed: 11 },
          ]),
        ),
        solids: [{ x: 0, y: -0.05, w: 0.7, d: 0.5, z0: 0, z1: 2.4, stuff: 'soft', look: false }],
      },
    ],
    { moss: 0.12, seed: 3 },
    0.08,
  )
}
