import type { Form } from '../bake.ts'
import { chance, clamp, cloud, fract, step } from '../grain.ts'
import { wrap, type Limber, type Part, type Solid } from '../part.ts'
import { put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { canvas, hem, knotted } from './cloth.ts'
import { offering } from './prayer.ts'
import { cords, join, type Cord } from './relics.ts'
import { bank, poles, type P } from './village-kit.ts'

const TAU = Math.PI * 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t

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
  // 垂れ縁の深さと、染めの残り具合。
  skirt: number
  dyed?: number
  // 地面からしみ上がる血と泥の高さ。
  soak: number
}
// 綱を張る間隔。その間で軒がたるむ。
const bay = 1.3
// 壁を立てた天幕。支柱が布を突き上げ、綱の間で軒がたわみ、裾は地面に引かれて広がる。
const pavilion = (o: Tent): Form => {
  const { hx, hy, wall, ridge, crest, seed, soak } = o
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
    const wx = ax - hx - 0.09,
      wy = ay - hy - 0.09,
      side = wy > wx,
      s = side ? x : y
    // 軒は綱で引かれる所だけ高い。
    const slack = (q: number, half: number) =>
        Math.sin(Math.PI * clamp(fract((q + half) / bay))) ** 2 *
        (0.07 + 0.09 * chance(Math.floor((q + half) / bay), 3, seed)),
      droop = side ? slack(x, hx) : slack(y, hy)
    // 支柱の先から放射に走る張りのしわ。
    const px = ax - Math.min(crest, hx - 0.4),
      far = Math.hypot(px, y),
      ray = Math.sin(Math.atan2(y, px) * 13 + seed) * Math.exp(-far * 0.8) * clamp(far * 2),
      peak = 0.13 * Math.exp(-far * 2.4)
    // 屋根。棟から軒へ、重みで少し凹む。
    const belly = 0.17 + 0.12 * cloud((end ? y : x) * 0.8, end ? 4 : 1, seed + 8),
      line =
        mix(ridge, wall, t) -
        belly * Math.sin(Math.PI * clamp(t)) -
        slack(end ? y : x, end ? hy : hx) * t * t +
        peak +
        0.03 * ray,
      steep = (ridge - wall) / hy,
      ks = 1 / Math.hypot(1, steep)
    const u = end ? y + 20 : x + (y > 0 ? 0 : 40)
    const roof = Math.max(
      Math.abs(z - line) * ks - 0.05 - 0.05 * Math.exp(-far * 2),
      ay - hy - 0.12,
      ax - hx - (run > 0.05 ? 0.12 : 0.1),
      -hole,
    )
    canvas(
      roof,
      u,
      t * Math.hypot(ridge - wall, end ? run : hy),
      9,
      seed,
      0,
      0.1 * ray + 0.4 * peak - 0.05 * Math.sin(Math.PI * clamp(t)),
    )
    // 軒の垂れ縁。
    const eave = wall - droop,
      low =
        eave -
        o.skirt * (0.68 + 0.16 * Math.sin(s * 7.5 + seed) + 0.3 * (cloud(s * 1.3, 7, seed) - 0.5))
    if (o.skirt)
      hem(
        Math.max(
          Math.abs(Math.max(wx, wy) - 0.03 * Math.sin(s * 9 + seed) * (eave - z)) - 0.04,
          z - eave - 0.05,
          low - z,
          -hole,
        ),
        s + (side ? 0 : 30),
        z,
        seed + 2,
        o.dyed,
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
      s + (side ? (y > 0 ? 0 : 50) : x > 0 ? 30 : 70),
      z,
      z,
      seed + 1,
      soak,
      0.1 * Math.sin(s * 5.5 + seed),
    )
    // 戸口の両脇に絞って寄せた布
    if (y > 0)
      for (const e of [-1, 1]) {
        const qx = x - o.door.u - e * (o.door.w / 2 + 0.07),
          waist = 0.07 + 0.07 * Math.abs(z / wall - 0.55) * 2
        const d = Math.max(Math.hypot(qx, y - hy - 0.04) - waist, z - wall, -z, -hole)
        if (Math.abs(z / wall - 0.55) < 0.035) put(d - 0.02, stuff.rope, z, 0)
        else canvas(d, qx * 3 + e, z, z, seed + 7, soak * 1.3)
      }
  }
}
// 張り綱と杭。
const guys = (list: readonly (readonly [P, P])[]): Form =>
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

// 兵の寝起きした切妻の天幕。破れとしみは天幕ごとに違う。
// 張った布は、嵐でも裾が波打つだけにとどめる。
const sheet: Limber = { from: 0.4, give: 0.025, only: ['linen', 'cloth'] }
const bunk = (seed: number, soak: number, tears: readonly Tear[]): Part => ({
  limber: sheet,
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
        seed,
        door: { u: -0.5, w: 1.25 },
        skirt: 0.24,
        dyed: 0.5,
        soak,
        tears,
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
      // 戸口に結んだ布と供え物。
      (x, y, z) => {
        knotted(x - 0.2, y - 1.8, z - 0.98, 0.1, 0.34, seed, true)
        offering(x - 0.62, y - 2.2, z, seed)
      },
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
  rooms: [{ name: '兵の天幕', x: 0, y: 0, w: 4.5, d: 3.4, z: 0, tall: 2.6 }],
  gaps: [],
  nooks: [
    { x: -1.6, y: -1.1, z: 0, turn: 0, room: '兵の天幕' },
    { x: 0.1, y: -1.2, z: 0, turn: Math.PI / 2, room: '兵の天幕' },
    { x: 1.5, y: 0.9, z: 0, turn: Math.PI, room: '兵の天幕' },
  ],
})
export const tentA = bunk(3, 0.3, [
  [1.5, -1.3, 2.1, 0.62],
  [1.9, -1.8, 1.1, 0.5],
  [-1.7, 1, 2.3, 0.3],
])
export const tentC = bunk(17, 0.17, [
  [0.4, 0.9, 2.4, 0.34],
  [-2.3, -0.7, 1, 0.4],
])

