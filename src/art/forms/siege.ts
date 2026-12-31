import type { Form } from '../bake.ts'
import { crest } from '../crest.ts'
import { chance, cloud, grain } from '../grain.ts'
import { wrap, type Part } from '../part.ts'
import { hull, put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { dipped, knotted } from './cloth.ts'
import { bundle, lashing, leaned, limb, rags, sag, type Joint } from './limb.ts'
import { bars, curve, join, type Bar } from './relics.ts'
import { sinew } from './sinew.ts'
import { upheave } from './upheave.ts'
import { near, type P } from './village-kit.ts'

// 腱で引く攻城塔。骨の四本柱に木の床を縛り、芯の太い腱が縮むたびに、頂の綱と渡し板を引く。
// +x が攻める側。前の足が泥に沈んで傾き、後ろの綱だけで持ちこたえている。
const lean = leaned([1.7, 0, -0.5], 0.33)
// 柱の中心。高さごとに、前後と左右の幅が狭まる。
const spread = (z: number): readonly [number, number] => {
  const t = Math.min(1, Math.max(0, z / 8.6))
  return [1.85 - 0.5 * t, 1.6 - 0.42 * t]
}
const post = (z: number, a: number, b: number): P => [a * spread(z)[0], b * spread(z)[1], z]
const corners = [
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const
const levels = [0.95, 3.5, 6.1, 8.4] as const
const legs: Form[] = corners.map(([a, b], i) => {
  const at = (z: number, out: number, w: number): Joint => {
    const [x, y] = post(z, a, b)
    return [x + a * out, y + b * out * 0.8, z, w]
  }
  return limb({
    path: [
      at(-0.7, 0.22, 0.36),
      at(0.6, 0.12, 0.33),
      at(3, 0.02, 0.26),
      at(5.8, 0, 0.23),
      at(8.4, 0.02, 0.24),
      // 頂は床の上で外へ開き、指のように内へ曲がる。前の一本は折れている。
      ...(i === 1
        ? [at(9.1, 0.1, 0.2)]
        : [at(9.6, 0.2, 0.19), at(10.7, 0.12, 0.12), at(11.5, -0.35, 0.04)]),
    ],
    seed: i + 3,
    raw: true,
    mud: 1.4,
  })
})
// 左右の骨へ渡した桁。s は前の面が 1、後ろの面が -1。
const across = (s: number): Bar[] =>
  levels.map((z) => {
    const c = post(z, s, -1),
      d = post(z, s, 1)
    return {
      a: [c[0] + s * 0.2, c[1] - 0.4, z + 0.18],
      b: [d[0] + s * 0.2, d[1] + 0.4, z + 0.18],
      w: 0.11,
      h: 0.11,
    }
  })
// 前の面を覆う縦板。矢を受けて割れ、間が抜けている。
const front: Bar[] = [0, 1, 2].flatMap((k) =>
  Array.from({ length: 12 }, (_, i): Bar[] => {
    const id = chance(i, k, 21),
      q = -1 + ((i + 0.5) / 12) * 2,
      z0 = levels[k]! + 0.2 + (id > 0.7 ? 0.5 : 0),
      z1 = levels[k + 1]! - 0.1 - (id < 0.34 ? 1.2 * chance(i, k, 6) : 0)
    if (id < 0.14) return []
    const a = post(z0, 1, q),
      b = post(z1, 1, q)
    return [
      {
        a: [a[0] + 0.36, a[1], z0],
        b: [b[0] + 0.36, b[1], z1],
        w: 0.125,
        h: 0.03,
        stuff: stuff.plank,
      },
    ]
  }).flat(),
)
// 骨へ縛り付けた木の桁と筋交い。
const timber: Form = (() => {
  const list: Bar[] = [...across(-1), ...across(1), ...front]
  for (const z of levels)
    for (const s of [-1, 1]) {
      const a = post(z, -1, s),
        b = post(z, 1, s)
      list.push({
        a: [a[0] - 0.45, a[1] + s * 0.2, z],
        b: [b[0] + 0.4, b[1] + s * 0.2, z],
        w: 0.11,
        h: 0.13,
      })
    }
  for (const [i, z] of levels.slice(0, 3).entries()) {
    const up = levels[i + 1]!
    for (const s of [-1, 1])
      if (!(i === 1 && s < 0))
        list.push({
          a: post(z + 0.1, i % 2 ? 1 : -1, s),
          b: post(up - 0.1, i % 2 ? -1 : 1, s),
          w: 0.075,
          h: 0.08,
        })
  }
  // 床板。抜けた所から下の段が見える。
  for (const [k, z] of levels.entries()) {
    const [wx, wy] = spread(z)
    for (let i = 0; i < 13; i++) {
      const x = -wx + ((i + 0.5) / 13) * wx * 2,
        id = chance(i, k, 5)
      // 芯の腱が通る所と、割れて落ちた板。
      if (Math.abs(x) < 0.5 && k) continue
      if (id < 0.2) continue
      list.push({
        a: [x, -wy - 0.3 * id, z + 0.3],
        b: [x + 0.05 * (id - 0.5), wy + 0.25 - (id > 0.82 ? 1.1 : 0), z + 0.3 + 0.03 * id],
        w: 0.115,
        h: 0.03,
        stuff: stuff.plank,
      })
    }
    if (k)
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++)
          list.push({
            a: [-0.45 + i * 0.4, s * 0.55, z + 0.3],
            b: [-0.45 + i * 0.4, s * (wy + 0.2 * chance(i, k, 8)), z + 0.31],
            w: 0.14,
            h: 0.03,
            stuff: stuff.plank,
          })
  }
  // 後ろの面の梯子。
  for (const s of [-1, 1])
    list.push({
      a: [-2.5, -0.75 + s * 0.3, 0.1],
      b: [-1.65, -0.6 + s * 0.26, 6.7],
      w: 0.05,
      h: 0.06,
    })
  for (let i = 0; i < 17; i++) {
    if (chance(i, 2, 9) < 0.16) continue
    const t = (i + 0.7) / 17.4
    list.push({
      a: [-2.5 + 0.85 * t, -1.05 + 0.19 * t, 0.1 + 6.6 * t],
      b: [-2.5 + 0.85 * t, -0.45 + 0.11 * t, 0.12 + 6.6 * t],
      w: 0.03,
      h: 0.035,
    })
  }
  return bars(list)
})()
// 芯の腱が付く、頂の梁と骨の座。
const seats: Form = join(
  limb({
    path: [
      [-0.1, -1.7, 9.35, 0.17],
      [0, 0, 9.55, 0.26],
      [0.1, 1.7, 9.3, 0.16],
    ],
    seed: 9,
    raw: true,
    mud: 0,
  }),
  limb({
    path: [
      [-1.7, 0.05, 1.05, 0.2],
      [0, 0, 0.95, 0.34],
      [1.7, -0.05, 1.05, 0.2],
    ],
    seed: 12,
    raw: true,
    mud: 0,
  }),
)
// 横に張った濡れ皮。火矢を防ぐために掛け、裾が裂けている。
const hides: Form = join(
  ...(
    [
      [-0.7, 5.9, 1.5, 2.1, 3],
      [0.55, 3.35, 1.15, 1.9, 8],
    ] as const
  ).map(([x0, top, wide, long, seed]): Form => {
    const y0 = -spread(top)[1] - 0.42
    return near(
      [x0 - wide, y0 - 0.4, top - long - 0.6],
      [x0 + wide, y0 + 0.5, top + 0.2],
      (x, y, z) => {
        const u = x - x0,
          h = top - z,
          belly = 0.13 * Math.sin(u * 3.2 + seed) + 0.12 * Math.sin(h * 1.4),
          jag = 0.55 * grain(u * 3, 1, seed)
        put(
          Math.max(
            Math.abs(y - y0 + belly - h * 0.06) - 0.05,
            Math.abs(u) - wide + 0.12 * Math.sin(h * 4 + seed),
            -h - 0.06 * Math.sin(u * 5),
            h - long + jag,
            0.2 - Math.hypot(u - 0.3, (h - 1.1) * 0.8),
          ) * 0.75,
          stuff.tint,
          cloud(u * 1.2, h * 1.2, seed) > 0.62 ? tone.clay : tone.hay,
          0.2 + 0.28 * cloud(u * 2.6, h * 2.6, seed + 2) + 0.12 * Math.sin(u * 3.2 + seed),
          1,
        )
      },
    )
  }),
)
// 頂の骨に掛けた旗と印。
const banner: Form = join(
  near([-1.7, -2, 3.7], [0.2, -1.2, 8.6], (x, y, z) => {
    const u = x + 0.75,
      t = (8.5 - z) / 2.2,
      fold = 0.09 * Math.sin(u * 6 + t) * t
    dipped(
      Math.max(
        Math.abs(y + 1.72 + fold) - 0.03,
        Math.abs(u) - 0.55,
        -t,
        (t - 1 + 0.16 * grain(u * 5, 1, 4)) * 2.2,
      ) * 0.8,
      u,
      t,
      6,
      crest(u, (0.42 - t) * 2.2, 0.32, 0.07),
    )
  }),
)
const tie: Form[] = levels.flatMap((z, k) =>
  corners.map(([a, b]) => lashing(post(z + 0.06, a, b), 0.29 - 0.02 * k, 0.17)),
)
const frame: Form = join(...legs, timber, seats, hides, banner, ...tie, (x, y, z) => {
  const p = post(2.1, -1, -1)
  knotted(x - p[0], y - p[1], z - 2.1, 0.32, 0.6, 4, true)
  const q = post(2.4, -1, 1)
  knotted(x - q[0], y - q[1], z - 2.4, 0.32, 0.5, 9)
})
// 塔の下へ敷いて転がす骨。
const roller = (x: number, z: number, turn: number, seed: number, half = 2.5): Form => {
  const c = Math.cos(turn) * half,
    s = Math.sin(turn) * half
  return limb({
    path: [
      [x - s, -c, z, 0.29],
      [x - s * 0.3, -c * 0.3, z, 0.25],
      [x + s, c, z, 0.27],
    ],
    seed,
    raw: true,
    mud: 0.3,
    snap: 'both',
  })
}
const flesh = { look: false, stuff: 'flesh' } as const
// 後ろの綱の留め所。
export const siegeAnchors = [
  [-7, -2.9],
  [-6.4, 2.9],
] as const
export const siegeStand: Part = {
  limber: { from: 8.4, low: 6.1, give: 0.12, only: ['cloth'] },
  lo: [-2.6, -3, -0.9],
  hi: [5.4, 3, 12],
  form: wrap(lean.form(frame)),
  growth: { moss: 0.12, seed: 5 },
  slack: 0.12,
  solids: [
    { x: 1.9, y: 0, w: 1.7, d: 4, z0: 0, z1: 3, look: false, stuff: 'wood' },
    { x: -1.5, y: 0, w: 0.9, d: 4.6, z0: 0, z1: 2.4, ...flesh },
    { x: 0.2, y: 0, w: 2.4, d: 0.9, z0: 0, z1: 3, ...flesh },
  ],
  glows: [{ x: 0.9, y: -1.2, z: 5, kind: 'blood', power: 0.5, reach: 7, flame: 0 }],
}
// 芯の腱。縮むと頂の綱を引く。
export const siegeCore: Part = {
  lo: [-0.4, -1.1, 0],
  hi: [5.4, 1.1, 9.6],
  form: wrap(lean.form(bundle([0, 0, 1.1], [0, 0, 9.1], 0.36, 5))),
  growth: { moss: 0, shelter: () => true },
  slack: 0.12,
}
// 根元で切れた芯。上は縮んで太くなり、先がほどけて曲がる。根元には短い切れ端が残る。
const parted: Form = (() => {
  const end = curve(
    [
      [0, 0, 5],
      [-0.12, 0.08, 4.3],
      [-0.42, 0.2, 3.75],
      [-0.62, 0.12, 3.95],
    ],
    4,
  )
  return join(
    bundle([0, 0, 4.9], [0, 0, 9.1], 0.45, 5),
    sinew(end, 0.27, 5),
    sinew(
      curve(
        [
          [0, 0, 1.1],
          [-0.05, 0.05, 1.5],
          [-0.35, 0.1, 1.72],
          [-0.6, 0, 1.45],
        ],
        4,
      ),
      0.2,
      8,
    ),
    ...[-0.5, -0.15, 0.2, 0.5].map((k, i) =>
      sinew(
        curve(
          [
            [-0.55, 0.14 + k * 0.2, 3.9],
            [-0.75 - 0.1 * i, 0.12 + k * 0.6, 3.75 - 0.1 * (i % 2)],
            [-0.85 + 0.12 * i, 0.12 + k, 3.3 + 0.12 * i],
          ],
          3,
        ),
        0.06,
        i,
      ),
    ),
  )
})()
export const siegeCoreCut: Part = {
  lo: [-0.8, -1.1, 0],
  hi: [5.4, 1.1, 9.6],
  form: wrap(lean.form(parted)),
  growth: { moss: 0, shelter: () => true },
  slack: 0.12,
}
// 前の足が沈んで、押し上げた土。
const sunk = upheave({ x: 2.05, y: 0, rx: 0.9, ry: 2.2, reach: 1.1, high: 0.55, seed: 7 })
// 塔の足元。塔が傾き始めても動かない。
export const siegeBase: Part = {
  lo: [-4.6, -3, -0.9],
  hi: [5, 3, 1.1],
  form: wrap(
    join(
      roller(-1.35, 0.32, 0.1, 14),
      roller(-3.8, 0.28, -0.24, 17, 2.2),
      sunk,
      // 沈んだ前の面から外れて落ちた板。
      bars([
        { a: [3.5, -1.6, 0.12], b: [4.6, -0.3, 0.16], w: 0.12, h: 0.03, stuff: stuff.plank },
        { a: [3.3, 1.9, 0.3], b: [4.5, 1.2, 0.1], w: 0.12, h: 0.03, stuff: stuff.plank },
      ]),
    ),
  ),
  growth: { moss: 0.12, seed: 5 },
  slack: 0.12,
  solids: [
    { x: -1.35, y: 0, w: 0.75, d: 4.8, z0: 0, z1: 0.65, ...flesh },
    { x: -3.8, y: 0, w: 0.75, d: 4.2, z0: 0, z1: 0.65, ...flesh },
  ],
}
// 倒れた頂が地面を突き抜ける所。
export const siegeHole = 13.7
// 穴の縁に起きた岩。向き、離れ、大きさ。
const rocks = [
  [0.5, 1.6, 0.42],
  [1.35, 1.55, 0.34],
  [2.2, 1.5, 0.3],
  [4, 1.5, 0.36],
  [5.2, 1.65, 0.46],
  [5.9, 1.95, 0.26],
] as const
// 頂が地面を突き抜けた穴。下に掘られた坑道が覗く。地面は掘れないので、暗い底と縁の土で深さを見せる。
// 高さは向こう岸の地面から測る。岸は塔の足元より高く、左へ上がる。
const mouth: Form = join(
  near([siegeHole - 2.2, -2.2, -0.3], [siegeHole + 2.2, 2.2, 1], (x, y, z) => {
    const u = x - siegeHole,
      a = Math.atan2(y, u),
      e =
        Math.hypot(u, y * 1.08) -
        1.02 -
        0.16 * Math.sin(a * 3 + 1) -
        0.26 * (cloud(x * 2.2, y * 2.2, 4) - 0.5)
    put(Math.max(e, z - 0.04, -0.3 - z), stuff.dark)
    put(
      Math.max(
        z - 0.42 * Math.exp(-(((e - 0.22) / 0.24) ** 2)) - 0.09 * cloud(x * 4, y * 4, 1),
        0.01 - e,
        e - 0.95 - 0.3 * cloud(a * 2, 1, 6),
        -0.3 - z,
      ) * 0.7,
      stuff.earth,
      0,
      0,
      0.3 + 0.4 * cloud(x * 1.1, y * 1.1, 3),
    )
  }),
  ...rocks.map(([a, out, r], i): Form => {
    const rock = hull(r, r * 0.8, r * 0.62, i + 30, 8),
      x0 = siegeHole + Math.cos(a) * out,
      y0 = Math.sin(a) * out
    return near([x0 - 0.7, y0 - 0.7, -0.4], [x0 + 0.7, y0 + 0.7, 1], (x, y, z) =>
      put(rock(x - x0, y - y0, z - 0.2), stuff.crag, 1, i / rocks.length),
    )
  }),
  // 穴の口で折れた、坑道の柱と梁。
  bars([
    { a: [siegeHole + 0.95, -0.75, -0.1], b: [siegeHole + 1.2, -0.95, 1.05], w: 0.1, h: 0.1 },
    { a: [siegeHole + 0.9, 0.7, -0.1], b: [siegeHole + 1.15, 0.95, 0.7], w: 0.1, h: 0.1 },
    { a: [siegeHole + 1.02, -1.1, 0.98], b: [siegeHole + 0.6, 0.6, 0.08], w: 0.09, h: 0.09 },
    {
      a: [siegeHole - 0.5, 1.05, 0.34],
      b: [siegeHole + 0.35, 0.2, 0.04],
      w: 0.13,
      h: 0.03,
      stuff: stuff.plank,
    },
  ]),
)
// 倒れた塔。前の面が溝の両岸に掛かり、縦板の上を渡れる。後ろの柱は根元から折れた。
const flat = leaned([1.7, 0, 0.54], Math.PI / 2)
const fallen: Form = (() => {
  const planks: Bar[] = Array.from({ length: 9 }, (_, i): Bar => {
    const y = -1.12 + i * 0.28,
      far = 0.7 * chance(i, 4, 3)
    // 外れた渡し板が、縦板の先へずれて向こう岸に届く。
    return {
      a: [1.72, y, 7.5 + 0.5 * chance(i, 6, 3)],
      b: [1.66, y + 0.12, 10.5 - far],
      w: 0.125,
      h: 0.03,
      stuff: stuff.plank,
    }
  })
  // 縦板は釘が抜け、向きがばらばらにずれる。
  const loose = front.map(({ a, b, w, h, stuff: kind }, i): Bar => {
    const push = (k: number) => 0.3 * (chance(i, k, 41) - 0.5),
      lift = 0.12 * chance(i, 9, 41)
    return {
      a: [a[0] - lift, a[1] + push(1), a[2] + push(2)],
      b: [b[0] - lift * 0.3, b[1] + push(3), b[2] + push(4)],
      w,
      h,
      stuff: kind ?? stuff.plank,
    }
  })
  const rungs = across(1),
    beams: Bar[] = [
      rungs[0]!,
      rungs[2]!,
      // 折れて、縦板の上へ跳ねた桁。
      { a: [1.55, -1.7, 3.5], b: [1.2, 0.1, 4.05], w: 0.11, h: 0.11 },
      { a: [1.86, 0.5, 3.7], b: [1.62, 1.75, 3.3], w: 0.11, h: 0.11 },
      { a: [1.5, -0.5, 8.7], b: [1.62, 1.9, 8.1], w: 0.1, h: 0.1 },
    ]
  type Piece = { path: readonly Joint[]; snap: 'foot' | 'head' | 'both' }
  const bones: Piece[] = [
    // 左の前の柱。床の高さで折れ、先が外へ開いた。
    {
      path: [
        [1.95, -1.78, -0.7, 0.36],
        [1.95, -1.66, 0.6, 0.33],
        [1.72, -1.5, 3, 0.27],
        [1.6, -1.42, 4.35, 0.27],
      ],
      snap: 'head',
    },
    {
      path: [
        [1.3, -1.12, 4.1, 0.25],
        [1.36, -1.75, 6.3, 0.23],
        [1.55, -2.5, 8.6, 0.22],
        [1.72, -2.75, 9.8, 0.19],
      ],
      snap: 'both',
    },
    // 右の前の柱。根元を失い、先は折れて下がる。
    {
      path: [
        [1.68, 1.5, 2.8, 0.26],
        [1.55, 1.32, 5.9, 0.25],
      ],
      snap: 'both',
    },
    {
      path: [
        [1.68, 1.72, 6.2, 0.24],
        [1.5, 1.55, 7.6, 0.24],
        [1.42, 1.9, 9.3, 0.22],
      ],
      snap: 'both',
    },
  ]
  const down: Piece[] = [
    // 左へ開いた後ろの柱。溝の縁で折れ、半分は土に埋まる。
    {
      path: [
        [-0.2, -2.55, -0.16, 0.27],
        [1.4, -2.95, 0.12, 0.27],
        [2.7, -3.2, 0.34, 0.26],
      ],
      snap: 'both',
    },
    {
      path: [
        [2.5, -4.1, 0.02, 0.24],
        [3.7, -3.3, 0.32, 0.24],
        [5.1, -2.5, 0.5, 0.2],
      ],
      snap: 'both',
    },
    // 頂から外れて、向こう岸へ飛んだ骨。
    {
      path: [
        [10.4, 3.4, -0.06, 0.21],
        [11.4, 2.7, 0.24, 0.2],
        [12.3, 2.5, 0.42, 0.13],
        [12.9, 2.1, 0.62, 0.04],
      ],
      snap: 'foot',
    },
    // 根元だけ残った後ろの柱。
    {
      path: [
        [-1.95, -1.75, -0.6, 0.36],
        [-1.85, -1.7, 0.6, 0.33],
        [-1.62, -1.6, 1.4, 0.3],
      ],
      snap: 'head',
    },
    {
      path: [
        [-1.95, 1.75, -0.6, 0.36],
        [-1.8, 1.7, 0.4, 0.33],
        [-1.4, 1.72, 0.85, 0.31],
      ],
      snap: 'head',
    },
    // 敷いて転がしていた骨。塔に踏まれて折れ、半ば土に埋まる。
    {
      path: [
        [-1.75, -2.3, -0.12, 0.27],
        [-1.3, -1.2, 0.08, 0.26],
        [-0.95, -0.2, 0.32, 0.26],
      ],
      snap: 'both',
    },
    {
      path: [
        [-1.4, 0.3, 0.1, 0.26],
        [-0.8, 1.2, 0.05, 0.26],
        [-0.55, 2.3, -0.16, 0.26],
      ],
      snap: 'both',
    },
    {
      path: [
        [-4.5, -1.5, -0.2, 0.26],
        [-3.6, -0.3, 0.1, 0.27],
        [-2.9, 0.7, 0.34, 0.26],
      ],
      snap: 'both',
    },
    {
      path: [
        [-3.9, 0.7, 0.04, 0.25],
        [-3.3, 1.7, -0.1, 0.25],
      ],
      snap: 'both',
    },
  ]
  const cord: P[] = curve(
    [
      [-0.1, 0, 0.7],
      [0.9, 0.35, 0.5],
      [2.6, 0.95, 0.42],
      [4.6, 0.5, 0.36],
      [6.6, 0.85, 0.5],
      [8.6, 0.55, 0.62],
      [10.6, -0.2, 0.74],
      [12, -0.4, 0.95],
      [13, -0.2, 0.75],
      [13.6, 0.1, 0.3],
    ],
    3,
  )
  const coil = Array.from({ length: 34 }, (_, i): P => {
    const q = i / 33,
      a = q * 26,
      wide = 0.34 + 0.1 * Math.sin(i * 1.7)
    return [
      1.5 - 0.1 * q + wide * Math.cos(a),
      -1.44 - 0.1 * q + wide * Math.sin(a),
      3.5 + 2 * q + 0.1 * Math.sin(i * 2.3),
    ]
  })
  return join(
    flat.form(
      join(
        bars([...beams, ...loose, ...planks]),
        ...bones.map((q, i) => limb({ ...q, seed: i + 4, raw: true, mud: 0 })),
        lashing([1.86, -1.58, 1], 0.32, 0.17),
        lashing([1.68, -1.47, 3.4], 0.29, 0.16),
        lashing([1.62, 1.42, 4.6], 0.29, 0.15, [-0.04, -0.06, 1]),
        // 折れ目にからんで、二つの骨をつないでいる綱。
        sinew(coil, 0.055, 9),
        rags(coil, 1.1, 8, 0.4),
      ),
    ),
    ...down.map((q, i) => limb({ ...q, seed: i * 2 + 5, raw: true, mud: 0.34 })),
    sunk,
    sinew(cord, 0.17, 5),
    // 溝へ垂れた濡れ皮。
    near([6.2, -2.6, -1.4], [8.9, -1.4, 1.1], (x, y, z) => {
      const u = x - 7.6,
        h = 0.85 - z,
        belly = 0.12 * Math.sin(u * 3.2 + 3) + 0.1 * Math.sin(h * 2.4)
      put(
        Math.max(
          Math.abs(y + 1.78 + belly + h * 0.12) - 0.05,
          Math.abs(u) - 1.05 + 0.14 * Math.sin(h * 4),
          -h,
          h - 1.55 + 0.6 * grain(u * 3, 1, 3),
        ) * 0.75,
        stuff.tint,
        cloud(u * 1.2, h * 1.2, 3) > 0.62 ? tone.clay : tone.hay,
        0.2 + 0.28 * cloud(u * 2.6, h * 2.6, 5) + 0.12 * Math.sin(u * 3.2 + 3),
        1,
      )
    }),
    bars([
      { a: [2.4, 2.1, 0.16], b: [3.9, 2.9, 0.2], w: 0.12, h: 0.03, stuff: stuff.plank },
      { a: [-0.6, 1.2, 0.2], b: [0.9, 2.5, 0.12], w: 0.12, h: 0.03, stuff: stuff.plank },
      { a: [-0.4, -1.6, 0.14], b: [1.5, -1.9, 0.5], w: 0.09, h: 0.09 },
      { a: [10.8, -2, 0.4], b: [12, -2.7, 0.38], w: 0.12, h: 0.03, stuff: stuff.plank },
      { a: [7.6, 2.4, -1.2], b: [8.3, 3.2, -0.4], w: 0.12, h: 0.03, stuff: stuff.plank },
    ]),
    (x, y, z) => mouth(x, y, z - 0.37 + 0.07 * y),
  )
})()
export const siegeFallen: Part = {
  lo: [-5, -4.5, -1.4],
  hi: [16, 3.8, 2.2],
  form: wrap(fallen),
  growth: { moss: 0, shelter: () => true },
  slack: 0.12,
  floors: [{ x: 7.6, y: 0, w: 8.2, d: 2.5, z: 0.42, rise: 0.48, stuff: 'wood' }],
  solids: [
    { x: 6.2, y: -1.5, w: 9, d: 0.5, z0: 0.4, z1: 1.1, ...flesh },
    { x: 7.6, y: 1.42, w: 5.8, d: 0.5, z0: 0.4, z1: 1.1, ...flesh },
    { x: -1.2, y: 0, w: 0.7, d: 4.2, z0: 0, z1: 0.6, ...flesh },
    { x: -3.6, y: 0, w: 1, d: 2.8, z0: 0, z1: 0.6, ...flesh },
    { x: -1.8, y: -1.7, w: 0.7, d: 0.7, z0: 0, z1: 1.2, ...flesh },
    { x: -1.8, y: 1.7, w: 0.7, d: 0.7, z0: 0, z1: 0.9, ...flesh },
  ],
}
// 後ろの綱を留める骨。塔の側へ引かれて傾く。原点は地面の留め所。
export const siegePeg: Part = {
  lo: [-1.5, -1.3, -0.5],
  hi: [1.5, 1.3, 1.9],
  form: wrap(
    join(
      limb({
        path: [
          [0.5, 0, -0.6, 0.36],
          [0.15, 0, 0.3, 0.3],
          [-0.35, 0, 1.1, 0.22],
          [-0.95, 0.05, 1.7, 0.06],
        ],
        seed: 6,
        raw: true,
        mud: 0.8,
      }),
      lashing([-0.05, 0, 0.72], 0.29, 0.2, [-0.5, 0, 1]),
      upheave({ x: 0.35, rx: 0.36, ry: 0.36, reach: 0.65, high: 0.3, seed: 4 }),
      (x, y, z) => knotted(x + 0.3, y, z - 1.12, 0.26, 0.5, 6),
    ),
  ),
  solids: [{ x: 0.1, y: 0, w: 0.9, d: 0.8, z0: 0, z1: 1.4, ...flesh }],
}
// 後ろの綱の両端。杭と、塔の頂。
export const siegeStays = siegeAnchors.map(([x, y], i): readonly [P, P] => [
  [x + 0.05, y, 0.75],
  lean.to([-1.5, i ? 1.1 : -1.1, 9.2]),
])
// 緩んだ綱の弛み。
export const siegeSlack = 1.25
// 前の渡し板と、それを吊る綱。
function hoist(pull: number): Form[] {
  const forms: Form[] = []
  // 渡し板。鼓動のたびに持ち上がろうとして、また落ちる。
  const hinge = lean.to([1.75, 0, 6.35]),
    turn = -0.62 + 0.3 * pull,
    c = Math.cos(turn),
    s = Math.sin(turn),
    tip = (u: number, v: number): P => [hinge[0] + u * c, v, hinge[2] + u * s]
  const plank: Bar[] = Array.from({ length: 9 }, (_, i) => {
    const y = -1.12 + i * 0.28,
      far = 2.75 - 0.5 * chance(i, 1, 3)
    return { a: tip(0, y), b: tip(far, y), w: 0.125, h: 0.03, stuff: stuff.plank }
  })
  for (const u of [0.25, 1.3, 2.2])
    plank.push({ a: tip(u, -1.3), b: tip(u, 1.3), w: 0.09, h: 0.08 })
  forms.push(bars(plank))
  for (const y of [-1.15, 1.15]) {
    const line = sag(tip(2.2, y), lean.to([1.2, y * 0.8, 9.3]), 0.5 - 0.45 * pull)
    forms.push(sinew(line, 0.07, 9 + y))
  }
  // 頂の梁を越える所。
  for (const y of [-1, 1])
    forms.push(
      sinew(
        [lean.to([-1.5, y * 1.1, 9.2]), lean.to([0, y, 9.86]), lean.to([1.2, y * 0.92, 9.3])],
        0.085,
        6 + y,
      ),
    )
  return forms
}
const tied = { growth: { moss: 0, shelter: () => true }, slack: 0.15 } as const
// 鼓動で引かれる物。pull が 0 で緩み、1 で張る。綱の弛みと、前の渡し板の上がりが揃って変わる。
export function siegePull(pull: number): Part {
  const stays = siegeStays.map(([foot, head], i) => {
    const line = sag(foot, head, siegeSlack - 1.1 * pull, 10)
    return join(sinew(line, 0.095, i + 3), rags(line.slice(1, 8), 0.75, i + 5, 0.7))
  })
  return {
    lo: [-8.7, -3.3, 0],
    hi: [7, 3.3, 10.8],
    form: wrap(join(...stays, ...hoist(pull))),
    ...tied,
  }
}
// 倒れる塔に付いていく分。後ろの綱は、節ごとに動かす。
export const siegeBridge: Part = {
  lo: [0.5, -1.6, 3.5],
  hi: [7, 1.6, 10.8],
  form: wrap(join(...hoist(0))),
  ...tied,
}
// 切れて動く綱の一節。長さは +x の向きに取る。
const strandOf = (seed: number, more?: Form): Part => {
  const line: P[] = [
    [-0.31, 0, 0],
    [0, 0.012, 0.01],
    [0.31, 0, 0],
  ]
  return {
    lo: [-0.75, -0.4, -0.95],
    hi: [0.75, 0.4, 0.4],
    form: wrap(join(sinew(line, 0.095, seed), ...(more ? [more] : []))),
    ...tied,
  }
}
export const siegeStrand = strandOf(3)
export const siegeStrandRag = strandOf(
  4,
  rags(
    [
      [-0.3, 0, 0],
      [0.3, 0, 0],
    ],
    0.5,
    6,
    0.7,
  ),
)
// 切れた先。細い筋にほどける。
export const siegeStrandEnd = strandOf(
  5,
  join(
    ...[-1, -0.35, 0.3, 1].map((k, i) =>
      sinew(
        [
          [0.26, 0, 0],
          [0.44, 0.09 * k, 0.05 * (i % 2 ? 1 : -1)],
          [0.6 + 0.03 * i, 0.24 * k, 0.12 * (i % 2 ? 1 : -1)],
        ],
        0.032,
        i,
      ),
    ),
  ),
)
// 前へ伸ばしたまま切れた綱。先に、結んだ手首ほどの輪が残る。
export const siegeSnapped: Part = {
  lo: [-3.4, -1.4, -0.1],
  hi: [3.4, 1.4, 0.6],
  form: wrap((x, y, z) => {
    snapped(x, y, z)
    // ほどけた端。
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.3
      put(
        rod(
          x,
          y,
          z,
          [2.4, 0.5, 0.1],
          [2.4 + 0.75 * Math.cos(a), 0.5 + 0.75 * Math.sin(a), 0.03],
          0.045,
          0.015,
        ),
        stuff.tint,
        i % 2 ? tone.flesh : tone.bone,
        0.45,
        1,
      )
    }
  }),
  growth: { moss: 0, shelter: () => true },
}
const snapped = sinew(
  [
    [-3.1, 0.3, 0.05],
    [-2, -0.5, 0.08],
    [-0.8, -0.1, 0.12],
    [0.4, 0.8, 0.08],
    [1.5, 0.9, 0.08],
    [2.4, 0.5, 0.1],
  ],
  0.1,
  4,
)
