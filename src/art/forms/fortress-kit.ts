import type { Form, Growth } from '../bake.ts'
import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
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
import { box, egg, put, rod, slab, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 城塞と心臓の部品を組む道具。壁や階段を1回書くと、形と当たり判定の両方ができる。
export type P = readonly [number, number, number]
type Shape3 = (x: number, y: number, z: number) => number
export type Shape = (x: number, y: number, z: number) => void
export type Rect = { x0: number; x1: number; y0: number; y1: number }
export type Stuff = NonNullable<Solid['stuff']>
export const TAU = Math.PI * 2
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

// 崩れた所までの距離。lay を通した物だけが欠ける。
let lost = 1e9
export const lay = (d: number, kind: number, u = 0, v = 0, s = 0) =>
  put(d > -lost ? d : -lost, kind, u, v, s)

const cut = { id: 0, bone: false, joint: false, x: 0, z: 0 }
function course(
  along: number,
  z: number,
  tall: number,
  wide: number,
  seed: number,
  bone: (z: number) => number,
) {
  const row = Math.floor(z / tall),
    k = along / wide + fract(row * 0.5 + chance(row, seed, 3) * 0.3),
    c = Math.floor(k)
  const a = fract(k) * wide,
    b = (z / tall - row) * tall,
    edge = Math.min(a, wide - a, b, tall - b)
  cut.id = chance(c, row, seed * 7)
  cut.x = a / wide - 0.5
  cut.z = b / tall - 0.5
  const share = bone(row * tall)
  cut.bone =
    share > 0 &&
    (share >= 1 || cloud(c * 0.2 + seed, row * 0.21, seed) + (cut.id - 0.5) * 0.12 < share)
  cut.joint = edge < 0.026
  return cut.joint ? 0.034 : cut.id > 0.86 ? -0.012 : 0
}
export type Bond = {
  seed: number
  // 高さごとの、骨の石の割合。残りは青灰の石になる。
  bone?: (z: number) => number
  tall?: number
  wide?: number
  // 上から垂れた雨の跡の強さと、始まる高さ。
  rain?: number
  top?: number
}
const half = () => 0.5
// 石と、削った骨を混ぜて積んだ面。
export function ashlar(d: number, along: number, z: number, b: Bond) {
  if (d > 0.3) {
    lay(d, stuff.stone)
    return
  }
  const bump = course(along, z, b.tall ?? 0.42, b.wide ?? 0.84, b.seed, b.bone ?? half)
  let wet = 0
  if (b.rain && b.top !== undefined)
    wet =
      b.rain * step(0.52, 0.72, grain(along * 2.1, z * 0.16, b.seed)) * clamp(1 - (b.top - z) / 3.4)
  if (cut.joint) lay(d + bump, stuff.tint, tone.stone, 0.24, 0)
  else if (cut.bone) {
    // 一部は骨を輪切りにした石で、中の目が粗い。
    const ring = cut.id > 0.9 ? Math.hypot(cut.x * 2.2, cut.z * 2.4) : 2,
      marrow = ring < 0.72
    lay(
      d + bump + (marrow ? 0.02 : 0),
      stuff.tint,
      cut.id > 0.3 ? tone.pallor : tone.bone,
      (cut.id > 0.3 ? 0.76 : 0.64) +
        (cut.id - 0.5) * 0.14 +
        (cloud(along * 1.1, z * 1.1, b.seed) - 0.5) * 0.24 -
        wet * 0.3 -
        (marrow ? 0.2 : ring < 0.84 ? 0.08 : 0),
      0,
    )
  } else lay(d + bump, stuff.stone, along, z, wet > 0.5 ? cut.id * 0.3 + 0.15 : cut.id)
}
// 削った骨の一枚物。笠石や楣に使う。
export const carved = (d: number, along: number, s = 0.5, long = 1.3) =>
  lay(
    d + (fract(along / long) < 0.03 ? 0.03 : 0),
    stuff.tint,
    tone.bone,
    fract(along / long) < 0.03
      ? 0.25
      : 0.58 +
          (chance(Math.floor(along / long), 3, Math.floor(s * 99)) - 0.5) * 0.16 +
          (s - 0.5) * 0.2,
    0,
  )

export type Hole = {
  u: number
  z: number
  w: number
  h: number
  top?: 'flat' | 'arch'
  fit?: 'slit' | 'dim' | 'lit' | 'lead' | 'bars' | 'board'
  // 戸や窓を後から付ける穴。
  gap?: Gap['kind']
  with?: string
  // 外が v の負の側になる戸。
  flip?: boolean
  frame?: boolean
  // 内側からの深さ。負なら外側から測る。通り抜けない窪みにする。
  deep?: number
}
export type Wall = Partial<Bond> & {
  a: readonly [number, number]
  b: readonly [number, number]
  z0?: number
  z1: number
  t?: number
  holes?: readonly Hole[]
  // 裾の広がり。始まる高さと、1 m下がるごとの幅。
  batter?: readonly [number, number]
  // 上端の高さ。崩れた壁に使う。
  crown?: (u: number) => number
  // この式が負の所だけを残す。
  clip?: Shape3
  skin?: 'ashlar' | 'plaster' | 'plank'
  stuff?: Stuff
  ghost?: boolean
}
const gapInto = (h: Hole) => !h.deep && (h.gap !== undefined || h.fit === undefined)

// 上の階の戸口は、壁の厚みの分だけ床が要る。
const sill = (h: Hole) => h.z > 0.4 && h.h > 1.8 && h.w > 0.9
export type Flight = {
  // 下り口の中央と、登る向き（0が +x、1が +y、2が -x、3が -y）。
  x: number
  y: number
  turn: 0 | 1 | 2 | 3
  run: number
  wide?: number
  z0: number
  z1: number
  wood?: boolean
  seed?: number
  // 段の下を埋める深さ。省くと床まで。
  base?: number
}
export const quarter = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const
type Piece = { lo: P; hi: P; shape: Shape }

// 矩形から穴を除いた残りを、矩形に分ける。
function carve(r: Rect, holes: readonly Rect[]): Rect[] {
  let list = [r]
  for (const h of holes)
    list = list.flatMap((q) => {
      const x0 = Math.max(q.x0, h.x0),
        x1 = Math.min(q.x1, h.x1),
        y0 = Math.max(q.y0, h.y0),
        y1 = Math.min(q.y1, h.y1)
      if (x0 >= x1 || y0 >= y1) return [q]
      return [
        { ...q, x1: x0 },
        { ...q, x0: x1 },
        { x0, x1, y0: q.y0, y1: y0 },
        { x0, x1, y0: y1, y1: q.y1 },
      ].filter((s) => s.x1 - s.x0 > 0.04 && s.y1 - s.y0 > 0.04)
    })
  return list
}

export class Mason {
  pieces: Piece[] = []
  solids: Solid[] = []
  floors: Floor[] = []
  rooms: Room[] = []
  gaps: Gap[] = []
  nooks: Nook[] = []
  glows: Glow[] = []
  climbs: Climb[] = []
  flights: Flight[] = []
  ruin: (readonly [number, number, number, number])[] = []
  seed: number
  // これより下は刻まない。橋のように下が見える物だけ深くする。
  deep = -0.62
  constructor(seed: number) {
    this.seed = seed
  }
  add(lo: P, hi: P, shape: Shape) {
    this.pieces.push({ lo, hi, shape })
    return this
  }
  solid(s: Solid) {
    if (
      !this.ruin.some(
        ([a, b, c, r]) => Math.hypot(s.x - a, s.y - b, Math.max(s.z0 - c, c - s.z1, 0)) < r,
      )
    )
      this.solids.push(s)
    return this
  }
  // 中心と全幅で書く当たり判定。
  block(
    x: number,
    y: number,
    w: number,
    d: number,
    z0: number,
    z1: number,
    o: Partial<Solid> = {},
  ) {
    return this.solid({ x, y, w, d, z0, z1, ...o })
  }
  floor(f: Floor) {
    this.floors.push(f)
    return this
  }

  wall(w: Wall) {
    const { a, b, z1 } = w,
      z0 = w.z0 ?? -0.6,
      t = w.t ?? 0.5
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      c = (b[0] - a[0]) / long,
      s = (b[1] - a[1]) / long,
      mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2
    const flare = w.batter ? w.batter[0] * w.batter[1] + 0.6 * w.batter[1] : 0,
      ex = (Math.abs(c) * long) / 2 + Math.abs(s) * (t / 2 + flare) + 0.12,
      ey = (Math.abs(s) * long) / 2 + Math.abs(c) * (t / 2 + flare) + 0.12,
      face = this.face(w, long)
    this.add([mx - ex, my - ey, z0], [mx + ex, my + ey, z1 + 0.1], (x, y, z) => {
      const dx = x - mx,
        dy = y - my
      face(x, y, z, dx * c + dy * s, dy * c - dx * s)
    })
    if (!w.ghost) this.wallSolids(w, { c, s, mx, my, long, t, z0 })
    return this
  }
  // 円い壁。r は外の半径。穴の u は角度（ラジアン）で書く。
  drum(cx: number, cy: number, r: number, o: Omit<Wall, 'a' | 'b'>) {
    const t = o.t ?? 0.5,
      z0 = o.z0 ?? -0.6,
      mid = r - t / 2,
      turns = TAU * r,
      holes = o.holes ?? []
    const face = this.face(
        {
          ...o,
          a: [0, 0],
          b: [0, 0],
          wide: turns / Math.round(turns / (o.wide ?? 0.84)),
          holes: holes.map((h) => ({ ...h, u: h.u * r })),
        },
        1e4,
        turns,
      ),
      flare = o.batter ? (o.batter[0] + 0.6) * o.batter[1] : 0,
      e = r + flare + 0.12
    this.add([cx - e, cy - e, z0], [cx + e, cy + e, o.z1 + 0.1], (x, y, z) => {
      const p = x - cx,
        q = y - cy,
        l = Math.hypot(p, q)
      if (l < r - t - 0.6 || l > e + 0.6) return
      face(x, y, z, Math.atan2(q, p) * r, l - mid)
    })
    if (o.ghost) return this
    const open = holes.filter(gapInto),
      edges = Array.from({ length: 17 }, (_, i) => (i * TAU) / 16)
    const turnOf = (a: number) => ((a % TAU) + TAU) % TAU
    for (const h of open) edges.push(turnOf(h.u - h.w / 2 / mid), turnOf(h.u + h.w / 2 / mid))
    edges.sort((p, q) => p - q)
    for (let i = 0; i < edges.length - 1; i++) {
      const a = edges[i]!,
        b = edges[i + 1]!,
        m = (a + b) / 2,
        w = 2 * r * Math.sin((b - a) / 2)
      if (w < 0.05) continue
      const mine = open
        .filter((h) => Math.abs(Math.sin((m - h.u) / 2)) < Math.sin(h.w / 4 / mid))
        .toSorted((g, h) => g.z - h.z)
      let z = z0
      const add = (z1: number) => {
        if (z1 - z > 0.05)
          this.solid({
            x: cx + Math.cos(m) * mid,
            y: cy + Math.sin(m) * mid,
            w: t,
            d: w,
            z0: z,
            z1,
            turn: m,
            stuff: o.stuff ?? 'stone',
          })
      }
      for (const h of mine) {
        add(h.z)
        z = h.z + h.h
      }
      add(o.z1)
    }
    for (const h of open)
      if (sill(h))
        this.floor({
          x: cx + Math.cos(h.u) * mid,
          y: cy + Math.sin(h.u) * mid,
          w: t + 0.3,
          d: h.w,
          z: h.z,
          turn: h.u,
          stuff: 'stone',
        })
    for (const h of open)
      if (h.gap)
        this.gaps.push({
          kind: h.gap,
          x: cx + Math.cos(h.u) * mid,
          y: cy + Math.sin(h.u) * mid,
          z: h.z,
          w: h.w,
          h: h.h,
          turn: h.u,
          ...(h.with ? { fit: h.with } : {}),
        })
    return this
  }
  // 円い塔の胸壁。gaps の角度は通り口として空ける。
  crown(
    cx: number,
    cy: number,
    r: number,
    z: number,
    count: number,
    open: readonly (readonly [number, number])[] = [],
    o: { seed?: number; gone?: number } = {},
  ) {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count,
        b = ((i + 1) * TAU) / count,
        m = (a + b) / 2
      if (open.some(([u, w]) => Math.abs(Math.sin((m - u) / 2)) < Math.sin(w / 2 / r / 2))) continue
      // 外を v の正の側にするため、角度の大きい方から小さい方へ引く。
      this.merlons(
        [cx + Math.cos(b) * r, cy + Math.sin(b) * r],
        [cx + Math.cos(a) * r, cy + Math.sin(a) * r],
        z,
        {
          pitch: 9,
          corbel: true,
          seed: (o.seed ?? this.seed) + i * 3,
          gone: o.gone ?? 0.08,
        },
      )
    }
    return this
  }
  // 壁の面。u は壁に沿う位置、v は厚みの向きで、正が外。turns は円い壁の周の長さ。
  private face(w: Wall, long: number, turns = 0) {
    const { z1 } = w,
      z0 = w.z0 ?? -0.6,
      t = w.t ?? 0.5,
      holes = w.holes ?? [],
      seed = w.seed ?? this.seed,
      mid = (z0 + z1) / 2,
      hh = (z1 - z0) / 2
    const bond: Bond = { seed, top: z1, ...w }
    return (x: number, y: number, z: number, u: number, v: number) => {
      const wide = w.batter && v > 0 ? Math.max(0, w.batter[0] - z) * w.batter[1] : 0
      let o = box(u, v, z - mid, long / 2, t / 2 + wide, hh)
      if (o > 0.6) return
      if (w.clip) o = Math.max(o, w.clip(x, y, z))
      if (w.crown) o = Math.max(o, (z - w.crown(u)) * 0.7)
      let hole = 1e9
      const face = Math.abs(v) - t / 2
      for (const q of holes) {
        const du = turns ? u - q.u - Math.round((u - q.u) / turns) * turns : u - q.u,
          dz = z - q.z
        if (Math.abs(du) > q.w / 2 + 0.6 || dz < -0.6 || dz > q.h + 0.6) continue
        const slit = q.fit === 'slit',
          wide2 = slit ? 0.07 + Math.max(0, t / 2 - v) * 0.45 : q.w / 2,
          spring = q.h - q.w / 2
        const e =
          q.top === 'arch' && dz > spring
            ? Math.hypot(du, dz - spring) - q.w / 2
            : Math.max(
                Math.abs(du) - wide2,
                q.top === 'arch' ? -dz : Math.abs(dz - q.h / 2) - q.h / 2,
              )
        const cross = slit ? Math.max(Math.abs(du) - 0.26, Math.abs(dz - q.h * 0.62) - 0.07) : 9
        hole = Math.min(
          hole,
          Math.max(
            Math.min(e, cross),
            q.deep ? (q.deep > 0 ? v + t / 2 - q.deep : t / 2 + q.deep - v) : -1,
          ),
        )
        if (e < 0.42 && q.frame !== false && !(q.deep && v * q.deep > 0)) {
          if (slit) {
            const f = Math.max(Math.abs(du) - 0.36, Math.abs(dz - q.h / 2) - q.h / 2 - 0.16)
            carvedFrame(
              Math.max(f, v - t / 2 - 0.05, t / 2 - 0.2 - v, -Math.min(e, cross)),
              dz,
              q.u,
            )
          } else if (q.top === 'arch') {
            const n =
              dz > spring ? Math.atan2(dz - spring, du) * 3.2 : Math.round(du) * 3 + dz / 0.42
            const r = 0.24 + (Math.floor(n) & 1) * 0.07
            lay(
              Math.max(-e, e - r, face - 0.07, dz < 0 ? -dz : -1),
              stuff.dressed,
              du,
              dz,
              fract(n) < 0.12 ? -1 : chance(Math.floor(n), 4, seed),
            )
          } else {
            // 楣は一本の骨。端が膨らむ。
            const lift = dz - q.h - 0.13,
              sag = Math.abs(du) - q.w / 2 - 0.2
            const beam =
              Math.hypot(Math.max(sag, 0) * 1.1, lift) - 0.14 - 0.05 * step(-0.2, 0.05, sag)
            if (v > -t / 2 - 0.2) lay(Math.max(beam, sag - 0.16, face - 0.08), stuff.bone, du, 1)
            lay(
              Math.max(Math.abs(e) - 0.13, face - 0.05, dz - q.h, -dz),
              stuff.dressed,
              du,
              dz,
              fract(dz / 0.52 + 0.1) < 0.07
                ? -1
                : 0.3 + 0.4 * chance(Math.floor(dz / 0.52 + 0.1), 2, seed),
            )
          }
        }
        if (q.fit && !slit && !q.gap) fitting(q, e, du, dz, v)
      }
      const end = !turns && Math.abs(u) - long / 2 > Math.abs(v) - t / 2 - wide,
        along = end ? v + long : v < 0 ? u + 41 : u
      if (w.skin === 'plaster') {
        const bare = cloud(along * 0.8, z * 0.8, seed) > 0.62
        lay(
          Math.max(o + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.04 + (bare ? 0.05 : 0), -hole),
          bare ? stuff.stone : stuff.plaster,
          along,
          z,
          bare ? 0.4 : seed,
        )
        const span = fract(u / 1.3 + 0.5) - 0.5
        const frame = Math.min(
          Math.abs(span) * 1.3 - 0.08,
          Math.abs(z - z0 - 0.1) - 0.1,
          Math.abs(z - z0 - 1.1) - 0.06,
          Math.abs(z - z1 + 0.08) - 0.09,
        )
        lay(
          Math.max(o - 0.03, frame, -hole),
          stuff.timber,
          frame === span ? z : u,
          frame === span ? u : z,
          0.6,
        )
      } else if (w.skin === 'plank') {
        const n = Math.floor(u / 0.24)
        lay(
          Math.max(
            o + (fract(u / 0.24) < 0.12 ? 0.04 : 0) + (chance(n, 1, seed) - 0.5) * 0.03,
            -hole,
          ),
          stuff.plank,
          z,
          u,
          chance(n, 2, seed),
        )
      } else ashlar(Math.max(o, -hole), along, z, bond)
    }
  }
  private wallSolids(
    w: Wall,
    { c, s, mx, my, long, t, z0 }: Record<'c' | 's' | 'mx' | 'my' | 'long' | 't' | 'z0', number>,
  ) {
    const open = (w.holes ?? []).filter(gapInto),
      turn = Math.atan2(s, c),
      cuts = [-long / 2, long / 2]
    for (const h of open) cuts.push(h.u - h.w / 2, h.u + h.w / 2)
    if (this.ruin.length || w.crown)
      for (let u = -long / 2 + 0.8; u < long / 2; u += 0.8) cuts.push(u)
    cuts.sort((p, q) => p - q)
    const add = (p: number, q: number, lo: number, hi: number) => {
      if (q - p < 0.04 || hi - lo < 0.05) return
      const u = (p + q) / 2
      // 崩れた壁は高さも刻み、残った下の段だけを当たり判定にする。
      if (this.ruin.length && hi - lo > 1.3) {
        add(p, q, lo, (lo + hi) / 2)
        add(p, q, (lo + hi) / 2, hi)
        return
      }
      this.solid({
        x: mx + c * u,
        y: my + s * u,
        w: q - p,
        d: t,
        z0: lo,
        z1: hi,
        ...(Math.abs(turn) > 0.01 ? { turn } : {}),
        stuff: w.stuff ?? (w.skin === 'plank' || w.skin === 'plaster' ? 'wood' : 'stone'),
      })
    }
    for (let i = 0; i < cuts.length - 1; i++) {
      const p = cuts[i]!,
        q = cuts[i + 1]!,
        m = (p + q) / 2,
        top = w.crown ? Math.min(w.z1, w.crown(m)) : w.z1
      const mine = open.filter((h) => Math.abs(m - h.u) < h.w / 2).toSorted((e, f) => e.z - f.z)
      let z = z0
      for (const h of mine) {
        add(p, q, z, h.z)
        z = h.z + h.h
      }
      add(p, q, z, top)
    }
    for (const h of open)
      if (sill(h))
        this.floor({
          x: mx + c * h.u,
          y: my + s * h.u,
          w: h.w,
          d: t + 0.2,
          z: h.z,
          ...(Math.abs(turn) > 0.01 ? { turn } : {}),
          stuff: 'stone',
        })
    for (const h of open)
      if (h.gap)
        this.gaps.push({
          kind: h.gap,
          x: mx + c * h.u,
          y: my + s * h.u,
          z: h.z,
          w: h.w,
          h: h.h,
          turn: Math.atan2(h.flip ? -c : c, h.flip ? s : -s),
          ...(h.with ? { fit: h.with } : {}),
        })
  }
  // 四方の壁。外の面が r に揃う。穴の u は、横の壁では y、前後の壁では x で書く。
  shell(
    r: Rect,
    o: Omit<Wall, 'a' | 'b' | 'holes'>,
    sides: Partial<Record<'front' | 'back' | 'left' | 'right', readonly Hole[] | false>> = {},
  ) {
    const t = (o.t ?? 0.5) / 2,
      { x0, x1, y0, y1 } = r,
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2
    const seed = o.seed ?? this.seed
    const face = (
      name: 'front' | 'back' | 'left' | 'right',
      a: readonly [number, number],
      b: readonly [number, number],
      at: (u: number) => number,
      n: number,
    ) => {
      const holes = sides[name]
      if (holes === false) return
      this.wall({
        ...o,
        seed: seed + n,
        a,
        b,
        holes: (holes ?? []).map((h) => ({ ...h, u: at(h.u) })),
      })
    }
    face('front', [x0, y1 - t], [x1, y1 - t], (u) => u - cx, 0)
    face('back', [x1, y0 + t], [x0, y0 + t], (u) => cx - u, 1)
    face('left', [x0 + t, y0], [x0 + t, y1], (u) => u - cy, 2)
    face('right', [x1 - t, y1], [x1 - t, y0], (u) => cy - u, 3)
    return this
  }
  deck(
    r: Rect & {
      z: number
      t?: number
      skin?: 'flag' | 'plank' | 'bone'
      holes?: readonly Rect[]
      ghost?: boolean
      weak?: number
      // 円い床。
      round?: number
    },
  ) {
    const { z, x0, x1, y0, y1 } = r,
      t = r.t ?? 0.22,
      cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      skin = r.skin ?? 'flag',
      n0 = Math.floor(z * 3)
    this.add([x0, y0, z - t - 0.2], [x1, y1, z], (x, y, w) => {
      let d = box(x - cx, y - cy, w - z + t / 2, (x1 - x0) / 2, (y1 - y0) / 2, t / 2)
      if (d > 0.6) return
      if (r.round) d = Math.max(d, Math.hypot(x - cx, y - cy) - r.round)
      for (const h of r.holes ?? [])
        d = Math.max(d, Math.min(x - h.x0, h.x1 - x, y - h.y0, h.y1 - y))
      if (skin === 'plank') {
        const n = Math.floor(y / 0.3)
        lay(d + (fract(y / 0.3) < 0.1 ? 0.03 : 0), stuff.plank, x, y, chance(n, n0, 9) * 0.6)
        // 床を受ける根太。
        lay(
          Math.max(Math.abs(fract(x / 1.1) - 0.5) * 1.1 - 0.08, d - 0.16, w - z + t),
          stuff.timber,
          y,
          x,
          0.4,
        )
        return
      }
      const row = Math.floor(y / 0.72),
        k = x / 0.94 + (row & 1) * 0.5 + chance(row, n0, 2) * 0.3,
        e = Math.min(
          fract(k) * 0.94,
          (1 - fract(k)) * 0.94,
          fract(y / 0.72) * 0.72,
          (1 - fract(y / 0.72)) * 0.72,
        ),
        id = chance(Math.floor(k), row, n0 + 5)
      if (e < 0.022) lay(d + 0.03, stuff.tint, tone.stone, 0.26, 0)
      else if (skin === 'bone' ? id < 0.8 : false)
        lay(d + id * 0.012, stuff.tint, tone.bone, 0.46 + id * 0.14, 0)
      else
        lay(
          d + id * 0.012,
          stuff.tint,
          tone.stone,
          0.42 + (id - 0.5) * 0.12 + (cloud(x * 0.6, y * 0.6, n0) - 0.5) * 0.1,
          0,
        )
    })
    const rects = r.ghost ? [] : carve(r, r.holes ?? []).flatMap((q) => this.sound(q, z))
    for (const q of rects)
      this.floor({
        x: (q.x0 + q.x1) / 2,
        y: (q.y0 + q.y1) / 2,
        w: q.x1 - q.x0,
        d: q.y1 - q.y0,
        z,
        stuff: skin === 'plank' ? 'wood' : 'stone',
        ...(r.weak ? { weak: r.weak } : {}),
      })
    return this
  }
  // 崩れた所を除いた床。
  private sound(q: Rect, z: number): Rect[] {
    if (!this.ruin.length) return [q]
    const out: Rect[] = [],
      nx = Math.ceil((q.x1 - q.x0) / 0.5),
      ny = Math.ceil((q.y1 - q.y0) / 0.5),
      w = (q.x1 - q.x0) / nx,
      d = (q.y1 - q.y0) / ny
    for (let j = 0; j < ny; j++) {
      const y = q.y0 + (j + 0.5) * d
      let from = -1
      for (let i = 0; i <= nx; i++) {
        const x = q.x0 + (i + 0.5) * w,
          kept =
            i < nx && !this.ruin.some(([a, b, c, r]) => Math.hypot(x - a, y - b, z - c) < r + 0.1)
        if (kept && from < 0) from = i
        if (!kept && from >= 0) {
          out.push({ x0: q.x0 + from * w, x1: q.x0 + i * w, y0: y - d / 2, y1: y + d / 2 })
          from = -1
        }
      }
    }
    return out
  }
  // まっすぐな階段。石の階段は床まで中身を詰める。
  flight(f: Flight) {
    this.flights.push(f)
    const [a, b] = quarter[f.turn],
      hw = (f.wide ?? 1.2) / 2,
      rise = f.z1 - f.z0,
      steps = Math.max(1, Math.round(rise / 0.2)),
      base = f.base ?? f.z0,
      seed = f.seed ?? 3
    const ex = a * f.run,
      ey = b * f.run,
      px = Math.abs(b) * hw,
      py = Math.abs(a) * hw
    this.add(
      [Math.min(f.x, f.x + ex) - px, Math.min(f.y, f.y + ey) - py, base - 0.1],
      [Math.max(f.x, f.x + ex) + px, Math.max(f.y, f.y + ey) + py, f.z1],
      (x, y, z) => {
        const p = (x - f.x) * a + (y - f.y) * b,
          q = (y - f.y) * a - (x - f.x) * b,
          r = z - f.z0
        if (p < -0.6 || p > f.run + 0.6 || Math.abs(q) > hw + 0.6 || r > rise + 0.6) return
        const n = clamp(Math.floor((p / f.run) * steps), 0, steps - 1),
          up = ((n + 1) / steps) * rise
        const side = Math.max(Math.abs(q) - hw, -p, p - f.run),
          id = chance(n, 4, seed)
        const slabs = Math.max(side, r - up, up - 0.11 - r)
        if (f.wood) {
          lay(slabs, stuff.plank, q, p, 0.2 + 0.5 * id)
          lay(
            Math.max(
              Math.abs(Math.abs(q) - hw + 0.03) - 0.05,
              Math.abs(r - (p / f.run) * rise - 0.02) - 0.17,
              -p,
              p - f.run,
            ) * 0.8,
            stuff.timber,
            p,
            r,
            1,
          )
          return
        }
        // 踏み面は骨の板。人が通る真ん中がすり減る。
        const worn = 0.025 * clamp(1 - (q / hw) ** 2)
        lay(
          Math.max(slabs - 0.012, r - up + worn),
          stuff.tint,
          tone.bone,
          0.5 + 0.16 * id - worn * 4,
          0,
        )
        ashlar(Math.max(side + 0.03, r - up + 0.1, base - z), Math.abs(q) > hw - 0.12 ? p : q, z, {
          seed: seed + 7,
          bone: () => 0.35,
          tall: 0.36,
          wide: 0.7,
        })
      },
    )
    const turn = (f.turn * Math.PI) / 2
    this.floor({
      x: f.x + ex / 2,
      y: f.y + ey / 2,
      w: f.run,
      d: 2 * hw,
      z: f.z0 + rise / 2,
      rise,
      ...(turn ? { turn } : {}),
      stuff: f.wood ? 'wood' : 'stone',
    })
    // 段の下へは入れない。段の途中へ横から上がることもできない。
    const parts = Math.max(1, Math.round(rise / 0.4))
    for (let i = 1; i < parts; i++) {
      const h = (i / parts) * rise
      if (f.wood && h > 1.9) break
      const p = ((i + 0.5) / parts) * f.run
      this.solid({
        x: f.x + a * p,
        y: f.y + b * p,
        w: Math.abs(a) ? f.run / parts : 2 * hw,
        d: Math.abs(a) ? 2 * hw : f.run / parts,
        z0: f.wood ? f.z0 + h - 0.3 : base,
        z1: f.z0 + h,
        look: false,
        stuff: f.wood ? 'wood' : 'stone',
      })
    }
    return this
  }
  // 胸壁。歯のように丸く減った骨を並べる。v の正の側が外。
  merlons(
    a: readonly [number, number],
    b: readonly [number, number],
    z: number,
    o: {
      pitch?: number
      seed?: number
      tall?: number
      gone?: number
      corbel?: boolean
      ghost?: boolean
    } = {},
  ) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      c = (b[0] - a[0]) / long,
      s = (b[1] - a[1]) / long,
      mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2,
      seed = o.seed ?? this.seed,
      count = Math.max(1, Math.round(long / (o.pitch ?? 1.33))),
      pitch = long / count,
      tall = o.tall ?? 1.3
    const ex = (Math.abs(c) * long) / 2 + Math.abs(s) * 0.55,
      ey = (Math.abs(s) * long) / 2 + Math.abs(c) * 0.55
    this.add([mx - ex, my - ey, z - 0.75], [mx + ex, my + ey, z + tall + 0.15], (x, y, w) => {
      const dx = x - mx,
        dy = y - my,
        u = dx * c + dy * s,
        v = dy * c - dx * s,
        h = w - z,
        k = (u + long / 2) / pitch
      const body = box(u, v, h - 0.2, long / 2, 0.2, 0.32)
      if (body > 1.4) return
      ashlar(body, Math.abs(v) > 0.18 ? u : v, w, {
        seed: seed + 3,
        bone: () => 0.25,
        tall: 0.3,
        wide: 0.66,
      })
      const n = clamp(Math.floor(k), 0, count - 1),
        e = (k - n - 0.5) * pitch,
        id = chance(n, 6, seed),
        kept = id > (o.gone ?? 0.08)
      if (Math.abs(u) < long / 2) {
        const worn = id < 0.32 ? (id < 0.2 ? 0.28 : 0.12) : 0,
          lean = (chance(n, 7, seed) - 0.5) * 0.16
        const p = e - lean * (h - 0.4),
          q = v + (chance(n, 8, seed) - 0.5) * 0.06
        if (kept) {
          // 根元は太く、上が丸い。内側に浅いくぼみがある。
          const up = h - 0.45,
            wide = 0.43 - 0.06 * clamp(up)
          let d = slab(p, q, up - (tall - 0.45) / 2, wide, 0.2, (tall - 0.45) / 2, 0.15)
          d = Math.max(
            d,
            Math.hypot(p * 0.9, up - (tall - 0.45 - 0.42 - worn)) -
              0.42 -
              (up < tall - 0.87 - worn ? 9 : 0),
          )
          const groove = Math.abs(p) < 0.045 && q > 0.1
          lay(
            d + (groove ? 0.03 : 0) + (cloud(x * 3, y * 3, w * 3) - 0.5) * 0.04,
            stuff.tint,
            tone.bone,
            (groove ? 0.42 : 0.7) +
              (id - 0.5) * 0.16 -
              0.3 * clamp(0.5 - up) +
              (cloud(x * 1.6, y * 1.6, w * 1.6) - 0.5) * 0.2,
            0,
          )
        }
      }
      carved(Math.max(box(u, v, h - 0.5, long / 2, 0.25, 0.055)), u, 0.55, pitch)
      if (o.corbel) {
        // 張り出しを受ける、拳のような持ち送り。
        const m = (fract(k * 2) - 0.5) * (pitch / 2)
        const knob = egg(m, v - 0.08, h + 0.34, 0.15, 0.3, 0.26)
        lay(Math.max(knob, Math.abs(u) - long / 2), stuff.bone, h, 1)
      }
    })
    if (!o.ghost)
      this.solid({
        x: mx,
        y: my,
        w: long,
        d: 0.42,
        z0: z - 0.1,
        z1: z + tall - 0.25,
        look: false,
        ...(Math.abs(s) > 0.01 ? { turn: Math.atan2(s, c) } : {}),
        stuff: 'stone',
      })
    return this
  }
  // 転落を防ぐ低い柵。骨の柱に鉄の棒を渡す。
  rail(a: readonly [number, number], b: readonly [number, number], z: number, bare = false) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      c = (b[0] - a[0]) / long,
      s = (b[1] - a[1]) / long,
      mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2,
      n = Math.max(1, Math.round(long / 1.05))
    if (!bare)
      this.add(
        [Math.min(a[0], b[0]) - 0.1, Math.min(a[1], b[1]) - 0.1, z - 0.1],
        [Math.max(a[0], b[0]) + 0.1, Math.max(a[1], b[1]) + 0.1, z + 1.1],
        (x, y, w) => {
          const dx = x - mx,
            dy = y - my,
            u = dx * c + dy * s,
            v = dy * c - dx * s,
            h = w - z
          const k = ((u + long / 2) / long) * n,
            near = clamp(Math.round(k), 0, n),
            e = ((k - near) * long) / n
          lay(
            Math.max(
              Math.hypot(e, v) - 0.055 - 0.035 * step(0.12, 0.02, Math.abs(h - 0.92)),
              h - 1.02,
              -h - 0.1,
            ),
            stuff.bone,
            h,
            1,
          )
          for (const q of [0.45, 0.84])
            lay(
              Math.max(Math.hypot(v, h - q) - 0.028, Math.abs(u) - long / 2),
              stuff.iron,
              0,
              0,
              0.6,
            )
        },
      )
    return this.solid({
      x: mx,
      y: my,
      w: long,
      d: 0.12,
      z0: z - 0.1,
      z1: z + 1,
      look: false,
      open: true,
      ...(Math.abs(s) > 0.01 ? { turn: Math.atan2(s, c) } : {}),
      stuff: 'metal',
    })
  }
  // 曲げた骨。ribs や梁に使う。
  bone(
    path: readonly P[],
    r: number,
    end = r,
    o: { seed?: number; knob?: number; stuff?: number; flat?: number } = {},
  ) {
    const n = path.length - 1,
      seed = o.seed ?? this.seed,
      big = Math.max(r, end, o.knob ?? 0) + 0.12
    const at = (q: 0 | 1 | 2, f: (...v: number[]) => number, k: number) =>
      f(...path.map((p) => p[q])) + k * big
    const long = [0]
    for (let i = 0; i < n; i++)
      long.push(
        long[i]! + Math.hypot(...([0, 1, 2] as const).map((q) => path[i + 1]![q] - path[i]![q])),
      )
    // 長い骨は区間ごとに分け、遠い区間を計算しない。
    return this.add(
      [at(0, Math.min, -1), at(1, Math.min, -1), at(2, Math.min, -1)],
      [at(0, Math.max, 1), at(1, Math.max, 1), at(2, Math.max, 1)],
      (x, y, z) => {
        let d = 1e9,
          run = 0
        for (let i = 0; i < n; i++) {
          const a = path[i]!,
            b = path[i + 1]!
          const ux = b[0] - a[0],
            uy = b[1] - a[1],
            uz = b[2] - a[2],
            px = x - a[0],
            py = y - a[1],
            pz = z - a[2],
            h = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)),
            e = Math.hypot(px - ux * h, py - uy * h, pz - uz * h) - mix(r, end, (i + h) / n)
          if (e < d) {
            d = e
            run = mix(long[i]!, long[i + 1]!, h)
          }
        }
        if (o.knob)
          for (const p of [path[0]!, path[n]!])
            d = Math.min(d, egg(x - p[0], y - p[1], z - p[2], o.knob, o.knob, o.knob * 0.85))
        if (d > 0.5) return
        d += (cloud(run * 1.5 + seed, (x + y) * 1.7, z * 0.8) - 0.5) * Math.min(0.12, r * 0.36)
        const crack = r > 0.16 ? Math.abs(cloud(run * 0.8 + seed, (x - y) * 0.9, seed) - 0.5) : 1
        lay(d * 0.9, o.stuff ?? stuff.bone, run, crack < 0.018 ? crack : 1, 0.5)
      },
    )
  }
  // 円い床。mid は内側の半径、spans は残す角度の範囲。
  ring(
    cx: number,
    cy: number,
    r0: number,
    r1: number,
    z: number,
    spans: readonly (readonly [number, number])[],
    o: { t?: number; ghost?: boolean } = {},
  ) {
    const t = o.t ?? 0.22,
      inSpan = (a: number) => {
        let e = -9
        for (const [p, q] of spans) {
          const m = (p + q) / 2,
            d = a - m - Math.round((a - m) / TAU) * TAU
          e = Math.max(e, (q - p) / 2 - Math.abs(d))
        }
        return e
      }
    this.add([cx - r1, cy - r1, z - t], [cx + r1, cy + r1, z], (x, y, w) => {
      const p = x - cx,
        q = y - cy,
        l = Math.hypot(p, q)
      const flat = Math.max(Math.abs(w - z + t / 2) - t / 2, l - r1)
      if (flat > 0.6) return
      const a = Math.atan2(q, p)
      const keep = Math.min(l - r0, -inSpan(a) * Math.max(l, 0.4))
      const d = Math.max(flat, keep)
      // 中央から外へ広がる石の並び。
      const row = Math.floor(l / 0.8),
        n = Math.max(1, Math.round((TAU * (row + 0.5) * 0.8) / 1)),
        k = (a / TAU + 0.5) * n + row * 0.37,
        e = Math.min(
          fract(l / 0.8) * 0.8,
          (1 - fract(l / 0.8)) * 0.8,
          (Math.min(fract(k), 1 - fract(k)) * TAU * l) / n,
        ),
        id = chance(Math.floor(k) % n, row, Math.floor(z * 3))
      if (e < 0.024 && l > 0.8) lay(d + 0.03, stuff.tint, tone.stone, 0.26, 0)
      else lay(d + id * 0.012, stuff.tint, tone.stone, 0.42 + (id - 0.5) * 0.12, 0)
    })
    if (o.ghost) return this
    for (const turn of [0, 1, 2, 3])
      this.floor({
        x: cx,
        y: cy,
        w: r0 * 1.9,
        d: r0 * 0.8,
        z,
        turn: (turn * Math.PI) / 4,
        stuff: 'stone',
      })
    for (const [p, q] of spans) {
      const n = Math.max(1, Math.round((q - p) / 0.35))
      for (let i = 0; i < n; i++) {
        const a = p + ((i + 0.5) * (q - p)) / n,
          m = (r0 + r1) / 2
        this.floor({
          x: cx + Math.cos(a) * m,
          y: cy + Math.sin(a) * m,
          w: r1 - r0 + 0.1,
          d: (r1 * (q - p)) / n,
          z,
          turn: a,
          stuff: 'stone',
        })
      }
    }
    return this
  }
  // 壁に沿って回る階段。背骨のような段を円い壁から突き出す。角度は a から b へ登る。
  spiral(
    cx: number,
    cy: number,
    r0: number,
    r1: number,
    z0: number,
    z1: number,
    a: number,
    b: number,
    o: { solid?: boolean; seed?: number } = {},
  ) {
    const steps = Math.round((z1 - z0) / 0.2),
      way = Math.sign(b - a),
      span = Math.abs(b - a),
      rise = z1 - z0,
      mid = (a + b) / 2
    this.add([cx - r1, cy - r1, z0 - 0.1], [cx + r1, cy + r1, z1], (x, y, z) => {
      const p = x - cx,
        q = y - cy,
        l = Math.hypot(p, q)
      if (l < r0 - 0.6 || l > r1 + 0.6) return
      const e = Math.atan2(q, p) - mid,
        k = ((e - Math.round(e / TAU) * TAU) * way) / span + 0.5
      if (k < -0.3 || k > 1.3) return
      const n = clamp(Math.floor(k * steps), 0, steps - 1),
        up = z0 + ((n + 1) / steps) * rise,
        side = Math.max(r0 - l, l - r1, -k * span * l, (k - 1) * span * l),
        f = (fract(k * steps) - 0.5) * ((span / steps) * l),
        id = chance(n, 5, o.seed ?? 4)
      lay(
        Math.max(side, z - up, up - 0.12 - z),
        stuff.tint,
        tone.bone,
        0.54 + 0.14 * id - (f < -0.09 ? 0.16 : 0),
        0,
      )
      // 段を支える骨。下ほど細い。
      const depth = up - 0.1 - z
      if (o.solid)
        ashlar(Math.max(side + 0.05, -depth, z0 - z), l < r0 + 0.2 ? Math.atan2(q, p) * r0 : l, z, {
          seed: 8,
          bone: () => 0.4,
          tall: 0.36,
          wide: 0.7,
        })
      else
        lay(
          Math.max(
            Math.hypot(f, depth - 0.05) - 0.1 - 0.13 * clamp((l - r0) / (r1 - r0)),
            side + 0.02,
            -depth,
          ),
          stuff.bone,
          l,
          1,
        )
    })
    const parts = Math.max(Math.ceil(rise / 0.42), Math.round(span / 0.3))
    for (let i = 0; i < parts; i++) {
      const k = (i + 0.5) / parts,
        t = a + (b - a) * k,
        m = (r0 + r1) / 2,
        at = { x: cx + Math.cos(t) * m, y: cy + Math.sin(t) * m },
        w = (r1 * span) / parts,
        low = z0 + (i / parts) * rise
      this.floor({
        ...at,
        w,
        d: r1 - r0,
        z: z0 + k * rise,
        rise: rise / parts,
        turn: t + (way * Math.PI) / 2,
        stuff: 'stone',
      })
      if (i && (o.solid || low - z0 < 1.9))
        this.solid({
          ...at,
          w: (m * span) / parts,
          d: r1 - r0 - 0.1,
          z0: o.solid ? z0 : low - 0.35,
          z1: low - 0.05,
          turn: t + (way * Math.PI) / 2,
          look: false,
          stuff: 'stone',
        })
    }
    return this
  }
  // 角材。w と h は半分の厚み。
  beam(a: P, b: P, w: number, h = w, kind: number = stuff.timber, s = 0.5) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2,
      u: P = [(b[0] - a[0]) / l / 2, (b[1] - a[1]) / l / 2, (b[2] - a[2]) / l / 2],
      flat = Math.hypot(u[0], u[1]),
      e: P = flat < 0.05 ? [1, 0, 0] : [-u[1] / flat, u[0] / flat, 0],
      n: P = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]],
      m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
      q = Math.max(w, h)
    return this.add(
      [Math.min(a[0], b[0]) - q, Math.min(a[1], b[1]) - q, Math.min(a[2], b[2]) - q],
      [Math.max(a[0], b[0]) + q, Math.max(a[1], b[1]) + q, Math.max(a[2], b[2]) + q],
      (x, y, z) => {
        const p = x - m[0],
          r = y - m[1],
          t = z - m[2]
        const g = p * u[0] + r * u[1] + t * u[2],
          v = p * e[0] + r * e[1],
          k = p * n[0] + r * n[1] + t * n[2]
        lay(box(g, v, k, l, w, h) - 0.008, kind, g, v + k, s)
      },
    )
  }
  // 瓦の切妻屋根。棟の向きは axis。z は壁の上端。
  roof(
    o: Rect & {
      z: number
      pitch: number
      axis?: 'x' | 'y'
      sag?: number
      seed?: number
      gable?: Partial<Bond> | false
      over?: number
    },
  ) {
    const along = o.axis !== 'y',
      cx = (o.x0 + o.x1) / 2,
      cy = (o.y0 + o.y1) / 2,
      hl = (along ? o.x1 - o.x0 : o.y1 - o.y0) / 2,
      hd = (along ? o.y1 - o.y0 : o.x1 - o.x0) / 2,
      over = o.over ?? 0.32,
      sa = Math.sin(o.pitch),
      ca = Math.cos(o.pitch),
      top = o.z + hd * Math.tan(o.pitch),
      seed = o.seed ?? this.seed
    const ex = along ? hl + 0.4 : hd + over + 0.1,
      ey = along ? hd + over + 0.1 : hl + 0.4
    return this.add([cx - ex, cy - ey, o.z - 0.5], [cx + ex, cy + ey, top + 0.3], (x, y, z) => {
      const u = along ? x - cx : y - cy,
        v = along ? y - cy : x - cx
      const zr = top - (o.sag ?? 0.15) * (1 - clamp(Math.abs(u) / hl) ** 2)
      const a = Math.abs(v),
        height = a * sa + (z - zr) * ca,
        slope = a * ca - (z - zr) * sa,
        ends = Math.abs(u) - hl - 0.25
      if (height > 0.7) return
      tiles(u, slope, height, Math.max(ends, a - hd - over), seed, v < 0 ? 1 : 0)
      if (o.gable !== false && height < 0.2)
        ashlar(
          Math.max(Math.abs(Math.abs(u) - hl + 0.2) - 0.2, height + 0.12, o.z - 0.05 - z),
          v,
          z,
          {
            seed: seed + 4,
            ...o.gable,
          },
        )
      const n = fract(u / 0.8) - 0.5
      lay(
        Math.max(
          Math.abs(n) * 0.8 - 0.07,
          Math.abs(height + 0.25) - 0.09,
          Math.abs(u) - hl + 0.3,
          a - hd - over + 0.08,
        ),
        stuff.timber,
        slope,
        u,
        0.4,
      )
      // 棟には背骨を一列に載せる。
      const f = (fract(u / 0.46) - 0.5) * 0.46
      lay(
        Math.max(
          Math.min(
            egg(f, v, z - zr - 0.06, 0.2, 0.2, 0.17),
            rod(f, v, z - zr, [0, 0, 0.1], [0.08, 0, 0.36], 0.07, 0.03),
          ),
          ends,
        ),
        stuff.bone,
        u,
        1,
      )
    })
  }
  // 円錐の屋根。
  spire(cx: number, cy: number, z: number, r: number, tall: number, seed = this.seed) {
    const l = Math.hypot(r, tall),
      sa = tall / l,
      ca = r / l
    return this.add(
      [cx - r - 0.1, cy - r - 0.1, z - 0.2],
      [cx + r + 0.1, cy + r + 0.1, z + tall + 0.9],
      (x, y, w) => {
        const p = x - cx,
          q = y - cy,
          e = Math.hypot(p, q),
          height = e * sa + (w - z - tall) * ca,
          slope = e * ca - (w - z - tall) * sa
        if (height > 0.7) return
        const row = Math.floor(slope / 0.34),
          n = Math.max(5, Math.round((TAU * (row + 0.7) * 0.34 * ca) / 0.36))
        tiles((Math.atan2(q, p) / TAU + 0.5) * n * 0.38, slope, height, e - r, seed, 0)
        lay(
          rod(p, q, w - z - tall, [0, 0, -0.2], [0.04, 0, 0.75], 0.09, 0.03),
          stuff.iron,
          0,
          0,
          0.7,
        )
        lay(egg(p, q, w - z - tall - 0.12, 0.17, 0.17, 0.14), stuff.bone, 0, 1)
      },
    )
  }
  room(name: string, r: Rect, z: number, tall: number, nooks = true) {
    this.rooms.push({
      name,
      x: (r.x0 + r.x1) / 2,
      y: (r.y0 + r.y1) / 2,
      w: r.x1 - r.x0,
      d: r.y1 - r.y0,
      z,
      tall,
    })
    if (nooks) this.furnish.push([name, r, z])
    return this
  }
  private furnish: [string, Rect, number][] = []
  // 壁際に置き場を並べる。戸口、階段、柱、床のない所を避ける。
  private settle() {
    const inside = (
      f: { x: number; y: number; w: number; d: number; turn?: number },
      x: number,
      y: number,
      pad: number,
    ) => {
      const c = Math.cos(f.turn ?? 0),
        s = Math.sin(f.turn ?? 0),
        dx = x - f.x,
        dy = y - f.y
      return Math.abs(dx * c + dy * s) < f.w / 2 + pad && Math.abs(dy * c - dx * s) < f.d / 2 + pad
    }
    for (const [name, r, z] of this.furnish) {
      const w = r.x1 - r.x0,
        d = r.y1 - r.y0
      const free = (x: number, y: number, pad: number) =>
        !this.gaps.some(
          (g) =>
            g.kind !== 'window' && Math.abs(g.z - z) < 0.6 && Math.hypot(g.x - x, g.y - y) < 1.35,
        ) &&
        !this.solids.some((s) => s.z0 < z + 1 && s.z1 > z + 0.2 && inside(s, x, y, pad)) &&
        !this.floors.some(
          (f) => f.rise && Math.abs(f.z - z) < Math.abs(f.rise) / 2 + 0.3 && inside(f, x, y, 0.75),
        ) &&
        (
          [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ] as const
        ).every(([a, b]) =>
          this.floors.some(
            (f) => !f.rise && Math.abs(f.z - z) < 0.2 && inside(f, x + a * 0.3, y + b * 0.3, 0),
          ),
        )
      const line = (n: number, at: (k: number) => [number, number], turn: number) => {
        const count = Math.max(1, Math.floor(n / 1.3))
        for (let k = 0; k < count; k++) {
          const [x, y] = at((k + 0.5) / count)
          if (free(x, y, 0.3)) this.nooks.push({ x, y, z, turn, room: name })
        }
      }
      line(w, (k) => [r.x0 + w * k, r.y0 + 0.45], Math.PI / 2)
      line(w, (k) => [r.x0 + w * k, r.y1 - 0.45], -Math.PI / 2)
      line(d - 1.4, (k) => [r.x0 + 0.45, r.y0 + 0.7 + (d - 1.4) * k], 0)
      line(d - 1.4, (k) => [r.x1 - 0.45, r.y0 + 0.7 + (d - 1.4) * k], Math.PI)
      const x = (r.x0 + r.x1) / 2,
        y = (r.y0 + r.y1) / 2
      if (w > 2.6 && d > 2.6 && free(x, y, 0.8))
        this.nooks.push({ x, y, z, turn: 0, room: name, use: 'middle' })
    }
  }
  private form(): { form: Form; lo: P; hi: P } {
    const { pieces, ruin, seed } = this,
      pad = 0.64
    const low = ([0, 1, 2] as const).map((q) => Math.min(...pieces.map((p) => p.lo[q]))),
      high = ([0, 1, 2] as const).map((q) => Math.max(...pieces.map((p) => p.hi[q])))
    low[2] = Math.max(low[2]!, this.deep)
    // 1 m の升ごとに、近くの物だけを調べる。
    const ox = Math.floor(low[0]! - 1),
      oy = Math.floor(low[1]! - 1),
      oz = Math.floor(low[2] - 1),
      nx = Math.ceil(high[0]! + 1) - ox,
      ny = Math.ceil(high[1]! + 1) - oy,
      nz = Math.ceil(high[2]! + 1) - oz
    const cells: Shape[][] = Array.from({ length: nx * ny * nz }, () => [])
    for (const p of pieces)
      for (
        let k = Math.max(0, Math.floor(p.lo[2] - pad) - oz);
        k <= Math.min(nz - 1, Math.floor(p.hi[2] + pad) - oz);
        k++
      )
        for (
          let j = Math.max(0, Math.floor(p.lo[1] - pad) - oy);
          j <= Math.min(ny - 1, Math.floor(p.hi[1] + pad) - oy);
          j++
        )
          for (
            let i = Math.max(0, Math.floor(p.lo[0] - pad) - ox);
            i <= Math.min(nx - 1, Math.floor(p.hi[0] + pad) - ox);
            i++
          )
            cells[i + (j + k * ny) * nx]!.push(p.shape)
    return {
      lo: [low[0]!, low[1]!, low[2]],
      hi: [high[0]!, high[1]!, high[2]!],
      form: wrap((x, y, z) => {
        const i = Math.floor(x) - ox,
          j = Math.floor(y) - oy,
          k = Math.floor(z) - oz
        if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return
        const list = cells[i + (j + k * ny) * nx]!
        if (!list.length) return
        lost = 1e9
        for (const [a, b, c, r] of ruin) {
          const d = Math.hypot(x - a, y - b, z - c) - r
          if (d < 1.2)
            lost = Math.min(lost, d - (cloud(x * 1.6 + seed, y * 1.6, z * 1.6) - 0.5) * 1.5)
        }
        for (const f of list) f(x, y, z)
      }),
    }
  }
  part(growth: Growth = {}, rest: Partial<Part> = {}): Part {
    this.settle()
    const { form, lo, hi } = this.form()
    // 部屋の中には苔を生やさない。
    const shelter = (x: number, y: number, z: number) =>
      this.rooms.some(
        (r) =>
          Math.abs(x - r.x) < r.w / 2 + 0.12 &&
          Math.abs(y - r.y) < r.d / 2 + 0.12 &&
          z > r.z - 0.1 &&
          z < r.z + r.tall,
      )
    const list = <T>(v: T[]) => (v.length ? v : undefined)
    const own = {
      solids: list(this.solids),
      floors: list(this.floors),
      rooms: list(this.rooms),
      gaps: list(this.gaps),
      nooks: list(this.nooks),
      glows: list(this.glows),
      climbs: list(this.climbs),
    }
    return {
      lo,
      hi,
      form,
      slack: 0.12,
      ...(Object.fromEntries(Object.entries(own).filter(([, v]) => v)) as Partial<Part>),
      ...rest,
      growth: { moss: 0.3, seed: this.seed, ...(this.rooms.length ? { shelter } : {}), ...growth },
    }
  }
}
const carvedFrame = (d: number, along: number, s: number) =>
  lay(d, stuff.dressed, along, s, fract(along / 0.5) < 0.07 ? -1 : 0.6)