// 一本柱の丸い天幕。柱が傾き、sag の割合だけ右の布が潰れている。
const bell = (
  seed: number,
  soak: number,
  sag: number,
  dyed: number,
  tears: readonly Tear[],
): Part => {
  const r0 = 2.25,
    top = 3.75,
    wall = 1.35
  const cone: Form = (x, y, z) => {
    // 潰れた側ほど低い。
    const px = x - 0.13 * z,
      l = Math.hypot(px, y),
      a = Math.atan2(y, px),
      sink = 1 - sag * step(0.75, 0.05, Math.abs(a - 0.1) / 1.6) * step(0.4, 1.4, l)
    if (l > r0 + 1.2 || z > top + 0.8) {
      put(Math.max(l - r0 - 0.3, z - top - 0.1), stuff.linen)
      return
    }
    // 綱は12本。その間で布がへこみ、軒が垂れる。
    const k = (a / TAU) * 12,
      n = Math.floor(k),
      rib = Math.abs(fract(k) - 0.5) * 2,
      wide = r0 - 0.16 * (1 - rib * rib),
      slack = (0.09 + 0.1 * chance(n, 2, seed)) * (1 - rib * rib)
    const t = clamp(l / wide),
      peak = Math.exp(-l * 2.6),
      line =
        (wall + (top - wall) * (1 - t) ** 1.32 - slack * (0.35 + 0.65 * t)) *
          mix(1, sink, step(0.1, 0.6, t)) +
        0.1 * peak,
      high = (wall - slack) * sink
    let hole = 1e9
    for (const [tx, ty, tz, r] of tears)
      hole = Math.min(
        hole,
        Math.hypot(x - tx, y - ty, (z - tz) * 0.6) -
          r -
          (cloud(x * 3 + seed, y * 3, z * 1.5) - 0.5) * r * 1.8,
      )
    const s = a * 2.2 + 12
    canvas(
      Math.max(Math.abs(z - line) * 0.66 - 0.05 - 0.05 * peak, l - wide - 0.1, -hole),
      s,
      l,
      9,
      seed,
      0,
      0.1 * rib * rib - 0.06 + 0.12 * peak,
    )
    const low = high - 0.27 * (0.7 + 0.2 * Math.sin(a * 17) + 0.4 * (cloud(s * 1.2, 3, seed) - 0.5))
    hem(
      Math.max(Math.abs(l - wide - 0.1) - 0.04, z - high - 0.05, low - z, -hole),
      s,
      z,
      seed + 3,
      dyed,
    )
    // 戸口は左手前。
    const gate = 0.6 - Math.abs(a - 2.2) * 2.1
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
      seed + 1,
      soak,
      0.08 * Math.sin(a * 24),
    )
  }
  const ring = Array.from({ length: 12 }, (_, i) => (i / 12) * TAU + 0.13)
  return {
    limber: sheet,
    lo: [-3.2, -3.2, -0.4],
    hi: [3.4, 3.2, 4.4],
    form: wrap(
      join(
        cone,
        poles([
          [[0, 0, -0.3], [0.52, 0, 4], 0.075, 0.05],
          // 折れて斜めになった側柱
          [[2.1, 0.5, -0.1], [1.35, 0.3, 1.1], 0.05],
        ]),
        (x, y, z) => offering(x + 0.45, y - 2.62, z, seed),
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
    growth: { moss: 0.14, seed },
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
    rooms: [{ name: '傾いた天幕', x: 0, y: 0, w: 3.6, d: 3.6, z: 0, tall: 2.9 }],
    nooks: [
      { x: -1.4, y: -0.6, z: 0, turn: 0.4, room: '傾いた天幕' },
      { x: 0.2, y: -1.5, z: 0, turn: Math.PI / 2, room: '傾いた天幕' },
      { x: 0.6, y: 1.4, z: 0, turn: -Math.PI / 2, room: '傾いた天幕' },
    ],
  }
}
export const tentB = bell(5, 0.34, 0.42, 0.68, [
  [-0.9, 1.3, 2, 0.42],
  [0.5, -1.6, 1.7, 0.3],
])
export const tentD = bell(23, 0.2, 0.2, 0.52, [
  [1.2, 1, 1.9, 0.36],
  [-1.5, -0.9, 1.8, 0.24],
])

// 将の大きな天幕。中は布の仕切りで二つに分かれる。
export const tentCommander: Part = {
  limber: sheet,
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
        skirt: 0.46,
        soak: 0.27,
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
        canvas(d, y, z, z, 13, 0.1)
      },
      poles([
        [[-1.7, 0, -0.3], [-1.72, 0, 4.85], 0.085, 0.06],
        [[1.7, 0, -0.3], [1.74, 0, 4.7], 0.085, 0.06],
        [[-1.75, 0, 4.22], [1.75, 0, 4.2], 0.055],
        [[0.95, -2.3, 2.3], [0.95, 2.35, 2.32], 0.03],
        [[-1.72, 0, 4.85], [-1.73, 0, 5.3], 0.03, 0.012],
      ]),
      (x, y, z) => offering(x - 0.35, y - 2.95, z, 4),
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
    { name: '軍議の間', x: -1.35, y: 0, w: 4.5, d: 4.7, z: 0, tall: 3 },
    { name: '将の寝所', x: 2.3, y: 0, w: 2.6, d: 4.7, z: 0, tall: 3 },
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
