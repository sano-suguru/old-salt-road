import { chance, clamp, cloud, fract } from '../grain.ts'
import { draped, wrap, type Solid, type Parts } from '../part.ts'
import { box, egg, put, rod, stuff, dye } from '../shapes.ts'
import { tone } from '../tones.ts'
import { type Shape, lay, beam, tiles, boards } from './city.ts'
import { canvas, hem } from './cloth.ts'
import { awning, rail } from './cityadd.ts'
import { tilt } from './cityrubble.ts'

export const block = (
  x: number,
  y: number,
  w: number,
  d: number,
  z1: number,
  rest: Partial<Solid> = {},
): Solid => ({
  x,
  y,
  w,
  d,
  z0: 0,
  z1,
  ...rest,
})

export const wood = { stuff: 'wood', look: false } as const

// 市場。10 m の寄棟の屋根を8本の柱で受ける。右奥は屋根が抜け、梁が見える。
const posts = [-4.2, -1.4, 1.4, 4.2] as const

const market: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y)
  // 石の床。一段だけ高い。
  if (z < 1)
    put(
      Math.max(ax - 4.9, ay - 2.75, z - 0.14 + (cloud(x, y, 3) > 0.66 ? 0.05 : 0)) +
        (fract(x / 0.8 + Math.floor(y / 0.7) * 0.5) < 0.05 || fract(y / 0.7) < 0.06 ? 0.03 : 0),
      stuff.stone,
      x,
      y,
      0.12 + 0.6 * chance(Math.floor(x / 0.8 + Math.floor(y / 0.7) * 0.5), Math.floor(y / 0.7), 5),
    )
  const p = ax > 2.8 ? 4.2 : 1.4,
    u = ax - p,
    v = ay - 2.3
  if (Math.abs(u) < 1.6 && Math.abs(v) < 1.6 && z < 4) {
    const r = 0.15 + (z > 0.55 && z < 0.95 ? 0.03 : 0)
    put(
      Math.max(Math.abs(u) + Math.abs(v) - r * 1.5, Math.abs(u) - r, Math.abs(v) - r, z - 3),
      stuff.timber,
      z,
      u + v,
      p,
    )
    lay(Math.max(Math.abs(u) - 0.3, Math.abs(v) - 0.3, z - 0.42), u + v, z + 1, 3, 0.3, 0.6)
    for (const s of [-1, 1]) beam(u, v, z, [0, 0, 2.1], [s * 0.85, 0, 2.95], 0.075, s)
    beam(u, v, z, [0, 0, 2.1], [0, -0.85, 2.95], 0.075, 3)
  }
  if (z < 2.4) return
  // 桁と小屋組み
  put(Math.max(Math.abs(v) - 0.12, Math.abs(z - 3.05) - 0.14, ax - 4.7), stuff.timber, x, z, 1)
  for (const q of posts)
    put(
      Math.max(Math.abs(x - q) - 0.11, Math.abs(z - 3.05) - 0.13, ay - 2.6),
      stuff.timber,
      y,
      z,
      q,
    )
  put(Math.max(ay - 0.09, Math.abs(z - 5.72) - 0.1, ax - 2.4), stuff.timber, x, z, 2)
  for (const q of [-1.4, 1.4]) beam(x, y, z, [q, 0, 3.1], [q, 0, 5.72], 0.09, q)
  const dip = 0.22 * (1 - clamp(ax / 5) ** 2) + (x > 0 && y < 0 ? 0.1 : 0)
  const long = (ay - 3.15) * 0.71 + (z - 3.05 + dip) * 0.704,
    hip = (ax - 5.1) * 0.79 + (z - 3.05 + dip) * 0.61
  const h = Math.max(long, hip),
    ends = long < hip
  const rough = (cloud(x * 1.7, y * 1.7, 3) - 0.5) * 1.3
  const lost = Math.hypot(x - 2.6, y + 1.9, z - 4.4) - 1.5 - rough
  if (h < 0.6) {
    const start = (6.5 - z) * 1.4
    if (lost > -0.3) {
      tiles(
        Math.max(h, -lost * 0.8),
        start,
        ends ? y : x,
        2.9 - z - (cloud(x, y, 6) > 0.6 ? 0.1 : 0),
        ends ? 41 : 43,
        0.69,
      )
    }
    const n = Math.floor((ends ? y : x) / 0.7),
      k = Math.abs(fract((ends ? y : x) / 0.7) - 0.5) * 0.7 - 0.065
    put(
      Math.max(k, Math.abs(h + 0.24) - 0.09, 2.95 - z, -(lost + 0.6 + 1.4 * chance(n, 3, 2))),
      stuff.timber,
      start,
      x + y,
      n,
    )
  }
  // 棟の丸瓦
  put(
    Math.max(Math.hypot(y, z - 6.22 + dip) - 0.13 + (fract(x / 0.4) < 0.14 ? 0.04 : 0), ax - 1.2),
    stuff.slate,
    x,
    0.9,
    chance(Math.floor(x / 0.4), 3, 2),
  )
  // 正面の小さな切妻と時の鐘
  const gu = Math.abs(x + 1.2),
    roof = gu * 0.71 + (z - 5.35) * 0.704
  if (gu < 2 && y > 0.4 && y < 4.4) {
    tiles(roof, gu * 1.4, y + 9, Math.max(y - 3.35, 0.9 - y, gu - 1.45), 45, 0.72)
    const face = Math.max(roof + 0.06, y - 3.1, 0.9 - y, 3.6 - z)
    put(face, stuff.plaster, x, z, 7)
    const b = Math.min(
      Math.abs(gu - 0.55) - 0.06,
      Math.abs(z - 3.75) - 0.12,
      Math.abs(roof + 0.2) - 0.1,
    )
    put(Math.max(face - 0.06, b, 2.9 - y), stuff.timber, z, x, 2)
    put(
      Math.max(Math.hypot(gu, z - 4.42) - 0.3, Math.abs(y - 3.12) - 0.06),
      stuff.dressed,
      x,
      z,
      0.8,
    )
    put(Math.max(rod(x, y, z, [-1.2, 3.18, 4.42], [-1.1, 3.18, 4.62], 0.03), -1), stuff.iron)
    put(rod(x, y, z, [-1.2, 3.18, 4.42], [-1.36, 3.18, 4.36], 0.03), stuff.iron)
  }
}

