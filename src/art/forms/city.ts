import type { Growth } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { home, quarter, type House, type Opening } from '../house.ts'
import {
  wrap,
  type Climb,
  type Floor,
  type Gap,
  type Glow,
  type Nook,
  type Part,
  type Room,
  type Solid,
} from '../part.ts'
import { box, course, egg, masonry, put, rod, stuff, tube } from '../shapes.ts'

// 都の建物に共通の道具。家は house.ts の式に、土台、隅石、看板、増築を重ねて作る。
export type Shape = (x: number, y: number, z: number) => void
// 組み合わせる前の建物。inside は、つないだ相手の屋根や軒を入れたくない範囲。
export type Mass = {
  part: Part
  shape: Shape
  inside: (x: number, y: number, z: number) => boolean
}
type Side = Opening['side']
export const lay = (
  d: number,
  u: number,
  z: number,
  seed: number,
  tall = 0.36,
  wide = 0.62,
  mat: number = stuff.stone,
) => {
  if (d < 0.4) put(d + masonry(u, z, tall, wide, seed), mat, u, z, course.id)
  else put(d, mat)
}
// 切り出した石。目地は色だけで付ける。
export const trim = (d: number, u: number, z: number, tall = 0.4, shade = 0.3) =>
  put(
    d,
    stuff.dressed,
    u,
    z,
    fract(z / tall) < 0.1 ? -1 : shade + chance(Math.floor(z / tall), Math.floor(u), 5) * 0.4,
  )
export const beam = (
  x: number,
  y: number,
  z: number,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  r: number,
  salt = 1,
) => {
  const d = rod(x, y, z, a, b, r)
  if (d > 0.3) return put(d, stuff.timber)
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    l = Math.hypot(ux, uy, uz)
  const along = ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / l
  put(d, stuff.timber, along, x + y + z - along, salt)
}
// 板。long は板の長い向き、across は並ぶ向き。
export const boards = (d: number, long: number, across: number, salt = 1, wide = 0.26) => {
  const n = Math.floor(across / wide)
  put(
    d + (fract(across / wide) < 0.13 ? 0.03 : 0),
    stuff.plank,
    long,
    across,
    chance(n, salt, 9) * 0.8,
  )
}
// 尖った弓形の外側までの距離。
export const ogive = (x: number, z: number, half: number, spring: number) =>
  z > spring ? Math.hypot(Math.abs(x) + half * 0.7, z - spring) - half * 1.7 : Math.abs(x) - half
export const round = (x: number, z: number, half: number, spring: number) =>
  z > spring ? Math.hypot(x, z - spring) - half : Math.abs(x) - half
// 円い迫石の縁。at は弓形からの距離、角度で石を区切る。
export const voussoir = (d: number, x: number, z: number, spring: number, salt = 0) => {
  const a = z > spring ? Math.atan2(z - spring, x) * 3.4 : z / 0.38
  put(
    d,
    stuff.dressed,
    x,
    z,
    fract(a) < 0.12
      ? -1
      : 0.2 + 0.6 * chance(Math.floor(a), salt + (x < 0 && z <= spring ? 1 : 0), 4),
  )
}
// 瓦を葺いた面。height は面からの高さ、slope は上端からの距離、edge は縁の外側への距離。
export function tiles(
  height: number,
  slope: number,
  along: number,
  edge: number,
  salt: number,
  worn = 0.665,
  wood = false,
) {
  if (height > 0.4 || edge > 0.4) return put(Math.max(height - 0.09, edge), stuff.slate)
  const row = Math.floor(slope / 0.34),
    f = fract(slope / 0.34),
    k = along / 0.38 + row * 0.5,
    e = fract(k)
  const id = chance(Math.floor(k), row, salt * 3),
    hole = cloud(along * 0.5, slope * 0.5, salt) + (id - 0.5) * 0.06
  const gone = hole > worn,
    tip = wood ? 0.8 + 0.18 * id : 0.84 - 0.4 * Math.abs(e * 2 - 1) ** 2.8,
    plank = gone || wood
  const up = gone ? -0.1 : f > tip ? 0 : 0.02 + 0.03 * f
  put(
    Math.max(height - up - 0.04, -(height + 0.13), edge),
    plank ? stuff.plank : stuff.slate,
    plank ? along : e,
    plank ? slope : f / tip,
    gone
      ? chance(row, 4, salt)
      : f > tip
        ? -1
        : clamp(0.5 + (id - 0.5) * 0.5 + (cloud(along * 0.4, slope * 0.4, salt + 3) - 0.5) * 1.2),
  )
}

