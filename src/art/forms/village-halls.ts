import type { Form } from '../bake.ts'
import { chance, cloud, fract } from '../grain.ts'
import type { Cover } from '../house.ts'
import { wrap, type Part, type Solid } from '../part.ts'
import { box, course, dye, masonry, put, stuff, egg, rod } from '../shapes.ts'
import { tone } from '../tones.ts'
import { vane } from './emblem.ts'
import { bars, join, type Bar } from './relics.ts'
import { lantern } from './town.ts'
import { clad, flags, near, poles, rubble, shed, stead, steppers } from './village-kit.ts'

const TAU = Math.PI * 2

// 四方へ下る屋根。top は頂き、half は軒までの半幅。
export const spire = (
  x0: number,
  y0: number,
  half: number,
  eave: number,
  top: number,
  cover: Cover,
  seed: number,
): Form => {
  const l = Math.hypot(half, top - eave),
    s = (top - eave) / l,
    c = half / l
  return near([x0 - half, y0 - half, eave], [x0 + half, y0 + half, top], (x, y, z) => {
    const p = x - x0,
      q = y - y0,
      a = Math.abs(p),
      b = Math.abs(q),
      far = Math.max(a, b),
      side = a > b ? (p > 0 ? 0 : 1) : q > 0 ? 2 : 3
    clad(
      cover,
      side < 2 ? q : p,
      far * c - (z - top) * s,
      far * s + (z - top) * c,
      Math.max(far - half, eave - 0.2 - z),
      seed + side,
      0.72,
    )
  })
}
// 尖頭アーチの石の縁。壁の外面 o=0 に沿って、u は横、z は高さ。
const arch = (u: number, z: number, half: number, spring: number) =>
  z > spring ? Math.hypot(Math.abs(u) + half * 0.8, z - spring) - half * 1.8 : Math.abs(u) - half
const lancet = (x0: number, side: 1 | -1, at: number): Form =>
  near([x0 - 0.6, side * at - 0.4, 1], [x0 + 0.6, side * at + 0.4, 3.2], (x, y, z) => {
    const q = arch(x - x0, z, 0.26, 2.45),
      o = y * side - at,
      ring = Math.max(Math.abs(q - 0.06) - 0.08, Math.abs(o) - 0.12, 1.22 - z)
    put(ring, stuff.dressed, x, z, fract(z / 0.4) < 0.1 ? -1 : 0.5)
    put(box(x - x0, o - 0.03, z - 1.22, 0.42, 0.16, 0.07), stuff.dressed, x, z, 0.7)
    put(Math.max(q, Math.abs(o + 0.06) - 0.045, 1.22 - z), stuff.lead, x - x0, z)
  })