// 屋台。日除けの下に、籠と皿を並べた台。
const goods = (x: number, y: number, z: number, x0: number, n: number, salt: number) => {
  // 籠に盛った野菜と果物。
  for (let i = 0; i < n; i++) {
    const u = x - x0 - i * 0.55,
      v = y - (chance(i, 1, salt) - 0.5) * 0.14
    if (Math.abs(u) > 0.7 || Math.abs(v) > 0.7) continue
    const l = Math.hypot(u, v)
    if (chance(i, 4, salt) > 0.84) continue
    put(Math.max(l - 0.23 - z * 0.12, Math.abs(z - 0.09) - 0.1), stuff.dye, tone.hay, 0.3, 0.3)
    const c = [tone.russet, tone.moss, tone.hay, tone.bone][Math.floor(chance(i, 2, salt) * 4)]!
    dye(
      egg(u, v, z - 0.17, 0.22, 0.22, 0.1) + 0.018 * Math.sin(u * 30) * Math.sin(v * 30),
      c,
      0.42 + 0.14 * Math.sin(u * 30) * Math.sin(v * 30),
      0.1,
    )
  }
}

const stallOne: Shape = (x, y, z) => {
  boards(Math.max(Math.abs(x) - 1.3, Math.abs(y) - 0.42, Math.abs(z - 0.86) - 0.04), x, y, 1)
  boards(Math.max(Math.abs(x) - 1.22, Math.abs(y - 0.36) - 0.03, Math.abs(z - 0.5) - 0.34), x, z, 2)
  for (const e of [-1.2, 1.2])
    for (const f of [-0.34, 0.34]) beam(x, y, z, [e, f, 0], [e, f, 0.85], 0.05, e)
  goods(x, y, z - 0.9, -1, 5, 3)
  awning(-1.45, 1.45, -0.55, 2.45, 1.7, 3)(x, y, z)
  beam(x, y, z, [-1.37, -0.5, 0], [-1.37, -0.5, 2.45], 0.055, 1)
  beam(x, y, z, [1.37, -0.5, 0], [1.37, -0.5, 2.45], 0.055, 2)
  beam(x, y, z, [-1.5, -0.5, 2.42], [1.5, -0.5, 2.42], 0.05, 3)
}

