import { hit, type Form } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { home, house, type Cover, type House, type Opening } from '../house.ts'
import { wrap, type Part, type Solid } from '../part.ts'
import { box, course, egg, face, facet, masonry, put, rod, stuff } from '../shapes.ts'
import { bars, join, type Bar } from './relics.ts'

export type P = readonly [number, number, number]
export type Turn = 0 | 1 | 2 | 3
const cosOf = [1, 0, -1, 0] as const,
  sinOf = [0, 1, 0, -1] as const

// 離れた所では式を読まずに抜ける。足した物が多い家でも焼く時間を延ばさない。
export const near =
  (a: P, b: P, form: Form): Form =>
  (x, y, z) => {
    if (
      x < a[0] - 1 ||
      x > b[0] + 1 ||
      y < a[1] - 1 ||
      y > b[1] + 1 ||
      z < a[2] - 1 ||
      z > b[2] + 1
    )
      return
    form(x, y, z)
  }
// 90度ごとに回して動かす。
export const moved =
  (x0: number, y0: number, turn: Turn, form: Form): Form =>
  (x, y, z) => {
    const p = x - x0,
      q = y - y0,
      c = cosOf[turn],
      s = sinOf[turn]
    form(p * c + q * s, q * c - p * s, z)
  }

// 藁か板か瓦を葺いた面。height は面からの高さ、slope は棟から下る距離、edge は端までの距離。
export function clad(
  cover: Cover,
  along: number,
  slope: number,
  height: number,
  edge: number,
  salt: number,
  bald = 0.69,
) {
  if (height > 0.7 || height < -0.5 || edge > 0.6) {
    put(Math.max(height - 0.3, -height - 0.2, edge - 0.1), stuff.timber)
    return
  }
  if (cover === 'thatch' || cover === 'turf') {
    const lap = 0.6,
      f = fract(slope / lap),
      n = Math.floor(along / 0.16)
    const rough = (chance(n, Math.floor(slope / lap), salt * 3) - 0.5) * 0.08,
      gone = cloud(along * 0.45, slope * 0.45, salt) > bald,
      swell = 0.18 + 0.06 * f + (cloud(along * 0.8, slope * 0.8, salt) - 0.5) * 0.14
    put(
      Math.max(height - (gone ? -0.08 : swell), -(height + 0.12), edge + rough),
      gone ? stuff.plank : cover === 'thatch' ? stuff.thatch : stuff.earth,
      slope,
      along,
      gone ? 0.4 : clamp(0.25 + 0.5 * f + rough * 3),
    )
    return
  }
  const shingle = cover === 'shingle',
    wide = shingle ? 0.27 : 0.38,
    lap = shingle ? 0.4 : 0.34,
    row = Math.floor(slope / lap),
    f = fract(slope / lap),
    k = along / wide + row * 0.5,
    c = Math.floor(k),
    e = fract(k),
    id = chance(c, row * 2, salt * 3)
  const gone = cloud(along * 0.5, slope * 0.5, salt) + (id - 0.5) * 0.06 > bald,
    tip = shingle ? 0.82 + 0.16 * id : 0.84 - 0.4 * Math.abs(e * 2 - 1) ** 2.8,
    up = gone ? -0.12 : f > tip ? 0 : 0.02 + 0.03 * f,
    wood = gone || shingle
  put(
    Math.max(height - up - 0.04, -(height + 0.1), edge),
    wood ? stuff.plank : stuff.slate,
    wood ? slope : e,
    wood ? along : f / tip,
    gone
      ? chance(row, 4, salt)
      : f > tip || (shingle && e < 0.1)
        ? -1
        : clamp(0.5 + (id - 0.5) * 0.6),
  )
}
// 片流れの屋根。高い側の縁 (y0, z0) から低い側の縁 (y1, z1) へ下る。
export type Shed = {
  x0: number
  x1: number
  y0: number
  z0: number
  y1: number
  z1: number
  cover: Cover
  seed: number
  bald?: number
}
export const shed = (o: Shed): Form => {
  const run = Math.hypot(o.y1 - o.y0, o.z0 - o.z1),
    c = Math.abs(o.y1 - o.y0) / run,
    s = (o.z0 - o.z1) / run,
    way = Math.sign(o.y1 - o.y0)
  const mid = (o.x0 + o.x1) / 2,
    half = (o.x1 - o.x0) / 2
  return near([o.x0, Math.min(o.y0, o.y1), o.z1], [o.x1, Math.max(o.y0, o.y1), o.z0], (x, y, z) => {
    const p = (y - o.y0) * way,
      dip = 0.06 * Math.cos((x - mid) * (1.3 / half)),
      q = z - o.z0 + dip,
      height = p * s + q * c,
      slope = p * c - q * s
    clad(
      o.cover,
      x,
      slope,
      height,
      Math.max(Math.abs(x - mid) - half, slope - run, -slope),
      o.seed,
      o.bald,
    )
    // 垂木の端が軒から見える。
    put(
      Math.max(
        Math.abs(fract((x - o.x0) / 0.7) - 0.5) * 0.7 - 0.055,
        Math.abs(height + 0.18) - 0.07,
        slope - run - 0.08,
        -slope,
        Math.abs(x - mid) - half + 0.1,
      ),
      stuff.timber,
      slope,
      x,
      1,
    )
  })
}
// 縦板の壁。a から b へ立てる。holes は切り抜く所（a からの位置、幅、下端、上端）。
export const boards = (
  a: readonly [number, number],
  b: readonly [number, number],
  z0: number,
  z1: number | ((u: number) => number),
  seed: number,
  holes: readonly (readonly [number, number, number, number])[] = [],
): Form => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    cx = (b[0] - a[0]) / long,
    cy = (b[1] - a[1]) / long
  return near(
    [Math.min(a[0], b[0]), Math.min(a[1], b[1]), z0],
    [Math.max(a[0], b[0]), Math.max(a[1], b[1]), 9],
    (x, y, z) => {
      const p = x - a[0],
        q = y - a[1],
        u = p * cx + q * cy,
        v = q * cx - p * cy,
        n = Math.floor(u / 0.23),
        id = chance(n, 3, seed),
        top = typeof z1 === 'number' ? z1 + (id - 0.5) * 0.1 : z1(u)
      let d = Math.max(-u, u - long, Math.abs(v) - 0.045, z0 - z, z - top)
      for (const [at, w, lo, hi] of holes)
        d = Math.max(d, -Math.max(Math.abs(u - at) - w / 2, lo - z, z - hi))
      put(
        d + (fract(u / 0.23) < 0.13 ? 0.03 : 0) + (id - 0.5) * 0.02,
        stuff.plank,
        z,
        u,
        fract(u / 0.23) < 0.13 ? -1 : id,
      )
      for (const [at, w, lo, hi] of holes) {
        const e = Math.max(Math.abs(u - at) - w / 2, lo - z, z - hi)
        put(Math.max(Math.abs(e) - 0.06, Math.abs(v) - 0.09, z0 - z), stuff.timber, z, u, 2)
      }
    },
  )
}
// 積んだ割り石の柱や塀。
export const rubble = (
  x0: number,
  y0: number,
  z0: number,
  a: number,
  b: number,
  c: number,
  seed: number,
): Form =>
  near([x0 - a, y0 - b, z0 - c], [x0 + a, y0 + b, z0 + c], (x, y, z) => {
    const p = x - x0,
      q = y - y0,
      d = box(p, q, z - z0, a, b, c)
    const side = Math.abs(p) - a > Math.abs(q) - b
    put(d + masonry(side ? q + 7 : p, z, 0.24, 0.42, seed), stuff.stone, side ? q : p, z, course.id)
  })
