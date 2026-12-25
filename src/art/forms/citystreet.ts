import { chance, clamp, cloud, fract } from '../grain.ts'
import { wrap, type Parts, type Solid } from '../part.ts'
import { box, course, dye, egg, hull, masonry, put, rod, stuff, tube } from '../shapes.ts'
import { tone } from '../tones.ts'
import { awning, beam, boards, lay, rail, tiles, trim, type Shape } from './city.ts'
import { debris, fallenRoof, fallenWall, floorboards, stub, tilt } from './cityrubble.ts'

const over =
  (...list: readonly Shape[]): Shape =>
  (x, y, z) => {
    for (const f of list) f(x, y, z)
  }
const block = (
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
const wood = { stuff: 'wood', look: false } as const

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

// 屋台。縞の布の下に、籠と皿を並べた台。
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
  awning(-1.45, 1.45, -0.55, 2.45, 1.7, tone.verdigris, tone.linen)(x, y, z)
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
  put(
    d,
    stuff.dye,
    Math.floor((y + 3) / 0.36) & 1 ? tone.hay : tone.cloth,
    0.14 + 0.32 * cloud(x * 2, y * 2, 2),
    0.08,
  )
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

// 噴水。八角の水盤の中央に、顔を伏せた女の像が立つ。
const fountain: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y),
    o = Math.max(ax, ay, (ax + ay) * 0.7071),
    along = Math.atan2(y, x) * 2
  trim(Math.max(o - 2.55, z - 0.17), along, 0.2)
  if (z < 1.4) {
    const chip = cloud(x * 1.2, y * 1.2, 6) > 0.66 ? 0.22 : 0
    lay(Math.max(o - 2.05, 1.72 - o, z - 0.82 + chip), along, z + 1, 91, 0.33, 0.55)
    if (!chip) trim(Math.max(o - 2.15, 1.64 - o, Math.abs(z - 0.86) - 0.07), along, 0.2)
    put(Math.max(o - 1.75, Math.abs(z - 0.34) - 0.06), stuff.dye, 254, 0.5, 0)
    put(
      Math.max(o - 1.75, z - 0.4 - 0.25 * (cloud(x * 1.3, y * 1.3, 8) - 0.62) * 4, 0.2 - z),
      stuff.earth,
    )
  }
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  if (l > 1.6) return
  put(
    Math.max(l - 0.42 + 0.05 * Math.cos(a * 8), z - 1.55),
    stuff.dressed,
    x,
    z,
    fract(z / 0.5) < 0.08 ? -1 : 0.4,
  )
  // 上の受け皿
  put(
    Math.max(
      l - 0.95 + Math.max(0, 1.75 - z) * 1.5,
      z - 1.8,
      1.35 - z,
      -Math.max(l - 0.82, 1.7 - z),
    ),
    stuff.dressed,
    a,
    z,
    0.6,
  )
  for (let i = 0; i < 4; i++) {
    const t = i * 1.571 + 0.4,
      u = x - Math.cos(t) * 0.5,
      v = y - Math.sin(t) * 0.5
    put(egg(u, v, z - 1.15, 0.17, 0.17, 0.2), stuff.dressed, x, z, 0.8)
    // 口から垂れ続ける、黒ずんだ血の筋
    if (i !== 2)
      put(
        rod(
          x,
          y,
          z,
          [Math.cos(t) * 0.66, Math.sin(t) * 0.66, 1.1],
          [Math.cos(t) * 0.8, Math.sin(t) * 0.8, 0.36],
          0.03,
        ),
        stuff.gore,
      )
  }
  // 像
  const q = z - 1.75
  if (q < -0.4) return
  let d = rod(x, y, q, [0, 0, 0], [0.03, 0, 1.15], 0.38, 0.2) + 0.03 * Math.sin(a * 9 + z * 2)
  d = Math.min(d, egg(x - 0.03, y - 0.09, q - 1.45, 0.15, 0.17, 0.2))
  d = Math.min(
    d,
    rod(x, y, q, [-0.2, 0, 1.15], [-0.12, 0.27, 1.3], 0.07),
    rod(x, y, q, [0.24, 0, 1.15], [0.1, 0.28, 1.34], 0.07),
  )
  d = Math.min(d, Math.max(egg(x - 0.03, y + 0.06, q - 1.3, 0.24, 0.24, 0.42), 0.9 - q))
  put(d, stuff.pallor)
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
    const hem = 0.18 + 0.4 * cloud(x * 1.4, 2, 5)
    put(
      Math.max(Math.abs(y - 1.76 - 0.04 * Math.sin(x * 9)) - 0.04, ax - 2.2, z - 1.27, hem - z) *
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

// 都の井戸。石段の上の円い井筒に、鉄の弓形の枠と滑車を渡す。
const well: Shape = (x, y, z) => {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x),
    o = Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.76)
  lay(Math.max(o - 1.55, z - 0.2), a * 2, z + 1, 92, 0.4, 0.7)
  if (z < 1.6) {
    const chip = Math.abs(a - 2.4) < 0.4 ? 0.2 * cloud(x * 3, y * 3, 2) : 0
    lay(Math.max(l - 0.86, 0.58 - l, z - 0.95 + chip), a * 0.86, z + 1.05, 93, 0.25, 0.4)
    if (!chip) trim(Math.max(l - 0.94, 0.54 - l, Math.abs(z - 0.98) - 0.06), a * 2, 0.2)
    put(Math.max(l - 0.6, Math.abs(z - 0.26) - 0.03), stuff.dark)
  }
  const u = Math.abs(x)
  put(Math.max(Math.hypot(u - 0.78, y) - 0.045, z - 2.15, 0.9 - z), stuff.iron, 0, 0, 0.3)
  put(
    Math.max(Math.hypot(Math.hypot(x, z - 2.1) - 0.78, y) - 0.045, 2.1 - z),
    stuff.iron,
    0,
    0,
    0.4,
  )
  put(Math.hypot(Math.hypot(u - 0.5, z - 2.32) - 0.17, y) - 0.026, stuff.iron, 0, 0, 0.7)
  put(rod(x, y, z, [0, 0, 2.85], [0, 0, 3.25], 0.04, 0.015), stuff.iron, 0, 0, 0.8)
  put(Math.max(Math.hypot(x, z - 2.55) - 0.14, Math.abs(y) - 0.05), stuff.timber, x, z, 1)
  put(rod(x, y, z, [0.13, 0, 1.45], [0.13, 0, 2.55], 0.022), stuff.rope, z)
  const b = Math.hypot(x - 0.13, y)
  put(
    Math.max(b - 0.17, Math.abs(z - 1.25) - 0.17, 0.13 - b - (z < 1.13 ? 1 : 0)),
    stuff.plank,
    z,
    a,
    chance(Math.floor(a * 3), 1, 1),
  )
  put(Math.max(b - 0.19, Math.abs(z - 1.33) - 0.025), stuff.iron)
}