// 肉屋。板屋根の梁に鉤を並べ、血の付いた台と桶を置く。
const stallTwo: Shape = (x, y, z) => {
  boards(box(x, y - 0.1, z - 0.84, 1.2, 0.45, 0.07), x, y, 4, 0.3)
  for (const e of [-1, 1]) put(box(x - e, y - 0.1, z - 0.38, 0.1, 0.36, 0.4), stuff.timber, z, y, e)
  put(
    Math.max(
      Math.hypot(x + 0.3, (y - 0.1) * 1.5) - 0.42 - 0.2 * cloud(x * 4, y * 4, 1),
      Math.abs(z - 0.9) - 0.03,
    ),
    stuff.gore,
  )
  for (const [e, f, t] of [
    [-1.4, -0.7, 2.6],
    [1.4, -0.7, 2.7],
    [-1.45, 0.75, 2.15],
    [1.4, 0.75, 2.2],
  ] as const)
    beam(x, y, z, [e, f, 0], [e * 0.98, f, t], 0.065, e + f)
  const roof = (z - 2.45 - y * -0.3 - 0.04 * x) * 0.94,
    n = Math.floor(x / 0.27)
  boards(
    Math.max(
      Math.abs(roof) - 0.045,
      Math.abs(x) - 1.7,
      Math.abs(y) - 1 - 0.18 * chance(n, 2, 6),
      x > 0.9 && y > 0.1 ? 0.1 : -1,
    ),
    y,
    x,
    6,
  )
  beam(x, y, z, [-1.55, 0.72, 2.12], [1.5, 0.72, 2.18], 0.06, 2)
  beam(x, y, z, [-1.5, -0.7, 2.5], [1.5, -0.7, 2.62], 0.06, 4)
  // 鉤と、吊られた肉
  for (const [e, meat] of [
    [-1, 1],
    [-0.5, 0],
    [0.05, 1],
    [0.6, 0],
    [1.05, 0],
  ] as const) {
    put(rod(x, y, z, [e, 0.72, 1.86], [e, 0.72, 2.12], 0.024), stuff.iron, 0, 0, 0.6)
    if (meat) {
      const u = x - e,
        v = y - 0.72
      put(egg(u, v, z - 1.55, 0.15, 0.13, 0.34), stuff.flesh, z, u, 0.4)
      put(rod(u, v, z, [0, 0, 1.75], [0.03, 0, 1.9], 0.04), stuff.bone, z, 1)
    }
  }
  const l = Math.hypot(x - 1.55, y - 0.95)
  put(Math.max(l - 0.24, z - 0.42, 0.19 - l - (z < 0.3 ? 1 : 0)), stuff.plank, z, x, 0.4)
}

