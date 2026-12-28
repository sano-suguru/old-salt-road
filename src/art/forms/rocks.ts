import { chance, clamp, cloud, fract, step } from '../grain.ts'
import { face, facet, hull, put, stuff } from '../shapes.ts'

type Form = (x: number, y: number, z: number) => void
const TAU = Math.PI * 2
// 大きな物の芯を抜く。外から見えない塊が減り、読み込む量が半分ほどになる。
export function crust(d: number, stuffKind: number, a = 0, b = 0, c = 0) {
  if (d < -0.15) put(-d - 0.24, stuff.dark)
  else put(d, stuffKind, a, b, c)
}
// 欠けた石1個。位置、半分の大きさ、向き、傾き。
export type Stone = {
  x?: number
  y?: number
  z: number
  a: number
  b: number
  c: number
  turn?: number
  tilt?: number
  seed: number
  count?: number
}
// 石のまとまり。離れた石は大きさだけで早く抜ける。
export function stones(list: readonly Stone[], rough = 1, kind: number = stuff.crag): Form {
  const all = list.map((s) => {
    const { turn = 0, tilt = 0 } = s
    return {
      ...s,
      x: s.x ?? 0,
      y: s.y ?? 0,
      cos: Math.cos(turn),
      sin: Math.sin(turn),
      up: Math.cos(tilt),
      down: Math.sin(tilt),
      far: Math.max(s.a, s.b, s.c),
      size: Math.min(s.a, s.b, s.c),
      shape: hull(s.a, s.b, s.c, s.seed, s.count),
    }
  })
  return (x, y, z) => {
    for (const s of all) {
      const p = x - s.x,
        q = y - s.y,
        r = z - s.z
      const far = Math.hypot(p, q, r) - s.far
      if (far > 0.4) {
        put(far, kind)
        continue
      }
      const u = p * s.cos + q * s.sin,
        v = -p * s.sin + q * s.cos,
        a = u * s.up + r * s.down,
        c = -u * s.down + r * s.up
      let d = s.shape(a, v, c)
      if (d < 0.3) {
        // 大きな石だけ、面の中をもう一段割る。
        const chip = s.far > 0.45 ? facet(a + s.seed * 3.1, v, c, s.far * 0.62, s.seed) * 0.13 : 0
        const edge = s.far > 0.45 ? face.edge : 1,
          id = s.far > 0.45 ? face.id : chance(s.seed, 3, 1)
        d +=
          (chip + (cloud(a * 4, v * 4, c * 4 + s.seed) - 0.5) * Math.min(0.1, s.size * 0.24)) *
          rough
        put(d * 0.85, kind, edge < 0.05 && cloud(a * 1.7, v * 1.7, c * 1.7) > 0.52 ? 0 : 1, id)
      } else put(d, kind)
    }
  }
}
// 寄り添う大小の岩。seed ごとに形と傾きが変わる。
export const outcrop = (size: number, seed: number, count: number) => {
  const r = (i: number, k: number) => chance(i, k, seed)
  return stones(
    Array.from({ length: count }, (_, i) => {
      const k = i ? 0.34 + 0.3 * r(i, 1) : 1,
        turn = r(0, 2) * TAU + i * 2.2,
        off = i ? size * (0.62 + 0.3 * r(i, 3)) : 0
      return {
        x: Math.cos(turn) * off,
        y: Math.sin(turn) * off,
        z: size * k * (i ? 0.08 : 0.16),
        a: size * k,
        b: size * k * (0.66 + 0.24 * r(i, 4)),
        c: size * k * (0.6 + 0.34 * r(i, 5)),
        turn: r(i, 6) * TAU,
        tilt: (r(i, 7) - 0.5) * 0.7,
        seed: seed * 7 + i,
      }
    }),
  )
}
// 斜面から崩れて溜まった石。大きい石は下に、砂利は上に残る。
export const scree = (seed: number) =>
  stones(
    Array.from({ length: 30 }, (_, i) => {
      const r = (k: number) => chance(i, k, seed),
        y = -0.8 + 1.7 * r(1),
        s = (0.09 + 0.24 * r(2) ** 2) * (1 + 0.5 * (y + 0.8))
      return {
        x: (r(3) - 0.5) * (2 + 0.7 * y),
        y,
        z: 0.42 * step(0.3, -0.8, y) + s * 0.25,
        a: s * 1.2,
        b: s,
        c: s * 0.75,
        turn: r(4) * TAU,
        tilt: (r(5) - 0.5) * 0.9,
        seed: seed + i,
        count: 10,
      }
    }),
  )
