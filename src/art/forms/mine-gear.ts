import { build, join, within, type Shape } from '../bits.ts'
import { chance, clamp, cloud, fract, grain } from '../grain.ts'
import type { Part, Solid } from '../part.ts'
import { dye, egg, put, rod, stuff } from '../shapes.ts'
import { ladder, lamp } from './fittings.ts'
import { gutter, ore, pile } from './mine.ts'
import { curve } from './relics.ts'
import { sinew, strand } from './sinew.ts'
import { vessel } from './veins.ts'
import { knotted } from './cloth.ts'
import { tone } from '../tones.ts'
import { beam, boards, deck, floorOf, pent, poles, wraps, type Pole } from './timberwork.ts'

const TAU = Math.PI * 2
const legs = [-1, 1].flatMap((x) => [-1, 1].map((y) => [x, y] as const))
const block = (
  x: number,
  y: number,
  w: number,
  d: number,
  z1: number,
  more: Partial<Solid> = {},
): Solid => ({
  x,
  y,
  w,
  d,
  z0: 0,
  z1,
  stuff: 'wood',
  look: false,
  ...more,
})

const drum: Shape = (x, y, z) => {
  const l = Math.hypot(y + 3.7, z - 1.05),
    a = Math.atan2(z - 1.05, y + 3.7)
  // 幾重にも巻いた腱。
  const wind = Math.abs(fract(x / 0.12) - 0.5)
  strand(
    Math.max(l - 0.4 + 0.07 * wind, Math.abs(x) - 0.66),
    a * 0.4 + Math.floor(x / 0.12),
    wind * 4,
    3,
  )
  put(Math.max(l - 0.2, Math.abs(x) - 1.35), stuff.timber, x, a * 0.2, 0.5)
  // 胴に差した骨の柄。人が押して回す。
  for (const s of [-0.92, 0.92])
    for (const k of [0.35, 1.92])
      put(
        rod(
          x,
          y + 3.7,
          z - 1.05,
          [s, -Math.cos(k) * 0.78, -Math.sin(k) * 0.78],
          [s, Math.cos(k) * 0.78, Math.sin(k) * 0.78],
          0.05,
        ),
        stuff.bone,
        y,
        z,
        0.6,
      )
}
// 櫓の先に据えた大きな背骨。溝を腱の綱が滑り、そこだけ磨かれている。軸は x の向き。
const saddle: Shape = (x, y, z) => {
  const l = Math.hypot(y, z),
    a = Math.atan2(z, y),
    rim = 0.78 + 0.035 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 3)
  const groove = 0.09 * Math.exp(-((x / 0.09) ** 2)),
    d = Math.max(
      l - rim + groove - 0.35 * Math.max(0, Math.abs(x) - 0.12),
      Math.abs(x) - 0.2,
      0.15 - l,
    )
  if (Math.abs(x) < 0.09 && l > 0.6) dye(d, tone.bone, 0.86, 0.1)
  else put(d, stuff.bone, a, l, 0.5)
  // 左右へ張り出した突起。
  for (const s of [-1, 1])
    put(
      rod(x, y, z, [s * 0.16, -0.1, 0.2], [s * 0.46, -0.24, 0.5], 0.13, 0.07),
      stuff.bone,
      x,
      y,
      0.8,
    )
  put(Math.max(l - 0.13, Math.abs(x) - 0.62), stuff.timber, x, a, 0.4)
}
// 竪坑の櫓。中央の 2.3×2.3 m が竪穴で、+y の側からかごへ乗る。柱は z=8 まで通る。
// 後ろの巻き胴 (0, -3.7) から腱の綱が上の骨を通り、かごの上へ下りる。
export function headframe(): Part {
  const top = 7.7
  const at = (sx: number, sy: number, z: number) => {
    const t = z / top
    return [sx * (1.95 - 0.95 * t), sy * (1.95 - 0.95 * t), z] as const
  }
  const ring = (z: number, r = 0.1, front = true): Pole[] => [
    { a: at(-1, -1, z), b: at(1, -1, z), r },
    { a: at(-1, 1, z), b: at(-1, -1, z), r },
    { a: at(1, 1, z), b: at(1, -1, z), r },
    ...(front ? [{ a: at(-1, 1, z), b: at(1, 1, z), r }] : []),
  ]
  const cross = (
    z0: number,
    z1: number,
    a: readonly [number, number],
    b: readonly [number, number],
  ): Pole[] => [
    { a: at(...a, z0), b: at(...b, z1), r: 0.07 },
    { a: at(...b, z0), b: at(...a, z1), r: 0.07 },
  ]
  const apron = {
    x0: -1.7,
    x1: 1.7,
    y0: 1.2,
    y1: 2.75,
    z: 0.07,
    along: 'x',
    seed: 6,
    rag: 0.3,
    gone: [2],
  } as const
  return build(
    [-2.7, -5.2, -0.6],
    [2.6, 3, 10],
    [
      {
        form: join(
          poles(
            [
              ...legs.map(([x, y]): Pole => ({
                a: [x * 2.02, y * 2.02, -0.6],
                b: at(x, y, top),
                r: 0.2,
                t: 0.165,
              })),
              // 後ろへ引く斜めの柱。巻き胴の引きを受ける。
              { a: [-1.75, -4.9, -0.6], b: [-0.95, -1.1, 6.9], r: 0.18, t: 0.15 },
              { a: [1.75, -4.9, -0.6], b: [0.95, -1.1, 6.9], r: 0.18, t: 0.15 },
              { a: [-1.5, -3.7, 1.95], b: [1.5, -3.7, 1.9], r: 0.1 },
              { a: [-1.22, -2.6, 4], b: [1.22, -2.6, 4.05], r: 0.09 },
              ...ring(2.75, 0.12),
              ...ring(5.2),
              ...ring(top, 0.13),
              ...cross(0.2, 2.7, [-1, -1], [1, -1]),
              ...cross(0.2, 2.7, [-1, -1], [-1, 1]).slice(0, 1),
              ...cross(0.2, 2.7, [1, -1], [1, 1]).slice(0, 1),
              ...cross(2.8, 5.15, [-1, 1], [1, 1]),
              ...cross(2.8, 5.15, [1, -1], [1, 1]),
              ...cross(2.8, 5.15, [-1, -1], [-1, 1]).slice(1),
              ...cross(5.25, 7.6, [-1, 1], [1, 1]).slice(0, 1),
              ...cross(5.25, 7.6, [1, 1], [1, -1]).slice(0, 1),
              // 骨を受ける二本の梁。
              { a: [-0.32, -1.5, top + 0.2], b: [-0.32, 1.45, top + 0.2], r: 0.13 },
              { a: [0.32, -1.5, top + 0.2], b: [0.32, 1.45, top + 0.2], r: 0.13 },
            ],
            5,
          ),
          // かごの柱。内のかごは x=±1.02 に収まる。
          poles([
            { a: [-1.16, 0, -0.6], b: [-1.04, 0, 7.8], r: 0.11, t: 0.11, s: 0.9 },
            { a: [1.16, 0, -0.6], b: [1.04, 0, 7.8], r: 0.11, t: 0.11, s: 0.9 },
          ]),
          // 竪穴の縁。前だけ低い。
          beam(-1.45, -1.45, -0.6, 1.45, -1.17, 0.42, stuff.timber, 0.6),
          beam(-1.45, -1.17, -0.6, -1.17, 1.17, 0.42, stuff.timber, 0.3),
          beam(1.17, -1.17, -0.6, 1.45, 1.17, 0.42, stuff.timber, 0.8),
          beam(-1.45, 1.17, -0.6, 1.45, 1.42, 0.04, stuff.timber, 0.5),
          deck(apron),
          boards({
            a: [-1.72, -1.72],
            b: [1.72, -1.72],
            z0: 0.4,
            z1: 2.5,
            seed: 8,
            rag: 0.7,
            gone: [4, 5, 11],
          }),
          wraps([
            ...legs.map(([x, y]) => ({ p: at(x, y, 2.75), r: 0.21, h: 0.3 })),
            { p: at(-1, 1, 5.2), r: 0.19, h: 0.24 },
            { p: at(1, 1, 5.2), r: 0.19, h: 0.24 },
          ]),
          within([-0.5, -1.1, 7.2], [0.5, 1.1, 9.4], (x, y, z) => saddle(x, y, z - 8.25)),
          // 骨の後ろ半分を覆う小屋根。
          poles([
            { a: [-0.75, -1.1, 7.8], b: [-0.75, -1.05, 9.2], r: 0.08 },
            { a: [0.75, -1.1, 7.8], b: [0.75, -1.05, 9.2], r: 0.08 },
            { a: [-0.75, -0.3, 7.8], b: [-0.75, -0.35, 9.55], r: 0.08 },
            { a: [0.75, -0.3, 7.8], b: [0.75, -0.35, 9.55], r: 0.08 },
          ]),
          pent({
            x0: -1.15,
            x1: 1.15,
            y0: -0.25,
            z0: 9.6,
            y1: -1.75,
            z1: 8.95,
            cover: 'plank',
            seed: 7,
          }),
          sinew(
            [
              [0, 0.05, 3.05],
              [0, 0.72, 8.25],
              [0, 0.55, 8.78],
              [0, 0, 9.0],
              [0, -0.55, 8.78],
              [0, -0.74, 8.3],
              [0, -3.5, 1.45],
            ],
            0.075,
            3,
          ),
          // 坑へ下りる者が結んだ布。
          (x, y, z) => knotted(x - 1.86, y - 1.86, z - 1.5, 0.21, 0.5, 5, true),
          (x, y, z) => knotted(x + 1.87, y - 1.87, z - 1.3, 0.21, 0.42, 8, false),
          (x, y, z) => knotted(x + 1.86, y - 1.86, z - 1.72, 0.2, 0.3, 3, true),
          drum,
          poles([
            { a: [-1.1, -3.7, -0.6], b: [-1.1, -3.7, 1.35], r: 0.15 },
            { a: [1.1, -3.7, -0.6], b: [1.1, -3.7, 1.35], r: 0.15 },
          ]),
          (x, y, z) => lamp(x - 1.62, y - 1.75, z - 2.15),
          (x, y, z) => put(rod(x, y, z, [1.62, 1.75, 2.5], [1.6, 1.62, 2.75], 0.03), stuff.iron),
          ore(pile(-2, 2.3, 0.45, 0.35, 0.3, 9, 5)),
        ),
        floors: [floorOf(apron)],
        solids: [
          ...legs.map(([x, y]) => block(x * 1.9, y * 1.9, 0.42, 0.42, 7)),
          block(0, -1.35, 2.9, 0.3, 2.4),
          block(-1.31, 0, 0.3, 2.4, 0.95, { open: true }),
          block(1.31, 0, 0.3, 2.4, 0.95, { open: true }),
          block(0, -3.7, 2.7, 1.1, 1.6),
          block(-1.7, -4.7, 0.4, 0.6, 2),
          block(1.7, -4.7, 0.4, 0.6, 2),
        ],
        glows: [{ x: 1.62, y: 1.75, z: 2.3, kind: 'candle', power: 1, reach: 6 }],
      },
    ],
    { moss: 0.12, seed: 9 },
  )
}