// 潰れた屋台。布は片側の柱だけに引っ掛かっている。
const stallThree: Shape = (x, y, z) => {
  const at = tilt(-0.2, 0.05, 0.52, 0.12, 0),
    [u, v, w0] = at(x, y, z),
    w = w0 + u * 0.33
  boards(Math.max(Math.abs(u) - 1.25, Math.abs(v) - 0.42, Math.abs(w) - 0.04), u, v, 8)
  beam(x, y, z, [-1.3, -0.5, 0], [-1.42, -0.6, 2.5], 0.06, 1)
  beam(x, y, z, [-1.3, 0.55, 0], [-1.2, 0.62, 1.95], 0.06, 2)
  beam(x, y, z, [-1.1, -0.3, 0], [-1.1, -0.3, 0.9], 0.055, 5)
  beam(x, y, z, [0.7, 0.9, 0.08], [2, 0.2, 0.12], 0.06, 3)
  beam(x, y, z, [1.1, -0.9, 0.08], [0.2, 0.6, 0.9], 0.055, 4)
  // 垂れた布
  const s = clamp((x + 1.45) / 3),
    top = 2.45 - 2.3 * s ** 0.75 - 0.32 * (y + 0.6) + 0.1 * Math.sin(y * 5 + x * 3) * s
  const rip = cloud(x * 0.8, y * 0.8, 21) > 0.62
  const d = Math.max(
    Math.abs(z - Math.max(0.05, top)) * 0.62 - 0.045,
    x - 1.6 - 0.2 * Math.sin(y * 4),
    -1.5 - x,
    Math.abs(y - 0.05) - 0.75,
    rip ? 0.05 : -1,
  )
  // 地面に落ちた裾から、血の混じった水を吸い上げている。
  if (y > 0.62 || x > 1.42 + 0.2 * Math.sin(y * 4)) hem(d - 0.01, x + y, z, 6)
  else canvas(d, x * 1.1, y + 1, z, 8, 0.24, 0.07 * Math.sin(y * 5 + x * 3))
  // こぼれた籠と野菜
  for (let i = 0; i < 9; i++) {
    const a = 1 + chance(i, 1, 9) * 1.1,
      b = 0.3 + chance(i, 2, 9) * 0.9
    dye(
      Math.hypot(x - a, y - b, z - 0.08) - 0.07 - 0.04 * chance(i, 3, 9),
      i % 3 ? tone.russet : tone.moss,
      0.45,
      0.2,
    )
  }
  const l = Math.hypot(y - 0.95, z - 0.22)
  put(
    Math.max(l - 0.24, Math.abs(x - 0.55) - 0.16, 0.19 - l - (x < 0.45 ? 1 : 0)),
    stuff.dye,
    tone.hay,
    0.32,
    0.3,
  )
}

// 処刑台。正面の段から上る。高さ1.4 m。
const stage: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y)
  const n = Math.floor(x / 0.29)
  put(
    Math.max(
      ax - 2.25,
      ay - 1.8 - 0.08 * chance(n, 1, 4),
      Math.abs(z - 1.33) - 0.06,
      chance(n, 3, 41) > 0.93 && y < -0.6 ? 0.1 : -1,
    ) + (fract(x / 0.29) < 0.12 ? 0.03 : 0),
    Math.hypot(x - 0.9, y + 0.2) < 0.5 + 0.6 * cloud(x * 3, y * 3, 2) - 0.3
      ? stuff.gore
      : stuff.plank,
    y,
    x,
    chance(n, 4, 4) * 0.8,
  )
  for (const q of [-1.6, 0, 1.6])
    put(Math.max(Math.abs(y - q) - 0.09, Math.abs(z - 1.18) - 0.1, ax - 2.3), stuff.timber, x, z, q)
  for (const e of [-2.1, 0, 2.1])
    for (const f of [-1.65, 1.65]) beam(x, y, z, [e, f, -0.6], [e, f, 1.25], 0.1, e)
  // 下を隠す黒ずんだ布
  if (y > 0 && !(Math.abs(x + 1.3) < 0.62)) {
    const low = 0.18 + 0.4 * cloud(x * 1.4, 2, 5)
    put(
      Math.max(Math.abs(y - 1.76 - 0.04 * Math.sin(x * 9)) - 0.04, ax - 2.2, z - 1.27, low - z) *
        0.85,
      stuff.dye,
      tone.gore,
      0.4 + 0.12 * Math.sin(x * 9),
      0.15,
    )
  }
  // 段
  const t = (3.3 - y) / 1.55
  if (Math.abs(x + 1.3) < 1.2 && t > -0.6) {
    const s = Math.floor(clamp(t, 0, 0.999) * 6),
      up = ((s + 1) / 6) * 1.4
    put(
      Math.max(Math.abs(x + 1.3) - 0.55, Math.abs(z - up + 0.045) - 0.045, y - 3.3, 1.75 - y),
      stuff.plank,
      x,
      y,
      chance(s, 2, 2),
    )
    for (const e of [-1.88, -0.72])
      put(
        Math.max(Math.abs(x - e) - 0.05, Math.abs(z - t * 1.4 - 0.02) - 0.16, y - 3.3, 1.75 - y),
        stuff.timber,
        y,
        z,
        e,
      )
  }
  // 吊るし柱と輪縄
  beam(x, y, z, [-1.5, -1.2, 1.3], [-1.5, -1.2, 4.7], 0.12, 1)
  beam(x, y, z, [1.6, -1.2, 1.3], [1.6, -1.2, 4.6], 0.12, 2)
  beam(x, y, z, [-1.95, -1.2, 4.62], [2.05, -1.2, 4.5], 0.11, 3)
  for (const e of [-1.5, 1.6]) beam(x, y, z, [e, -1.2, 3.8], [e * 0.45, -1.2, 4.52], 0.07, e)
  for (const [e, low] of [
    [-0.55, 3.15],
    [0.75, 3.4],
  ] as const) {
    put(rod(x, y, z, [e, -1.2, low + 0.32], [e, -1.2, 4.5], 0.026), stuff.rope, z)
    put(
      Math.max(
        Math.abs(Math.hypot(x - e, (z - low) * 0.7) - 0.15) - 0.03,
        Math.abs(y + 1.2) - 0.035,
      ),
      stuff.rope,
      z,
      x,
    )
    put(rod(x, y, z, [e, -1.2, low + 0.22], [e, -1.2, low + 0.42], 0.045), stuff.rope, z)
  }
  rail(y, x + 2.18, z - 1.4, -1.7, 1.6)
}

