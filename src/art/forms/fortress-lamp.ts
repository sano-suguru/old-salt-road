import type { Form } from '../bake.ts'
import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { hull, put, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { knotted } from './cloth.ts'
import { lashing, limb, rags, sag, type Joint } from './limb.ts'
import { curve, join } from './relics.ts'
import { flip, snapped, type Cut } from './snap.ts'
import { sinew } from './sinew.ts'
import { upheave } from './upheave.ts'
import { duct, sac } from './veins.ts'
import { near, type P } from './village-kit.ts'

// 眼の広間の上に立つ、船のための灯り。壁の外から上がる四本の骨が、眼の真上の灯りを支える。
// 原点と向きは広間の壁と同じで、+x が口の側。
export const lampAt = [-7.5, 0] as const
const D = Math.PI / 180
// 壁の外の足元の向きと距離。神経の道の裂け目と、骨の門を避ける。
const feet = [
  [126, 13.4],
  [161, 13.3],
  [197, 13.3],
  [246, 13.1],
] as const
const rise = [
  [0, -0.7, 0.66],
  [0.01, 1, 0.58],
  [0.05, 4, 0.47],
  [0.2, 7.6, 0.4],
  [0.52, 10.4, 0.34],
  [0.86, 12.5, 0.3],
  [1, 14.4, 0.24],
  [0.95, 16.2, 0.15],
  [1.12, 17.6, 0.04],
] as const
const leg = (i: number): Joint[] => {
  const [a, r] = feet[i]!,
    x = Math.cos(a * D) * r,
    y = Math.sin(a * D) * r,
    l = Math.hypot(x - lampAt[0], y),
    e = [lampAt[0] + ((x - lampAt[0]) / l) * 1.75, (y / l) * 1.75] as const
  return rise.map(([t, z, w]): Joint => [x + (e[0] - x) * t, y + (e[1] - y) * t, z, w])
}
const legs = feet.map((_, i) => leg(i))
// 高さ z での骨の位置。
const on = (i: number, z: number): P => {
  const l = legs[i]!,
    k = Math.max(
      1,
      l.findIndex((p) => p[2] >= z),
    ),
    a = l[k - 1]!,
    b = l[k]!,
    t = clamp((z - a[2]) / (b[2] - a[2]))
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z]
}
// 灯りを受ける骨の輪。彫った淡い金の縁がある。
const ring: Form = (x, y, z) => {
  const u = x - lampAt[0],
    h = z - 12.72
  if (Math.abs(h) > 1.2) return
  const l = Math.hypot(u, y),
    a = Math.atan2(y, u),
    edge = Math.abs(h) > 0.1
  put(
    Math.hypot(l - 1.62, h * 0.8) - 0.17 - 0.02 * Math.sin(a * 18),
    stuff.tint,
    edge ? tone.wax : tone.bone,
    edge ? 0.42 : 0.6 + 0.16 * Math.sin(a * 18),
    1,
  )
}
// 折れる高さは骨ごとに違う。
const splits = [7.6, 8, 7.2, 8.3] as const
const split: Cut = (x, y, z) => {
  let at = 0,
    best = 1e9
  for (const [i, l] of legs.entries()) {
    const d = Math.hypot(x - l[3]![0], y - l[3]![1])
    if (d < best) {
      best = d
      at = i
    }
  }
  return (
    z - splits[at]! + 0.5 * (x - legs[at]![3]![0]) + 1.1 * (grain(x * 3, y * 3, z * 1.4 + at) - 0.5)
  )
}
const bones: Form = join(
  ...legs.map((path, i) => limb({ path, seed: i * 3 + 2, bands: [2.6, 15.4], mud: 0.9 })),
  // 眼の後ろから灯りへ上がる太い管。
  duct({
    path: curve(
      [
        [-9.3, 0.5, -0.3],
        [-9, 0.4, 1.6],
        [-8.2, -0.3, 4.6],
        [-8.3, 0.3, 8],
        [-7.6, 0, 11],
        [-7.5, 0, 13],
      ],
      4,
    ),
    r: 0.42,
    end: 0.22,
    seed: 4,
    rings: [2.4, 6.4, 10.4],
  }),
)
const growth = { moss: 0.12, seed: 4 }
export const eyeTower: Part = {
  lo: [-15, -13.6, -0.5],
  hi: [-3.4, 12, 9.4],
  form: wrap(
    join(
      snapped(bones, split, 0.14),
      ...[0, 3].map((i): Form => {
        const p = on(i, 1.9)
        return (x, y, z) => knotted(x - p[0], y - p[1], z - 1.9, 0.45, 0.8, i + 2, i > 0)
      }),
      ...feet.map(([a, r], i) =>
        upheave({
          x: Math.cos(a * D) * r,
          y: Math.sin(a * D) * r,
          rx: 0.55,
          ry: 0.55,
          reach: 0.8,
          high: 0.36,
          seed: i + 2,
          paved: true,
        }),
      ),
    ),
  ),
  growth,
  slack: 0.14,
  solids: [
    ...legs.map((l) => ({
      x: l[1]![0],
      y: l[1]![1],
      w: 1,
      d: 1,
      z0: 0,
      z1: 6,
      look: false,
      stuff: 'flesh' as const,
    })),
    { x: -9.1, y: 0.4, w: 0.7, d: 0.7, z0: 0, z1: 5, look: false, stuff: 'flesh' as const },
  ],
}
// 灯りを載せた上の半分。楔を打った後に、折れて広間へ倒れる。
export const eyeTowerTop: Part = (() => {
  const lines = [
    sag(on(0, 9.4), on(1, 8.6), 0.6),
    sag(on(2, 8.8), on(3, 9.6), 0.8),
    sag(on(1, 10.6), on(2, 10.6), 0.3),
  ]
  return {
    lo: [-13.4, -9.6, 6],
    hi: [-3.4, 9, 17.9],
    form: wrap(
      join(
        snapped(bones, flip(split), 0.14),
        ring,
        ...legs.map((_, i) => lashing(on(i, 12.72), 0.27, 0.2)),
        ...lines.map((p, i) => sinew(p, 0.06, i + 2)),
        ...lines.map((p, i) => rags(p, 1.1, i + 5, 1)),
      ),
    ),
    growth,
    slack: 0.14,
  }
})()
// 倒れた上の半分。折れた骨、割れた輪、管が、眼の前から口の歯まで散らばる。
const fallenLegs: readonly { path: readonly Joint[]; snap: 'foot' | 'head' | 'both' }[] = [
  {
    path: [
      [-3.3, -1.9, 0.24, 0.47],
      [-0.6, -1.3, 0.38, 0.44],
      [1.9, -1.7, 0.34, 0.42],
    ],
    snap: 'both',
  },
  // 前の骨に乗り上げて、先が浮いたもの。
  {
    path: [
      [0.4, -2.9, 0.14, 0.47],
      [2.6, -1.9, 0.82, 0.42],
      [5, -0.8, 1.24, 0.36],
    ],
    snap: 'both',
  },
  {
    path: [
      [-1.6, 2.2, 0.2, 0.48],
      [1.4, 2.9, 0.32, 0.44],
      [3.7, 2.2, 0.24, 0.4],
    ],
    snap: 'both',
  },
  {
    path: [
      [4.6, 1.1, 0.16, 0.38],
      [6.6, 2.2, 0.32, 0.33],
      [8.4, 3.7, 0.2, 0.18],
      [9.3, 4.2, 0.5, 0.05],
    ],
    snap: 'foot',
  },
  {
    path: [
      [6.2, -1.5, 0.18, 0.35],
      [8, -2.7, 0.28, 0.29],
      [9.8, -3.2, 0.5, 0.05],
    ],
    snap: 'foot',
  },
  // 口の歯の残り。根元だけが縁に立つ。
  ...(
    [
      [-1.62, 0.52, 0.16],
      [-1.2, 0.26, 0.13],
      [1.3, 0.34, 0.15],
      [1.68, 0.6, 0.17],
    ] as const
  ).map(([y, z, w]) => ({
    path: [
      [11.62, y, -0.3, w * 1.2],
      [11.7, y * 1.02, z, w],
    ] satisfies Joint[],
    snap: 'head' as const,
  })),
  // 外へ弾かれた歯。
  ...(
    [
      [12.6, -1.3, 0.5],
      [13.5, 0.5, 2.2],
      [12.4, 0.9, 4],
      [14.8, -0.7, 1.2],
      [13.2, -2.4, 5.1],
    ] as const
  ).map(([x, y, a]) => ({
    path: [
      [x, y, 0.06, 0.15],
      [x + 0.42 * Math.cos(a), y + 0.42 * Math.sin(a), 0.1, 0.12],
      [x + 0.74 * Math.cos(a), y + 0.74 * Math.sin(a), 0.03, 0.03],
    ] satisfies Joint[],
    snap: 'foot' as const,
  })),
]
// 灯りを受けていた輪の、割れた一片。
const arc = (at: P, from: number, long: number, turn: number, lean: number): Form => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)],
    [cl, sl] = [Math.cos(lean), Math.sin(lean)]
  return limb({
    path: Array.from({ length: 6 }, (_, i): Joint => {
      const a = from + (long * i) / 5,
        u = 1.62 * Math.cos(a),
        v = 1.62 * Math.sin(a)
      return [at[0] + u * c * cl - v * s, at[1] + u * s * cl + v * c, at[2] + u * sl, 0.23]
    }),
    seed: 9 + Math.round(from * 3),
    bands: [long * 0.5, long * 1.1],
    mud: 0.2,
    snap: 'both',
  })
}
export const eyeFallen: Part = (() => {
  const slackLines = [
    curve(
      [
        [4.9, -0.8, 1.35],
        [4.6, 0.3, 0.5],
        [3.3, 0.7, 0.08],
        [1.8, 0.2, 0.08],
        [0.6, 1, 0.1],
      ],
      4,
    ),
    curve(
      [
        [1.5, 3, 0.6],
        [2.4, 4, 0.08],
        [4.2, 3.7, 0.06],
        [5.3, 4.6, 0.06],
      ],
      4,
    ),
  ]
  return {
    lo: [-4, -5, -0.4],
    hi: [15.8, 5.4, 2.2],
    form: wrap(
      join(
        ...fallenLegs.map((q, i) => limb({ ...q, seed: i * 3 + 2, mud: 0.2 })),
        arc([7, 0.2, 0.2], 0.5, 2.4, 0.7, 0.3),
        arc([3.2, -3.4, 0.14], 3.4, 1.5, 0.2, -0.12),
        arc([1.6, 0.9, 0.16], 5.2, 1.2, 1.4, 0.2),
        duct({
          path: curve(
            [
              [-2.7, 0.6, 0.3],
              [-1, 0.2, 0.24],
              [0.6, 0.9, 0.3],
              [2.4, 0.4, 0.22],
            ],
            4,
          ),
          r: 0.36,
          end: 0.24,
          seed: 4,
          rings: [1.4, 3.4],
          pale: 0.3,
        }),
        ...slackLines.map((q, i) => join(sinew(q, 0.06, i + 2), rags(q, 0.9, i + 5, 0.35))),
        ...Array.from({ length: 22 }, (_, i): Form => {
          const r = 0.1 + 0.16 * chance(i, 1, 47) ** 2,
            x0 = -2.4 + 16.5 * chance(i, 2, 47),
            y0 = 6.4 * (chance(i, 3, 47) - 0.5),
            rock = hull(r * 1.5, r, r * 0.7, i + 80, 8)
          return near([x0 - 0.6, y0 - 0.6, -0.3], [x0 + 0.6, y0 + 0.6, 0.6], (x, y, z) =>
            put(
              rock(x - x0, y - y0, z - 0.05),
              stuff.tint,
              i % 5 ? tone.bone : tone.wax,
              0.4 + 0.3 * chance(i, 4, 47),
              1,
            ),
          )
        }),
      ),
    ),
    growth: { moss: 0, shelter: () => true },
    slack: 0.14,
    solids: [
      { x: -0.7, y: -1.6, w: 5, d: 0.9, z0: 0, z1: 0.8, look: false, stuff: 'flesh' },
      { x: 2.9, y: -1.8, w: 5, d: 0.8, turn: 0.43, z0: 0, z1: 1.3, look: false, stuff: 'flesh' },
      { x: 1.2, y: 2.6, w: 5.2, d: 0.9, z0: 0, z1: 0.8, look: false, stuff: 'flesh' },
      { x: 7, y: 0.4, w: 1.6, d: 1.6, z0: 0, z1: 0.7, look: false, stuff: 'flesh' },
      { x: 11.7, y: -1.5, w: 0.4, d: 0.8, z0: 0, z1: 0.7, look: false, stuff: 'flesh' },
      { x: 11.7, y: 1.5, w: 0.4, d: 0.8, z0: 0, z1: 0.7, look: false, stuff: 'flesh' },
    ],
  }
})()
// 眼と同じ向きを向いた灯り。薄い骨の瞼が、鼓動のたびに開く。open が 0 で閉じる。原点は下端。
const lampR = 1.45
export const eyeLamp = (open: number, live = true): Part => ({
  lo: [-1.7, -1.7, -0.1],
  hi: [1.9, 1.7, 3.1],
  form: wrap((x, y, up) => {
    const z = up - lampR,
      l = Math.hypot(x, y, z)
    if (l > 2.4) {
      put(l - 1.6, stuff.wax)
      return
    }
    // 中の球。前を向いた虹彩の筋が明るく、瞳は暗い。
    const off = Math.hypot(y, z),
      iris = x > 0 ? off : 9,
      a = Math.atan2(z, y),
      ray = fract((a / Math.PI) * 11 + 0.3 * cloud(y * 3, z * 3, 4)),
      ball = l - 1.06 + (iris < 0.24 ? 0.05 : 0)
    if (live)
      put(
        ball,
        stuff.tint,
        iris < 0.2
          ? special.cut
          : iris < 0.62
            ? ray > 0.6
              ? special.fire
              : special.spark
            : iris < 0.7
              ? special.blaze
              : cloud(x * 3, y * 3, z * 3) > 0.56
                ? special.spark
                : special.flare,
        0,
        1,
      )
    else put(ball, stuff.tint, tone.pallor, 0.24 + 0.2 * cloud(x * 3, y * 3, z * 3), 1)
    // 上下の瞼。骨を紙ほどに薄く削ってあり、内の光で縁が透ける。
    const lift = 0.14 + 0.78 * open,
      gap =
        Math.abs(z) -
        lift * Math.sqrt(Math.max(0, 1 - (y / 1.3) ** 2)) * step(-0.2, 0.5, x) +
        0.04 * Math.sin(y * 9),
      rib = fract((Math.atan2(y, x + 0.4) / Math.PI) * 9 + 0.5),
      thin = step(0.3, 0, gap),
      glow = live && thin > 0.3 + 0.5 * cloud(y * 4, z * 4, 2) && rib > 0.16
    put(
      Math.max(Math.abs(l - 1.24 - 0.03 * Math.cos(rib * 6.28)) - 0.06, -gap) * 0.9,
      stuff.tint,
      glow ? special.blaze : rib < 0.16 ? tone.wax : tone.bone,
      glow ? 0 : 0.5 + 0.2 * thin + 0.14 * cloud(y * 2, z * 2, 5) - (rib < 0.16 ? 0.12 : 0),
      1,
    )
  }),
  growth: { moss: 0 },
  slack: 0.1,
})
// 落ちて割れた灯り。球は空で、骨の瞼が半分だけ付いている。原点は地面。
export const eyeLampBroken: Part = {
  lo: [-2.2, -2, -0.3],
  hi: [2.2, 2, 2.3],
  form: wrap(
    join(
      (x, y, z) => {
        const h = z - 0.72,
          l = Math.hypot(x, y, h)
        if (l > 2) {
          put(l - 1.35, stuff.wax)
          return
        }
        // 上と前が欠け、内側に乾いた蝋がこびり付く。
        const gone =
            0.86 * h + 0.42 * x - 0.24 * y - 0.42 + 0.7 * (cloud(x * 2, y * 2, h * 2) - 0.5),
          rib = fract((Math.atan2(y, x + 0.4) / Math.PI) * 9 + 0.5),
          inner = cloud(x * 4, y * 4, h * 4)
        put(
          Math.max(Math.abs(l - 1.01) - 0.07, gone) * 0.85,
          stuff.tint,
          l < 0.99 ? (inner > 0.55 ? tone.wax : tone.clay) : tone.pallor,
          l < 0.99 ? 0.1 + 0.3 * inner : 0.3 + 0.3 * inner,
          1,
        )
        put(
          Math.max(Math.abs(l - 1.24) - 0.06, gone + 0.34 + 0.25 * grain(rib * 4, y, 5), -y - 0.2),
          stuff.tint,
          rib < 0.16 ? tone.wax : tone.bone,
          0.44 + 0.2 * inner,
          1,
        )
      },
      // 外れて伏せた、もう片方の瞼。
      near([-1.9, -1.9, -0.2], [0.2, -0.3, 0.7], (x, y, z) => {
        const l = Math.hypot(x + 0.8, y + 1.1, z + 0.62),
          a = Math.atan2(y + 1.1, x + 0.8),
          rib = fract((a / Math.PI) * 6)
        put(
          Math.max(Math.abs(l - 1.02) - 0.05, -z, 0.2 - Math.abs(y + 1.1 - 0.5 * (x + 0.8)) * 2) *
            0.8,
          stuff.tint,
          rib < 0.2 ? tone.wax : tone.bone,
          0.44 + 0.2 * cloud(x * 3, y * 3, z * 3),
          1,
        )
      }),
      ...Array.from({ length: 9 }, (_, i): Form => {
        const a = i * 0.7 + chance(i, 1, 5),
          r = 1.35 + 0.5 * chance(i, 2, 5),
          x0 = Math.cos(a) * r,
          y0 = Math.sin(a) * r,
          chip = hull(0.2, 0.14, 0.05, i + 5, 7)
        return near([x0 - 0.4, y0 - 0.4, -0.2], [x0 + 0.4, y0 + 0.4, 0.4], (x, y, z) =>
          put(chip(x - x0, y - y0, z - 0.03), stuff.tint, tone.pallor, 0.4, 1),
        )
      }),
    ),
  ),
  growth: { moss: 0 },
  slack: 0.12,
  solids: [{ x: 0, y: 0, w: 1.7, d: 1.7, z0: 0, z1: 1.3, look: false, stuff: 'flesh' }],
}
// 灯りの下へ滴る血を受ける薄い袋。灯りの光はここから出す。原点は袋の下端。
export const eyeDrip: Part = {
  lo: [-0.5, -0.5, -0.1],
  hi: [0.5, 0.5, 1.2],
  form: wrap(
    join(
      (x, y, z) => sac(x, y, z - 0.42, 0.34, true, 6),
      sinew(
        [
          [0, 0, 0.72],
          [0.03, 0, 1.15],
        ],
        0.06,
        3,
      ),
    ),
  ),
  growth: { moss: 0 },
  slack: 0.1,
  glows: [{ x: 1.7, y: 0, z: 1.6, kind: 'blood', power: 1.5, reach: 19, flame: 0 }],
}
// 灯りの輪から眼の瞼へ下りる綱。縮むと瞼が上がる。原点は眼の足元で、+x が見る側。
export const eyePull = (pull: number): Part => ({
  lo: [-3.6, -2, 4.3],
  hi: [1.8, 2, 12.9],
  form: wrap(
    join(
      ...[-1, 1].flatMap((s) => {
        const path = sag(
          [-2.1, s * 1.35, 12.6],
          [0.7, s * 0.95, 4.9 + 0.25 * pull],
          0.7 - 0.6 * pull,
        )
        return [
          sinew(path, 0.09 - 0.02 * pull, 3 + s),
          rags(path.slice(1, 7), 1.5, 6 + s, 0.8),
          lashing([-2.1, s * 1.35, 12.6], 0.14, 0.12, [0, 1, 0]),
        ]
      }),
    ),
  ),
  growth: { moss: 0, shelter: () => true },
  slack: 0.12,
})