// 踏み石。上面が z=top の平たい石。
export const steppers =
  (list: readonly (readonly [x: number, y: number, a: number, b: number, top: number])[]): Form =>
  (x, y, z) => {
    list.forEach(([px, py, a, b, top], i) => {
      const d = box(x - px, y - py, z - top + 0.3, a, b, 0.3)
      if (d > 0.6) return
      put(d + (cloud(x * 3, y * 3, i) - 0.5) * 0.12, stuff.stone, x, y, 0.2 + 0.6 * chance(i, 2, 7))
    })
  }
// 家の脇に寄せた土。inner は家の半幅と半奥行きで、その中へは入れない。
export const bank =
  (
    list: readonly (readonly [x: number, y: number, a: number, b: number, h: number])[],
    inner?: readonly [number, number],
  ): Form =>
  (x, y, z) => {
    if (z > 2.4) return
    const out = inner ? Math.min(inner[0] - Math.abs(x), inner[1] - Math.abs(y)) : -1
    if (out > 0.5) return
    let best = 1e9
    for (const [px, py, a, b, h] of list) best = Math.min(best, egg(x - px, y - py, z, a, b, h))
    if (best < 0.7)
      put(Math.max(best + (cloud(x * 0.9, y * 0.9, z * 0.9) - 0.5) * 0.7, out), stuff.earth)
  }