// 傾きを含めて、壁に沿う座標へ直す。y は手前が正。
const lean = (h: House, x: number, y: number, z: number) =>
  [
    x + (h.lean ?? 0) * z + 0.05 * Math.sin(z * 0.8 + h.seed),
    y - 0.04 * Math.sin(z * 0.9 + h.seed * 2),
  ] as const
export const roofLine = (h: House) => {
  const over = (h.jetty ?? 0) * (h.floors - 1)
  return {
    top: h.floors * h.tall,
    mid: over / 2,
    half: h.deep + over / 2,
    crest: h.floors * h.tall + (h.deep + over / 2) * Math.tan(h.pitch),
  }
}
export type Extra = Partial<Part> & {
  // 壁に沿う座標で足す形。
  add?: Shape
  quoin?: boolean
  foot?: boolean
}
// 家に、土台、隅石、見えない所の詰め物を足す。屋根裏と天井の下は画面に出ないので、
// 埋めて断面の大きさを減らす。
export function dwell(h: House, { add, quoin = true, foot = true, ...extra }: Extra = {}): Mass {
  const base = houseShape(h),
    { top, mid, half, crest } = roofLine(h),
    sa = Math.sin(h.pitch),
    ca = Math.cos(h.pitch),
    covered = h.roof !== 'none',
    stone = (h.base ?? 'stone') === 'stone'
  const doors = h.openings.filter((o) => o.z < 0.3)
  const lost = (x: number, y: number, z: number) => {
    let d = 1e9
    for (const [a, b, c, r] of h.ruin ?? []) d = Math.min(d, Math.hypot(x - a, y - b, z - c) - r)
    return d
  }
  const shape: Shape = (wx, wy, wz) => {
    base(wx, wy, wz)
    const [x, y] = lean(h, wx, wy, wz),
      z = wz
    const dip = (h.sag ?? 0) * (1 - clamp(Math.abs(x) / h.long) ** 2)
    const ay = Math.abs(y - mid),
      height = ay * sa + (z - crest + dip) * ca
    const gone = h.ruin ? lost(x, y, z) : 9
    if (covered && z > top - 0.3 && height < 0.5) {
      const under = Math.max(height + 0.13, Math.abs(x) - h.long + 0.12, top + 0.03 - z, 1.3 - gone)
      if (!h.attic) put(Math.max(under, ay - half + 0.12), stuff.dark)
      else {
        // 屋根裏の低い所は板で塞ぐ。
        const knee = half * 0.72
        if (ay > knee - 0.4) boards(Math.max(under, knee - ay, ay - half + 0.12), z, x, h.seed)
      }
    }
    // 天井の下は平らにする。
    const i = Math.round(z / h.tall)
    if (i > 0 && i < h.floors + (h.attic ? 1 : 0) && Math.abs(z - i * h.tall) < 0.6) {
      let d = Math.max(
        Math.abs(x) - h.long + 0.2,
        Math.abs(y - ((h.jetty ?? 0) * (i - 1)) / 2) -
          h.deep -
          ((h.jetty ?? 0) * (i - 1)) / 2 +
          0.2,
        Math.abs(z - i * h.tall + 0.14) - 0.04,
        0.6 - gone,
      )
      for (const f of h.flights ?? []) {
        if (f.floor !== i - 1) continue
        const [a, b] = quarter[f.turn],
          p = (x - f.x) * a + (y - f.y) * b,
          q = -(x - f.x) * b + (y - f.y) * a,
          r = f.ladder ? 0.9 : f.run
        d = Math.max(
          d,
          -Math.max(Math.abs(p - r / 2 - 0.1) - r / 2, Math.abs(q) - (f.wide ?? 0.9) / 2),
        )
      }
      for (const w of h.weak ?? [])
        if (w.floor === i)
          d = Math.max(d, -Math.max(Math.abs(x - w.x) - w.w / 2, Math.abs(y - w.y) - w.d / 2))
      put(d, stuff.dark)
    }
    if (foot && z < 1.2) {
      // 土台。地面の凹凸を隠し、戸口では低くする。
      const o = Math.max(Math.abs(x) - h.long, Math.abs(y) - h.deep)
      let rim = 0.26
      if (o > -0.4)
        for (const w of doors) {
          const flat = w.side % 2 === 0
          if (
            (flat ? y > 0 === (w.side === 0) : x > 0 === (w.side === 3)) &&
            Math.abs((flat ? x : y) - w.u) < w.w / 2 + 0.06 &&
            (flat ? Math.abs(y) > h.deep - 0.4 : Math.abs(x) > h.long - 0.4)
          )
            rim = 0.09
        }
      const u = Math.abs(x) - h.long > Math.abs(y) - h.deep ? y : x
      lay(
        Math.max(o - 0.09, z - rim, z > -0.12 ? -(o + 0.1) : -9),
        u,
        z + 0.6,
        h.seed + 9,
        0.43,
        0.8,
      )
    }
    if (quoin && stone && z > 0.2 && z < h.tall) {
      // 隅の切り石を、段ごとに長短させる。
      const n = Math.floor(z / 0.36),
        a = Math.abs(x) - h.long,
        b = Math.abs(y) - h.deep,
        long = n & 1 ? 0.52 : 0.28,
        side = n & 1 ? 0.28 : 0.52
      if (a > -0.8 && b > -0.8 && gone > 0.3)
        put(
          Math.max(a - 0.045, b - 0.045, -a - long, -b - side, Math.min(-a, -b) - 0.2),
          stuff.dressed,
          x,
          z,
          fract(z / 0.36) < 0.1 ? -1 : 0.1 + 0.6 * chance(n, x > 0 ? 1 : 2, y > 0 ? 3 : 4),
        )
    }
    add?.(x, y, z)
  }
  const own = home(h),
    solids: Solid[] = [...(own.solids ?? [])]
  if (h.attic && covered) {
    const z0 = top,
      z1 = crest
    for (const s of [-1, 1]) {
      solids.push({ x: s * (h.long - 0.12), y: mid, w: 0.24, d: half * 1.5, z0, z1, stuff: 'wood' })
      solids.push({ x: 0, y: mid + s * half * 0.77, w: h.long * 2, d: 0.2, z0, z1, stuff: 'wood' })
    }
  }
  const lo = own.lo,
    hi = own.hi
  const part: Part = {
    ...own,
    ...extra,
    lo: extra.lo ?? [lo[0], lo[1], -0.6],
    hi: extra.hi ?? [hi[0], hi[1], hi[2] - (h.chimney ? 0.2 : 0.1)],
    form: wrap(shape),
    growth: { ...own.growth, ...extra.growth },
    ...join(own, extra, solids),
  }
  return {
    part,
    shape,
    inside: (wx, wy, wz) => {
      const [x, y] = lean(h, wx, wy, wz)
      const out = (h.jetty ?? 0) * clamp(Math.floor(wz / h.tall), 0, h.floors - 1)
      return (
        Math.abs(x) < h.long - 0.05 &&
        y > 0.05 - h.deep &&
        y < h.deep + out - 0.05 &&
        wz > -0.1 &&
        (covered ? Math.abs(y - mid) * sa + (wz - crest) * ca < -0.05 : wz < top)
      )
    },
  }
}
import { house as houseShape } from '../house.ts'
const join = (a: Partial<Part>, b: Partial<Part>, solids: readonly Solid[] = a.solids ?? []) => ({
  solids: [...solids, ...(b.solids ?? [])],
  floors: [...(a.floors ?? []), ...(b.floors ?? [])],
  climbs: [...(a.climbs ?? []), ...(b.climbs ?? [])],
  glows: [...(a.glows ?? []), ...(b.glows ?? [])],
  rooms: [...(a.rooms ?? []), ...(b.rooms ?? [])],
  gaps: [...(a.gaps ?? []), ...(b.gaps ?? [])],
  nooks: [...(a.nooks ?? []), ...(b.nooks ?? [])],
})
const right = Math.PI / 2
// 90度ずつ回して動かす。間口の狭い家は、妻を手前へ向けるために使う。
export function shift(m: Mass, x: number, y: number, turn: 0 | 1 | 2 | 3): Mass {
  const [c, s] = quarter[turn],
    odd = turn % 2 === 1,
    { part: p } = m
  const go = <T extends { x: number; y: number }>(v: T): T => ({
    ...v,
    x: x + v.x * c - v.y * s,
    y: y + v.x * s + v.y * c,
  })
  const swap = <T extends { x: number; y: number; w: number; d: number }>(v: T): T => {
    const q = go(v)
    return odd ? { ...q, w: v.d, d: v.w } : q
  }
  const spun = <T extends Solid | Floor>(v: T): T =>
    v.turn === undefined ? swap(v) : { ...go(v), turn: v.turn + turn * right }
  const aim = <T extends Gap | Nook | Climb>(v: T): T => ({ ...go(v), turn: v.turn + turn * right })
  const back = (wx: number, wy: number) => {
    const a = wx - x,
      b = wy - y
    return [a * c + b * s, b * c - a * s] as const
  }
  const ends = [
    [p.lo[0], p.lo[1]],
    [p.hi[0], p.lo[1]],
    [p.lo[0], p.hi[1]],
    [p.hi[0], p.hi[1]],
  ].map(([a, b]) => go({ x: a!, y: b! }))
  const shape: Shape = (wx, wy, wz) => {
    const [a, b] = back(wx, wy)
    m.shape(a, b, wz)
  }
  const shelter = p.growth?.shelter
  return {
    shape,
    inside: (wx, wy, wz) => m.inside(...back(wx, wy), wz),
    part: {
      ...p,
      lo: [Math.min(...ends.map((e) => e.x)), Math.min(...ends.map((e) => e.y)), p.lo[2]],
      hi: [Math.max(...ends.map((e) => e.x)), Math.max(...ends.map((e) => e.y)), p.hi[2]],
      form: wrap(shape),
      solids: (p.solids ?? []).map(spun),
      floors: (p.floors ?? []).map(spun),
      climbs: (p.climbs ?? []).map(aim),
      glows: (p.glows ?? []).map((g: Glow) => go(g)),
      rooms: (p.rooms ?? []).map((r: Room) => swap(r)),
      gaps: (p.gaps ?? []).map(aim),
      nooks: (p.nooks ?? []).map(aim),
      growth: {
        ...p.growth,
        ...(shelter ? { shelter: (wx, wy, wz) => shelter(...back(wx, wy), wz) } : {}),
      } satisfies Growth,
    },
  }
}
// 2棟をつなぐ。main の中には、もう一方の軒や壁を入れない。
export function fuse(main: Mass, wing: Mass, extra: Partial<Part> & { add?: Shape } = {}): Mass {
  const a = main.part,
    b = wing.part,
    { add, ...rest } = extra
  const shape: Shape = (x, y, z) => {
    main.shape(x, y, z)
    if (!main.inside(x, y, z)) wing.shape(x, y, z)
    add?.(x, y, z)
  }
  const sa = a.growth?.shelter,
    sb = b.growth?.shelter
  return {
    shape,
    inside: (x, y, z) => main.inside(x, y, z) || wing.inside(x, y, z),
    part: {
      ...a,
      lo: [Math.min(a.lo[0], b.lo[0]), Math.min(a.lo[1], b.lo[1]), Math.min(a.lo[2], b.lo[2])],
      hi: [Math.max(a.hi[0], b.hi[0]), Math.max(a.hi[1], b.hi[1]), Math.max(a.hi[2], b.hi[2])],
      ...rest,
      form: wrap(shape),
      ...join(join(a, b), rest),
      growth: {
        ...a.growth,
        ...rest.growth,
        shelter: (x, y, z) => (sa?.(x, y, z) ?? false) || (sb?.(x, y, z) ?? false),
      },
    },
  }
}