const cageEdge = (z: number): Pole[] => [
  { a: [-1, -0.96, z], b: [1, -0.96, z], r: 0.06 },
  { a: [-0.96, -1, z], b: [-0.96, 1, z], r: 0.06 },
  { a: [0.96, -1, z], b: [0.96, 1, z], r: 0.06 },
]
// 昇降機のかご。床は 2×2 m、上面 z=0.1。+y の側が開き、櫓の柱の間に収まる。
export function liftCage(): Part {
  const tall = 2.5
  const floor = {
    x0: -1,
    x1: 1,
    y0: -1,
    y1: 1,
    z: 0.1,
    along: 'x',
    seed: 3,
    rag: 0.03,
    thick: 0.08,
  } as const
  // 肋骨の籠。床の枠から立ち、外へ膨らんで天井の枠へ縛られる。
  const ribs: Shape = (x, y, z) => {
    if (z > tall + 0.4 || z < -0.2) return
    const side = Math.abs(x) - 0.96 > -Math.abs(y + 0.96),
      u = side ? y : x,
      wall = side ? Math.abs(x) - 0.93 : -y - 0.93,
      t = clamp(z / tall)
    if (!side && y > -0.6) return
    const i = clamp(Math.round(u / 0.3), -3, 3),
      id = chance(i, side ? (x > 0 ? 1 : 2) : 3, 6),
      belly = 0.16 * Math.sin(t * Math.PI) * (0.7 + 0.6 * id),
      // 右の一本は折れて、先だけが残る。
      broken = side && x > 0 && i === 1 && z > 0.9 && z < 1.7 ? 0.1 : -1,
      l = Math.hypot(u - i * 0.3 - 0.05 * (id - 0.5) * Math.sin(t * 5), wall - belly)
    put(
      Math.max(l - 0.04 - 0.02 * Math.abs(t - 0.5), Math.abs(z - tall / 2) - tall / 2, broken) *
        0.9,
      stuff.bone,
      z,
      u,
      0.35 + 0.5 * id,
    )
    // 肋骨を横に編む腱。
    const h = z - 1.15 - 0.05 * Math.sin(u * 5)
    strand(
      Math.max(
        Math.hypot(h, wall - belly - 0.05 * Math.cos((u / 0.3) * Math.PI)) - 0.03,
        Math.abs(u) - 0.97,
      ),
      u,
      Math.atan2(h, wall - belly),
      side ? 2 : 7,
    )
  }
  const post = (x: number, y: number): Pole => ({
    a: [x, y, -0.05],
    b: [x, y, tall + 0.06],
    r: 0.07,
    t: 0.06,
  })
  return build(
    [-1.25, -1.25, -0.25],
    [1.25, 1.25, 3.6],
    [
      {
        form: join(
          deck(floor),
          ribs,
          poles(
            [
              ...legs.map(([x, y]) => post(x * 0.96, y * 0.96)),
              ...cageEdge(0.03),
              ...cageEdge(tall),
            ],
            4,
          ),
          beam(-1.02, -0.8, -0.12, 1.02, -0.62, 0.03, stuff.timber, 0.4),
          beam(-1.02, 0.62, -0.12, 1.02, 0.8, 0.03, stuff.timber, 0.8),
          // 柱を挟む木の沓。
          beam(-1.14, -0.17, 0.3, -0.98, 0.17, 0.62, stuff.timber, 0.6),
          beam(0.98, -0.17, 0.3, 1.14, 0.17, 0.62, stuff.timber, 0.6),
          beam(-1.14, -0.17, 1.95, -0.98, 0.17, 2.27, stuff.timber, 0.6),
          beam(0.98, -0.17, 1.95, 1.14, 0.17, 2.27, stuff.timber, 0.6),
          // 屋根の半分だけ板が残る。
          deck({
            x0: -1,
            x1: 1,
            y0: -1,
            y1: 0.15,
            z: tall + 0.09,
            along: 'x',
            seed: 9,
            gone: [5],
            short: [2],
          }),
          ...legs.map(([x, y], i) =>
            sinew(
              [
                [x * 0.95, y * 0.95, tall],
                [x * 0.3, y * 0.3, 3],
                [0, 0, 3.16],
              ],
              0.05,
              i,
            ),
          ),
          sinew(
            [
              [0, 0, 3.1],
              [0, 0, 3.6],
            ],
            0.075,
            3,
          ),
          // 綱の結び目。
          (x, y, z) =>
            strand(Math.hypot(x, y, (z - 3.12) * 0.8) - 0.14, z * 3, Math.atan2(y, x), 9),
          // 床に染みた血。
          (x, y, z) => {
            if (cloud(x * 1.3 + 2, y * 1.3, 4) > 0.58)
              put(
                Math.max(Math.abs(z - 0.1) - 0.014, Math.hypot(x - 0.2, y + 0.2) - 0.75),
                stuff.gore,
              )
          },
        ),
        floors: [floorOf(floor)],
        solids: [
          block(-0.97, 0, 0.12, 2, tall, { open: true, stuff: 'wood', z0: 0 }),
          block(0.97, 0, 0.12, 2, tall, { open: true, stuff: 'wood', z0: 0 }),
          block(0, -0.97, 2, 0.12, tall, { open: true, stuff: 'wood', z0: 0 }),
        ],
      },
    ],
    { moss: 0.05, seed: 5 },
    0.08,
  )
}