export const cairn = stones([
  { z: 0.08, a: 0.52, b: 0.44, c: 0.2, turn: 0.3, seed: 3 },
  { x: 0.05, z: 0.34, a: 0.4, b: 0.34, c: 0.15, turn: 1.4, tilt: 0.08, seed: 4 },
  { x: -0.02, y: 0.03, z: 0.55, a: 0.31, b: 0.28, c: 0.13, turn: 2.5, tilt: -0.1, seed: 5 },
  { x: 0.04, z: 0.74, a: 0.25, b: 0.19, c: 0.11, turn: 0.7, tilt: 0.12, seed: 6 },
  { x: 0.01, z: 0.9, a: 0.16, b: 0.14, c: 0.09, turn: 1.9, seed: 7 },
  { x: 0.02, z: 1.05, a: 0.08, b: 0.07, c: 0.11, turn: 0.2, tilt: 0.1, seed: 8 },
  { x: 0.55, y: 0.3, z: 0.05, a: 0.17, b: 0.14, c: 0.11, seed: 9 },
  { x: -0.46, y: 0.38, z: 0.04, a: 0.13, b: 0.11, c: 0.1, seed: 10 },
])
// 立石。片面に、風化して読めない刻みが残る。
export function standing(x: number, y: number, z: number) {
  monolith(x, y, z)
}
const monolith = stones([
  { z: 0.85, a: 0.5, b: 0.3, c: 1.5, turn: 0.2, tilt: 0.09, seed: 21, count: 15 },
  { x: 0.5, y: 0.25, z: 0.05, a: 0.24, b: 0.2, c: 0.16, seed: 24 },
  { x: -0.46, y: 0.2, z: 0.02, a: 0.2, b: 0.17, c: 0.14, seed: 26 },
])