export const window = (
  side: Side,
  u: number,
  z: number,
  w = 0.9,
  h = 1.1,
  fit: Opening['fit'] = 'open',
): Opening => ({ side, u, z, w, h, fit })
export const entry = (
  side: Side,
  u: number,
  w = 1.05,
  h = 2.08,
  fit: Opening['fit'] = 'open',
): Opening => ({ side, u, z: 0.08, w, h, fit })
// 灯りの点いた窓の外へ、光を置く。
export const shine = (x: number, y: number, z: number, power = 0.7, reach = 4): Glow => ({
  x,
  y,
  z,
  kind: 'window',
  power,
  reach,
})

// 布の日除け。front へ out だけ張り出し、縞を付けて、たるませる。
export const awning =
  (x0: number, x1: number, y: number, z: number, out: number, band: number, other: number) =>
  (x: number, py: number, pz: number) => {
    const v = (py - y) / out,
      mid = (x0 + x1) / 2,
      half = (x1 - x0) / 2
    if (v < -0.6 || v > 1.7 || Math.abs(x - mid) > half + 0.9 || pz > z + 0.8 || pz < z - 2.8)
      return
    const bay = Math.abs(fract((x - x0) / half) - 0.5) * 2
    const at = z - 0.62 * v * out - 0.13 * (1 - bay * bay) * Math.sin(clamp(v) * Math.PI)
    const tear = cloud(x * 0.8 + 3, py * 0.7, z) > 0.66 + 0.1 * (1 - v)
    const flap = v > 0.94 && pz <= at - 0.03 && pz > at - 0.2 - 0.05 * Math.sin(x * 9)
    const stripe = Math.floor((x - x0) / 0.42) & 1
    const d = Math.max(
      flap ? Math.abs(py - y - out) - 0.055 : Math.abs(pz - at) - 0.05,
      Math.abs(x - mid) - half,
      py - y - out - 0.03,
      y - py,
      tear ? 0.05 : -1,
    )
    put(
      d * 0.8,
      stuff.dye,
      stripe ? band : other,
      0.2 + 0.32 * cloud(x * 1.6, py * 1.6, 3) - (stripe ? 0 : 0.04),
      0.1,
    )
    for (const e of [x0 + 0.08, x1 - 0.08]) {
      beam(x, py, pz, [e, y + out - 0.06, 0], [e, y + out - 0.06, z - 0.62 * out - 0.04], 0.055, e)
      beam(x, py, pz, [e, y, z - 0.03], [e, y + out, z - 0.62 * out - 0.04], 0.045, e)
    }
  }