// 血の貯蔵桶。径 4 m、縁の高さ z=3.75。左の梯子で蓋の上（z=3.8）へ上がれる。右に栓がある。
export function bloodTank(): Part {
  const r = 1.95,
    z0 = 0.62,
    z1 = 3.75
  const staves: Shape = (x, y, z) => {
    const l = Math.hypot(x, y)
    const far = Math.max(l - r - 0.2, z - z1 - 0.2, z0 - z)
    if (far > 0.4) {
      put(far, stuff.plank)
      return
    }
    const n = 34,
      a = Math.atan2(y, x) / TAU + 0.5,
      i = Math.floor(a * n),
      e = Math.abs(fract(a * n) - 0.5) * ((TAU * l) / n),
      id = chance(i, 2, 5),
      swell = r + 0.09 * Math.sin(((z - z0) / (z1 - z0)) * Math.PI) - 0.02 * id
    // 継ぎ目から血が滲む。何本かだけ、上から長く垂れる。
    const seam = e > 0.155,
      leak =
        seam && chance(Math.round(a * n), 7, 3) > 0.7 && z < 2.7 + chance(i, 4, 4) * 0.8 && z > 0.9
    put(
      Math.max(
        l - swell + (seam && !leak ? 0.045 : 0),
        z0 - z,
        z - z1 - 0.05 * (id - 0.5),
        Math.min(swell - 0.12 - l, z - 3.5),
      ),
      leak ? stuff.vein : stuff.plank,
      z,
      a * 12,
      0.1 + 0.6 * id,
    )
    // 桶を締める太い腱。
    for (const h of [0.95, 2.05, 3.35]) {
      const p = z - h - 0.03 * Math.sin(a * 19 + h),
        q = l - swell - 0.02
      for (const w of [-0.055, 0.055])
        strand(Math.hypot(q, p - w) - 0.06, a * TAU * r, Math.atan2(p - w, q), h * 3 + w)
    }
    if (l < r - 0.05) {
      put(Math.max(l - r + 0.08, Math.abs(z - 3.45) - 0.05), stuff.vein)
      put(Math.max(l - r + 0.1, Math.abs(z - 2.3) - 1.08), stuff.dark)
    }
  }
  const lid = {
    x0: -1.85,
    x1: 0.35,
    y0: -1.75,
    y1: 1.75,
    z: 3.86,
    along: 'x',
    seed: 11,
    short: [6],
    rag: 0.1,
  } as const
  return build(
    [-2.9, -2.4, -0.6],
    [3.2, 2.4, 4.95],
    [
      {
        form: join(
          staves,
          (x, y, z) => {
            // 蓋は桶の縁に合わせて丸く切る。
            if (Math.hypot(x, y) < r + 0.06) deck(lid)(x, y, z)
          },
          ...[-1.35, -0.45, 0.45, 1.35].map((y, i) =>
            beam(
              -1.7 + 0.35 * Math.abs(Math.abs(y) - 0.45),
              y - 0.14,
              0.3,
              1.7 - 0.35 * Math.abs(Math.abs(y) - 0.45),
              y + 0.14,
              0.62,
              stuff.timber,
              0.3 + i * 0.2,
            ),
          ),
          ...[-1.15, 0, 1.15].map((x) =>
            beam(x - 0.17, -1.6, -0.6, x + 0.17, 1.6, 0.3, stuff.timber, 0.5 + x * 0.2),
          ),
          (x, y, z) => ladder(4.75)(y - 0.05, x + 2.3 - 0.06 * z, z),
          // 桶から出た管を木の挟みで潰してある。下は受けの桶。
          vessel({
            path: [
              [1.85, 0.5, 1.2],
              [2.12, 0.52, 1.24],
              [2.36, 0.55, 1.2],
              [2.47, 0.55, 1],
            ],
            r: 0.1,
            end: 0.075,
            seed: 4,
            tie: 'nail',
          }),
          poles([
            { a: [2.2, 0.28, 1.36], b: [2.24, 0.86, 1.4], r: 0.045, s: 0.8 },
            { a: [2.2, 0.28, 1.08], b: [2.24, 0.86, 1.06], r: 0.045, s: 0.3 },
          ]),
          wraps([
            { p: [2.2, 0.32, 1.22], r: 0.06, h: 0.34 },
            { p: [2.24, 0.8, 1.22], r: 0.06, h: 0.34 },
          ]),
          (x, y, z) => {
            put(rod(x, y, z, [2.45, 0.55, 1.08], [2.47, 0.55, 0.3], 0.035, 0.028), stuff.vein)
            const l = Math.hypot(x - 2.5, y - 0.55),
              w = 0.36 + z * 0.12
            put(
              Math.max(l - w, -z, z - 0.5, Math.min(w - 0.05 - l, z - 0.05)),
              stuff.plank,
              z,
              Math.atan2(y - 0.55, x - 2.5) * 0.4,
              0.5,
            )
            strand(Math.max(l - w - 0.03, w - 0.03 - l, Math.abs(z - 0.3) - 0.045), l, z * 20, 2)
            put(Math.max(l - w + 0.05, Math.abs(z - 0.38) - 0.02), stuff.vein)
          },
          sinew(
            [
              [1.2, -1.45, 3.7],
              [1.72, -1.3, 2.9],
              [1.85, -1.25, 1.6],
            ],
            0.05,
            6,
          ),
          (x, y, z) => knotted(x + 1.97, y - 0.42, z - 2.4, 0.07, 0.4, 6, true),
        ),
        floors: [{ x: -0.75, y: 0, w: 2.1, d: 3.1, z: 3.86, stuff: 'wood' }],
        climbs: [{ x: -2.35, y: 0.05, z0: 0, z1: 3.86, turn: 0 }],
        solids: [0, 1, 2, 3]
          .map((i): Solid => ({
            x: 0,
            y: 0,
            w: 3.85,
            d: 1.6,
            z0: 0,
            z1: 3.6,
            turn: (i * Math.PI) / 4,
            stuff: 'wood',
          }))
          .concat(block(2.5, 0.55, 0.75, 0.75, 0.5)),
        glows: [
          { x: 1, y: 0, z: 3.9, kind: 'blood', power: 1.2, reach: 6 },
          { x: 2.5, y: 0.7, z: 0.8, kind: 'blood', power: 0.7, reach: 3.4 },
        ],
      },
    ],
    { moss: 0.12, seed: 13 },
  )
}