// 家が焼け落ちて残った煙突。上下2階分の炉が口を開けている。
const lone: Shape = (x, y, z) => {
  const slim = z < 2.7 ? 1 : z < 5.1 ? 0.78 : 0.52,
    twist = x + 0.05 * Math.sin(z * 0.9)
  const w = 1.05 * slim,
    d0 = 0.62 * (slim * 0.6 + 0.4)
  const hole = Math.min(
    Math.max(Math.abs(twist) - 0.55 + Math.max(0, z - 0.95) * 0.6, z - 1.25, -y + 0.05 - 0.2, -z),
    Math.max(Math.abs(twist) - 0.4, Math.abs(z - 3.65) - 0.45, -y - 0.15),
  )
  const top = 7.3 - 0.8 * cloud(x * 2, y * 2, 4)
  const d = Math.max(Math.abs(twist) - w, Math.abs(y) - d0, z - top, -hole)
  if (d < 0.5)
    put(
      d + masonry(Math.abs(twist) > w - 0.1 ? y + 9 : twist, z + 2, 0.24, 0.42, 94),
      stuff.stone,
      x,
      z,
      course.id,
    )
  else put(d, stuff.stone)
  for (const [q, e] of [
    [1.42, 0.82],
    [4.2, 0.62],
  ] as const)
    put(box(twist, y - 0.42, z - q, e, 0.3, 0.09), stuff.timber, x, z, q)
  for (const q of [2.7, 5.1])
    trim(
      Math.max(Math.abs(twist) - w * 1.08, Math.abs(y) - d0 - 0.08, Math.abs(z - q) - 0.08),
      x,
      0.2,
    )
  put(
    Math.max(
      hole + 0.02,
      y - 0.1,
      Math.min(Math.abs(z - 0.7) - 0.6, Math.abs(z - 3.65) - 0.4),
      -y - 0.12,
    ),
    stuff.dark,
  )
  // 壁に残った床の梁
  for (const e of [-0.8, 0.8])
    beam(x, y, z, [e, 0.3, 2.62], [e * 1.15, 1.2 + e * 0.3, 2.5], 0.08, e)
  stub(-2.1, -0.95, -0.35, 1.7, 95)(x, y, z)
  stub(0.95, 1.7, -0.35, 0.9, 96)(x, y, z)
  debris(0.2, 0.75, 1.5, 0.8, 0.35, 97, 14, 3)(x, y, z)
}