// 崩れて積もった石、瓦、土。大きい石は裾に出る。
export const spill = (
  x0: number,
  y0: number,
  a: number,
  b: number,
  h: number,
  seed: number,
): Form =>
  near([x0 - a - 0.3, y0 - b - 0.3, 0], [x0 + a + 0.3, y0 + b + 0.3, h + 0.4], (x, y, z) => {
    const p = x - x0,
      q = y - y0,
      heap = egg(p, q, z, a, b, h) + (cloud(p * 1.3 + seed, q * 1.3, z) - 0.5) * 0.5
    if (heap > 0.6) {
      put(heap, stuff.stone)
      return
    }
    const lump = facet(p + seed * 3, q, z, 0.42, seed)
    const gap = face.edge < 0.05
    put(
      heap + lump * 0.32 + (gap ? 0.07 : 0),
      gap ? stuff.rubble : face.id > 0.78 ? stuff.slate : stuff.stone,
      gap ? 0 : 0.5,
      0.7,
      gap ? 0.3 : face.id,
    )
  })
// 別棟の屋根を母屋の屋根へ延ばして食い込ませる。end は延ばす端、low より下は作らない。
export const saddle = (h: House, end: 1 | -1, reach: number, low: number): Form => {
  const top = h.floors * h.tall + h.deep * Math.tan(h.pitch),
    sa = Math.sin(h.pitch),
    ca = Math.cos(h.pitch),
    cover = h.roof === 'none' || !h.roof ? 'slate' : h.roof,
    a = h.long + 0.1,
    b = h.long + reach
  return (x, y, z) => {
    const u = x * end
    if (u < a - 1 || u > b + 1 || z < low - 1 || z > top + 1.2) return
    const ay = Math.abs(y),
      q = z - top
    clad(
      cover,
      x,
      ay * ca - q * sa,
      ay * sa + q * ca,
      Math.max(a - u, u - b, ay - h.deep - 0.3, low - z),
      h.seed + (y > 0 ? 1 : 0),
    )
    put(
      Math.max(Math.hypot(y, q - 0.1) - (cover === 'thatch' ? 0.22 : 0.12), a - u, u - b),
      cover === 'thatch' ? stuff.thatch : cover === 'slate' ? stuff.slate : stuff.timber,
      x,
      0.9,
      0.7,
    )
  }
}
// 戸口の上の小さな庇。壁の外面 y から手前へ張り出す。
export const hood = (x0: number, y: number, z: number, wide: number, seed: number): Form =>
  join(
    shed({
      x0: x0 - wide / 2,
      x1: x0 + wide / 2,
      y0: y,
      z0: z + 0.42,
      y1: y + 0.85,
      z1: z,
      cover: 'shingle',
      seed,
      bald: 0.75,
    }),
    bars(
      [-1, 1].flatMap((s) => [
        {
          a: [x0 + s * (wide / 2 - 0.14), y, z - 0.55] as P,
          b: [x0 + s * (wide / 2 - 0.14), y + 0.68, z - 0.06] as P,
          w: 0.05,
          h: 0.05,
        },
      ]),
    ),
  )