// 礼拝堂の片側の、内陣の壁と控え壁の当たり判定。
const flank = (s: number): Solid[] => [
  { x: -4.95, y: s * 1.4, w: 0.3, d: 1.2, z0: 0, z1: 2.9, turn: s * 0.95 },
  { x: -4.15, y: s * 1.8, w: 1.1, d: 0.3, z0: 0, z1: 2.9, turn: s * 0.25 },
  ...[-2.95, -0.9, 1.05, 3].map((x) => ({
    x,
    y: s * 2.65,
    w: 0.48,
    d: 0.75,
    z0: 0,
    z1: 2.1,
    look: false,
  })),
]
// 小さな礼拝堂。入口は右の妻で、左の端に半円の内陣が付く。小塔に鐘はない。
export const chapelVillage: Part = (() => {
  const apse: Form = near([-5.8, -2.1, -0.7], [-3.4, 2.1, 5], (x, y, z) => {
    const p = x + 3.62,
      l = Math.hypot(p, y),
      a = Math.atan2(y, -p)
    if (p > 0.5) return
    const wall = Math.max(l - 2, z - 2.85, -0.7 - z)
    const hollow = Math.max(l - 1.72, 0.04 - z)
    const pane = Math.max(Math.abs(Math.abs(a) - 0.62) * 1.9 - 0.2, Math.abs(z - 1.85) - 0.6)
    put(
      Math.max(wall + masonry(a * 1.9, z, 0.36, 0.6, 27), -hollow, -pane, p - 0.12),
      stuff.stone,
      a,
      z,
      course.id,
    )
    put(Math.max(pane, Math.abs(l - 1.86) - 0.05), stuff.lead, a * 1.9, z)
    put(
      Math.max(Math.abs(l - 2.03) - 0.09, Math.abs(z - 2.86) - 0.09, p - 0.1),
      stuff.dressed,
      a,
      z,
      0.6,
    )
    put(
      Math.max(l - 1.8, Math.abs(z - 0.06) - 0.1, p - 0.3),
      stuff.stone,
      x,
      y,
      fract(x / 0.6) < 0.06 || fract(y / 0.6) < 0.06
        ? -1
        : 0.2 + 0.5 * chance(Math.floor(x / 0.6), Math.floor(y / 0.6), 7),
    )
    // 半円錐の屋根
    const s = 0.62,
      c = 0.785
    clad(
      'slate',
      a * 1.3,
      l * c - (z - 4.55) * s,
      l * s + (z - 4.55) * c,
      Math.max(l - 2.25, p - 0.1),
      6,
    )
  })
  const turret = 2.35
  return stead(
    {
      long: 3.7,
      deep: 2.35,
      floors: 1,
      tall: 3.3,
      pitch: 1.0,
      sag: 0.16,
      seed: 6.9,
      base: 'stone',
      roof: 'slate',
      plan: ['礼拝堂'],
      openings: [
        { side: 3, u: 0, z: 0.1, w: 1.25, h: 2.3, fit: 'open' },
        { side: 1, u: 0, z: 0.1, w: 2.4, h: 2.65, fit: 'passage' },
      ],
      growth: { moss: 0.5, ivy: 0.17, seed: 61 },
    },
    {
      sill: 0.3,
      room: [1.7, 0.3, 0.9, 0.3, 1.9],
      indoor: (x, y, z) => z < 2.8 && Math.hypot(x + 3.62, y) < 1.76,
      add: [
        apse,
        flags(0.1, 0, 3.55, 2.1, 0.12, 6),
        ...([1, -1] as const).flatMap((s) => [lancet(-1.9, s, 2.35), lancet(0.1, s, 2.35)]),
        lancet(2, 1, 2.35),
        // 控え壁。上へ行くほど細くなる。
        ...([1, -1] as const).flatMap((s) =>
          [-2.95, -0.9, 1.05, 3].flatMap((x) => [
            rubble(x, s * 2.6, 0.7, 0.24, 0.42, 1.4, 5 + x),
            rubble(x, s * 2.48, 2.2, 0.2, 0.26, 0.4, 6 + x),
          ]),
        ),
        // 戸口の尖ったアーチと、段。
        near([3.4, -1.3, 0], [4.3, 1.3, 3.6], (x, y, z) => {
          for (const [i, r] of [
            [0, 0.68],
            [1, 0.9],
          ] as const) {
            const q = Math.max(arch(y, z, r + 0.2, 1.75), -arch(y, z, r, 1.75))
            put(
              Math.max(q, Math.abs(x - 3.76 + i * 0.05) - 0.16 + i * 0.05, -z),
              stuff.dressed,
              y,
              z,
              fract(z / 0.36) < 0.1 ? -1 : 0.3 + 0.5 * chance(Math.floor(z / 0.36), i, 3),
            )
          }
          // 戸口の上の空いた所を埋める石。
          put(
            Math.max(arch(y, z, 0.7, 1.75), 2.36 - z, Math.abs(x - 3.7) - 0.1),
            stuff.dressed,
            y,
            z,
            0.2,
          )
          const ring = Math.hypot(y, z - 2.72)
          put(Math.max(Math.abs(ring - 0.14) - 0.045, Math.abs(x - 3.82) - 0.05), stuff.iron)
        }),
        steppers([
          [4.1, 0, 0.42, 0.95, 0.1],
          [4.55, 0.1, 0.3, 1.15, 0.04],
        ]),
        // 棟の小塔。柱の間は空で、切れた綱だけが下がる。
        bars([
          ...[-1, 1].flatMap((s) =>
            [-1, 1].map((t): Bar => ({
              a: [turret + s * 0.42, t * 0.42, 5.6],
              b: [turret + s * 0.38, t * 0.38, 8.1],
              w: 0.075,
              h: 0.075,
            })),
          ),
          { a: [turret - 0.5, 0, 7.75], b: [turret + 0.5, 0, 7.72], w: 0.07, h: 0.08 },
          ...[-0.42, 0.42].flatMap((t): Bar[] => [
            { a: [turret - 0.45, t, 7.05], b: [turret + 0.45, t, 7.05], w: 0.05, h: 0.06 },
            { a: [turret + t, -0.45, 7.05], b: [turret + t, 0.45, 7.05], w: 0.05, h: 0.06 },
          ]),
        ]),
        (x, y, z) => vane(x - turret, y, z - 9.45, 0.24, 1),
        poles([[[turret + 0.05, 0, 7.7], [turret + 0.12, 0.05, 7.15], 0.03]]),
        (x, y, z) => {
          const d = Math.max(Math.abs(x - turret) - 0.44, Math.abs(y) - 0.44, 5.3 - z, z - 6.95)
          if (d < 0.5)
            put(
              d + (fract((x + y) / 0.2) < 0.13 ? 0.03 : 0),
              stuff.plank,
              z,
              x + y,
              chance(Math.floor((x + y) / 0.2), 2, 9),
            )
        },
        spire(turret, 0, 0.68, 8.05, 9.6, 'slate', 3),
      ],
      part: {
        rooms: [{ name: '内陣', x: -4.45, y: 0, w: 1.7, d: 3, z: 0, tall: 2.85 }],
        floors: [
          { x: -4.5, y: 0, w: 2, d: 2.8, z: 0.14, stuff: 'stone' },
          { x: 0.1, y: 0, w: 7.1, d: 4.2, z: 0.12, stuff: 'stone' },
        ],
        solids: [{ x: -5.5, y: 0, w: 0.3, d: 2, z0: 0, z1: 2.9 }, ...flank(1), ...flank(-1)],
        // 祭壇を置く所。
        nooks: [{ x: -4.7, y: 0, z: 0.14, turn: 0, room: '内陣', use: 'altar' }],
      },
    },
  )
})()