// 壁から突き出した鉄の腕に下げる看板。
export const sign =
  (x: number, y: number, z: number, band: number, mark: 'mug' | 'bell' | 'key' | 'loaf') =>
  (px: number, py: number, pz: number) => {
    const u = px - x,
      v = py - y - 0.62,
      w = pz - z
    if (Math.abs(u) > 1 || Math.abs(v) > 1.6 || Math.abs(w) > 1.3) return
    put(rod(u, v, w, [0, -0.62, 0.42], [0, 0.4, 0.42], 0.035), stuff.iron, 0, 0, 0.3)
    put(rod(u, v, w, [0, -0.62, 0.05], [0, 0.05, 0.42], 0.028), stuff.iron, 0, 0, 0.3)
    for (const e of [-0.26, 0.26]) put(rod(u, v, w, [0, e, 0.2], [0, e, 0.42], 0.022), stuff.iron)
    const board = box(u, v, w - 0.02, 0.045, 0.36, 0.27)
    put(board, stuff.timber, v, w, 2)
    const face = Math.max(Math.abs(u) - 0.075, 0)
    const ink =
      mark === 'mug'
        ? Math.min(box(0, v, w, 0, 0.12, 0.15), Math.abs(Math.hypot(v - 0.16, w) - 0.08) - 0.03)
        : mark === 'bell'
          ? Math.max(Math.abs(v) - 0.09 - Math.max(0, 0.04 - w) * 0.5, Math.abs(w) - 0.16)
          : mark === 'key'
            ? Math.min(
                Math.abs(Math.hypot(v + 0.14, w) - 0.08) - 0.03,
                box(0, v - 0.08, w, 0, 0.17, 0.03),
              )
            : egg(0, v, w, 1, 0.22, 0.12)
    put(Math.max(ink, face), stuff.dye, band, 0.6, 0.1)
  }
