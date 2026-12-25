import type { Growth } from './bake.ts'
import { wrap, type Climb, type Floor, type Gap, type Glow, type Nook } from './part.ts'
import type { Part, Room, Solid } from './part.ts'
import { home, house, type House } from './house.ts'
import { put, stuff } from './shapes.ts'

// 形と当たり判定の組。増築や足場を別々に作り、位置を決めて1つの部品へまとめる。
export type Shape = (x: number, y: number, z: number) => void
export type Bit = {
  form: Shape
  solids?: readonly Solid[]
  floors?: readonly Floor[]
  climbs?: readonly Climb[]
  glows?: readonly Glow[]
  rooms?: readonly Room[]
  gaps?: readonly Gap[]
  ways?: readonly Gap[]
  nooks?: readonly Nook[]
  shelter?: ((x: number, y: number, z: number) => boolean) | undefined
}
export const join =
  (...forms: readonly Shape[]): Shape =>
  (x, y, z) => {
    for (const f of forms) f(x, y, z)
  }
// 囲みの箱から離れた所では、箱までの距離だけで抜ける。
export const within =
  (lo: Part['lo'], hi: Part['hi'], form: Shape): Shape =>
  (x, y, z) => {
    const a = Math.max(lo[0] - x, x - hi[0], 0),
      b = Math.max(lo[1] - y, y - hi[1], 0),
      c = Math.max(lo[2] - z, z - hi[2], 0),
      d = a * a + b * b + c * c
    if (d > 0.36) put(Math.sqrt(d), stuff.dark)
    else form(x, y, z)
  }