// 木の見張り台。板の床は高さ5.56 mで、右の梯子から上がる。
export const watchtower: Part = (() => {
  const foot = 1.62,
    head = 1.18,
    high = 5.5,
    corner = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const
  const at = (s: number, z: number) => s * (foot + ((head - foot) * z) / high)
  const side = (a: number, b: number, lo: number, hi: number): Bar => {
    const p = corner[a]!,
      q = corner[b]!
    return {
      a: [at(p[0], lo), at(p[1], lo), lo],
      b: [at(q[0], hi), at(q[1], hi), hi],
      w: 0.055,
      h: 0.06,
    }
  }
  const frame = bars([
    ...corner.map(([s, t], i): Bar => ({
      a: [at(s, -0.6), at(t, -0.6), -0.6],
      b: [s * 1.12, t * 1.12, 7.75 - (i === 1 ? 0.12 : 0)],
      w: 0.115,
      h: 0.115,
    })),
    side(0, 1, 0.3, 2.6),
    side(1, 0, 2.7, 5.1),
    side(2, 3, 0.3, 2.6),
    side(3, 2, 2.7, 5.1),
    side(3, 0, 0.4, 2.6),
    side(0, 3, 2.7, 5.1),
    side(1, 2, 2.7, 5.1),
    ...[2.65, 5.2].flatMap((z) => [0, 1, 2, 3].map((i) => side(i, (i + 1) % 4, z, z))),
    // 床を受ける根太
    ...[-1.2, -0.4, 0.4, 1.2].map((y): Bar => ({
      a: [-1.62, y, 5.36],
      b: [1.62, y, 5.36],
      w: 0.06,
      h: 0.08,
    })),
    // 手すりの上桟
    { a: [-1.5, -1.45, 6.45], b: [1.5, -1.45, 6.48], w: 0.05, h: 0.05 },
    { a: [-1.5, 1.45, 6.48], b: [1.5, 1.45, 6.45], w: 0.05, h: 0.05 },
    { a: [-1.45, -1.5, 6.45], b: [-1.45, 1.5, 6.48], w: 0.05, h: 0.05 },
    { a: [1.45, -1.5, 6.45], b: [1.45, -0.6, 6.45], w: 0.05, h: 0.05 },
    { a: [1.45, 0.6, 6.45], b: [1.45, 1.5, 6.45], w: 0.05, h: 0.05 },
    { a: [1.45, -0.6, 5.4], b: [1.47, -0.6, 6.6], w: 0.05, h: 0.05 },
    { a: [1.45, 0.6, 5.4], b: [1.47, 0.6, 6.6], w: 0.05, h: 0.05 },
    // 屋根の軒桁
    { a: [-1.35, -1.12, 7.7], b: [1.35, -1.12, 7.6], w: 0.07, h: 0.07 },
    { a: [-1.35, 1.12, 7.74], b: [1.35, 1.12, 7.72], w: 0.07, h: 0.07 },
    // 梯子
    { a: [1.98, -0.27, -0.2], b: [1.62, -0.27, 6.7], w: 0.045, h: 0.045 },
    { a: [1.98, 0.27, -0.2], b: [1.62, 0.27, 6.55], w: 0.045, h: 0.045 },
    ...Array.from({ length: 18 }, (_, i): Bar => {
      const z = 0.25 + i * 0.33,
        x = 1.97 - (0.36 * (z + 0.2)) / 6.9
      return { a: [x, -0.3, z], b: [x, 0.3, z + (i === 11 ? 0.1 : 0)], w: 0.035, h: 0.035 }
    }),
  ])
  const deck: Form = near([-1.6, -1.6, 5.2], [1.6, 1.6, 6.5], (x, y, z) => {
    const n = Math.floor(x / 0.25),
      id = chance(n, 5, 3)
    put(
      Math.max(
        Math.abs(z - 5.5) - 0.05,
        Math.abs(x) - 1.6,
        Math.abs(y) - 1.52 - id * 0.14,
        fract(x / 0.25) < 0.12 ? 0.03 - Math.abs(z - 5.45) : -1,
      ),
      stuff.plank,
      y,
      x,
      fract(x / 0.25) < 0.12 ? -1 : id,
    )
    // 腰板。矢を避けるため縦板を張り、1か所は抜けている。
    for (const [u, o, s] of [
      [x, y - 1.5, 1],
      [x, y + 1.5, 2],
      [y, x + 1.5, 3],
    ] as const) {
      const k = Math.floor(u / 0.27),
        q = chance(k, s, 21)
      put(
        Math.max(
          Math.abs(o) - 0.045,
          Math.abs(u) - 1.5,
          5.35 - z,
          z - 6.3 - q * 0.22,
          fract(u / 0.27) < 0.12 ? 0.03 : -1,
          q > 0.86 ? 0.1 : -1,
        ),
        stuff.plank,
        z,
        u,
        q,
      )
    }
  })
  return {
    lo: [-2.1, -2.1, -0.7],
    hi: [2.2, 2.1, 9.8],
    form: wrap(join(frame, deck, spire(0, 0, 1.72, 7.62, 9.35, 'thatch', 4))),
    slack: 0.12,
    growth: { moss: 0.3, seed: 71 },
    solids: [
      ...corner.map(([s, t]) => ({
        x: at(s, 0.8),
        y: at(t, 0.8),
        w: 0.28,
        d: 0.28,
        z0: -0.6,
        z1: 5.4,
        stuff: 'wood' as const,
        look: false,
      })),
      { x: 0, y: 1.5, w: 3, d: 0.12, z0: 5.4, z1: 6.45, stuff: 'wood', look: false },
      { x: 0, y: -1.5, w: 3, d: 0.12, z0: 5.4, z1: 6.45, stuff: 'wood', look: false },
      { x: -1.5, y: 0, w: 0.12, d: 3, z0: 5.4, z1: 6.45, stuff: 'wood', look: false },
      { x: 1.47, y: 1.05, w: 0.12, d: 0.9, z0: 5.4, z1: 6.5, stuff: 'wood', look: false },
      { x: 1.47, y: -1.05, w: 0.12, d: 0.9, z0: 5.4, z1: 6.5, stuff: 'wood', look: false },
    ],
    floors: [{ x: 0, y: 0, w: 3.2, d: 3.1, z: 5.55, stuff: 'wood' }],
    climbs: [{ x: 1.55, y: 0, z0: 0, z1: 5.55, turn: Math.PI }],
  }
})()

