import type { Form } from '../bake.ts'
import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import { wrap, type Part, type Solid } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { cords, join, type Cord } from './relics.ts'
import { bank, poles, type P } from './village-kit.ts'

const TAU = Math.PI * 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// 雨と泥の染みた天幕の布。u は幅の向き、v は下る向き。dyed は色布の縞。
export function canvas(d: number, u: number, v: number, z: number, seed: number, dyed = false) {
  const fold = grain(u * 4.5, v * 0.5, seed),
    old = cloud(u * 0.7, v * 0.7, seed + 4)
  const mud = step(0.62, 0.05, z + (cloud(u * 1.6, z * 2, seed) - 0.5) * 0.7)
  const wet = old > 0.66
  // 染めは日と雨でまだらに抜け、下の生成りが出る。
  const red = dyed && cloud(u * 0.9 + 5, v * 1.3, seed + 9) < 0.56
  put(
    d,
    stuff.tint,
    mud > 0.6 ? tone.mire : red ? tone.cloth : tone.linen,
    mud > 0.6
      ? 0.42 + 0.2 * fold
      : (red ? 0.3 : dyed ? 0.4 : 0.46) +
          0.22 * fold -
          (wet ? 0.17 : 0) -
          0.16 * mud -
          0.2 * step(0.4, 0.2, old),
    1,
  )
}
type Tear = readonly [x: number, y: number, z: number, r: number]
type Tent = {
  hx: number
  hy: number
  wall: number
  ridge: number
  // 棟の長さの半分。hx と同じなら切妻、短ければ端も斜めに下る。
  crest: number
  seed: number
  // 戸口。手前の壁の中央から u だけずれた所を、w の幅で開ける。
  door: { u: number; w: number }
  tears?: readonly Tear[]
  // 縞の幅。省くと無地。
  stripe?: number
  // 垂れ縁の深さ。
  skirt: number
}
// 壁を立てた天幕。支柱の間で布がたわみ、裾は地面に引かれて広がる。
export const pavilion = (o: Tent): Form => {
  const { hx, hy, wall, ridge, crest, seed } = o
  const run = hx - crest
  return (x, y, z) => {
    const ax = Math.abs(x),
      ay = Math.abs(y)
    if (ax > hx + 1 || ay > hy + 1 || z > ridge + 1) {
      put(Math.max(ax - hx - 0.4, ay - hy - 0.4, z - ridge - 0.2), stuff.linen)
      return
    }
    // 破れは布の筋に沿って縦に裂ける。
    let hole = 1e9
    for (const [tx, ty, tz, r] of o.tears ?? [])
      hole = Math.min(
        hole,
        Math.hypot(x - tx, y - ty, (z - tz) * 0.7) -
          r -
          (cloud(x * 2.6 + seed, y * 2.6, z * 1.4) - 0.5) * r * 1.5,
      )
    const flat = Math.max((ax - crest) / Math.max(run, 0.01), 0),
      t = Math.max(ay / hy, run > 0.05 ? flat : 0),
      end = run > 0.05 && flat > ay / hy
    // 屋根。棟から軒へ、重みで少し凹む。
    const bay = Math.sin((end ? y : x) * 2.1 + seed) * 0.03,
      line = mix(ridge, wall, t) - 0.26 * Math.sin(Math.PI * clamp(t)) * 0.6 + bay * t,
      steep = (ridge - wall) / hy,
      ks = 1 / Math.hypot(1, steep)
    const u = end ? y + 20 : x,
      col = o.stripe ? fract(u / o.stripe) < 0.5 : false
    const roof = Math.max(
      Math.abs(z - line) * ks - 0.045,
      ay - hy - 0.12,
      ax - hx - (run > 0.05 ? 0.12 : 0.1),
      -hole,
    )
    canvas(roof, u, t * 2.4, 9, seed, col)
    // 軒の垂れ縁。端は一枚ずつ丸い。
    const wx = ax - hx - 0.09,
      wy = ay - hy - 0.09,
      side = wy > wx,
      s = side ? x : y,
      hem = wall - o.skirt * (0.55 + 0.45 * Math.sqrt(1 - (fract(s / 0.42) * 2 - 1) ** 2))
    if (o.skirt)
      canvas(
        Math.max(Math.abs(Math.max(wx, wy)) - 0.04, z - wall - 0.06, hem - z, -hole),
        s,
        3,
        9,
        seed + 2,
        o.stripe !== undefined,
      )
    // 壁の布
    const flare = 0.16 * clamp(0.4 - z, 0, 0.4) * 2,
      wave = 0.05 * Math.sin(s * 5.5 + seed) * (1 - z / (wall + 1)),
      face = Math.max(ax - hx, ay - hy) - flare - wave
    let gap = -1
    if (y > 0 && side) gap = o.door.w / 2 - Math.abs(x - o.door.u) + 0.12 * (z / wall)
    canvas(
      Math.max(
        Math.abs(face) - 0.042,
        z - (run < 0.05 && ax - hx > ay - hy ? line : wall) - 0.02,
        -0.05 - z,
        gap,
        -hole,
      ),
      s + (side ? 0 : 30),
      z,
      z,
      seed + 1,
      false,
    )
    // 戸口の両脇に絞って寄せた布
    if (y > 0)
      for (const e of [-1, 1]) {
        const px = x - o.door.u - e * (o.door.w / 2 + 0.07),
          waist = 0.07 + 0.07 * Math.abs(z / wall - 0.55) * 2
        canvas(
          Math.max(Math.hypot(px, y - hy - 0.04) - waist, z - wall, -z, -hole),
          px * 3,
          z,
          z,
          seed + 7,
          o.stripe !== undefined,
        )
      }
  }
}
// 張り綱と杭。
export const guys = (list: readonly (readonly [P, P])[]): Form =>
  join(
    cords(
      list.map(([a, b], i): Cord => ({
        path: [a, [mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.5), mix(a[2], b[2], 0.5) - 0.06], b],
        r: 0.026,
        stuff: stuff.rope,
        s: i,
      })),
    ),
    poles(
      list.map(([, b]) => [
        [b[0] * 0.98, b[1] * 0.98, 0.26] as P,
        [b[0] * 1.03, b[1] * 1.03, -0.3] as P,
        0.045,
      ]),
    ),
  )