// 屋根と屋根をつなぐ板の橋。歩く面は z=0。両端 0.2 m を屋根の縁へ重ねる。
const crossing: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    sag = 0.1 * (1 - clamp(ax / 2.7) ** 2),
    h = z + sag
  const n = Math.floor(x / 0.27),
    id = chance(n, 1, 98),
    slip = (id - 0.5) * 0.24
  const gone = n === 3 || n === -6
  put(
    Math.max(
      Math.abs(y - slip) - 0.6,
      Math.abs(h + 0.04 + (id > 0.8 ? 0.03 : 0)) - 0.045,
      ax - 2.7,
      gone ? Math.abs(y + 0.28) - 0.2 : -1,
    ) + (fract(x / 0.27) < 0.12 ? 0.03 : 0),
    stuff.plank,
    y,
    x,
    id * 0.85,
  )
  for (const e of [-0.38, 0.38])
    put(
      Math.max(Math.abs(y - e) - 0.07, Math.abs(h + 0.17) - 0.09, ax - 2.7),
      stuff.timber,
      x,
      z,
      e,
    )
  for (const e of [-2.45, 0.1, 2.45])
    beam(x, y, z, [e, 0.52, -0.25], [e + 0.04 * e, 0.56, 0.95], 0.05, e)
  // 片側の縄
  const swing = 0.86 - 0.22 * Math.sin(clamp(Math.abs(x) / 2.45) * Math.PI)
  put(Math.max(Math.hypot(y - 0.55, z - swing) - 0.03, ax - 2.45), stuff.rope, x)
  beam(x, y, z, [-2.4, -0.4, -0.2], [-1.1, -0.4, -0.75], 0.055, 1)
  beam(x, y, z, [2.4, -0.4, -0.2], [1.1, -0.4, -0.75], 0.055, 2)
  // 結び付けた当て板
  const [u, v, w] = tilt(1, -0.05, 0.03, 0.4, 0)(x, y, h)
  boards(box(u, v, w, 0.55, 0.15, 0.03), u, v, 7, 0.3)
}
// 屋根の上に組んだ見張りの台。歩く面は z=0。脚は下へ 2.2 m 伸び、屋根へ埋める。
const perch: Shape = (x, y, z) => {
  const ax = Math.abs(x),
    ay = Math.abs(y)
  boards(
    Math.max(
      ax - 1.6 - 0.08 * chance(Math.floor(y / 0.26), 1, 3),
      ay - 1.6,
      Math.abs(z + 0.05) - 0.05,
    ),
    x,
    y,
    5,
  )
  for (const e of [-1.4, 1.4]) {
    put(
      Math.max(Math.abs(y - e) - 0.08, Math.abs(z + 0.19) - 0.1, ax - 1.75),
      stuff.timber,
      x,
      z,
      e,
    )
    for (const f of [-1.4, 1.4])
      beam(x, y, z, [e, f, -2.2], [e, f, e < 0 || f < 0 ? 1 : 0], 0.08, e + f)
    beam(x, y, z, [e, -1.4, -1.9], [e, 1.4, -0.3], 0.055, e)
  }
  beam(x, y, z, [-1.4, 1.4, -1.9], [1.4, 1.4, -0.3], 0.055, 5)
  rail(x, y + 1.5, z, -1.5, 1.5)
  rail(y, x + 1.5, z, -1.5, 1.4)
  // 雨よけの布と、水を受ける桶
  const top = 1.75 - (y + 1.5) * 0.42 + 0.06 * Math.sin(x * 4)
  put(
    Math.max(Math.abs(z - top) * 0.9 - 0.045, x + 0.05, -1.65 - x, y + 0.2, -1.65 - y),
    stuff.dye,
    tone.cloth,
    0.12 + 0.3 * cloud(x * 2, y * 2, 1),
    0.08,
  )
  for (const [e, f, t] of [
    [-1.55, -1.5, 1.75],
    [-0.1, -1.5, 1.75],
    [-1.55, -0.25, 1.24],
    [-0.1, -0.25, 1.24],
  ] as const)
    beam(x, y, z, [e, f, 0], [e, f, t], 0.045, e)
  const l = Math.hypot(x - 1.05, y + 1),
    a = Math.atan2(y + 1, x - 1.05)
  put(
    Math.max(l - 0.3, Math.abs(z - 0.35) - 0.35, 0.25 - l - (z < 0.55 ? 1 : 0)),
    stuff.plank,
    z,
    a,
    chance(Math.floor(a * 2.4), 1, 1),
  )
  put(Math.max(l - 0.26, Math.abs(z - 0.52) - 0.03), stuff.dye, 254, 0.5, 0)
  for (const q of [0.14, 0.56])
    put(Math.max(l - 0.33, 0.27 - l, Math.abs(z - q) - 0.03), stuff.iron)
}