// 水車小屋。輪は裏の壁の外に millWheel を置く。軸の中心は (0.3, -3.35, 1.35)。
export const mill: Part = stead(
  {
    long: 3.1,
    deep: 2.6,
    floors: 2,
    tall: 2.6,
    jetty: 0,
    pitch: 0.9,
    sag: 0.2,
    lean: 0.025,
    seed: 7.7,
    base: 'stone',
    upper: 'plank',
    roof: 'shingle',
    plan: ['粉挽き場', { cut: 'x', at: 0.35, door: -1.75, a: '袋置き場', b: '粉挽きの寝間' }],
    flights: [{ floor: 0, x: 2.2, y: 1.6, turn: 3, run: 2.8, wide: 1.2 }],
    openings: [
      { side: 0, u: -1.1, z: 0.1, w: 1.15, h: 2.1, fit: 'open' },
      { side: 1, u: -0.9, z: 1.1, w: 0.75, h: 0.75, fit: 'open' },
      { side: 0, u: -1.1, z: 3.5, w: 1, h: 1.1, fit: 'open' },
      { side: 3, u: -0.5, z: 3.6, w: 0.75, h: 0.8, fit: 'open' },
    ],
    growth: { moss: 0.6, ivy: 0.13, seed: 77 },
  },
  {
    sill: 0.6,
    room: [0.2, 1.9, 0, 0.6, 0],
    bare: [
      [0, -1.7, 1.2],
      [-1.4, -0.6, 1.2],
      [-2.1, -1.9, 0.6],
    ],
    add: [
      // 軸受けの石柱と、水を導く樋。
      rubble(0.3, -4.25, 0.35, 0.42, 0.24, 0.95, 21),
      poles([[[0.3, -4.3, 1.35], [0.3, -1.75, 1.35], 0.11]]),
      bars([
        { a: [-3.2, -3.35, 3.35], b: [-0.45, -3.35, 3.2], w: 0.36, h: 0.045, stuff: stuff.plank },
        { a: [-3.2, -3, 3.5], b: [-0.45, -3, 3.36], w: 0.04, h: 0.17, stuff: stuff.plank },
        { a: [-3.2, -3.7, 3.5], b: [-0.6, -3.7, 3.36], w: 0.04, h: 0.17, stuff: stuff.plank },
        { a: [-2.9, -3.75, -0.6], b: [-2.9, -3.68, 3.35], w: 0.085, h: 0.085 },
        { a: [-2.9, -2.95, -0.6], b: [-2.9, -3.0, 3.35], w: 0.085, h: 0.085 },
        { a: [-2.9, -3.75, 0.6], b: [-2.9, -2.98, 2.6], w: 0.05, h: 0.05 },
        { a: [-0.95, -2.6, 2.6], b: [-0.95, -3.75, 3.2], w: 0.06, h: 0.07 },
        // 荷揚げの梁
        { a: [-1.1, 2.2, 5.0], b: [-1.1, 3.5, 5.05], w: 0.08, h: 0.09 },
      ]),
      poles([[[-1.1, 3.35, 5], [-1.08, 3.4, 3.4], 0.028]]),
      // 水車の軸に差した骨の腕が杵を持ち上げ、丸太の臼へ落とす。
      near([-1, -2.4, 0], [1.6, -0.9, 3], (x, y, z) => {
        const axle = Math.hypot(x - 0.3, z - 1.35)
        put(Math.max(axle - 0.13, y + 1.35), stuff.timber, y, x, 0.4)
        for (const [i, k] of [0.5, 2.05].entries())
          put(
            rod(
              x,
              y,
              z,
              [0.3 - Math.cos(k) * 0.52, -1.62 - i * 0.3, 1.35 - Math.sin(k) * 0.52],
              [0.3 + Math.cos(k) * 0.52, -1.62 - i * 0.3, 1.35 + Math.sin(k) * 0.52],
              0.055,
            ),
            stuff.bone,
            x,
            z,
            0.6,
          )
        for (const [i, u] of [-0.36, 0.96].entries()) {
          const up = i ? 0.34 : 0.1
          put(
            Math.max(Math.hypot(x - u, y + 1.78) - 0.09, Math.abs(z - 1.2 - up) - 1.05),
            stuff.timber,
            z,
            x,
            0.7,
          )
          // 腕が掛かる鉤と、杵の先の骨。
          put(
            box(x - u + (i ? 0.16 : -0.16), y + 1.78, z - 1.2 - up, 0.14, 0.06, 0.05),
            stuff.timber,
            x,
            z,
            1,
          )
          put(egg(x - u, y + 1.78, z - 0.22 - up, 0.13, 0.13, 0.17), stuff.bone, z, x, 0.6)
        }
        // 杵を通す横木。
        for (const h of [1.72, 2.2])
          put(
            box(x - 0.3, Math.abs(y + 1.78) - 0.15, z - h, 0.95, 0.04, 0.055),
            stuff.timber,
            x,
            z,
            h,
          )
        for (const u of [-0.6, 1.2])
          put(box(x - u, y + 1.78, z - 1.15, 0.06, 0.1, 1.15), stuff.timber, z, x, 0.3)
        const log = Math.max(
            Math.hypot(y + 1.78, z - 0.2) - 0.32,
            Math.abs(x - 0.3) - 0.98,
            z - 0.36,
          ),
          bowl = Math.min(Math.hypot(x + 0.36, y + 1.78), Math.hypot(x - 0.96, y + 1.78)) - 0.2
        put(Math.max(log, -Math.max(bowl, 0.14 - z)), stuff.bark, x, y, 0.5)
        dye(Math.max(bowl, Math.abs(z - 0.2) - 0.06), tone.linen, 0.7, 0.3)
      }),
      near([-2.3, -2.1, 0], [1.5, 0.6, 3], (x, y, z) => {
        const l = Math.hypot(x + 1.4, y + 0.6)
        put(
          Math.max(l - 0.86, Math.abs(z - 0.3) - 0.3),
          stuff.timber,
          z,
          Math.atan2(y + 0.6, x + 1.4),
          3,
        )
        put(
          Math.max(l - 0.68, Math.abs(z - 0.72) - 0.1) + (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.03,
          stuff.stone,
          x,
          z,
          0.6,
        )
        put(
          Math.max(l - 0.64, 0.09 - l, Math.abs(z - 0.93) - 0.09),
          stuff.stone,
          x,
          y,
          fract((Math.atan2(y + 0.6, x + 1.4) * 8) / TAU) < 0.12 ? -1 : 0.8,
        )
        dye(Math.max(Math.abs(l - 0.77) - 0.05, z - 0.78, -z), tone.linen, 0.7, 0.3)
      }),
      steppers([[-1.1, 2.95, 0.72, 0.36, 0.08]]),
    ],
    part: {
      solids: [
        { x: -1.4, y: -0.6, w: 1.5, d: 1.5, z0: 0, z1: 1.05, stuff: 'stone', look: false },
        { x: 0.3, y: -1.8, w: 1.7, d: 0.35, z0: 0, z1: 2.2, stuff: 'wood', look: false },
        { x: 0.3, y: -4.25, w: 0.85, d: 0.5, z0: -0.6, z1: 1.3 },
        { x: -2.9, y: -3.36, w: 0.2, d: 1, z0: -0.6, z1: 3.3, stuff: 'wood', look: false },
      ],
    },
  },
)
// 水車の輪。原点は軸の中心、軸は y の向き。
export const millWheel: Part = {
  lo: [-1.85, -0.5, -1.85],
  hi: [1.85, 0.5, 1.85],
  form: wrap((x, y, z) => {
    const l = Math.hypot(x, z),
      a = Math.atan2(z, x),
      n = 14,
      k = (a / TAU) * n,
      i = Math.floor(k),
      u = (fract(k) - 0.5) * (TAU / n) * l
    if (l > 2.2 || Math.abs(y) > 1) {
      put(Math.max(l - 1.8, Math.abs(y) - 0.5), stuff.timber)
      return
    }
    const rim = Math.max(Math.abs(l - 1.5) - 0.09, Math.abs(Math.abs(y) - 0.34) - 0.05)
    // 輪は、弓なりの骨を継いで作る。継ぎ目は綱で巻く。
    const seam = Math.abs(fract((a / TAU) * 5 + 0.2) - 0.5) < 0.045
    put(
      rim - 0.03 * Math.abs(Math.sin((a / TAU) * 5 * Math.PI)) - (seam ? 0.03 : 0),
      stuff.tint,
      seam ? tone.earth : tone.bone,
      seam ? 0.4 : 0.5 + 0.3 * (cloud(a * 4, l * 2, 3) - 0.5),
      1,
    )
    // 水を受ける羽根。3枚は割れて短い。
    const cut = i === 3 || i === 4 || i === -5 ? 0.2 : 0
    // 3枚に1枚は、板の代わりに平たい肩の骨を縛り付けてある。
    const blade = i % 3 === 0,
      half = blade ? 0.22 + 0.2 * Math.min(1, Math.max(0, (l - 1.3) / 0.4)) : 0.38
    put(
      Math.max(Math.abs(u + (l - 1.5) * 0.35) - 0.035, l - 1.76 + cut, 1.3 - l, Math.abs(y) - half),
      blade ? stuff.tint : stuff.plank,
      blade ? tone.bone : y,
      blade ? 0.62 + 0.24 * (cloud(y * 5, l * 5, i) - 0.5) : l,
      blade ? 1 : chance(i, 1, 6),
    )
    const m = (a / TAU) * 8,
      v = (fract(m) - 0.5) * (TAU / 8) * l
    put(
      Math.max(Math.abs(v) - 0.055, l - 1.5, Math.abs(Math.abs(y) - 0.32) - 0.05),
      stuff.timber,
      l,
      v,
      Math.floor(m),
    )
    put(
      Math.max(l - 0.24, Math.abs(y) - 0.46) + (fract((a * 4) / TAU) < 0.06 ? 0.03 : 0),
      stuff.timber,
      y,
      a,
      2,
    )
    put(Math.max(Math.abs(l - 0.25) - 0.03, Math.abs(Math.abs(y) - 0.4) - 0.04), stuff.iron)
  }),
  slack: 0.1,
  growth: { moss: 0.34, seed: 5 },
}

// 渡し場の番小屋。川へ向いた板の間に、呼び鈴代わりの板木と灯りを下げる。
export const ferryHouse: Part = stead(
  {
    long: 2.5,
    deep: 2,
    floors: 1,
    tall: 2.5,
    pitch: 0.72,
    sag: 0.26,
    lean: -0.045,
    seed: 9.9,
    base: 'log',
    roof: 'shingle',
    chimney: true,
    hearth: { side: 1, u: -0.4 },
    plan: ['番小屋'],
    openings: [
      { side: 0, u: 0.5, z: 0.1, w: 1.05, h: 2.05, fit: 'open' },
      { side: 0, u: -1.3, z: 1, w: 1, h: 0.8, fit: 'open' },
      { side: 3, u: 0, z: 1, w: 0.8, h: 0.8, fit: 'open' },
    ],
    growth: { moss: 0.66, ivy: 0.06, seed: 81 },
  },
  {
    sill: 0.12,
    room: [0.2, 0, 0.6, 1.8, 0],
    add: [
      shed({
        x0: -2.6,
        x1: 2.6,
        y0: 1.95,
        z0: 2.55,
        y1: 3.75,
        z1: 2.15,
        cover: 'shingle',
        seed: 9,
      }),
      bars([
        { a: [-2.4, 3.55, -0.6], b: [-2.44, 3.52, 2.06], w: 0.075, h: 0.075 },
        { a: [2.4, 3.55, -0.6], b: [2.33, 3.54, 2.06], w: 0.075, h: 0.075 },
        { a: [-2.6, 3.55, 2.05], b: [2.6, 3.55, 2.02], w: 0.06, h: 0.07 },
        // 壁に立て掛けた櫂と竿
        { a: [2.9, 0.9, 0], b: [2.66, 0.7, 2.7], w: 0.03, h: 0.03 },
        { a: [2.95, 1.25, 0], b: [2.64, 1.05, 2.3], w: 0.035, h: 0.035 },
        { a: [2.95, 1.25, 0.02], b: [2.88, 1.21, 0.55], w: 0.11, h: 0.025, stuff: stuff.plank },
        // 叩いて人を呼ぶ板木
        { a: [-1.95, 3.52, 1.35], b: [-1.15, 3.52, 1.38], w: 0.035, h: 0.15, stuff: stuff.plank },
      ]),
      poles([
        [[-1.85, 3.52, 1.45], [-1.8, 3.54, 2.05], 0.022],
        [[-1.25, 3.52, 1.48], [-1.3, 3.54, 2.05], 0.022],
      ]),
      near([-2.7, 1.9, -0.6], [2.7, 3.9, 0.3], (x, y, z) => {
        const n = Math.floor(x / 0.26),
          id = chance(n, 7, 3)
        put(
          Math.max(
            Math.abs(z - 0.04) - 0.06,
            Math.abs(x) - 2.6,
            2 - y,
            y - 3.75 - id * 0.12,
            fract(x / 0.26) < 0.12 ? 0.04 - Math.abs(z) : -1,
          ),
          stuff.plank,
          y,
          x,
          fract(x / 0.26) < 0.12 ? -1 : id,
        )
      }),
      (x, y, z) => {
        if (Math.abs(x - 1.5) < 1 && Math.abs(y - 3.5) < 1 && z > 0.8 && z < 2.8)
          lantern(x - 1.55, y - 3.52, z - 1.56)
      },
    ],
    part: {
      floors: [{ x: 0, y: 2.85, w: 5.2, d: 1.9, z: 0.1, stuff: 'wood' }],
      solids: [
        { x: -2.42, y: 3.54, w: 0.18, d: 0.18, z0: 0, z1: 2.05, stuff: 'wood', look: false },
        { x: 2.37, y: 3.54, w: 0.18, d: 0.18, z0: 0, z1: 2.05, stuff: 'wood', look: false },
      ],
      glows: [{ x: 1.55, y: 3.52, z: 1.56, kind: 'fire', power: 0.8, reach: 5, flame: 0 }],
    },
  },
)