// 部屋より上の屋根裏は、中にいる時も切り取られて見えない。中を埋めて、読み込む量を減らす。
// 屋根が破れた所の周りだけは空けて、奥の骨組みを見せる。
function pack(h: House): Shape {
  const form = house(h)
  const over = (h.jetty ?? 0) * (h.floors - 1),
    lift = h.lift ?? 0,
    top = h.floors * h.tall,
    sa = Math.sin(h.pitch),
    ca = Math.cos(h.pitch),
    crest = top + (h.deep + over / 2) * Math.tan(h.pitch) - (h.sag ?? 0)
  const open = h.roof === 'none' || h.attic !== undefined
  return (x, y, z) => {
    form(x, y, z)
    const r = z - lift
    // 床下は見下ろすカメラから見えないので、板の裏を平らにする。
    if (lift && r < 0.3)
      put(
        Math.max(
          Math.abs(r + 0.1) - 0.05,
          Math.abs(x) - h.long + 0.12,
          Math.abs(y) - h.deep + 0.12,
        ),
        stuff.dark,
      )
    if (open) return
    let e = Math.min(
      r - top - 0.12,
      h.long - 0.16 - Math.abs(x + (h.lean ?? 0) * r),
      -0.18 - Math.abs(y - over / 2) * sa - (r - crest) * ca,
    )
    for (const [a, b, c, q] of h.ruin ?? [])
      e = Math.min(e, Math.hypot(x - a, y - b, r - c) - q - 0.6)
    if (e > 0) put(-e, stuff.dark)
  }
}
export const dwelling = (h: House): Bit => {
  const { lo, hi, solids, floors, climbs, glows, rooms, gaps, ways, nooks, growth } = home(h)
  return {
    form: within(lo, hi, pack(h)),
    solids: solids!,
    floors: floors!,
    climbs: climbs!,
    glows: glows!,
    rooms: rooms!,
    gaps: gaps!,
    ways: ways!,
    nooks: nooks!,
    shelter: growth?.shelter,
  }
}
// turn の向きへ回してから動かす。部屋を持つ物は90度ずつだけ回せる。
// tilt は、回す前の +x へ1 m 進むごとに上がる高さ。床が斜めになった家に使う。
export function move(b: Bit, x: number, y: number, z = 0, turn = 0, tilt = 0): Bit {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    swap = Math.abs(s) > 0.7
  const at = (p: { x: number; y: number }) => ({
    x: x + p.x * c - p.y * s,
    y: y + p.x * s + p.y * c,
  })
  const up = (p: { x: number }) => z + p.x * tilt
  const local =
    <T>(f: (x: number, y: number, z: number) => T) =>
    (wx: number, wy: number, wz: number) => {
      const p = (wx - x) * c + (wy - y) * s
      return f(p, (wy - y) * c - (wx - x) * s, wz - z - p * tilt)
    }
  const span = (q: { x: number; z0: number; z1: number }) => ({
    z0: q.z0 + up(q),
    z1: q.z1 + up(q),
  })
  const lay = <T extends { x: number; y: number; z: number; turn: number }>(q: T): T => ({
    ...q,
    ...at(q),
    z: q.z + up(q),
    turn: q.turn + turn,
  })
  const block = (q: Solid): Solid => ({ ...q, ...at(q), ...span(q), turn: (q.turn ?? 0) + turn })
  const floor = (q: Floor): Floor => {
    const own = q.turn ?? 0,
      slope = (q.rise ?? 0) + tilt * q.w * Math.cos(own)
    return {
      ...q,
      ...at(q),
      z: q.z + up(q),
      turn: own + turn,
      ...(slope ? { rise: slope } : {}),
    }
  }
  const climb = (q: Climb): Climb => ({ ...q, ...at(q), ...span(q), turn: q.turn + turn })
  const glow = (q: Glow): Glow => ({ ...q, ...at(q), z: q.z + up(q) })
  const room = (q: Room): Room => ({
    ...q,
    ...at(q),
    z: q.z + up(q),
    w: swap ? q.d : q.w,
    d: swap ? q.w : q.d,
  })
  return {
    form: local(b.form),
    solids: (b.solids ?? []).map(block),
    floors: (b.floors ?? []).map(floor),
    climbs: (b.climbs ?? []).map(climb),
    glows: (b.glows ?? []).map(glow),
    rooms: (b.rooms ?? []).map(room),
    gaps: (b.gaps ?? []).map((q) => lay(q)),
    ways: (b.ways ?? []).map((q) => lay(q)),
    nooks: (b.nooks ?? []).map((q) => lay(q)),
    shelter: b.shelter && local(b.shelter),
  }
}
export function build(
  lo: Part['lo'],
  hi: Part['hi'],
  bits: readonly Bit[],
  growth: Growth = {},
  slack?: number,
): Part {
  const all = <T>(list: (b: Bit) => readonly T[] | undefined) => bits.flatMap((b) => list(b) ?? [])
  const inner = bits.flatMap((b) => (b.shelter ? [b.shelter] : []))
  // 戸口、階段、置いた物に重なる置き場は使わない。
  const gaps = all((b) => b.gaps),
    ways = all((b) => b.ways),
    solids = all((b) => b.solids)
  const clear = (n: Nook) =>
    n.use === 'hearth' ||
    (![...gaps, ...ways].some(
      (g) =>
        g.kind !== 'window' && Math.abs(g.z - n.z) < 0.5 && Math.hypot(g.x - n.x, g.y - n.y) < 1.3,
    ) &&
      !solids.some((q) => {
        const c = Math.cos(q.turn ?? 0),
          s = Math.sin(q.turn ?? 0),
          p = n.x - q.x,
          r = n.y - q.y
        return (
          q.z1 > n.z + 0.2 &&
          q.z0 < n.z + 1 &&
          Math.abs(p * c + r * s) < q.w / 2 + 0.25 &&
          Math.abs(r * c - p * s) < q.d / 2 + 0.25
        )
      }))
  return {
    lo,
    hi,
    form: wrap(join(...bits.map((b) => b.form))),
    ...(slack === undefined ? {} : { slack }),
    solids,
    floors: all((b) => b.floors),
    climbs: all((b) => b.climbs),
    glows: all((b) => b.glows),
    rooms: all((b) => b.rooms),
    gaps,
    ways,
    nooks: all((b) => b.nooks).filter(clear),
    growth: {
      moss: 0.3,
      ...growth,
      ...(inner.length ? { shelter: (x, y, z) => inner.some((f) => f(x, y, z)) } : {}),
    },
  }
}