// 妻の高い所に開いた荷揚げ口。板戸は閉じている。x の端 at に付く。
export const loft = (at: number, y0: number, z0: number, w: number, h: number): Form => {
  const s = Math.sign(at)
  return near([at - 0.4, y0 - w, z0], [at + 0.4, y0 + w, z0 + h], (x, y, z) => {
    const o = (x - at) * s,
      p = Math.max(Math.abs(y - y0) - w / 2, Math.abs(z - z0 - h / 2) - h / 2),
      n = Math.floor((y - y0) / 0.2)
    put(Math.max(p, Math.abs(o - 0.03) - 0.05), stuff.plank, z, y, chance(n, 4, 8))
    put(Math.max(Math.abs(p) - 0.07, Math.abs(o - 0.05) - 0.08), stuff.timber, z, y, 1)
    put(
      Math.max(
        p + 0.05,
        Math.abs(o - 0.1) - 0.03,
        Math.abs(Math.abs(z - z0 - h / 2) - h * 0.3) - 0.05,
      ),
      stuff.iron,
      y,
      z,
      0.3,
    )
  })
}
// 石敷きの床。上面は z=top。
export const flags = (
  x0: number,
  y0: number,
  a: number,
  b: number,
  top: number,
  seed: number,
): Form =>
  near([x0 - a, y0 - b, top - 0.4], [x0 + a, y0 + b, top], (x, y, z) => {
    const row = Math.floor(y / 0.62),
      k = x / 0.78 + chance(row, 1, seed),
      id = chance(Math.floor(k), row, seed + 3)
    put(
      box(x - x0, y - y0, z - top + 0.2, a, b, 0.2) + id * 0.03,
      stuff.stone,
      x,
      y,
      fract(k) < 0.06 || fract(y / 0.62) < 0.07 ? -1 : 0.16 + 0.6 * id,
    )
  })
// 丸太。薪や支えに使う。
export const poles =
  (list: readonly (readonly [a: P, b: P, r: number, t?: number])[]): Form =>
  (x, y, z) => {
    for (let i = 0; i < list.length; i++) {
      const [a, b, r, t] = list[i]!
      put(rod(x, y, z, a, b, r, t ?? r), stuff.timber, z + (x + y) * 0.5, x - y, i * 0.37)
    }
  }

