import { within, type Bit, type Shape } from '../bits.ts'
import { chance, clamp, cloud, fract, grain } from '../grain.ts'
import { box, dye, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 丸太、板、縄で組む物の部材。沼、鉱山、森の建物で共通に使う。
export type P = readonly [number, number, number]
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// 丸太と竿。端は平らに切り、表面にゆるい節と反りを付ける。
export type Pole = {
  a: P
  b: P
  r: number
  t?: number
  stuff?: number
  s?: number
  // 反りの深さ。
  bow?: number
}
const around = (points: readonly P[], pad: number, form: Shape) => {
  const end = (q: 0 | 1 | 2, f: typeof Math.min, by: number) => f(...points.map((p) => p[q])) + by
  return within(
    [end(0, Math.min, -pad), end(1, Math.min, -pad), end(2, Math.min, -pad)],
    [end(0, Math.max, pad), end(1, Math.max, pad), end(2, Math.max, pad)],
    form,
  )
}
export function poles(list: readonly Pole[], seed = 1): Shape {
  const all = list.map((q, i) => {
    const { a, b } = q,
      l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l],
      flat = Math.hypot(u[0], u[1]),
      s: P = flat < 0.05 ? [1, 0, 0] : [-u[1] / flat, u[0] / flat, 0]
    const n: P = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]
    const thick = Math.max(q.r, q.t ?? q.r)
    return {
      a,
      l,
      u,
      s,
      n,
      m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as P,
      far: Math.hypot(l / 2, thick + Math.abs(q.bow ?? 0)) + 0.02,
      r: q.r,
      t: q.t ?? q.r * 0.86,
      bow: q.bow ?? 0,
      kind: q.stuff ?? stuff.timber,
      tag: q.s ?? chance(i, 3, seed),
      i,
    }
  })
  const pad = Math.max(...list.map((q) => Math.max(q.r, q.t ?? 0) + Math.abs(q.bow ?? 0)))
  const form: Shape = (x, y, z) => {
    for (const q of all) {
      const far = Math.hypot(x - q.m[0], y - q.m[1], z - q.m[2]) - q.far
      if (far > 0.35) {
        put(far, q.kind)
        continue
      }
      const p = x - q.a[0],
        r = y - q.a[1],
        t = z - q.a[2]
      const e = p * q.u[0] + r * q.u[1] + t * q.u[2],
        h = clamp(e / q.l)
      const f = p * q.s[0] + r * q.s[1] + t * q.s[2] - q.bow * 4 * h * (1 - h),
        g = p * q.n[0] + r * q.n[1] + t * q.n[2]
      const l = Math.hypot(f, g),
        thick = mix(q.r, q.t, h)
      const turn = Math.atan2(g, f)
      const rough =
        l < thick * 1.25 + 0.03 && l > thick * 0.6 - 0.03
          ? (grain(e * 1.7 + q.i * 3, turn * 1.3 + 4, q.i) - 0.5) * thick * 0.42
          : 0
      const slant = f * 0.35 * (q.tag - 0.5)
      put(
        Math.max(l - thick - rough, -e + slant, e - q.l + slant) * 0.95,
        q.kind,
        e,
        turn * thick,
        q.tag,
      )
    }
  }
  return around(
    list.flatMap((q) => [q.a, q.b]),
    pad,
    form,
  )
}
// 仕口に巻いた縄。u は巻く棒の向き。
export type Wrap = { p: P; u?: P; r: number; h?: number }
export function wraps(list: readonly Wrap[]): Shape {
  const all = list.map((q) => {
    const u = q.u ?? [0, 0, 1],
      l = Math.hypot(...u)
    return { ...q, h: q.h ?? 0.2, u: [u[0] / l, u[1] / l, u[2] / l] as P }
  })
  const form: Shape = (x, y, z) => {
    for (const q of all) {
      const a = x - q.p[0],
        b = y - q.p[1],
        c = z - q.p[2],
        far = Math.hypot(a, b, c)
      if (far > q.r + q.h + 0.4) continue
      const e = a * q.u[0] + b * q.u[1] + c * q.u[2],
        l = Math.sqrt(Math.max(0, far * far - e * e))
      put(Math.max(l - q.r - 0.045, Math.abs(e) - q.h / 2), stuff.rope, e, (a + b) * 0.2)
    }
  }
  return around(
    list.map((q) => q.p),
    Math.max(...all.map((q) => q.r + q.h)),
    form,
  )
}
// 縄。たわみ sag の弧で二点を結ぶ。
export type Rope = { a: P; b: P; r?: number; sag?: number; stuff?: number }
export function ropes(list: readonly Rope[]): Shape {
  const all = list.map((q) => {
    const v: P = [q.b[0] - q.a[0], q.b[1] - q.a[1], q.b[2] - q.a[2]]
    return { ...q, v, w: v[0] ** 2 + v[1] ** 2 + v[2] ** 2, r: q.r ?? 0.045, sag: q.sag ?? 0 }
  })
  return (x, y, z) => {
    for (const q of all) {
      const p = x - q.a[0],
        r = y - q.a[1],
        s = z - q.a[2]
      const t = clamp((p * q.v[0] + r * q.v[1] + s * q.v[2]) / q.w)
      const d =
        Math.hypot(p - q.v[0] * t, r - q.v[1] * t, s - q.v[2] * t + q.sag * 4 * t * (1 - t)) - q.r
      put(d * (q.sag ? 0.85 : 1), q.stuff ?? stuff.rope, t * Math.sqrt(q.w), 0, 0.5)
    }
  }
}