const wood = (x: number, y: number, w: number, d: number, z1: number): Solid => ({
  x,
  y,
  w,
  d,
  z0: 0,
  z1,
  stuff: 'soft',
})

// 兵の寝起きした切妻の天幕。裏の布が大きく裂けている。
export const tentA: Part = {
  lo: [-3.3, -3.1, -0.4],
  hi: [3.3, 3.1, 3.5],
  form: wrap(
    join(
      pavilion({
        hx: 2.3,
        hy: 1.75,
        wall: 1.55,
        ridge: 2.95,
        crest: 2.3,
        seed: 3,
        door: { u: -0.5, w: 1.25 },
        skirt: 0.24,
        tears: [
          [1.5, -1.3, 2.1, 0.62],
          [1.9, -1.8, 1.1, 0.5],
          [-1.7, 1, 2.3, 0.3],
        ],
      }),
      poles([
        [[-2.3, 0, -0.3], [-2.32, 0, 3.2], 0.06, 0.045],
        [[2.3, 0, -0.3], [2.34, 0, 3.24], 0.06, 0.045],
        [[-2.35, 0, 2.93], [2.35, 0, 2.93], 0.05],
      ]),
      guys([
        [
          [2.2, 1.85, 1.55],
          [2.9, 2.8, 0.1],
        ],
        [
          [-2.2, 1.85, 1.55],
          [-2.8, 2.7, 0.1],
        ],
        [
          [-2.2, -1.85, 1.55],
          [-2.8, -2.7, 0.1],
        ],
        [
          [2.3, 0, 3],
          [3.15, -0.3, 0.1],
        ],
      ]),
      // 雨よけに寄せた土
      bank(
        [
          [0.6, -1.95, 2, 0.4, 0.26],
          [-2.5, -0.4, 0.35, 1.3, 0.24],
        ],
        [2.32, 1.77],
      ),
    ),
  ),
  slack: 0.14,
  growth: { moss: 0.16, grass: 0.1, seed: 3 },
  solids: [
    wood(0, -1.75, 4.6, 0.14, 1.6),
    wood(-2.3, 0, 0.14, 3.5, 2.2),
    wood(2.3, 0, 0.14, 3.5, 2.2),
    wood(-1.72, 1.75, 1.2, 0.14, 1.6),
    wood(1.22, 1.75, 2.18, 0.14, 1.6),
  ],
  rooms: [{ name: '兵の天幕', x: 0, y: 0, w: 4.5, d: 3.4, z: 0, tall: 1.95 }],
  gaps: [],
  nooks: [
    { x: -1.6, y: -1.1, z: 0, turn: 0, room: '兵の天幕' },
    { x: 0.1, y: -1.2, z: 0, turn: Math.PI / 2, room: '兵の天幕' },
    { x: 1.5, y: 0.9, z: 0, turn: Math.PI, room: '兵の天幕' },
  ],
}