// 階段と上の口に回す手すり。壁に接する側には付けない。
const railings = (h: House): { form: Form; solids: Solid[] } => {
  const solids: Solid[] = [],
    list: Bar[] = [],
    lift = h.lift ?? 0
  for (const f of h.flights ?? []) {
    if (f.ladder) continue
    const a = cosOf[f.turn],
      b = sinOf[f.turn],
      half = (f.wide ?? 0.9) / 2 + 0.05,
      z0 = f.floor * h.tall + lift,
      z1 = z0 + h.tall
    const at = (p: number, q: number, z: number): P => [f.x + p * a - q * b, f.y + p * b + q * a, z]
    const block = (p0: number, p1: number, q0: number, q1: number, lo: number, hi: number) => {
      const u = at((p0 + p1) / 2, (q0 + q1) / 2, 0),
        w = Math.max(0.07, p1 - p0),
        d = Math.max(0.07, q1 - q0)
      solids.push({
        x: u[0],
        y: u[1],
        w: a ? w : d,
        d: a ? d : w,
        z0: lo,
        z1: hi,
        look: false,
        open: true,
        stuff: 'wood',
      })
    }
    const post = (p: number, q: number, lo: number, hi: number) =>
      list.push({ a: at(p, q, lo), b: at(p, q, hi), w: 0.045, h: 0.045 })
    const bar = (p0: number, q0: number, lo: number, p1: number, q1: number, hi: number) =>
      list.push({ a: at(p0, q0, lo), b: at(p1, q1, hi), w: 0.04, h: 0.035 })
    for (const s of [-1, 1]) {
      const [ex, ey] = at(f.run / 2, s * (half + 0.3), 0)
      if (Math.abs(ex) > h.long - 0.3 || Math.abs(ey) > h.deep - 0.3) continue
      const q = s * half
      // 段の脇
      for (let p = 0.75; p < f.run - 0.1; p += 0.5)
        block(p, Math.min(f.run, p + 0.5), q, q, z0 + (p / f.run) * h.tall - 0.3, z1 + 0.9)
      bar(0.7, q, z0 + (0.7 / f.run) * h.tall + 0.85, f.run, q, z1 + 0.85)
      post(0.7, q, z0, z0 + (0.7 / f.run) * h.tall + 0.92)
      // 上の口の脇
      block(0.05, f.run - 0.05, q, q, z1, z1 + 0.95)
      bar(0.05, q, z1 + 0.88, f.run, q, z1 + 0.88)
      for (const p of [0.08, f.run / 2, f.run]) post(p, q, z1, z1 + 0.92)
    }
    block(0.03, 0.03, -half, half, z1, z1 + 0.95)
    bar(0.05, -half, z1 + 0.88, 0.05, half, z1 + 0.88)
  }
  return { form: bars(list), solids }
}
export type Stead = {
  // 石の土台の高さ。
  sill?: number
  // 妻の上を寄棟に落とす。棟の高さに対する割合で、0なら落とさない。左端と右端。
  hip?: readonly [number, number]
  add?: readonly Form[]
  // 屋根や壁をさらに削る。正なら外。
  cut?: (x: number, y: number, z: number) => number
  part?: Partial<Part>
  // 足した物が家の外へはみ出す分（左、奥、右、手前、上）。
  room?: readonly [number, number, number, number, number]
  // 足した部屋の中。何も生やさない。
  indoor?: (x: number, y: number, z: number) => boolean
  // 置き場を作らない所。
  bare?: readonly (readonly [x: number, y: number, r: number])[]
}
// 壁の外側に回す石の土台。戸口では切れる。
const plinth = (h: House, high: number): Form => {
  const doors = h.openings.filter((o) => o.z < 0.3 && o.fit !== 'lit' && o.fit !== 'dim')
  return (x, y, z) => {
    if (z > high + 0.8 || z < -1.6) return
    const over = Math.max(Math.abs(x) - h.long, Math.abs(y) - h.deep)
    if (over > 1) return
    const outer = box(x, y, z + (0.7 - high) / 2, h.long + 0.1, h.deep + 0.1, (0.7 + high) / 2),
      inner = Math.max(Math.abs(x) - h.long + 0.12, Math.abs(y) - h.deep + 0.12, -0.04 - z)
    const across = Math.abs(x) - h.long > Math.abs(y) - h.deep,
      side = across ? (x < 0 ? 1 : 3) : y > 0 ? 0 : 2,
      u = across ? y : x
    let way = 1e9
    for (const o of doors)
      if (o.side === side) way = Math.min(way, Math.max(Math.abs(u - o.u) - o.w / 2, 0.06 - z))
    put(
      Math.max(outer + masonry(u + side * 2.3, z, 0.24, 0.46, h.seed + 11), -inner, -way),
      stuff.stone,
      u,
      z,
      course.id,
    )
  }
}
// 棟の端を斜めに落とした葺き面。
function hips(h: House, [left, right]: readonly [number, number]): Form {
  const over = (h.jetty ?? 0) * (h.floors - 1),
    top = h.floors * h.tall,
    rise = (h.deep + over / 2) * Math.tan(h.pitch),
    sa = Math.sin(h.pitch),
    ca = Math.cos(h.pitch),
    lift = h.lift ?? 0
  const cover = h.roof === 'none' || !h.roof ? 'slate' : h.roof
  return (wx, wy, wz) => {
    const z = wz - lift,
      x = wx + (h.lean ?? 0) * z + 0.05 * Math.sin(z * 0.8 + h.seed),
      cy = -wy + 0.04 * Math.sin(z * 0.9 + h.seed * 2) + over / 2
    if (z < top - 0.6) return
    for (const [part, s] of [
      [left, -1],
      [right, 1],
    ] as const) {
      if (!part || x * s < 0) continue
      const low = top + rise * (1 - part),
        p = x * s - h.long - 0.4,
        q = z - low,
        tilt = 0.86,
        height = p * Math.sin(tilt) + q * Math.cos(tilt),
        slope = p * Math.cos(tilt) - q * Math.sin(tilt)
      if (height > hit.d) hit.d = height
      const main = Math.abs(cy) * sa + (z - top - rise) * ca
      clad(cover, cy, slope + 9, height - 0.02, Math.max(main - 0.16, slope - 0.12), h.seed + 4 + s)
    }
  }
}
export function stead(h: House, o: Stead = {}): Part {
  const base = home(h, o.part),
    walls = house(h),
    [w = 0, n = 0, e = 0, s = 0, up = 0] = o.room ?? [],
    lift = h.lift ?? 0
  const forms: Form[] = [walls],
    rails = railings(h)
  if (o.hip) forms.push(hips(h, o.hip))
  const over = (h.jetty ?? 0) * (h.floors - 1),
    top = h.floors * h.tall + lift
  // 屋根裏の中か。葺き面からの深さで見る。
  const under = (x: number, y: number, z: number) =>
    Math.max(
      Math.abs(x) - h.long,
      Math.abs(y - over / 2) * Math.sin(h.pitch) +
        (z - top + (h.sag ?? 0)) * Math.cos(h.pitch) -
        (h.deep + over / 2) * Math.sin(h.pitch) +
        0.36,
      top + 0.2 - z,
    )
  // 屋根窓の箱は中が詰まって見えるので、屋根裏の側をくり抜く。
  const { dormer } = h
  if (h.attic && dormer !== undefined)
    forms.push((x, y, z) => {
      const d = -Math.max(under(x, y, z), Math.abs(x - dormer) - 1.05)
      if (d > hit.d) hit.d = d
    })
  const { cut } = o
  if (cut)
    forms.push((x, y, z) => {
      const d = cut(x, y, z)
      if (d > hit.d) hit.d = d
    })
  if (!lift) forms.push(plinth(h, o.sill ?? 0.34))
  if (h.flights) forms.push(rails.form)
  forms.push(...(o.add ?? []))
  const lost = [
    ...h.openings.filter((q) => q.fit === 'passage' && q.z < 0.4).map((q) => gateway(h, q)),
    ...(o.bare ?? []),
  ]
  return {
    ...base,
    lo: [base.lo[0] - w, base.lo[1] - n, lift ? Math.min(base.lo[2], -0.6) : -0.7],
    hi: [base.hi[0] + e, base.hi[1] + s, base.hi[2] + up],
    form: wrap(join(...forms)),
    solids: [...(base.solids ?? []), ...rails.solids],
    growth: {
      ...base.growth,
      // 敷石までツタが這わないよう、地面のすぐ上には何も生やさない。
      shelter: (x, y, z) =>
        z < 0.12 ||
        (h.attic !== undefined && under(x, y, z) < 0.2) ||
        (o.indoor?.(x, y, z) ?? false) ||
        (base.growth?.shelter?.(x, y, z) ?? false),
    },
    nooks: (base.nooks ?? []).filter(
      (q) =>
        !lost.some(([x, y, r]) => Math.hypot(q.x - x, q.y - y) < r && Math.abs(q.z - lift) < 1) &&
        !h.ruin?.some(
          ([x, y, z, r]) => Math.hypot(q.x - x, q.y - y, q.z + 0.5 - lift - z) < r + 0.8,
        ),
    ),
  }
}
function gateway(h: House, o: Opening): readonly [number, number, number] {
  const r = o.w / 2 + 0.85
  return o.side % 2
    ? [o.side === 1 ? -h.long : h.long, o.u, r]
    : [o.u, o.side === 0 ? h.deep : -h.deep, r]
}