// 並べた板の床。u は板を並べる向き、板は v の向きへ伸びる。
export type Deck = {
  x0: number
  x1: number
  y0: number
  y1: number
  // 上の面の高さ。
  z: number
  // 板を並べる向き。
  along: 'x' | 'y'
  wide?: number
  thick?: number
  seed?: number
  // 抜けた板と、途中で折れた板の番号。
  gone?: readonly number[]
  short?: readonly number[]
  // 端の不揃い。
  rag?: number
  // +x へ1 m 進むごとに上がる高さ。
  tilt?: number
  stuff?: number
}
export function deck(o: Deck): Shape {
  const wide = o.wide ?? 0.26,
    thick = o.thick ?? 0.06,
    seed = o.seed ?? 1,
    rag = o.rag ?? 0.16,
    flip = o.along === 'y'
  const [u0, u1, v0, v1] = flip ? [o.y0, o.y1, o.x0, o.x1] : [o.x0, o.x1, o.y0, o.y1]
  const n = Math.max(1, Math.round((u1 - u0) / wide)),
    w = (u1 - u0) / n
  return (x, y, z) => {
    const u = flip ? y : x,
      v = flip ? x : y,
      q = z - o.z - (o.tilt ?? 0) * (x - o.x0)
    const rough = Math.max(u0 - u, u - u1, v0 - v, v - v1, Math.abs(q + thick / 2) - thick / 2)
    if (rough > 0.5) {
      put(rough - 0.1, o.stuff ?? stuff.plank)
      return
    }
    const i = Math.min(n - 1, Math.max(0, Math.floor((u - u0) / w))),
      e = u - u0 - (i + 0.5) * w,
      id = chance(i, 5, seed)
    if (o.gone?.includes(i)) return
    const lo = v0 + rag * (chance(i, 1, seed) - 0.4),
      hi = o.short?.includes(i)
        ? mix(v0, v1, 0.3 + 0.35 * chance(i, 7, seed)) + 0.1 * chance(Math.floor(e * 30), i, 3)
        : v1 - rag * (chance(i, 2, seed) - 0.4)
    // 1枚ずつわずかに沈み、ねじれる。
    const lie = (chance(i, 3, seed) - 0.5) * 0.045 + e * (chance(i, 4, seed) - 0.5) * 0.12
    put(
      Math.max(
        Math.abs(e) - w / 2 + 0.022,
        lo - v,
        v - hi,
        Math.abs(q + thick / 2 - lie) - thick / 2,
      ),
      o.stuff ?? stuff.plank,
      v,
      u,
      id * 0.85,
    )
  }
}
export const floorOf = (o: Deck, more: Partial<NonNullable<Bit['floors']>[number]> = {}) => ({
  x: (o.x0 + o.x1) / 2,
  y: (o.y0 + o.y1) / 2,
  w: o.x1 - o.x0,
  d: o.y1 - o.y0,
  z: o.z + ((o.tilt ?? 0) * (o.x1 - o.x0)) / 2,
  ...(o.tilt ? { rise: o.tilt * (o.x1 - o.x0) } : {}),
  stuff: 'wood' as const,
  ...more,
})
// 縦板の壁。上端は不揃い。a から b へ並べる。
export type Boards = {
  a: readonly [number, number]
  b: readonly [number, number]
  z0: number
  z1: number
  // b の側の上端の高さ。省くと z1。
  z2?: number
  seed?: number
  wide?: number
  thick?: number
  rag?: number
  gone?: readonly number[]
  stuff?: number
}
export function boards(o: Boards): Shape {
  const dx = o.b[0] - o.a[0],
    dy = o.b[1] - o.a[1],
    l = Math.hypot(dx, dy),
    ux = dx / l,
    uy = dy / l
  const n = Math.max(1, Math.round(l / (o.wide ?? 0.25))),
    w = l / n,
    seed = o.seed ?? 1,
    half = (o.thick ?? 0.07) / 2
  return (x, y, z) => {
    const p = x - o.a[0],
      q = y - o.a[1],
      u = p * ux + q * uy,
      v = q * ux - p * uy
    const top = mix(o.z1, o.z2 ?? o.z1, clamp(u / l))
    const rough = Math.max(-u, u - l, Math.abs(v) - half, o.z0 - z, z - top)
    if (rough > 0.5) {
      put(rough - 0.12, o.stuff ?? stuff.plank)
      return
    }
    const i = Math.min(n - 1, Math.max(0, Math.floor(u / w))),
      e = u - (i + 0.5) * w,
      id = chance(i, 5, seed)
    if (o.gone?.includes(i)) return
    const high = top - (o.rag ?? 0) * chance(i, 6, seed) + e * (chance(i, 8, seed) - 0.5) * 0.7
    const warp = (chance(i, 3, seed) - 0.5) * 0.04 + e * (chance(i, 4, seed) - 0.5) * 0.12
    put(
      Math.max(Math.abs(e) - w / 2 + 0.015, Math.abs(v - warp) - half, o.z0 - z, z - high),
      o.stuff ?? stuff.plank,
      z,
      u,
      id * 0.85,
    )
  }
}
export const wallOf = (o: Boards, z0 = o.z0) => {
  const dx = o.b[0] - o.a[0],
    dy = o.b[1] - o.a[1]
  return {
    x: (o.a[0] + o.b[0]) / 2,
    y: (o.a[1] + o.b[1]) / 2,
    w: Math.hypot(dx, dy),
    d: 0.16,
    z0,
    z1: Math.min(o.z1, o.z2 ?? o.z1),
    turn: Math.atan2(dy, dx),
    stuff: 'wood' as const,
  }
}