// 屋根より上へ段になって伸びる妻壁。
export const steps = (h: House, seed: number): Shape => {
  const { top, mid, half, crest } = roofLine(h),
    run = 0.62,
    tan = Math.tan(h.pitch)
  return (x, y, z) => {
    const e = Math.abs(x) - h.long
    if (z < top - 0.7 || e < -1.2) return
    const ay = Math.abs(y - mid),
      n = Math.floor((ay + run / 2) / run),
      up = Math.min(crest + 0.55, crest - (n * run - run / 2) * tan + 0.3)
    const d = Math.max(
      Math.abs(e + 0.06) - 0.2,
      z - up,
      ay - half - 0.24,
      top - 0.3 - z,
      Math.abs(x) - h.long < -0.5 ? 1 : -1,
    )
    lay(d, y, z, seed)
    trim(Math.max(Math.abs(e + 0.06) - 0.27, Math.abs(z - up) - 0.06, ay - half - 0.3), y, 0.2)
  }
}
// 円い張り出し塔。下は持ち送りで細り、上に尖った瓦屋根を載せる。
export const turret =
  (cx: number, cy: number, r: number, z0: number, z1: number, rise: number, seed: number): Shape =>
  (x, y, z) => {
    const u = x - cx,
      v = y - cy,
      l = Math.hypot(u, v)
    if (l > r + 1.4 || z < z0 - 2.2) return
    const a = Math.atan2(v, u)
    const body = Math.max(l - r + Math.max(0, z0 - z) * 0.62, z - z1, z0 - 1.3 - z)
    if (z < z0) {
      const f = fract((z - z0) / 0.3)
      trim(body - 0.05 * f, a * r, z, 0.3)
    } else {
      const k = fract((a / (Math.PI * 2)) * 6 + 0.25) - 0.5,
        w = Math.max(Math.abs(k) * (r * 1.05) - 0.2, Math.abs(z - z1 + 0.85) - 0.42)
      put(Math.max(body, -Math.max(w, 0.12 - (r - l) - 0.2)), stuff.plaster, a * r, z, seed)
      put(Math.max(body + 0.1, w), stuff.glass, k * r, z, seed)
      const post = Math.min(
        Math.abs(Math.abs(k) - 0.5) * r - 0.075,
        Math.abs(z - z0 - 0.09) - 0.1,
        Math.abs(z - z1 + 0.09) - 0.1,
        Math.abs(z - z1 + 1.36) - 0.06,
      )
      put(Math.max(body - 0.05, post, -w), stuff.timber, z, a * r, seed)
    }
    const wide = r + 0.32,
      slope = Math.hypot(rise, wide),
      height = ((l - wide) * rise + (z - z1 + 0.1) * wide) / slope
    if (z > z1 - 0.6) {
      tiles(height, ((z1 + rise - z) * slope) / rise, a * r * 0.8, z1 - 0.12 - z, seed, 0.69)
      put(Math.max(height + 0.13, z1 - 0.12 - z), stuff.dark)
      put(
        rod(u, v, z, [0, 0, z1 + rise - 0.25], [0, 0, z1 + rise + 0.55], 0.05, 0.02),
        stuff.iron,
        0,
        0,
        0.6,
      )
    }
  }
