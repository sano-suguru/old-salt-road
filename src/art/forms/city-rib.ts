import { hit, type Form } from '../bake.ts'
import { chance, cloud, grain } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { hull, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { rags } from './limb.ts'
import { bars, curve, join } from './relics.ts'
import { sinew } from './sinew.ts'
import { boards, deck, pent } from './timberwork.ts'
import { ribcage } from './town.ts'
import { near, type P } from './village-kit.ts'

// 都の東の端の白い柱。途中で折れて、吊った家ごと城壁の上へ落ちる。
// +x が反る向き、+y が元の柱の +x。
const rib = ribcage(20.1, 12.5, 1.1, 0.42, 1)
const whole: Form = (x, y, z) => rib.form(y, -x, z)
// 根元からの割合ごとの、柱の芯の位置。
const spine = (t: number): P => {
  const at = 1 + t * 26,
    i = Math.min(rib.path.length - 2, Math.floor(at)),
    [a, b] = [rib.path[i]!, rib.path[i + 1]!],
    q = at - i
  return [-(a[1] + (b[1] - a[1]) * q), a[0] + (b[0] - a[0]) * q, a[2] + (b[2] - a[2]) * q]
}
const minus = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: P, b: P): P => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (v: P): P => {
  const l = Math.hypot(...v)
  return [v[0] / l, v[1] / l, v[2] / l]
}
type Cut = (x: number, y: number, z: number) => number
// t の所の割れ口。先の側が正になる。尾根ごとに長さを変え、ささくれさせる。
const breakAt = (t: number, seed: number): Cut => {
  const p = spine(t),
    way = unit(minus(spine(t + 0.02), spine(t - 0.02)))
  return (x, y, z) => {
    const q = minus([x, y, z], p)
    return (
      dot(q, way) +
      0.45 * (q[1] * 0.6 + (cloud(x * 1.1, y * 1.6, z * 1.1 + seed) - 0.5) * 2) +
      0.5 * (grain(x * 3.4, y * 3.4, z * 1.2 + seed) - 0.5)
    )
  }
}
// 割れ口から先を捨て、断面に骨の殻と、細かい穴の開いた中身を見せる。
const snapped =
  (form: Form, cut: Cut): Form =>
  (x, y, z) => {
    const c = cut(x, y, z)
    if (c > 0) {
      put(Math.max(c * 0.7, 0.01), stuff.bone)
      return
    }
    const before = hit.d
    form(x, y, z)
    const deep = hit.d
    if (c < -0.25 || deep >= before || deep >= c) return
    hit.d = 1e9
    const hole = cloud(x * 5, y * 5, z * 5)
    put(
      Math.max(deep, c * 0.7 + (deep < -0.22 ? 0.22 * (hole - 0.3) : 0)),
      stuff.tint,
      deep < -0.22 && hole > 0.5 ? tone.clay : tone.bone,
      deep < -0.22 ? 0.72 - 0.7 * hole : 0.8,
      1,
    )
  }
const flip =
  (cut: Cut): Cut =>
  (x, y, z) =>
    -cut(x, y, z)
const both =
  (a: Cut, b: Cut): Cut =>
  (x, y, z) =>
    Math.max(a(x, y, z), b(x, y, z))