function fitting(q: Hole, e: number, du: number, dz: number, v: number) {
  switch (q.fit) {
    case 'dim':
      return lay(Math.max(e, Math.abs(v) - 0.04), stuff.glass, du, dz, q.u)
    case 'lit':
      return lay(Math.max(e, Math.abs(v) - 0.04), stuff.pane, du, dz, q.u)
    case 'lead':
      return lay(Math.max(e, Math.abs(v) - 0.04), stuff.lead, du, dz)
    case 'bars':
      lay(
        Math.max(e, Math.hypot((fract(du / 0.2 + 0.5) - 0.5) * 0.2, v) - 0.03),
        stuff.iron,
        0,
        0,
        0.5,
      )
      return lay(
        Math.max(e, Math.hypot((fract(dz / 0.5) - 0.5) * 0.5, v) - 0.03),
        stuff.iron,
        0,
        0,
        0.5,
      )
    case 'board': {
      const r = du * 0.2 + dz
      return lay(
        Math.max(e - 0.08, Math.abs(fract(r / 0.32) - 0.5) * 0.32 - 0.13, Math.abs(v) - 0.05),
        stuff.plank,
        du,
        r,
        chance(Math.floor(r / 0.32), 3, 8),
      )
    }
  }
}
// 丸い下端の瓦。破れはまとまった穴にする。
export function tiles(
  along: number,
  slope: number,
  height: number,
  edge: number,
  seed: number,
  flip: number,
) {
  const lap = 0.34,
    row = Math.floor(slope / lap),
    f = fract(slope / lap),
    k = along / 0.38 + row * 0.5,
    c = Math.floor(k),
    e = fract(k),
    id = chance(c, row * 2 + flip, seed * 3)
  const hole = cloud(along * 0.5, slope * 0.5 + flip * 9, seed) + (id - 0.5) * 0.06,
    gone = hole > 0.68,
    tip = 0.84 - 0.4 * Math.abs(e * 2 - 1) ** 2.8
  const up = gone ? -0.1 : f > tip ? 0 : 0.02 + 0.03 * f
  lay(
    Math.max(height - up - 0.04, -(height + 0.14), edge),
    gone ? stuff.plank : stuff.slate,
    gone ? along : e,
    gone ? slope : f / tip,
    gone
      ? chance(row, 4, seed)
      : f > tip
        ? -1
        : clamp(0.5 + (id - 0.5) * 0.5 + (cloud(along * 0.4, slope * 0.4, seed + 3) - 0.5) * 1.2),
  )
}