const wound: Shape = (x, y, z) => {
  const l = Math.hypot(x * 0.85, y),
    a = Math.atan2(y, x),
    lip = 0.72 + 0.09 * Math.sin(a * 5 + 1)
  if (l > 1.4 || z > 0.6) return
  const h = 0.26 * Math.exp(-(((l - lip) / 0.2) ** 2)) + 0.03
  const d = Math.max(z - h - (cloud(x * 3, y * 3, 2) - 0.5) * 0.1, l - 1.12, -0.2 - z) * 0.7
  if (l < lip - 0.18) put(Math.max(z - 0.05, l - lip, -0.2 - z), stuff.vein)
  else put(d, stuff.flesh, l * 2, a * 1.2, 0.5)
}
// 血を押し出す袋。傷口へ通した管の途中に膜の袋をはさみ、二枚の板で押すと右の口から血が出る。使う者は +y の側に立つ。
const press: Shape = (x, y, z) => {
  const l = egg(x + 0.04 * y, y, z - 1.02, 0.4, 0.34, 0.36)
  if (l > 0.4) return
  const net = Math.abs(fract(Math.atan2(y, x) * 0.95 + 0.3 * Math.sin(z * 9)) - 0.5)
  put(
    l + 0.02 * Math.sin(Math.atan2(y, x) * 6 + z * 5),
    stuff.tint,
    net < 0.07 ? tone.gore : cloud(x * 4, y * 4, z * 4) > 0.55 ? tone.pallor : tone.flesh,
    net < 0.07 ? 0.3 : 0.3 + 0.3 * grain(x * 9, z * 9, 2),
    1,
  )
}
export function bloodPump(): Part {
  return build(
    [-1.75, -1.35, -0.4],
    [2, 1.4, 2.6],
    [
      {
        form: join(
          wound,
          press,
          vessel({
            path: curve(
              [
                [0, 0, -0.2],
                [0.09, 0.04, 0.25],
                [-0.03, 0, 0.72],
              ],
              4,
            ),
            r: 0.13,
            end: 0.1,
            seed: 2,
          }),
          vessel({
            path: curve(
              [
                [0.3, 0, 1.12],
                [0.62, 0.05, 1.3],
                [0.88, 0.08, 1.1],
                [0.93, 0.07, 0.8],
              ],
              3,
            ),
            r: 0.085,
            end: 0.06,
            seed: 6,
            tie: 'nail',
          }),
          poles([
            // 袋をはさむ板の受けと、二股の柱。
            { a: [-0.5, -0.42, -0.2], b: [-0.42, -0.3, 2.12], r: 0.08 },
            { a: [-0.5, 0.44, -0.2], b: [-0.42, 0.3, 2.12], r: 0.08 },
            { a: [0.6, -0.72, -0.1], b: [0.34, -0.34, 1.5], r: 0.06 },
            { a: [0.6, 0.72, -0.1], b: [0.34, 0.34, 1.5], r: 0.06 },
            { a: [-0.42, -0.36, 1.98], b: [-0.42, 0.36, 1.98], r: 0.05 },
          ]),
          // 柄は一本の長い骨。左の端を下へ押す。
          (x, y, z) => {
            put(
              rod(x, y, z, [0.34, 0.02, 1.66], [-1.5, 0.05, 1.62], 0.075, 0.055),
              stuff.bone,
              x,
              y,
              0.6,
            )
            put(egg(x + 1.54, y - 0.05, z - 1.62, 0.11, 0.13, 0.1), stuff.bone, y, x, 0.8)
          },
          beam(-0.32, -0.3, 1.38, 0.36, 0.3, 1.46, stuff.plank, 0.4),
          beam(-0.34, -0.36, 0.58, 0.38, 0.36, 0.66, stuff.plank, 0.7),
          sinew(
            [
              [-0.42, 0, 2.02],
              [-0.42, 0, 1.6],
            ],
            0.05,
            4,
          ),
          sinew(
            [
              [0.1, 0, 1.68],
              [0.1, 0, 1.4],
            ],
            0.05,
            5,
          ),
          wraps([
            { p: [-0.42, -0.3, 1.98], r: 0.09, h: 0.16 },
            { p: [-0.42, 0.3, 1.98], r: 0.09, h: 0.16 },
          ]),
          (x, y, z) => {
            put(rod(x, y, z, [0.92, 0.06, 0.88], [0.93, 0.07, 0.42], 0.03, 0.022), stuff.vein)
            const l = Math.hypot(x - 0.98, y - 0.08),
              w = 0.24 + z * 0.12
            put(
              Math.max(l - w, -z, z - 0.46, Math.min(w - 0.04 - l, z - 0.05)),
              stuff.plank,
              z,
              x * 2,
              0.6,
            )
            put(Math.max(l - w + 0.03, Math.abs(z - 0.34) - 0.02), stuff.vein)
            strand(Math.max(l - w - 0.03, w - 0.02 - l, Math.abs(z - 0.24) - 0.04), l, z * 20, 2)
          },
          // 傷口を開いておく骨の鉤と腱。
          sinew(
            [
              [-0.7, 0.45, 0.24],
              [-1.05, 0.75, 0.2],
              [-1.3, 0.95, 0.02],
            ],
            0.04,
            1,
          ),
          sinew(
            [
              [0.5, 0.6, 0.24],
              [0.76, 0.86, 0.2],
              [0.95, 1.1, 0.02],
            ],
            0.04,
            3,
          ),
          (x, y, z) => {
            for (const [a, b] of [
              [-1.3, 0.95],
              [0.95, 1.1],
            ] as const)
              put(
                rod(x, y, z, [a, b, -0.2], [a * 1.08, b * 1.06, 0.3], 0.05, 0.025),
                stuff.bone,
                z,
                x,
                0.7,
              )
          },
          (x, y, z) => knotted(x + 0.42, y - 0.3, z - 1.3, 0.085, 0.4, 4, true),
        ),
        solids: [
          block(0, 0, 0.6, 0.6, 1.9),
          block(0.98, 0.08, 0.5, 0.5, 0.46),
          block(-1, 0, 1, 0.12, 1.7, { z0: 1.35, open: true }),
        ],
        glows: [{ x: 0.5, y: 0.4, z: 0.5, kind: 'blood', power: 0.9, reach: 4 }],
      },
    ],
    { moss: 0.05, seed: 6 },
    0.08,
  )
}