// 地面から立ち上がり、屋根の上へ抜ける煙突。
export const stack =
  (cx: number, cy: number, w: number, d: number, z1: number, seed: number): Shape =>
  (x, y, z) => {
    const u = x - cx,
      v = y - cy
    if (Math.abs(u) > w + 0.9 || Math.abs(v) > d + 0.9) return
    const slim = clamp((z - 2.2) / 0.9) * 0.34
    lay(
      Math.max(Math.abs(u) - w * (1 - slim * 0.4), Math.abs(v) - d * (1 - slim), z - z1),
      Math.abs(u) > w - 0.12 ? v : u,
      z + 1,
      seed,
      0.24,
      0.42,
    )
    trim(
      Math.max(
        box(u, v, z - z1, w + 0.02, d * (1 - slim) + 0.09, 0.09),
        -tube(u, v, z - z1, 0.18, 0.4),
      ),
      u,
      0.2,
    )
  }
// 斜めの突っかい棒。傾いた壁を外から支える。
export const prop = (
  x: number,
  y: number,
  z: number,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
) => {
  beam(x, y, z, a, b, 0.1, 2)
  put(box(x - a[0], y - a[1], z - 0.06, 0.24, 0.24, 0.1), stuff.stone, x, z, 0.4)
}
// 板を継いだ手すり。u は長さの向き。
export const rail = (u: number, v: number, z: number, u0: number, u1: number, tall = 0.95) => {
  const mid = (u0 + u1) / 2,
    half = (u1 - u0) / 2
  if (Math.abs(u - mid) > half + 0.9 || Math.abs(v) > 0.9 || z > tall + 0.9 || z < -0.9) return
  const n = Math.max(1, Math.round((half * 2) / 1.2)),
    k = ((u - u0) / (half * 2)) * n,
    p = ((fract(k + 0.5) - 0.5) * half * 2) / n
  put(
    Math.max(
      box(p, v, z - tall / 2, 0.055, 0.055, tall / 2 + 0.03),
      Math.abs(u - mid) - half - 0.06,
    ),
    stuff.timber,
    z,
    u,
    1,
  )
  put(box(u - mid, v, z - tall, half + 0.05, 0.05, 0.04), stuff.timber, u, z, 2)
  put(box(u - mid, v, z - tall * 0.5, half, 0.03, 0.045), stuff.timber, u, z, 3)
}