// 一本柱の丸い天幕。柱が傾き、右の布が潰れている。
export const tentB: Part = (() => {
  const r0 = 2.25,
    top = 3.75,
    wall = 1.35
  const bell: Form = (x, y, z) => {
    // 潰れた側ほど低い。
    const px = x - 0.13 * z,
      l = Math.hypot(px, y),
      a = Math.atan2(y, px),
      sink = 1 - 0.42 * step(0.75, 0.05, Math.abs(a - 0.1) / 1.6) * step(0.4, 1.4, l)
    if (l > r0 + 1.2 || z > top + 0.8) {
      put(Math.max(l - r0 - 0.3, z - top - 0.1), stuff.linen)
      return
    }
    const n = 12,
      k = (a / TAU) * n,
      rib = Math.abs(fract(k) - 0.5) * 2,
      wide = r0 - 0.12 * (1 - rib * rib)
    const t = clamp(l / wide),
      line = (wall + (top - wall) * (1 - t) ** 1.25) * mix(1, sink, step(0.1, 0.6, t)),
      high = wall * sink
    const hole = Math.min(
      Math.hypot(x + 0.9, y - 1.3, (z - 2) * 0.6) -
        0.42 -
        (cloud(x * 3, y * 3, z * 1.5) - 0.5) * 0.7,
      Math.hypot(x - 0.5, y + 1.6, (z - 1.7) * 0.6) -
        0.3 -
        (cloud(x * 3, y * 3, z * 1.5 + 4) - 0.5) * 0.6,
    )
    const s = a * 2.2,
      panel = (Math.floor(k) + 12) % 3 === 0
    canvas(Math.max(Math.abs(z - line) * 0.66 - 0.045, l - wide - 0.1, -hole), s, l, 9, 5, panel)
    const hem = high - 0.28 * (0.5 + 0.5 * rib)
    canvas(
      Math.max(Math.abs(l - wide - 0.1) - 0.04, z - high - 0.05, hem - z, -hole),
      s,
      2,
      9,
      8,
      true,
    )
    // 戸口は左手前。
    const gate = 0.6 - Math.hypot(Math.max(0, Math.abs(a - 2.2) * 2.1), 0)
    canvas(
      Math.max(
        Math.abs(l - wide - 0.1 * clamp(0.5 - z) - 0.03 * Math.sin(a * 24)) - 0.042,
        z - high,
        -0.05 - z,
        gate + 0.06 * z,
        -hole,
      ),
      s,
      z,
      z,
      6,
      false,
    )
  }
  const ring = Array.from({ length: 12 }, (_, i) => (i / 12) * TAU + 0.13)
  return {
    lo: [-3.2, -3.2, -0.4],
    hi: [3.4, 3.2, 4.4],
    form: wrap(
      join(
        bell,
        poles([
          [[0, 0, -0.3], [0.52, 0, 4], 0.075, 0.05],
          // 折れて斜めになった側柱
          [[2.1, 0.5, -0.1], [1.35, 0.3, 1.1], 0.05],
        ]),
        guys(
          ring
            .filter((_, i) => ![0, 4, 11].includes(i))
            .map((a): [P, P] => [
              [Math.cos(a) * 2.35 + 0.12, Math.sin(a) * 2.3, 1.3],
              [Math.cos(a) * 3, Math.sin(a) * 2.95, 0.08],
            ]),
        ),
      ),
    ),
    slack: 0.16,
    growth: { moss: 0.14, seed: 5 },
    solids: [
      { x: 0.05, y: 0, w: 0.16, d: 0.16, z0: 0, z1: 3.6, stuff: 'wood', look: false },
      ...Array.from({ length: 16 }, (_, i) => (i / 16) * TAU - Math.PI)
        .filter((a) => Math.abs(a - 2.2) > 0.42)
        .map((a) => ({
          x: Math.cos(a) * 2.2,
          y: Math.sin(a) * 2.2,
          w: 0.14,
          d: 0.9,
          z0: 0,
          z1: Math.abs(a) < 0.7 ? 0.9 : 1.6,
          turn: a,
          stuff: 'soft' as const,
        })),
    ],
    rooms: [{ name: '傾いた天幕', x: 0, y: 0, w: 3.6, d: 3.6, z: 0, tall: 1.95 }],
    nooks: [
      { x: -1.4, y: -0.6, z: 0, turn: 0.4, room: '傾いた天幕' },
      { x: 0.2, y: -1.5, z: 0, turn: Math.PI / 2, room: '傾いた天幕' },
      { x: 0.6, y: 1.4, z: 0, turn: -Math.PI / 2, room: '傾いた天幕' },
    ],
  }
})()