// 板の階段。(x, y) が下り口の中央で、turn の向きへ登る。床の式も一緒に返す。
export type Steps = {
  x: number
  y: number
  turn: number
  run: number
  z0: number
  z1: number
  wide?: number
  seed?: number
  // 抜けた段。歩けるが、見た目に欠ける。
  gone?: readonly number[]
  rail?: boolean
  // 段の高さの目安。
  pace?: number
}
export function steps(o: Steps): Bit {
  const c = Math.cos(o.turn),
    s = Math.sin(o.turn),
    wide = o.wide ?? 1,
    half = wide / 2,
    seed = o.seed ?? 1,
    tall = o.z1 - o.z0
  const n = Math.max(2, Math.round(tall / (o.pace ?? 0.24)))
  const rails: Pole[] = []
  if (o.rail) {
    const at = (p: number, h: number): P => [
      o.x + c * p + s * (half - 0.05),
      o.y + s * p - c * (half - 0.05),
      o.z0 + (p / o.run) * tall + h,
    ]
    rails.push({ a: at(0.1, 0.9), b: at(o.run, 0.98), r: 0.05, bow: 0.04 })
    for (const t of [0.06, 0.5, 0.96])
      rails.push({ a: at(o.run * t, -0.1), b: at(o.run * t, 1.02), r: 0.055 })
  }
  const railing = rails.length ? poles(rails, seed) : undefined
  return {
    form: (x, y, z) => {
      const p = (x - o.x) * c + (y - o.y) * s,
        q = (y - o.y) * c - (x - o.x) * s,
        r = z - o.z0
      railing?.(x, y, z)
      const line = (p / o.run) * tall
      const rough = Math.max(-p, p - o.run, Math.abs(q) - half, r - line - 0.3, line - 0.5 - r)
      if (rough > 0.4) {
        put(rough - 0.1, stuff.plank)
        return
      }
      const i = Math.floor((p / o.run) * n),
        up = ((i + 1) / n) * tall
      if (!o.gone?.includes(i)) {
        const e = p - ((i + 0.5) / n) * o.run,
          lie = q * (chance(i, 2, seed) - 0.5) * 0.09
        put(
          Math.max(
            Math.abs(q) - half - 0.06 * (chance(i, 1, seed) - 0.3),
            Math.abs(e) - o.run / n / 2 - 0.03,
            Math.abs(r - up + 0.035 - lie) - 0.04,
            -p - 0.05,
          ),
          stuff.plank,
          q,
          p,
          0.25 + 0.6 * chance(i, 4, seed),
        )
      }
      put(
        Math.max(
          Math.abs(Math.abs(q) - half + 0.07) - 0.045,
          Math.abs(r - line - 0.02) - 0.15,
          -p,
          p - o.run,
        ) * 0.85,
        stuff.timber,
        p,
        r,
        1,
      )
    },
    floors: [
      {
        x: o.x + (c * o.run) / 2,
        y: o.y + (s * o.run) / 2,
        w: o.run,
        d: wide,
        z: (o.z0 + o.z1) / 2 + 0.05,
        rise: tall,
        turn: o.turn,
        stuff: 'wood',
      },
    ],
  }
}