const marks = [0.12, 0.34, 0.62] as const
const [low, mid, high] = [breakAt(marks[0], 3), breakAt(marks[1], 8), breakAt(marks[2], 14)]
const growth = { ivy: 0.11, moss: 0.35, seed: 6 }
// 折れた後も立っている根元。
export const ribStump: Part = {
  lo: [-3.7, -3.2, -0.2],
  hi: [5.4, 3.9, 7.6],
  form: wrap(near([-3.7, -3.2, -2], [5.4, 3.9, 7.6], snapped(whole, low))),
  growth,
  slack: 0.3,
  solids: [{ x: 0, y: 0.3, w: 2.2, d: 2.1, z0: 0, z1: 5 }],
}
// 折れて落ちる、根元から上。
export const ribTop: Part = {
  lo: [1, -3.2, 3.6],
  hi: [22.4, 3.9, 14.2],
  form: wrap(snapped(whole, flip(low))),
  growth,
  slack: 0.3,
}
// 折れた柱の芯を回す軸と、吊った家の下がる所。
export const ribBreak = [spine(marks[0])[0], spine(marks[0])[2]] as const
const over = spine(0.39)
export const hungAt = { u: over[0], v: over[1], top: over[2], round: 0.84 } as const
// 柱の a から b までを切り出して、横倒しに置く。at は a の端、way は b への向き、反りは左へ膨らむ。
const lying = (from: number, to: number, cut: Cut, at: P, way: P): Form => {
  const p = spine(from),
    q = spine(to),
    c = unit([q[0] - p[0], 0, q[2] - p[2]]),
    n: P = [-c[2], 0, c[0]],
    along = unit(way),
    out = unit([-along[1], along[0], 0]),
    up = cross(along, out),
    side = (p[1] + q[1]) / 2,
    form = snapped(whole, cut),
    l = Math.hypot(q[0] - p[0], q[2] - p[2])
  return (x, y, z) => {
    const d = minus([x, y, z], at),
      a = dot(d, along),
      b = dot(d, out)
    if (a < -2.5 || a > l + 2.5 || Math.abs(b) > 4.5) return
    form(p[0] + c[0] * a + n[0] * b, side - dot(d, up), p[2] + c[2] * a + n[2] * b)
  }
}
// 潰れた吊り家。床が割れ、屋根がその上へ平たく落ちた。
const home: Form = (() => {
  const at = [6.2, -2.5] as const,
    turn = -0.3,
    c = Math.cos(turn),
    s = Math.sin(turn)
  const pile = join(
    deck({
      x0: -1.9,
      x1: 0.2,
      y0: -1.4,
      y1: 1.5,
      z: 0.2,
      along: 'x',
      seed: 5,
      rag: 0.6,
      tilt: 0.14,
      gone: [2],
    }),
    deck({
      x0: 0.5,
      x1: 2,
      y0: -1.7,
      y1: 1.2,
      z: 0.55,
      along: 'x',
      seed: 6,
      rag: 0.6,
      tilt: -0.3,
      short: [1, 4],
    }),
    pent({
      x0: -1.7,
      x1: 1.5,
      y0: -0.1,
      z0: 1.16,
      y1: 1.8,
      z1: 0.42,
      cover: 'shingle',
      seed: 5,
      holes: [[-0.6, 1, 0.45]],
    }),
    pent({
      x0: -1.3,
      x1: 1.9,
      y0: 0.1,
      z0: 1,
      y1: -1.7,
      z1: 0.24,
      cover: 'shingle',
      seed: 7,
      holes: [
        [0.9, 0.5, 0.5],
        [-0.7, 1.5, 0.35],
      ],
    }),
    boards({ a: [-2, 1.2], b: [-1.2, 2.1], z0: 0, z1: 1.2, seed: 3, rag: 0.6, gone: [1] }),
    bars([
      { a: [1.6, -1.5, 0.1], b: [2.1, -0.9, 1.5], w: 0.09, h: 0.09 },
      { a: [-1.9, -1.1, 0.5], b: [-0.4, -2.2, 0.06], w: 0.09, h: 0.09 },
      { a: [0.2, 1.9, 0.08], b: [2.2, 1.6, 0.3], w: 0.09, h: 0.09 },
      { a: [-0.8, -0.2, 1.2], b: [0.5, 0.35, 1.45], w: 0.08, h: 0.08 },
    ]),
  )
  return near([3.3, -5.4, -0.3], [9.1, 0.4, 2], (x, y, z) => {
    const p = x - at[0],
      q = y - at[1]
    pile(p * c + q * s, q * c - p * s, z)
  })
})()
// 吊っていた綱。片端は柱に巻いたまま、家へ垂れる。
const slackRopes: readonly (readonly P[])[] = [
  curve(
    [
      [7.6, 1.7, 1.7],
      [7.4, 0.5, 0.7],
      [6.8, -0.8, 0.95],
      [6, -2.3, 1.3],
    ],
    4,
  ),
  curve(
    [
      [8.4, 1.6, 1.6],
      [8.9, 0.4, 0.08],
      [8.5, -0.9, 0.06],
      [9.2, -2.1, 0.07],
      [8.8, -3.3, 0.05],
    ],
    4,
  ),
]
// 折れた時に散った殻の欠片。
const flakes: Form = join(
  ...Array.from({ length: 26 }, (_, i): Form => {
    const r = 0.14 + 0.24 * chance(i, 1, 31) ** 2,
      x0 = 2.4 + 17 * chance(i, 2, 31),
      y0 = 3.8 - 3.4 * chance(i, 3, 31) - (x0 > 14 ? 1.6 : 0),
      rock = hull(r * 1.5, r, r * 0.6, i + 60, 8)
    return near([x0 - 0.7, y0 - 0.7, -0.3], [x0 + 0.7, y0 + 0.7, 0.7], (x, y, z) =>
      put(
        rock(x - x0, y - y0, z - 0.06),
        stuff.tint,
        i % 4 ? tone.bone : tone.clay,
        0.4 + 0.3 * chance(i, 4, 31),
        1,
      ),
    )
  }),
)
export const ribFallen: Part = {
  lo: [2, -5.4, -1.2],
  hi: [27, 8, 3.6],
  form: wrap(
    join(
      lying(marks[0], marks[1], both(flip(low), mid), [3.5, 1.7, 0.72], [1, 0.1, 0.04]),
      lying(marks[1], marks[2], both(flip(mid), high), [10.9, 2.8, 1.25], [1, -0.15, -0.1]),
      lying(marks[2], 1, flip(high), [17.7, 2.7, 0.2], [1, 0.4, -0.05]),
      home,
      ...slackRopes.map((q, i) => join(sinew(q, 0.09, i + 3), rags(q, 0.8, i + 4, 0.4))),
      flakes,
    ),
  ),
  growth: { ivy: 0.06, moss: 0.3, seed: 6 },
  slack: 0.3,
  solids: [
    { x: 6.9, y: 2.3, w: 7.4, d: 1.9, z0: 0, z1: 1.6, look: false, stuff: 'flesh' },
    { x: 13.9, y: 2.6, w: 5.8, d: 1.8, z0: 0, z1: 2, look: false, stuff: 'flesh' },
    { x: 21.4, y: 4.5, w: 8, d: 1.2, turn: 0.4, z0: -1, z1: 0.8, look: false, stuff: 'flesh' },
    { x: 6.2, y: -2.5, w: 3.4, d: 3, z0: 0, z1: 1.2, look: false, stuff: 'wood' },
  ],
}