// 将の大きな天幕。中は布の仕切りで二つに分かれる。
export const tentCommander: Part = {
  lo: [-4.7, -3.7, -0.4],
  hi: [4.7, 3.9, 5.4],
  form: wrap(
    join(
      pavilion({
        hx: 3.7,
        hy: 2.45,
        wall: 2.05,
        ridge: 4.25,
        crest: 1.7,
        seed: 8,
        door: { u: -0.9, w: 1.5 },
        skirt: 0.42,
        stripe: 2.5,
        tears: [
          [2.6, 1.4, 2.9, 0.75],
          [3.6, 1.2, 1.2, 0.5],
          [-2.4, -1.6, 2.6, 0.45],
        ],
      }),
      (x, y, z) => {
        // 仕切りの布。奥の端が開く。
        const d = Math.max(
          Math.abs(x - 0.95 - 0.05 * Math.sin(y * 6)) - 0.04,
          y - 2.35,
          -1.05 - y,
          z - 2.3 - 0.06 * Math.sin(y * 3),
          0.03 - z,
        )
        canvas(d, y, z, z + 0.3, 13, true)
      },
      poles([
        [[-1.7, 0, -0.3], [-1.72, 0, 4.85], 0.085, 0.06],
        [[1.7, 0, -0.3], [1.74, 0, 4.7], 0.085, 0.06],
        [[-1.75, 0, 4.22], [1.75, 0, 4.2], 0.055],
        [[0.95, -2.3, 2.3], [0.95, 2.35, 2.32], 0.03],
        [[-1.72, 0, 4.85], [-1.73, 0, 5.3], 0.03, 0.012],
      ]),
      // 柱の先の色褪せた吹き流し
      (x, y, z) => {
        const u = x + 1.7,
          q = y - 0.12 * Math.sin(u * 5)
        put(
          Math.max(
            Math.abs(z - 5.02 + 0.12 * u) - 0.13 + 0.09 * u,
            Math.abs(q) - 0.032,
            -u,
            u - 0.95 + 0.2 * chance(Math.floor(z * 14), 1, 1),
          ),
          stuff.tint,
          tone.cloth,
          0.5,
          1,
        )
      },
      guys([
        [
          [3.6, 2.55, 2.05],
          [4.45, 3.4, 0.1],
        ],
        [
          [1.6, 2.6, 2.05],
          [1.9, 3.65, 0.1],
        ],
        [
          [-2.6, 2.6, 2.05],
          [-3, 3.65, 0.1],
        ],
        [
          [-3.8, 1.4, 2.05],
          [-4.6, 1.9, 0.1],
        ],
        [
          [-3.8, -1.6, 2.05],
          [-4.6, -2.1, 0.1],
        ],
        [
          [3.8, -1.6, 2.05],
          [4.6, -2.1, 0.1],
        ],
        [
          [-1, -2.6, 2.05],
          [-1.2, -3.55, 0.1],
        ],
        [
          [1.8, -2.6, 2.05],
          [2.1, -3.55, 0.1],
        ],
      ]),
    ),
  ),
  slack: 0.16,
  growth: { moss: 0.08, seed: 9 },
  solids: [
    wood(0, -2.45, 7.4, 0.14, 2.1),
    wood(-3.7, 0, 0.14, 4.9, 2.1),
    wood(3.7, 0, 0.14, 4.9, 2.1),
    wood(-2.68, 2.45, 2.05, 0.14, 2.1),
    wood(1.77, 2.45, 3.85, 0.14, 2.1),
    { x: 0.95, y: 0.68, w: 0.1, d: 3.4, z0: 0, z1: 2.3, stuff: 'soft' },
    { x: -1.7, y: 0, w: 0.18, d: 0.18, z0: 0, z1: 4, stuff: 'wood', look: false },
    { x: 1.7, y: 0, w: 0.18, d: 0.18, z0: 0, z1: 4, stuff: 'wood', look: false },
  ],
  rooms: [
    { name: '軍議の間', x: -1.35, y: 0, w: 4.5, d: 4.7, z: 0, tall: 2.3 },
    { name: '将の寝所', x: 2.3, y: 0, w: 2.6, d: 4.7, z: 0, tall: 2.3 },
  ],
  nooks: [
    { x: -2.7, y: 0.4, z: 0, turn: 0, room: '軍議の間', use: 'middle' },
    { x: -2.9, y: -1.9, z: 0, turn: Math.PI / 2, room: '軍議の間' },
    { x: -0.9, y: -1.95, z: 0, turn: Math.PI / 2, room: '軍議の間' },
    { x: 0.45, y: 0.8, z: 0, turn: Math.PI, room: '軍議の間' },
    { x: 3.2, y: -0.9, z: 0, turn: Math.PI, room: '将の寝所' },
    { x: 2.6, y: 1.95, z: 0, turn: -Math.PI / 2, room: '将の寝所' },
    { x: 1.4, y: 1.4, z: 0, turn: 0, room: '将の寝所' },
  ],
}