// 片流れの屋根。y0 の側が高く、x の向きに端が出る。
export type Pent = {
  x0: number
  x1: number
  // 高い側と低い側の位置と高さ。
  y0: number
  z0: number
  y1: number
  z1: number
  cover: 'reed' | 'plank' | 'shingle' | 'hide' | 'slate'
  seed: number
  // 大きな屋根へ差し込む時に、重なる側を落とす。正の所を捨てる。
  clip?: (x: number, y: number, z: number) => number
  // 破れの中心と半径（x と、上端からの距離）。
  holes?: readonly (readonly [number, number, number])[]
}
export function pent(o: Pent): Shape {
  const dy = o.y1 - o.y0,
    dz = o.z1 - o.z0,
    l = Math.hypot(dy, dz),
    uy = dy / l,
    uz = dz / l,
    way = Math.sign(dy) || 1
  const salt = o.seed * 5
  return (x, y, z) => {
    const p = y - o.y0,
      q = z - o.z0
    const e = p * uy + q * uz,
      h = (q * uy - p * uz) * way
    const ends = Math.max(o.x0 - x, x - o.x1),
      far = Math.max(ends, -e, e - l, Math.abs(h) - 0.2)
    if (far > 0.5) {
      put(far - 0.1, stuff.plank)
      return
    }
    let open = 1e9
    for (const [hx, he, r] of o.holes ?? [])
      open = Math.min(
        open,
        Math.hypot(x - hx, e - he) - r + (cloud(x * 2.2, e * 2.2, salt) - 0.5) * 0.7,
      )
    if (o.clip) open = Math.min(open, -o.clip(x, y, z))
    if (o.cover === 'reed') {
      const f = fract(e / 0.5),
        rough = (chance(Math.floor(x / 0.12), Math.floor(e / 0.5), salt) - 0.5) * 0.12
      const swell = 0.12 + 0.06 * f + (cloud(x * 0.9, e * 0.9, salt) - 0.5) * 0.12
      put(
        Math.max(h - swell, -h - 0.04, ends + rough * 0.7, -e, e - l + rough, -open),
        stuff.thatch,
        e,
        x,
        clamp(0.25 + 0.5 * f + rough * 3),
      )
    } else if (o.cover === 'shingle') {
      const row = Math.floor(e / 0.32),
        f = fract(e / 0.32),
        k = x / 0.28 + row * 0.5,
        id = chance(Math.floor(k), row, salt)
      put(
        Math.max(
          h - 0.03 - 0.04 * f * (f < 0.8 + 0.2 * id ? 1 : 0) - (id > 0.85 ? 0.03 : 0),
          -h - 0.04,
          ends,
          -e,
          e - l,
          -open,
        ),
        stuff.plank,
        x,
        e,
        f > 0.8 + 0.18 * id ? -1 : clamp(0.2 + 0.6 * id),
      )
    } else if (o.cover === 'slate') {
      const row = Math.floor(e / 0.34),
        f = fract(e / 0.34),
        k = x / 0.38 + row * 0.5,
        w = fract(k),
        id = chance(Math.floor(k), row, salt),
        tip = 0.84 - 0.4 * Math.abs(w * 2 - 1) ** 2.8
      put(
        Math.max(h - (f > tip ? 0 : 0.02 + 0.03 * f) - 0.03, -h - 0.1, ends, -e, e - l, -open),
        stuff.slate,
        w,
        f / tip,
        f > tip
          ? -1
          : clamp(0.5 + (id - 0.5) * 0.5 + (cloud(x * 0.4, e * 0.4, salt + 3) - 0.5) * 1.2),
      )
    } else if (o.cover === 'hide') {
      const sag = 0.1 * Math.sin((e / l) * Math.PI) * (0.6 + 0.4 * Math.sin(x * 2.4))
      put(
        Math.max(Math.abs(h + sag) - 0.035, ends, -e, e - l + 0.12 * Math.sin(x * 5 + salt), -open),
        stuff.skin,
        x,
        e,
      )
    } else {
      const i = Math.floor(x / 0.27),
        c = (fract(x / 0.27) - 0.5) * 0.27,
        id = chance(i, 2, salt)
      put(
        Math.max(
          Math.abs(c) - 0.122,
          Math.abs(h - (i & 1 ? 0.05 : 0) - c * (id - 0.5) * 0.16) - 0.03,
          ends,
          -e - 0.1 * id,
          e - l - 0.16 * (chance(i, 3, salt) - 0.4),
          -open,
        ),
        stuff.plank,
        e,
        x,
        id * 0.85,
      )
    }
    // 垂木と、葺いた物を押さえる横木。破れた所には残る。
    put(
      Math.max(
        Math.abs(fract((x - o.x0) / 0.8 + 0.2) - 0.5) * 0.8 - 0.05,
        Math.abs(h + 0.1) - 0.06,
        ends + 0.12,
        -e,
        e - l + 0.12,
      ),
      stuff.timber,
      e,
      x,
      Math.floor(x / 0.8) * 0.3,
    )
  }
}
// 網。平らな面を二点間に垂らし、下ほど寄せる。
export type Net = { a: P; b: P; drop: number; sag?: number; seed?: number; mesh?: number }
export function net(o: Net): Shape {
  const dx = o.b[0] - o.a[0],
    dy = o.b[1] - o.a[1],
    l = Math.hypot(dx, dy),
    ux = dx / l,
    uy = dy / l,
    mesh = o.mesh ?? 0.24,
    seed = o.seed ?? 1
  return (x, y, z) => {
    const p = x - o.a[0],
      q = y - o.a[1],
      u = p * ux + q * uy,
      t = clamp(u / l),
      top = mix(o.a[2], o.b[2], t) - (o.sag ?? 0.2) * 4 * t * (1 - t),
      w = top - z
    const v = q * ux - p * uy - 0.12 * Math.sin(u * 3.1 + seed) * clamp(w / 0.6)
    const low = o.drop * (0.8 + 0.4 * (cloud(u * 1.2, seed, 2) - 0.5))
    const rough = Math.max(-u, u - l, -w - 0.05, w - low, Math.abs(v) - 0.05)
    if (rough > 0.3) {
      put(rough, stuff.rope)
      return
    }
    const m = (u + w + 0.1 * Math.sin(w * 5 + seed)) / mesh,
      n = (u - w + 0.1 * Math.sin(u * 4)) / mesh
    const line = Math.min(Math.abs(fract(m) - 0.5), Math.abs(fract(n) - 0.5)) * mesh - 0.036
    dye(
      Math.max(rough, Math.min(line, w - 0.07, low - 0.1 - w > 0 ? 9 : -1), Math.abs(v) - 0.028) *
        0.8,
      tone.hay,
      0.26 + 0.12 * clamp(1 - w),
      0.2,
    )
  }
}
// 詰め物のある箱。角材や石の塊に使う。
export const beam =
  (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    kind: number = stuff.timber,
    s = 0.5,
  ): Shape =>
  (x, y, z) => {
    const long = Math.max(x1 - x0, y1 - y0, z1 - z0),
      e = x1 - x0 === long ? x : y1 - y0 === long ? y : z
    put(
      box(
        x - (x0 + x1) / 2,
        y - (y0 + y1) / 2,
        z - (z0 + z1) / 2,
        (x1 - x0) / 2,
        (y1 - y0) / 2,
        (z1 - z0) / 2,
      ),
      kind,
      e,
      x + y + z - e,
      s,
    )
  }