const ledge = 1.55
// 崖の面。y の大きい側が表。x の両端は、どの崖とも同じ割れ方にして継ぎ目を消す。
function wall(x: number, y: number, z: number, tall: number, seed: number) {
  const share = step(1.9, 2.8, Math.abs(x)),
    // 端では、右の端と左の端を同じ場所として読む。
    q = x > 0 ? x - 6 : x
  let cut = 0,
    edge = 1,
    id = 0.5
  if (share < 1) {
    cut = facet(x + seed * 11, y * 0.7, z * 0.62, 1.5, seed) * (1 - share)
    edge = face.edge
    id = face.id
  }
  if (share > 0) {
    cut += facet(q, y * 0.7, z * 0.62, 1.5, 1) * share
    if (share > 0.5) {
      edge = face.edge
      id = face.id
    }
  }
  const warp = cloud(q * 0.5, 2, 1) * share + cloud(x * 0.5, 2, seed) * (1 - share),
    // 岩の層ごとに段を付け、段の上に草と苔が溜まるようにする。
    band = (z + warp * 1.3) / ledge,
    out = 0.34 + 0.75 * (1 - z / tall) + (0.5 - fract(band)) * 0.3 + (warp - 0.5) * 0.7
  // 深い縦の裂け目を1本だけ入れる。
  const split = seed
    ? Math.abs(x - 0.9 * Math.sin(seed * 2.1) - 0.24 * Math.sin(z * 1.3 + seed))
    : 9
  const front = y - out - cut * 0.42 + 0.62 * step(0.34, 0.05, split) * step(0, 0.8, z)
  return { front, edge, id, top: z - tall + 0.28 * warp + 0.16 * (0.5 - warp) * y }
}
function lay(
  d: number,
  w: { front: number; edge: number; id: number; top: number },
  x: number,
  y: number,
  z: number,
) {
  if (w.top > w.front - 0.05 || w.top > -0.16) crust(d * 0.78, stuff.earth)
  else
    crust(
      d * 0.78,
      stuff.crag,
      w.edge < 0.06 && cloud(x * 0.9, y * 0.9, z * 0.9) > 0.5 ? 0 : 1,
      w.id,
    )
}
export const cliff = (tall: number, seed: number) => (x: number, y: number, z: number) => {
  const box = Math.max(Math.abs(x) - 3.04, -1.3 - y)
  if (box > 0.6 || y > 2.4) {
    put(Math.max(box, y - 2), stuff.crag)
    return
  }
  const w = wall(clamp(x, -3.04, 3.04), y, z, tall, seed)
  // 継ぎ目の側と背は地面と隣の崖に隠れるので、芯を抜いた殻の外に置く。
  lay(Math.max(w.front + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.09, w.top, box), w, x, y, z)
}
// 外へ張り出した角。左の面は +y、右の面は +x を向き、それぞれ x=-3 と y=-3 で崖につながる。
export const corner = (tall: number, seed: number) => (x: number, y: number, z: number) => {
  const box = Math.max(-3.04 - x, -3.04 - y, Math.min(-1.3 - x, -1.3 - y))
  if (box > 0.6 || Math.max(x, y) > 2.4) {
    put(Math.max(box, Math.max(x, y) - 2), stuff.crag)
    return
  }
  const a = wall(clamp(x, -3.04, 1.6), y, z, tall, 0),
    b = wall(clamp(-y, -1.6, 3.04), x, z, tall, 0)
  const w = a.front > b.front ? a : b,
    // 角は丸く欠けさせる。
    round =
      (x + y) * Math.SQRT1_2 - 1.05 - 0.55 * (1 - z / tall) - facet(x, y, z * 0.6, 1.3, seed) * 0.3
  lay(
    Math.max(a.front, b.front, round, a.top, box) + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.09,
    w,
    x,
    y,
    z,
  )
}
// 斜めの深い傷が残る崖。傷の中は岩でなく、乾いた肉の色をしている。
export const wound = (tall: number, seed: number) => (x: number, y: number, z: number) => {
  const box = Math.max(Math.abs(x) - 3.04, -2.2 - y)
  if (box > 0.6 || y > 2.4) {
    put(Math.max(box, y - 2), stuff.crag)
    return
  }
  const w = wall(clamp(x, -3.04, 3.04), y, z, tall, seed)
  const ux = 0.42,
    uz = -0.907,
    t = ((x + 1.35) * ux + (z - tall * 0.93) * uz) / (tall * 0.9),
    e =
      (x + 1.35) * -uz +
      (z - tall * 0.93) * ux +
      0.22 * Math.sin(t * 9) +
      0.16 * (cloud(t * 9, 1, 4) - 0.5)
  const wide = 1.05 * Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp(t)))),
    k = Math.abs(e) / Math.max(wide, 0.01)
  if (wide > 0.05 && k < 1) {
    // 縁は外へめくれ、底へ向かって筋が落ち込む。
    const deep = 1.35 * Math.sqrt(1 - k * k) * wide,
      line = 0.07 * Math.sin(e * 17 + 4 * cloud(x, z, 2))
    const d = Math.max(w.front + deep + line, w.top, box) * 0.62
    const glow = k < 0.16 && cloud(x * 1.6, z * 1.2, 8) > 0.5
    crust(d, glow ? stuff.vein : k > 0.8 ? stuff.gore : stuff.flesh, z - x * 0.4, e, 0.4)
    return
  }
  const lip = 0.2 * Math.exp(-(((k - 1) * wide) ** 2) / 0.03) * step(0, 0.1, wide)
  lay(Math.max(w.front - lip + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.09, w.top, box), w, x, y, z)
}