// 鐘楼に踏まれた家。中央が踏み抜かれて窪み、屋根と壁が外へ倒れている。
const oldFloor: Shape = (x, y, z) => {
  if (z > 1) return
  const n = Math.floor(x / 0.7),
    m = Math.floor(y / 0.7)
  put(
    Math.max(Math.abs(x) - 3.9, Math.abs(y) - 2.6, z - 0.07 + 0.12 * chance(n, m, 9)) +
      (fract(x / 0.7) < 0.06 || fract(y / 0.7) < 0.06 ? 0.03 : 0),
    stuff.stone,
    x,
    y,
    0.15 + 0.55 * chance(n, m, 3),
  )
}
const crushed: Shape = over(
  oldFloor,
  stub(-4, 3.2, -2.7, 2.3, 101),
  stub(-2.7, 2, -3.9, 2.6, 102, true),
  stub(-2.7, -0.6, 4, 1.8, 103, true),
  debris(-2.2, 1.6, 2.3, 1.7, 1.2, 104, 26, 5),
  debris(2.5, -0.8, 2, 1.8, 1.35, 105, 24, 5),
  debris(0.4, 0.4, 2.2, 1.4, 0.15, 106, 12, 3),
  fallenRoof(tilt(-1.9, -1.3, 1.75, 0.12, 0.62), 1.9, 1.5, 107),
  fallenRoof(tilt(2.9, 1.9, 0.62, -0.5, -0.2), 1.5, 1.25, 108),
  fallenWall(tilt(-0.4, 2.7, 0.75, 0.1, 0.95), 1.7, 1.25, 109),
  floorboards(tilt(1.7, -1.7, 1.55, -0.1, 0.42), 1.5, 1, 110),
)
const boulder = hull(0.62, 0.5, 0.42, 5)
// 路地を塞ぐ瓦礫。幅4 m。
const lane: Shape = (x, y, z) => {
  debris(0, 0, 2.2, 1.35, 2.2, 111, 44, 7)(x, y, z)
  fallenRoof(tilt(-0.85, 0.35, 1.7, 0.35, -0.75), 1.15, 1, 112)(x, y, z)
  fallenWall(tilt(1.05, -0.2, 1.6, -0.25, 0.5), 1, 1.15, 113)(x, y, z)
  put(boulder(x - 0.3, y - 0.85, z - 0.35), stuff.dressed, x, z, 0.5)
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
    lo: [-1.75, -1.1, -0.1],
    hi: [2.2, 1.45, 2.65],
    form: wrap(stallThree),
    growth: { moss: 0.1 },
    slack: 0.16,
    solids: [block(-0.4, 0, 2, 1, 0.9, wood)],
  },
  fountain: {
    lo: [-2.7, -2.7, -0.6],
    hi: [2.7, 2.7, 3.7],
    form: wrap(fountain),
    growth: { moss: 0.42, ivy: 0.04, seed: 73 },
    solids: [
      block(0, 0, 3.7, 3.7, 0.9, { look: false }),
      block(0, 0, 0.8, 0.8, 3.2, { look: false }),
    ],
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
  wellCity: {
    lo: [-1.7, -1.7, -0.6],
    hi: [1.7, 1.7, 3.35],
    form: wrap(well),
    growth: { moss: 0.5, ivy: 0.08, seed: 75 },
    slack: 0.1,
    solids: [block(0, 0, 1.6, 1.6, 1, { look: false })],
    floors: [{ x: 0, y: 0, w: 2.9, d: 2.9, z: 0.2, stuff: 'stone' }],
  },
  chimneyStack: {
    lo: [-2.3, -1, -0.6],
    hi: [2.4, 2.1, 7.4],
    form: wrap(lone),
    growth: { ivy: 0.16, moss: 0.45, seed: 76 },
    solids: [
      block(0, 0, 2.1, 1.2, 6.5),
      block(-1.5, -0.35, 1.1, 0.4, 1.2),
      block(1.3, -0.35, 0.8, 0.4, 0.7),
    ],
  },
  roofBridge: {
    lo: [-2.75, -0.85, -0.9],
    hi: [2.75, 0.85, 1.1],
    form: wrap(crossing),
    growth: { moss: 0.35, seed: 77 },
    slack: 0.1,
    floors: [{ x: 0, y: 0, w: 5.4, d: 1.2, z: 0, stuff: 'wood' }],
    solids: [{ x: 0, y: 0.56, w: 5, d: 0.08, z0: -0.2, z1: 0.9, open: true, ...wood }],
  },
  roofPlatform: {
    lo: [-1.85, -1.85, -2.2],
    hi: [1.85, 1.85, 2],
    form: wrap(perch),
    growth: { moss: 0.3, seed: 78 },
    slack: 0.1,
    floors: [{ x: 0, y: 0, w: 3.2, d: 3.2, z: 0, stuff: 'wood' }],
    solids: [
      { x: 0, y: -1.5, w: 3.1, d: 0.1, z0: -0.1, z1: 1, open: true, ...wood },
      { x: -1.5, y: 0, w: 0.1, d: 3, z0: -0.1, z1: 1, open: true, ...wood },
      { x: 1.05, y: -1, w: 0.55, d: 0.55, z0: 0, z1: 0.7, ...wood },
    ],
  },
  houseCrushed: {
    lo: [-5.2, -4.2, -0.6],
    hi: [5.2, 4.4, 3.6],
    form: wrap(crushed),
    growth: { moss: 0.42, ivy: 0.12, seed: 79 },
    slack: 0.24,
    solids: [
      block(-0.4, -2.7, 7.2, 0.4, 1.5),
      block(-3.9, -0.4, 0.4, 4.6, 1.6),
      block(4, -1.6, 0.4, 2.1, 1.2),
      block(-2.2, 1.6, 3, 2.2, 1, { look: false }),
      block(2.5, -0.9, 2.7, 2.4, 1.1, { look: false }),
      block(-1.9, -1.4, 2.8, 1.6, 1.9),
      block(2.9, 1.9, 2.3, 1.8, 0.8, { look: false }),
      block(-0.4, 2.7, 3.2, 1.5, 1.2, { look: false }),
    ],
  },
  rubbleLane: {
    lo: [-2.7, -2.2, -0.6],
    hi: [2.7, 2.2, 3.4],
    form: wrap(lane),
    growth: { moss: 0.4, ivy: 0.1, seed: 80 },
    slack: 0.24,
    solids: [block(0, 0, 4.2, 2, 2.2)],
  },
}