export const street: Parts = {
  marketHall: {
    lo: [-5.5, -3.6, -0.6],
    hi: [5.5, 3.7, 6.9],
    form: wrap(market),
    growth: { ivy: 0.1, moss: 0.45, seed: 71 },
    solids: posts.flatMap((x) =>
      [-2.3, 2.3].map((y) => block(x, y, 0.5, 0.5, 3, { stuff: 'wood', look: false })),
    ),
    floors: [{ x: 0, y: 0, w: 9.8, d: 5.5, z: 0.14, stuff: 'stone' }],
  },
  stallA: {
    limber: draped(2.5, 1.1, 0.14),
    lo: [-1.7, -0.75, -0.1],
    hi: [1.7, 1.4, 2.6],
    form: wrap(stallOne),
    growth: { moss: 0.1 },
    slack: 0.1,
    solids: [block(0, 0, 2.7, 0.9, 1, wood)],
  },
  stallB: {
    lo: [-1.95, -1.35, -0.1],
    hi: [1.95, 1.35, 3],
    form: wrap(stallTwo),
    growth: { moss: 0.35, seed: 72 },
    slack: 0.1,
    solids: [block(0, 0.1, 2.5, 0.95, 0.95, wood)],
  },
  stallC: {
    limber: draped(2.5, 1.1, 0.14),
    lo: [-1.75, -1.1, -0.1],
    hi: [2.2, 1.45, 2.65],
    form: wrap(stallThree),
    growth: { moss: 0.1 },
    slack: 0.16,
    solids: [block(-0.4, 0, 2, 1, 0.9, wood)],
  },
  scaffoldStage: {
    lo: [-2.5, -2.1, -0.6],
    hi: [2.5, 3.5, 4.9],
    form: wrap(stage),
    growth: { moss: 0.2, seed: 74 },
    slack: 0.1,
    solids: [
      block(0, 0, 4.5, 3.6, 1.25, wood),
      { x: -2.2, y: 0, w: 0.12, d: 3.4, z0: 1.3, z1: 2.4, open: true, ...wood },
      { x: -1.5, y: -1.2, w: 0.24, d: 0.24, z0: 1.3, z1: 4.6, ...wood },
      { x: 1.6, y: -1.2, w: 0.24, d: 0.24, z0: 1.3, z1: 4.6, ...wood },
    ],
    floors: [
      { x: 0, y: 0, w: 4.5, d: 3.6, z: 1.4, stuff: 'wood' },
      { x: -1.3, y: 2.52, w: 1.6, d: 1.1, z: 0.7, rise: 1.4, turn: -Math.PI / 2, stuff: 'wood' },
    ],
  },
}
