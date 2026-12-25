import type { Growth } from '../bake.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import { home, quarter, type House, type Opening, house as houseShape } from '../house.ts'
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
import { course, masonry, put, rod, stuff } from '../shapes.ts'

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
  if (d > 0.3) {
    put(d, stuff.timber)
    return
  }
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
  if (height > 0.4 || edge > 0.4) {
    put(Math.max(height - 0.09, edge), stuff.slate)
    return
  }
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
  // 部屋の内側の仕上げ。漆喰か、平らに削った石。
  lining?: 'lime' | 'ashlar'
}

// 家に、土台、隅石、見えない所の詰め物を足す。屋根裏と天井の下は画面に出ないので、
// 埋めて断面の大きさを減らす。
export function dwell(
  h: House,
  { add, quoin = true, foot = true, lining = 'lime', ...extra }: Extra = {},
): Mass {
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
    const [x, y] = lean(h, wx, wy, wz),
      z = wz
    const dip = (h.sag ?? 0) * (1 - clamp(Math.abs(x) / h.long) ** 2)
    const ay = Math.abs(y - mid),
      height = ay * sa + (z - crest + dip) * ca
    const gone = h.ruin ? lost(x, y, z) : 9
    // 埋めた屋根裏の奥では、見えない壁や瓦を計算しない。
    if (
      covered &&
      !h.attic &&
      z > top + 0.5 &&
      height < -0.6 &&
      Math.abs(x) < h.long - 0.8 &&
      gone > 2
    ) {
      put(-0.45, stuff.dark)
      add?.(x, y, z)
      return
    }
    base(wx, wy, wz)
    if (covered && z > top - 0.3 && height < 0.5) {
      const under = Math.max(height + 0.13, Math.abs(x) - h.long + 0.12, top + 0.03 - z, 1.3 - gone)
      if (!h.attic) put(Math.max(under, ay - half + 0.12), stuff.dark)
      else {
        // 屋根裏の低い所は板で塞ぐ。
        const knee = half * 0.72
        if (ay > knee - 0.4) boards(Math.max(under, knee - ay, ay - half + 0.12), z, x, h.seed)
      }
    }
    // 部屋の壁の内側。凹凸を付けず、家具と人を目立たせる。
    const storey = Math.floor(z / h.tall),
      out = (h.jetty ?? 0) * storey
    if (storey >= 0 && storey < h.floors) {
      const p = Math.abs(x) - h.long + 0.24,
        q = Math.abs(y - out / 2) - h.deep - out / 2 + 0.24,
        d = Math.max(p, q)
      if (d > -0.4 && d < 0.3) {
        const across = p > q,
          side = across ? (x < 0 ? 1 : 3) : y > 0 ? 0 : 2,
          u = across ? y : x
        let hole = 1e9
        for (const w of h.openings)
          if (w.side === side && w.z >= storey * h.tall - 0.01 && w.z < (storey + 1) * h.tall)
            hole = Math.min(
              hole,
              Math.max(Math.abs(u - w.u) - w.w / 2, Math.abs(z - w.z - w.h / 2) - w.h / 2),
            )
        const skin = Math.max(Math.abs(d) - 0.05, 0.1 - hole, 0.35 - gone, z - top + 0.05)
        if (lining === 'lime') put(skin, stuff.plaster, u, z, h.seed + side)
        else {
          const n = Math.floor(z / 0.5),
            k = u / 0.95 + n * 0.5
          put(
            skin,
            stuff.stone,
            u,
            z,
            fract(z / 0.5) < 0.08 || fract(k) < 0.05
              ? -1
              : 0.3 + 0.4 * chance(Math.floor(k), n, side),
          )
        }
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

const join = (a: Partial<Part>, b: Partial<Part>, solids: readonly Solid[] = a.solids ?? []) => ({
  solids: [...solids, ...(b.solids ?? [])],
  floors: [...(a.floors ?? []), ...(b.floors ?? [])],
  climbs: [...(a.climbs ?? []), ...(b.climbs ?? [])],
  glows: [...(a.glows ?? []), ...(b.glows ?? [])],
  rooms: [...(a.rooms ?? []), ...(b.rooms ?? [])],
  gaps: [...(a.gaps ?? []), ...(b.gaps ?? [])],
  ways: [...(a.ways ?? []), ...(b.ways ?? [])],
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
      ways: (p.ways ?? []).map(aim),
      nooks: (p.nooks ?? []).map(aim),
      growth: {
        ...p.growth,
        ...(shelter ? { shelter: (wx, wy, wz) => shelter(...back(wx, wy), wz) } : {}),
      } satisfies Growth,
    },
  }
}

// 部品の範囲から1 m以内か。遠い棟の式を飛ばすために使う。
const close = ({ lo, hi }: Part, x: number, y: number, z: number) =>
  x > lo[0] - 1 && x < hi[0] + 1 && y > lo[1] - 1 && y < hi[1] + 1 && z > lo[2] - 1 && z < hi[2] + 1

// 2棟をつなぐ。main の中には、もう一方の軒や壁を入れない。
export function fuse(main: Mass, wing: Mass, extra: Partial<Part> & { add?: Shape } = {}): Mass {
  const a = main.part,
    b = wing.part,
    { add, ...rest } = extra
  const shape: Shape = (x, y, z) => {
    if (close(a, x, y, z)) main.shape(x, y, z)
    if (close(b, x, y, z) && !main.inside(x, y, z)) wing.shape(x, y, z)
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

export const over =
  (...list: readonly Shape[]): Shape =>
  (x, y, z) => {
    for (const f of list) f(x, y, z)
  }

export const only = (m: { part: Part }) => m.part

export const cap = (house: House, more = 0) => roofLine(house).crest + more

// 廊下の枠など、戸を付けない広い口を戸口の一覧から外す。
export const clear = (m: Mass): Part => ({
  ...m.part,
  gaps: m.part.gaps!.filter((g) => !(g.fit === 'inner' && g.w > 1.25)),
})

export const rooftop = (p: Part): Part => ({
  ...p,
  rooms: p.rooms!.filter((r) => r.name !== '屋上' && r.name !== '通り抜け'),
})