// 血を流す樋。x の向きに 3 m、底 z=0.9。端 x=±1.5 で継ぐ。
export const bloodTrough = (): Part =>
  build(
    [-1.5, -0.7, -0.4],
    [1.5, 0.7, 1.45],
    [
      {
        form: join(
          (x, y, z) => gutter(3.4, 0.3)(x, y, z - 0.92),
          (x, y, z) => {
            const w = 0.2 + 0.05 * Math.sin(x * 4)
            put(Math.max(Math.abs(y) - w, Math.abs(z - 1.0) - 0.035), stuff.vein)
          },
          poles([
            { a: [-0.95, -0.5, -0.4], b: [-0.93, -0.32, 1.05], r: 0.07 },
            { a: [-0.95, 0.5, -0.4], b: [-0.93, 0.32, 1.05], r: 0.07 },
            { a: [0.85, -0.5, -0.4], b: [0.86, -0.32, 1.05], r: 0.07 },
            { a: [0.85, 0.5, -0.4], b: [0.86, 0.32, 1.05], r: 0.07 },
            { a: [-0.94, -0.48, 0.8], b: [-0.94, 0.48, 0.82], r: 0.06 },
            { a: [0.86, -0.48, 0.8], b: [0.86, 0.48, 0.8], r: 0.06 },
          ]),
          (x, y, z) => {
            put(rod(x, y, z, [0.3, 0.32, 0.9], [0.31, 0.33, 0.52], 0.03, 0.018), stuff.vein)
            put(
              Math.max(Math.hypot(x - 0.32, (y - 0.38) * 1.4) - 0.3, Math.abs(z) - 0.025),
              stuff.vein,
            )
          },
        ),
        solids: [block(0, 0, 3, 0.7, 1.3)],
        glows: [{ x: 0, y: 0, z: 1.2, kind: 'blood', power: 0.8, reach: 3.6 }],
      },
    ],
    { moss: 0.05, seed: 8 },
    0.08,
  )