type Placed = { part: Part; x: number; y: number; turn: Turn }
// 建物をつなぐ。別棟は母屋の壁に端を重ね、同じ所に passage の口を開けておく。
export function joined(list: readonly Placed[], add: readonly Form[] = []): Part {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9]
  const boxes = list.map(({ part, x, y, turn }) => {
    const c = cosOf[turn],
      s = sinOf[turn]
    const xs = [part.lo[0], part.hi[0]].flatMap((p) =>
        [part.lo[1], part.hi[1]].map((q) => x + p * c - q * s),
      ),
      ys = [part.lo[0], part.hi[0]].flatMap((p) =>
        [part.lo[1], part.hi[1]].map((q) => y + p * s + q * c),
      )
    const a: P = [Math.min(...xs), Math.min(...ys), part.lo[2]],
      b: P = [Math.max(...xs), Math.max(...ys), part.hi[2]]
    a.forEach((v, i) => (lo[i] = Math.min(lo[i]!, v)))
    b.forEach((v, i) => (hi[i] = Math.max(hi[i]!, v)))
    return [a, b] as const
  })
  // 部品の式は最初に答えを消すので、消さずに重ねた答えと近い方を残す。
  const shapes = list.map((l, i) =>
    near(boxes[i]![0], boxes[i]![1], keep(moved(l.x, l.y, l.turn, l.part.form))),
  )
  if (add.length) shapes.push(keep(wrap(join(...add))))
  const all = <T>(pick: (p: Placed, at: At) => readonly T[]) =>
    list.flatMap((l) => pick(l, place(l)))
  return {
    lo: [lo[0]!, lo[1]!, lo[2]!],
    hi: [hi[0]!, hi[1]!, hi[2]!],
    form: (x, y, z) => {
      hit.d = 1e9
      for (const f of shapes) f(x, y, z)
    },
    growth: {
      ...list[0]!.part.growth,
      shelter: (x, y, z) =>
        list.some((l) => {
          const c = cosOf[l.turn],
            s = sinOf[l.turn],
            p = x - l.x,
            q = y - l.y
          return l.part.growth?.shelter?.(p * c + q * s, q * c - p * s, z) ?? false
        }),
    },
    solids: all(({ part }, at) => (part.solids ?? []).map((v) => sized(v, at))),
    floors: all(({ part, turn }, at) =>
      (part.floors ?? []).map((v) =>
        v.rise ? spun({ ...v, turn: v.turn ?? 0 }, at, turn) : sized(v, at),
      ),
    ),
    rooms: all(({ part }, at) => (part.rooms ?? []).map((v) => sized(v, at))),
    gaps: all(({ part, turn }, at) => (part.gaps ?? []).map((v) => spun(v, at, turn))),
    ways: all(({ part, turn }, at) => (part.ways ?? []).map((v) => spun(v, at, turn))),
    nooks: all(({ part, turn }, at) => (part.nooks ?? []).map((v) => spun(v, at, turn))),
    climbs: all(({ part, turn }, at) => (part.climbs ?? []).map((v) => spun(v, at, turn))),
    glows: all(({ part }, at) => (part.glows ?? []).map((v) => Object.assign({}, v, at(v.x, v.y)))),
  }
}
type At = ((x: number, y: number) => { x: number; y: number }) & {
  size: (w: number, d: number) => { w: number; d: number }
}
const place = ({ x, y, turn }: Placed): At => {
  const c = cosOf[turn],
    s = sinOf[turn]
  return Object.assign((p: number, q: number) => ({ x: x + p * c - q * s, y: y + p * s + q * c }), {
    size: (w: number, d: number) => (turn % 2 ? { w: d, d: w } : { w, d }),
  })
}
const sized = <T extends { x: number; y: number; w: number; d: number }>(v: T, at: At): T => ({
  ...v,
  ...at(v.x, v.y),
  ...at.size(v.w, v.d),
})
const spun = <T extends { x: number; y: number; turn: number }>(v: T, at: At, turn: Turn): T => ({
  ...v,
  ...at(v.x, v.y),
  turn: v.turn + (turn * Math.PI) / 2,
})
// 先の答えより遠ければ、先の答えへ戻す。
const keep =
  (form: Form): Form =>
  (x, y, z) => {
    const { d, tone, shade, soft } = hit
    form(x, y, z)
    if (hit.d < d) return
    hit.d = d
    hit.tone = tone
    hit.shade = shade
    hit.soft = soft
  }
