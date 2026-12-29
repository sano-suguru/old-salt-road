import type { Growth } from './bake.ts'
import { chance, clamp, cloud, fract } from './grain.ts'
import {
  under,
  wrap,
  type Floor,
  type Gap,
  type Glow,
  type Nook,
  type Part,
  type Room,
  type Solid,
} from './part.ts'
import { box, course, masonry, put, stuff } from './shapes.ts'
import { tone } from './tones.ts'

// 開口。side は 0が正面（+y）、1が左（-x）、2が裏（-y）、3が右（+x）。u は壁の中央からの位置。
// open は戸や窓を後から取り付けて出入りできる穴。ほかは作り付けで動かない。
export type Opening = {
  side: 0 | 1 | 2 | 3
  u: number
  z: number
  w: number
  h: number
  fit: 'open' | 'passage' | 'lit' | 'dim' | 'boarded' | 'door' | 'marked'
  // 取り付ける物の種類。
  with?: string
}
// 部屋割り。at は建物の中央からの位置。door は仕切りに沿った戸口の位置で、省くと塞がる。
export type Plan =
  | string
  | { cut: 'x' | 'y'; at: number; door?: number | undefined; wide?: number; a: Plan; b: Plan }
// 階段。x と y は下り口、turn の向きへ登る。
export type Flight = {
  floor: number
  x: number
  y: number
  turn: 0 | 1 | 2 | 3
  run: number
  wide?: number
  ladder?: boolean
}
type Skin = 'stone' | 'plaster' | 'plank' | 'log' | 'bone'
export type Cover = 'slate' | 'thatch' | 'shingle' | 'turf'
export type House = {
  // 棟は x の向き。long と deep は半分の長さ（m）。
  long: number
  deep: number
  floors: number
  tall: number
  // 階ごとの張り出し、屋根の勾配（ラジアン）、棟のたわみ、傾き。
  jetty?: number
  pitch: number
  sag?: number
  lean?: number
  seed: number
  base?: Skin
  upper?: Skin
  roof?: Cover | 'none'
  chimney?: boolean
  dormer?: number
  openings: readonly Opening[]
  plan?: readonly Plan[]
  flights?: readonly Flight[]
  // 炉。side の壁に付ける。
  hearth?: { side: 1 | 3; u: number }
  // 床の高さ。杭の上の家では床下を空ける。
  lift?: number
  // 崩れた所の中心と半径。
  ruin?: readonly (readonly [number, number, number, number])[]
  // 屋根裏を部屋として使う。
  attic?: string
  // 抜ける床。階と位置と大きさ。
  weak?: readonly { floor: number; x: number; y: number; w: number; d: number }[]
  growth?: Growth
}
const thick = 0.24
export const peak = (h: House) =>
  h.floors * h.tall + (h.deep + ((h.jetty ?? 0) * (h.floors - 1)) / 2) * Math.tan(h.pitch)

// 煙突の口の位置。
const stackOf = (h: House, lift: number) => {
  const u = h.hearth?.u ?? -0.9
  return {
    x: h.hearth ? (h.hearth.side === 1 ? -1 : 1) * (h.long - 0.55) : h.long * 0.55,
    y: -u,
    z: lift + peak(h) - Math.abs(u) * Math.tan(h.pitch) * 0.5 + 1.4,
  }
}

type Rect = { x0: number; y0: number; x1: number; y1: number }
type Screen = { x: number; y: number; hx: number; hy: number; door?: number; wide: number }
// 階ごとの外形。y は手前が正。張り出しは手前へだけ伸びる。
const outline = (h: House, i: number): Rect => ({
  x0: -h.long,
  x1: h.long,
  y0: -h.deep,
  y1: h.deep + (h.jetty ?? 0) * i,
})
function divide(plan: Plan, r: Rect, rooms: (Rect & { name: string })[], walls: Screen[]) {
  if (typeof plan === 'string') {
    rooms.push({ ...r, name: plan })
    return
  }
  const { at, cut, a, b } = plan
  const s: Screen =
    cut === 'x'
      ? { x: at, y: (r.y0 + r.y1) / 2, hx: 0.08, hy: (r.y1 - r.y0) / 2, wide: plan.wide ?? 1 }
      : { x: (r.x0 + r.x1) / 2, y: at, hx: (r.x1 - r.x0) / 2, hy: 0.08, wide: plan.wide ?? 1 }
  if (plan.door !== undefined) s.door = plan.door
  walls.push(s)
  if (cut === 'x') {
    divide(a, { ...r, x1: at - 0.08 }, rooms, walls)
    divide(b, { ...r, x0: at + 0.08 }, rooms, walls)
  } else {
    divide(a, { ...r, y1: at - 0.08 }, rooms, walls)
    divide(b, { ...r, y0: at + 0.08 }, rooms, walls)
  }
}
export const quarter = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const
function layout(h: House) {
  const storeys = Array.from({ length: h.floors }, (_, i) => {
    const o = outline(h, i),
      inner = { x0: o.x0 + thick, x1: o.x1 - thick, y0: o.y0 + thick, y1: o.y1 - thick }
    const rooms: (Rect & { name: string })[] = [],
      walls: Screen[] = []
    divide(h.plan?.[i] ?? '部屋', inner, rooms, walls)
    return { rooms, walls }
  })
  return storeys
}

const covers = { slate: 0.34, thatch: 0.6, shingle: 0.3, turf: 0.5 } as const

// 家の形。1階は石積みか板、上の階は張り出し、屋根は一枚ずつ葺く。
export function house(h: House) {
  const { long, deep, tall, floors, seed, pitch } = h,
    jetty = h.jetty ?? 0,
    lift = h.lift ?? 0,
    lean = h.lean ?? 0,
    base = h.base ?? 'stone',
    upper = h.upper ?? 'plaster',
    cover = h.roof ?? 'slate'
  const top = floors * tall,
    over = jetty * (floors - 1)
  const sa = Math.sin(pitch),
    ca = Math.cos(pitch)
  const storeys = layout(h)
  const eave = deep + over * 0.5 + 0.3
  const ruin = h.ruin
  let lost = 1e9
  const keep = (d: number) => (d > -lost ? d : -lost)

  const skinned = (
    skin: Skin,
    o: number,
    u: number,
    z: number,
    x: number,
    y: number,
    side: number,
    rise: number,
  ) => {
    switch (skin) {
      case 'stone': {
        const d = masonry(u + side * 3.3, z, 0.36, 0.62, seed + side)
        return [d, stuff.stone, course.id] as const
      }
      case 'bone': {
        const d = masonry(u + side * 2.1, z, 0.55, 1.05, seed + side)
        return [d * 0.9, course.id < 0 ? stuff.stone : stuff.bone, course.id < 0 ? -1 : 1] as const
      }
      case 'plank': {
        const n = Math.floor(u / 0.24)
        return [
          (fract(u / 0.24) < 0.12 ? 0.04 : 0) + (chance(n, side, seed * 7) - 0.5) * 0.03,
          stuff.plank,
          chance(n, side, seed * 3),
        ] as const
      }
      case 'log': {
        const f = fract(z / 0.3) - 0.5
        return [0.5 * f * f * 0.6, stuff.timber, Math.floor(z / 0.3) * 0.37] as const
      }
      default: {
        const d = (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.04
        // 漆喰が落ちて、下地の土と小枝が見える。
        if (o < 0.05 && cloud(u * 0.9, rise * 0.9, seed * 3 + side) > 0.63)
          return [d + 0.06, stuff.rubble, fract(rise / 0.13) < 0.35 ? 0.9 : 0.1] as const
        return [d, stuff.plaster, seed + side] as const
      }
    }
  }

  const roofed = (
    along: number,
    slope: number,
    height: number,
    ends: number,
    eaves: number,
    salt: number,
    flip: number,
  ) => {
    // height は葺き面からの高さ、slope は棟からの距離。
    const edge = Math.max(ends, eaves)
    if (cover === 'thatch' || cover === 'turf') {
      // 藁は厚い束を段に重ね、下端を不揃いに垂らす。
      const lap = covers[cover],
        f = fract(slope / lap),
        n = Math.floor(along / 0.16)
      const rough = (chance(n, Math.floor(slope / lap), salt * 3) - 0.5) * 0.08
      const gone = cloud(along * 0.45, slope * 0.45 + flip * 9, salt) > 0.69
      const swell =
        (cover === 'thatch' ? 0.2 + 0.07 * f : 0.22) +
        (cloud(along * 0.8, slope * 0.8, salt) - 0.5) * 0.16
      put(
        keep(Math.max(height - (gone ? -0.1 : swell), -(height + 0.12), edge + rough)),
        gone ? stuff.plank : cover === 'thatch' ? stuff.thatch : stuff.earth,
        slope,
        along,
        gone ? 0.4 : clamp(0.25 + 0.5 * f + rough * 3),
      )
      return
    }
    const wide = cover === 'shingle' ? 0.26 : 0.38
    const lap = covers[cover === 'shingle' ? 'shingle' : 'slate'],
      row = Math.floor(slope / lap),
      f = fract(slope / lap)
    const k = along / wide + row * 0.5,
      c = Math.floor(k),
      e = fract(k)
    const id = chance(c, row * 2 + flip, salt * 3),
      hole = cloud(along * 0.5, slope * 0.5 + flip * 9, salt) + (id - 0.5) * 0.06
    const gone = hole > 0.665,
      tip = cover === 'shingle' ? 0.8 + 0.18 * id : 0.84 - 0.4 * Math.abs(e * 2 - 1) ** 2.8
    const up = gone ? -0.12 : f > tip ? 0 : 0.02 + 0.03 * f + (hole > 0.63 ? (id - 0.3) * 0.08 : 0)
    const wood = gone || cover === 'shingle'
    put(
      keep(Math.max(height - up - 0.04, -(height + 0.14), edge)),
      wood ? stuff.plank : stuff.slate,
      wood ? along : e,
      wood ? slope : f / tip,
      gone
        ? chance(row, 4, salt)
        : f > tip
          ? -1
          : clamp(0.5 + (id - 0.5) * 0.5 + (cloud(along * 0.4, slope * 0.4, salt + 3) - 0.5) * 1.2),
    )
  }

  return (wx: number, wy: number, wz: number) => {
    const z = wz - lift
    const x = wx + lean * z + 0.05 * Math.sin(z * 0.8 + seed),
      y = -wy + 0.04 * Math.sin(z * 0.9 + seed * 2)
    lost = 1e9
    if (ruin) {
      const rough = (cloud(x * 1.7 + seed, y * 1.7, z * 1.7) - 0.5) * 1.5
      for (const [a, b, c, r] of ruin)
        lost = Math.min(lost, Math.hypot(x - a, y + b, z - c) - r - rough)
    }
    const dip = (h.sag ?? 0) * (1 - clamp(Math.abs(x) / long) ** 2)
    // たわんだ屋根から、いちばん上の階の壁を突き出させない。
    const crest = top + (eave - 0.3) * Math.tan(pitch) - dip,
      above = cover === 'none' ? -9 : Math.abs(y + over * 0.5) * sa + (z - crest) * ca + 0.16
    for (let i = 0; i < floors; i++) {
      const out = jetty * i,
        z0 = i * tall
      const cx = x,
        cy = y + out * 0.5,
        cz = z - z0 - tall * 0.5
      const bx = long,
        by = deep + out * 0.5,
        bz = tall * 0.5
      const o = box(cx, cy, cz, bx, by, bz)
      if (o > 0.6) continue
      const inside = box(cx, cy, cz, bx - thick, by - thick, bz + 0.2)
      const across = Math.abs(cx) - bx > Math.abs(cy) - by
      const side = across ? (cx < 0 ? 1 : 3) : cy < 0 ? 0 : 2,
        u = across ? -cy : cx,
        half = across ? by : bx
      let hole = 1e9
      if (inside > -0.3)
        for (const w of h.openings) {
          if (w.side !== side || w.z < z0 - 0.01 || w.z >= z0 + tall) continue
          const du = u - w.u,
            dz = z - w.z - w.h * 0.5
          const q = Math.max(Math.abs(du) - w.w * 0.5, Math.abs(dz) - w.h * 0.5)
          hole = Math.min(hole, q)
          if (q > 0.3) continue
          const upright = Math.abs(du) > w.w * 0.5 - 0.02
          put(
            keep(
              Math.max(
                Math.abs(q) - 0.075,
                o - 0.09,
                -o - 0.2,
                w.z - z0 < 0.2 ? 0.08 - z + w.z : -1,
              ),
            ),
            stuff.timber,
            upright ? dz : du,
            upright ? du : dz,
            seed,
          )
          if (w.fit === 'lit' || w.fit === 'dim')
            put(
              keep(Math.max(q, Math.abs(o + 0.12) - 0.04)),
              w.fit === 'lit' ? stuff.pane : stuff.glass,
              du,
              dz,
              w.u,
            )
          else if (w.fit === 'boarded') {
            put(Math.max(q, Math.abs(o + 0.16) - 0.04), stuff.dark)
            const r = du * 0.24 + dz,
              n = Math.floor(r / 0.3)
            put(
              keep(
                Math.max(
                  Math.abs(du) - w.w * 0.62,
                  Math.abs(dz) - w.h * 0.5,
                  Math.abs(fract(r / 0.3) - 0.5) * 0.3 - 0.115,
                  Math.abs(o - 0.11) - 0.035,
                ),
              ),
              stuff.plank,
              du,
              r,
              chance(n, seed, 8),
            )
          } else if (w.fit === 'door' || w.fit === 'marked') {
            const n = Math.floor(du / 0.21)
            put(
              keep(Math.max(q, Math.abs(o + 0.1) - 0.05) + (fract(du / 0.21) < 0.13 ? 0.03 : 0)),
              stuff.door,
              dz,
              du,
              chance(n, seed, 5),
            )
            put(
              keep(
                Math.max(
                  q + 0.05,
                  Math.abs(o + 0.04) - 0.025,
                  Math.min(Math.abs(dz - 0.6), Math.abs(dz + 0.6)) - 0.05,
                ),
              ),
              stuff.iron,
            )
            // 疫病の家に塗る赤い印。
            if (w.fit === 'marked')
              put(
                keep(
                  Math.max(
                    Math.abs(o + 0.045) - 0.03,
                    Math.abs(dz - 0.15) - 0.44,
                    Math.abs(Math.abs(du) - Math.abs(dz - 0.15) * 0.8) - 0.055,
                  ),
                ),
                stuff.gore,
              )
          }
        }
      const rise = z - z0
      if (inside > -0.3) {
        const skin = i === 0 ? base : upper
        const [bump, mat, id] = skinned(skin, o, u, z, x, y, side, rise)
        const wall = Math.max(o + bump, -inside, above)
        put(keep(Math.max(wall, -hole)), mat, u, z, id)
        if (skin === 'plaster') {
          // 木組み。柱、横木、筋交い。
          const span = 1.3,
            c = Math.floor((u + half) / span),
            w = fract((u + half) / span) * span
          const post = Math.min(
            Math.min(w, span - w) - 0.085,
            Math.abs(Math.abs(u) - half + 0.09) - 0.1,
          )
          const rail = Math.min(
            Math.abs(rise - 0.12) - 0.13,
            Math.abs(rise - tall + 0.1) - 0.11,
            Math.abs(rise - 1.05) - 0.065,
          )
          const k = c & 1 ? w : span - w
          let brace = 1e9
          if (chance(c, i, seed * 9 + side) > 0.35 && rise > 1.05)
            brace = Math.abs(k * 0.78 - (rise - 1.05) * 0.62) - 0.065
          if (chance(c, i, seed * 5 + side) > 0.55 && rise < 1.05)
            brace = Math.min(brace, Math.abs(k * 0.65 - (rise - 0.2) * 0.76) - 0.06)
          const frame = Math.min(post, rail, brace)
          put(
            keep(Math.max(o - 0.08, frame, -(o + 0.2), -hole, -inside, above)),
            stuff.timber,
            frame === rail ? u : rise,
            frame === rail ? rise : u,
            seed + c * 0.3,
          )
        } else if (skin === 'plank' || skin === 'log') {
          const post = Math.abs(Math.abs(u) - half + 0.05) - 0.12
          put(
            keep(Math.max(o - 0.07, post, -(o + 0.2), -hole, -inside)),
            stuff.timber,
            rise,
            u,
            seed,
          )
        }
        // 張り出しを受ける梁の端。
        if (side === 0 && i > 0 && jetty > 0 && rise < 0.3)
          put(
            keep(
              Math.max(
                Math.abs(fract(u / 0.65) - 0.5) * 0.65 - 0.09,
                Math.abs(rise + 0.02) - 0.1,
                Math.abs(o - 0.05) - 0.12,
                -inside,
              ),
            ),
            stuff.timber,
            o,
            u,
            2,
          )
      }
      // 間仕切り。
      if (inside < 0.1)
        for (const s of storeys[i]!.walls) {
          const flat = s.hx < s.hy,
            p = x - s.x,
            q = -y - s.y
          const d = box(p, q, rise - tall / 2, s.hx, s.hy, tall / 2)
          if (d > 0.25) continue
          const v = flat ? q : p,
            depth = flat ? p : q
          const at = (flat ? -y : x) - (s.door ?? 0)
          const gap =
            s.door === undefined ? 1 : Math.max(Math.abs(at) - s.wide / 2, rise - 2.05, -rise - 0.2)
          const frame = Math.min(
            Math.abs(fract(v / 1.1) - 0.5) * 1.1 - 0.07,
            Math.abs(rise - 0.1) - 0.1,
            Math.abs(rise - 1.2) - 0.06,
          )
          if (upper === 'plaster')
            put(keep(Math.max(d + 0.025, -gap)), stuff.plaster, v, rise, seed + 2)
          else
            put(
              keep(Math.max(d + (fract(v / 0.26) < 0.12 ? 0.05 : 0.01), -gap)),
              stuff.plank,
              rise,
              v,
              chance(Math.floor(v / 0.26), i, 6),
            )
          put(keep(Math.max(d - 0.01, frame, -gap)), stuff.timber, rise, v, seed)
          if (s.door !== undefined)
            put(
              keep(Math.max(Math.abs(gap) - 0.07, Math.abs(depth) - 0.13, 0.05 - rise)),
              stuff.timber,
              rise,
              at,
              3,
            )
        }
    }
    // 床板。階段の上り口は開けておく。
    const decks = h.attic ? floors + 1 : floors
    for (let i = 0; i < decks; i++) {
      const out = jetty * Math.min(i, floors - 1),
        ground = i === 0 && !lift
      let d = box(
        x,
        y + out * 0.5,
        z - i * tall - (i ? -0.06 : 0),
        long - 0.1,
        deep + out * 0.5 - 0.1,
        ground ? 0.08 : 0.1,
      )
      if (d > 0.3) continue
      // 階段の口の縁。暗い床で降り口が見分けられるよう、擦れて明るい板を回す。
      let lip = 1
      if (i && h.flights)
        for (const f of h.flights) {
          if (f.floor !== i - 1) continue
          const [a, b] = quarter[f.turn],
            p = (x - f.x) * a + (-y - f.y) * b,
            q = -(x - f.x) * b + (-y - f.y) * a
          const r = f.ladder ? 0.9 : f.run
          const hole = Math.max(
            Math.abs(p - r / 2 - 0.1) - r / 2,
            Math.abs(q) - (f.wide ?? 0.9) / 2,
          )
          lip = Math.min(lip, hole)
          d = Math.max(d, -hole)
        }
      for (const w of h.weak ?? [])
        if (w.floor === i)
          d = Math.max(d, -Math.max(Math.abs(x - w.x) - w.w / 2, Math.abs(-y - w.y) - w.d / 2))
      if (ground && base === 'stone' && floors > 1)
        put(
          keep(d + (fract(x / 0.6) < 0.06 || fract(y / 0.6) < 0.06 ? 0.03 : 0)),
          stuff.stone,
          x,
          y,
          0.2 + 0.5 * chance(Math.floor(x / 0.6), Math.floor(y / 0.6), 7),
        )
      else if (lip < 0.1)
        put(keep(d), stuff.tint, tone.drift, 0.66 + 0.2 * cloud(x * 3, y * 3, 5), 1)
      else
        put(
          keep(d + (fract(y / 0.28) < 0.14 ? 0.03 : 0)),
          stuff.plank,
          x,
          y,
          chance(Math.floor(y / 0.28), i, 9) * 0.7,
        )
    }
    if (lift && z < 0.1) {
      // 床下の杭と、それをつなぐ横木。
      const p = (fract((x + long) / 1.7 + 0.5) - 0.5) * 1.7,
        q = (fract((y + deep) / 1.8 + 0.5) - 0.5) * 1.8
      const within = Math.max(Math.abs(x) - long, Math.abs(y) - deep) - 0.1
      put(Math.max(Math.hypot(p, q) - 0.13, within, z), stuff.timber, z, p, 1)
      put(
        Math.max(Math.min(Math.abs(p), Math.abs(q)) - 0.07, Math.abs(z + 0.2) - 0.1, within),
        stuff.timber,
        x + y,
        z,
        2,
      )
    }
    for (const f of h.flights ?? []) {
      const [a, b] = quarter[f.turn],
        p = (x - f.x) * a + (-y - f.y) * b,
        q = -(x - f.x) * b + (-y - f.y) * a,
        r = z - f.floor * tall,
        hw = (f.wide ?? 0.9) / 2
      if (f.ladder) {
        if (Math.abs(p - 0.2) < 0.8 && r < tall + 1 && r > -0.1) {
          const lean2 = p - 0.05 - r * 0.12
          put(
            keep(
              Math.max(Math.abs(lean2) - 0.04, Math.abs(Math.abs(q) - 0.26) - 0.04, r - tall - 0.7),
            ),
            stuff.timber,
            r,
            q,
            1,
          )
          put(
            keep(
              Math.max(
                Math.abs(lean2) - 0.03,
                Math.abs(q) - 0.26,
                Math.abs(fract(r / 0.32) - 0.5) * 0.32 - 0.035,
                r - tall - 0.5,
              ),
            ),
            stuff.timber,
            q,
            r,
            2,
          )
        }
        continue
      }
      if (p < -0.3 || p > f.run + 0.3 || Math.abs(q) > hw + 0.2 || r > tall + 0.2) continue
      const steps = Math.round(tall / 0.22),
        n = Math.floor((p / f.run) * steps),
        up = ((n + 1) / steps) * tall
      const tread = Math.max(Math.abs(q) - hw + 0.05, r - up, up - 0.09 - r, -p, p - f.run)
      // 上の三段は、踏み面の縁を明るくして降り口を示す。
      if (n >= steps - 3 && r > up - 0.05)
        put(keep(tread), stuff.tint, tone.drift, 0.42 + 0.12 * (n - steps + 3), 1)
      else put(keep(tread), stuff.plank, q, p, 0.2 + 0.6 * chance(n, 4, seed))
      const string = Math.max(
        Math.abs(Math.abs(q) - hw + 0.03) - 0.04,
        Math.abs(r - (p / f.run) * tall - 0.02) - 0.17,
        -p,
        p - f.run,
      )
      put(keep(string * 0.8), stuff.timber, p, r, 1)
    }
    if (cover !== 'none') {
      // 屋根
      const cy = y + over * 0.5
      const zr = top + (eave - 0.3) * Math.tan(pitch) - dip
      const ay = Math.abs(cy),
        height = ay * sa + (z - zr) * ca,
        slope = ay * ca - (z - zr) * sa
      const ends = Math.abs(x) - (long + 0.34)
      if (height < 1.2 && z > top - 1.4) {
        roofed(x, slope, height, ends, ay - eave, seed, cy < 0 ? 1 : 0)
        // 妻の壁と木組み
        const gable = Math.max(
          Math.abs(x) - long,
          height + 0.12,
          top - 0.02 - z,
          long - 0.22 - Math.abs(x),
        )
        const beam = Math.min(
          Math.abs(fract(cy / 1.1 + 0.5) - 0.5) * 1.1 - 0.085,
          Math.abs(z - top - 1.15) - 0.08,
          Math.abs(height + 0.24) - 0.12,
        )
        if (floors === 1 && base !== 'plaster')
          put(
            keep(gable + (fract(cy / 0.24) < 0.12 ? 0.04 : 0)),
            stuff.plank,
            z,
            cy,
            chance(Math.floor(cy / 0.24), 3, seed),
          )
        else put(keep(gable), stuff.plaster, cy, z, seed + 6)
        if (beam < 0) put(keep(gable - 0.08), stuff.timber, z, cy, seed)
        // 垂木は崩れた縁より少し先まで残す。
        const n = Math.floor(x / 0.75)
        let rafter = Math.max(
          Math.abs(fract(x / 0.75) - 0.5) * 0.75 - 0.07,
          Math.abs(height + 0.26) - 0.1,
          Math.abs(x) - long,
          ay - eave + 0.1,
        )
        if (lost < 1e8) rafter = Math.max(rafter, -(lost + 0.9 + chance(n, 1, seed) * 1.5))
        put(rafter, stuff.timber, slope, x, n)
        put(
          keep(Math.max(Math.abs(height + 0.01) - 0.11, Math.abs(ends + 0.06) - 0.07, ay - eave)),
          stuff.timber,
          slope,
          x,
          7,
        )
        const ridge = Math.hypot(cy, z - zr - (cover === 'thatch' ? 0.12 : 0.03))
        put(
          keep(
            Math.max(
              ridge - (cover === 'thatch' ? 0.24 : 0.13) + (fract(x / 0.4) < 0.14 ? 0.04 : 0),
              ends,
            ),
          ),
          cover === 'thatch' ? stuff.thatch : cover === 'slate' ? stuff.slate : stuff.timber,
          x,
          0.9,
          cover === 'thatch' ? 0.8 : chance(Math.floor(x / 0.4), seed, 2),
        )
      }
      if (h.dormer !== undefined) {
        // 屋根窓。正面の屋根から小さな切妻を出す。
        const dx = x - h.dormer,
          front = -(eave - 1.0),
          low = top + 0.75
        const w = 0.68,
          high = 1.0
        const o = box(dx, cy - front - 1.2, z - low - high / 2, w, 1.2, high / 2)
        if (o < 0.8) {
          put(keep(Math.max(o, -(o + 0.12))), stuff.plaster, dx, z, seed + 3)
          const face = cy - front
          const pane = Math.max(Math.abs(dx) - 0.33, Math.abs(z - low - 0.52) - 0.36)
          if (Math.abs(face) < 0.2) {
            put(keep(Math.max(Math.abs(face + 0.02) - 0.05, pane)), stuff.glass, dx, z - low, 2)
            put(
              keep(Math.max(Math.abs(face + 0.02) - 0.09, Math.abs(pane) - 0.07)),
              stuff.timber,
              z,
              dx,
              1,
            )
          }
        }
        const rz = low + high + 0.62,
          a = Math.abs(dx)
        const hh = a * 0.68 + (z - rz) * 0.73
        if (Math.abs(hh) < 0.5 && cy > front - 0.5)
          roofed(
            cy,
            a * 0.73 - (z - rz) * 0.68,
            hh,
            front - 0.22 - cy,
            Math.max(a - 0.92, cy - front - 2.6),
            seed + 5,
            dx < 0 ? 1 : 0,
          )
      }
      if (h.chimney) {
        const s = h.hearth?.side === 1 ? -1 : 1
        const qx = x - (h.hearth ? s * (long - 0.55) : long * 0.55),
          qy = cy - (h.hearth ? -h.hearth.u : 0.9),
          stackTop = zr - Math.abs(h.hearth ? h.hearth.u : 0.9) * Math.tan(pitch) * 0.5
        const c = box(qx, qy, z - stackTop, 0.38, 0.38, 1.3)
        if (c < 0.5) {
          put(
            keep(c + masonry(Math.abs(qx) > Math.abs(qy) ? qy : qx, z, 0.2, 0.34, seed)),
            stuff.stone,
            qx,
            z,
            course.id,
          )
          put(
            keep(
              Math.max(
                box(qx, qy, z - stackTop - 1.3, 0.46, 0.46, 0.09),
                -box(qx, qy, z - stackTop - 1.4, 0.2, 0.2, 0.4),
              ),
            ),
            stuff.stone,
            0,
            0,
            0.7,
          )
        }
      }
    }
    if (h.hearth) {
      const s = h.hearth.side === 1 ? 1 : -1
      const fx = (x + s * long) * s - 0.55,
        fy = -y - h.hearth.u
      if (Math.abs(fx) < 1 && Math.abs(fy) < 1.3 && z < top) {
        const hearth = Math.max(
          box(
            fx,
            fy,
            z - top / 2,
            0.42 - 0.12 * clamp(z - 1.5),
            0.85 - 0.35 * clamp(z - 1.4),
            top / 2,
          ),
          -box(fx - 0.3, fy, z - 0.6, 0.6, 0.5, 0.55),
        )
        if (hearth < 0.4)
          put(keep(hearth + masonry(fy, z, 0.24, 0.4, 3)), stuff.stone, fy, z, course.id)
        put(keep(box(fx + 0.12, fy, z - 0.05, 0.62, 0.9, 0.08)), stuff.stone, x, y, 0.3)
        put(keep(box(fx + 0.1, fy, z - 1.36, 0.46, 1, 0.07)), stuff.timber, fy, z, 1)
      }
    }
  }
}

// 壁を、開口を避けた箱に分ける。
function shell(h: House): { solids: Solid[]; gaps: Gap[]; ways: Gap[] } {
  const solids: Solid[] = [],
    gaps: Gap[] = [],
    ways: Gap[] = []
  const lift = h.lift ?? 0
  const broken = (x: number, y: number, z: number) =>
    h.ruin?.some(([a, b, c, r]) => Math.hypot(x - a, y - b, z - c) < r) ?? false
  const run = (
    ax: number,
    ay: number,
    along: readonly [number, number],
    length: number,
    depth: number,
    z0: number,
    tall: number,
    holes: { u: number; w: number; z: number; h: number; clear: boolean }[],
    wood: boolean,
  ) => {
    const cuts = [-length / 2, length / 2]
    for (const o of holes) cuts.push(o.u - o.w / 2, o.u + o.w / 2)
    // 崩れた所は2 mごとに調べて抜く。
    if (h.ruin) for (let u = -length / 2 + 1; u < length / 2; u += 1) cuts.push(u)
    cuts.sort((a, b) => a - b)
    const add = (a: number, b: number, lo: number, hi: number) => {
      if (b - a < 0.05 || hi - lo < 0.05) return
      const u = (a + b) / 2,
        x = ax + along[0] * u,
        y = ay + along[1] * u
      if (broken(x, y, lo + Math.min(1, (hi - lo) / 2))) return
      solids.push({
        x,
        y,
        w: along[0] ? b - a : depth,
        d: along[0] ? depth : b - a,
        z0: lo + lift,
        z1: hi + lift,
        stuff: wood ? 'wood' : 'stone',
      })
    }
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i]!,
        b = cuts[i + 1]!,
        m = (a + b) / 2
      const over = holes.filter((o) => Math.abs(m - o.u) < o.w / 2 && o.clear)
      if (!over.length) add(a, b, z0, z0 + tall)
      else
        for (const o of over) {
          add(a, b, z0, o.z)
          add(a, b, o.z + o.h, z0 + tall)
        }
    }
  }
  for (let i = 0; i < h.floors; i++) {
    const r = outline(h, i),
      z0 = i * h.tall
    for (const side of [0, 1, 2, 3] as const) {
      const flat = side % 2 === 0
      const length = flat ? r.x1 - r.x0 : r.y1 - r.y0
      const cx = flat ? 0 : side === 1 ? r.x0 + thick / 2 : r.x1 - thick / 2,
        cy = flat ? (side === 0 ? r.y1 - thick / 2 : r.y0 + thick / 2) : (r.y0 + r.y1) / 2
      const mine = h.openings.filter(
        (o) => o.side === side && o.z >= z0 - 0.01 && o.z < z0 + h.tall,
      )
      const skin = i === 0 ? (h.base ?? 'stone') : (h.upper ?? 'plaster')
      run(
        cx,
        cy,
        flat ? [1, 0] : [0, 1],
        length,
        thick,
        z0,
        h.tall,
        mine.map((o) => ({
          ...o,
          z: Math.max(z0, o.z),
          clear: o.fit === 'open' || o.fit === 'passage',
        })),
        skin !== 'stone' && skin !== 'bone',
      )
      for (const o of mine)
        if (
          (o.fit === 'open' || o.fit === 'passage') &&
          !broken(flat ? o.u : cx, flat ? cy : cy + o.u, o.z + 1)
        ) {
          const door = o.z - z0 < 0.3
          if (o.fit === 'passage' && !door) continue
          ;(o.fit === 'open' ? gaps : ways).push({
            kind: door ? (o.w > 1.5 ? 'gate' : 'door') : 'window',
            x: flat ? o.u : cx,
            y: flat ? cy : cy + o.u,
            z: (door ? z0 : o.z) + lift,
            w: o.w,
            h: o.h,
            turn: [Math.PI / 2, Math.PI, -Math.PI / 2, 0][side]!,
            ...(o.with ? { fit: o.with } : {}),
          })
        }
    }
    for (const s of layout(h)[i]!.walls) {
      const flat = s.hx > s.hy
      const length = 2 * (flat ? s.hx : s.hy),
        mid = flat ? s.x : s.y
      const holes =
        s.door === undefined ? [] : [{ u: s.door - mid, w: s.wide, z: z0, h: 2.05, clear: true }]
      run(s.x, s.y, flat ? [1, 0] : [0, 1], length, 0.16, z0, h.tall, holes, true)
      if (s.door !== undefined)
        gaps.push({
          kind: 'door',
          x: flat ? s.door : s.x,
          y: flat ? s.y : s.door,
          z: z0 + lift,
          w: s.wide,
          h: 2.05,
          turn: flat ? Math.PI / 2 : 0,
          fit: 'inner',
        })
    }
  }
  return { solids, gaps, ways }
}

// 当たり判定、床、部屋、戸口を含む部品にする。
export function home(h: House, extra: Partial<Part> = {}): Part {
  const lift = h.lift ?? 0,
    over = (h.jetty ?? 0) * (h.floors - 1),
    lean = Math.abs(h.lean ?? 0) * peak(h)
  const { solids, gaps, ways } = shell(h)
  const rooms: Room[] = [],
    floors: Floor[] = [],
    nooks: Nook[] = [],
    glows: Glow[] = []
  const wood = (i: number) =>
    i === 0 && (h.base ?? 'stone') === 'stone' && h.floors > 1
      ? ('stone' as const)
      : ('wood' as const)
  layout(h).forEach(({ rooms: list }, i) => {
    for (const r of list) {
      const x = (r.x0 + r.x1) / 2,
        y = (r.y0 + r.y1) / 2,
        w = r.x1 - r.x0,
        d = r.y1 - r.y0
      rooms.push({ name: r.name, x, y, w, d, z: i * h.tall + lift, tall: h.tall })
      // 壁際に置き場を並べる。戸口と階段の前は空ける。
      const blocked = (px: number, py: number) =>
        [...gaps, ...ways].some(
          (g) =>
            g.kind !== 'window' &&
            Math.abs(g.z - i * h.tall - lift) < 0.3 &&
            Math.hypot(g.x - px, g.y - py) < 1.35,
        ) ||
        (h.flights ?? []).some((f) => {
          const [a, b] = quarter[f.turn]
          const p = (px - f.x) * a + (py - f.y) * b,
            q = -(px - f.x) * b + (py - f.y) * a
          const below = f.floor === i,
            above = f.floor === i - 1
          return (below || above) && p > -1 && p < f.run + 1 && Math.abs(q) < 1.05
        }) ||
        (h.hearth !== undefined &&
          i === 0 &&
          Math.hypot(px - (h.hearth.side === 1 ? -h.long + 0.6 : h.long - 0.6), py - h.hearth.u) <
            1.5)
      const line = (n: number, at: (k: number) => [number, number], turn: number) => {
        const count = Math.max(1, Math.floor(n / 1.25))
        for (let k = 0; k < count; k++) {
          const [px, py] = at((k + 0.5) / count)
          if (!blocked(px, py))
            nooks.push({ x: px, y: py, z: i * h.tall + lift, turn, room: r.name })
        }
      }
      line(w, (k) => [r.x0 + w * k, r.y0 + 0.42], Math.PI / 2)
      line(w, (k) => [r.x0 + w * k, r.y1 - 0.42], -Math.PI / 2)
      line(d - 1.4, (k) => [r.x0 + 0.42, r.y0 + 0.7 + (d - 1.4) * k], 0)
      line(d - 1.4, (k) => [r.x1 - 0.42, r.y0 + 0.7 + (d - 1.4) * k], Math.PI)
      if (w > 2.6 && d > 2.6 && !blocked(x, y))
        nooks.push({ x, y, z: i * h.tall + lift, turn: 0, room: r.name, use: 'middle' })
    }
  })
  const decks = h.attic ? h.floors + 1 : h.floors
  for (let i = 0; i < decks; i++) {
    const o = outline(h, Math.min(i, h.floors - 1))
    // 上の階は、階段の口と崩れた所を除いた帯に分ける。
    const holes: Rect[] = (h.flights ?? [])
      .filter((f) => f.floor === i - 1)
      .map((f) => {
        const [a, b] = quarter[f.turn],
          r = f.ladder ? 0.9 : f.run,
          half = (f.wide ?? 0.9) / 2
        const x0 = f.x + 0.1 * a,
          y0 = f.y + 0.1 * b,
          x1 = f.x + a * (r + 0.1),
          y1 = f.y + b * (r + 0.1)
        return {
          x0: Math.min(x0, x1) - Math.abs(b) * half,
          x1: Math.max(x0, x1) + Math.abs(b) * half,
          y0: Math.min(y0, y1) - Math.abs(a) * half,
          y1: Math.max(y0, y1) + Math.abs(a) * half,
        }
      })
    const weak = (h.weak ?? []).filter((w) => w.floor === i)
    for (const w of weak)
      holes.push({ x0: w.x - w.w / 2, x1: w.x + w.w / 2, y0: w.y - w.d / 2, y1: w.y + w.d / 2 })
    const z = i * h.tall + (i ? 0.04 : 0.08) + lift
    const inner = { x0: o.x0 + 0.1, x1: o.x1 - 0.1, y0: o.y0 + 0.1, y1: o.y1 - 0.1 }
    for (const r of carve(inner, holes, i ? h.ruin : undefined, i * h.tall))
      floors.push({
        x: (r.x0 + r.x1) / 2,
        y: (r.y0 + r.y1) / 2,
        w: r.x1 - r.x0,
        d: r.y1 - r.y0,
        z,
        stuff: wood(i),
      })
    weak.forEach((w, n) =>
      floors.push({ x: w.x, y: w.y, w: w.w, d: w.d, z, stuff: 'wood', weak: n + 1 }),
    )
  }
  for (const f of h.flights ?? []) {
    if (f.ladder) continue
    const [a, b] = quarter[f.turn]
    floors.push({
      x: f.x + (a * f.run) / 2,
      y: f.y + (b * f.run) / 2,
      w: f.run,
      d: f.wide ?? 0.9,
      z: f.floor * h.tall + h.tall / 2 + lift + 0.06,
      rise: h.tall - 0.04,
      turn: (f.turn * Math.PI) / 2,
      stuff: 'wood',
    })
    // 上の口は段の先まで少し余る。降り口で落ちないよう、その隙間を床で埋める。
    floors.push({
      x: f.x + a * (f.run + 0.06),
      y: f.y + b * (f.run + 0.06),
      w: a ? 0.16 : (f.wide ?? 0.9),
      d: a ? (f.wide ?? 0.9) : 0.16,
      z: (f.floor + 1) * h.tall + 0.04 + lift,
      stuff: 'wood',
    })
  }
  if (h.attic)
    rooms.push({
      name: h.attic,
      x: 0,
      y: over / 2,
      w: 2 * h.long - 0.5,
      d: (2 * h.deep + over) * 0.7,
      z: h.floors * h.tall + lift,
      tall: peak(h) - h.floors * h.tall,
    })
  if (h.hearth) {
    const s = h.hearth.side === 1 ? -1 : 1
    solids.push({
      x: s * (h.long - 0.6),
      y: h.hearth.u,
      w: 0.9,
      d: 1.7,
      z0: lift,
      z1: lift + h.tall,
      stuff: 'stone',
      look: false,
    })
    nooks.push({
      x: s * (h.long - 0.55),
      y: h.hearth.u,
      z: lift,
      turn: s > 0 ? Math.PI : 0,
      room: 'hearth',
      use: 'hearth',
    })
  }
  if (h.lift) solids.push(...floors.filter((f) => !f.rise && f.z < lift + 0.1).map(under))
  if (h.lift)
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      solids.push({
        x: sx * (h.long - 0.1),
        y: sy * (h.deep - 0.1),
        w: 0.3,
        d: 0.3,
        z0: -2,
        z1: lift,
        look: false,
        stuff: 'wood',
      })
  return {
    lo: [-h.long - 0.6 - lean, -h.deep - 0.6, h.lift ? -1.6 : -0.1],
    hi: [
      h.long + 0.6 + lean,
      h.deep + 0.6 + over,
      lift + (h.roof === 'none' ? h.floors * h.tall + 0.2 : peak(h) + (h.chimney ? 1.7 : 0.5)),
    ],
    form: wrap(house(h)),
    ...(h.chimney && { stack: stackOf(h, lift) }),
    ...extra,
    solids: [...solids, ...(extra.solids ?? [])],
    floors: [...floors, ...(extra.floors ?? [])],
    gaps: [...gaps, ...(extra.gaps ?? [])],
    ways: [...ways, ...(extra.ways ?? [])],
    rooms: [...rooms, ...(extra.rooms ?? [])],
    nooks: [...nooks, ...(extra.nooks ?? [])],
    glows: [...glows, ...(extra.glows ?? [])],
    climbs: [
      ...(h.flights ?? [])
        .filter((f) => f.ladder)
        // 登り切ると 0.55 m 先に立つ。穴の縁の少し手前に置き、床へ降ろす。
        .map((f) => ({
          x: f.x + quarter[f.turn][0] * 0.65,
          y: f.y + quarter[f.turn][1] * 0.65,
          z0: f.floor * h.tall + lift,
          z1: (f.floor + 1) * h.tall + lift,
          turn: (f.turn * Math.PI) / 2,
        })),
      ...(extra.climbs ?? []),
    ],
    growth: {
      ...h.growth,
      shelter: (x, y, z) =>
        z < h.floors * h.tall + lift &&
        z > lift - 0.05 &&
        Math.abs(x + (h.lean ?? 0) * z) < h.long - 0.16 &&
        y > 0.16 - h.deep &&
        y < h.deep - 0.16 + (h.jetty ?? 0) * Math.floor(Math.max(0, z - lift) / h.tall) &&
        !h.ruin?.some(([a, b, c, r]) => Math.hypot(x - a, y - b, z - lift - c) < r + 1.2),
    },
  }
}
// 矩形から穴を抜き、残りを矩形の並びにする。崩れた床は1 mの升で落とす。
export function carve(r: Rect, holes: readonly Rect[], ruin?: House['ruin'], z = 0): Rect[] {
  let out = [r]
  for (const h of holes)
    out = out.flatMap((a) => {
      if (h.x1 <= a.x0 || h.x0 >= a.x1 || h.y1 <= a.y0 || h.y0 >= a.y1) return [a]
      const parts: Rect[] = []
      if (h.y0 > a.y0) parts.push({ ...a, y1: h.y0 })
      if (h.y1 < a.y1) parts.push({ ...a, y0: h.y1 })
      const y0 = Math.max(a.y0, h.y0),
        y1 = Math.min(a.y1, h.y1)
      if (h.x0 > a.x0) parts.push({ x0: a.x0, x1: h.x0, y0, y1 })
      if (h.x1 < a.x1) parts.push({ x0: h.x1, x1: a.x1, y0, y1 })
      return parts
    })
  if (!ruin) return out
  return out.flatMap((a) => {
    const parts: Rect[] = []
    for (let y = a.y0; y < a.y1; y += 1)
      for (let x = a.x0; x < a.x1; x += 1) {
        const c = { x0: x, y0: y, x1: Math.min(a.x1, x + 1), y1: Math.min(a.y1, y + 1) }
        if (!ruin.some(([p, q, w, s]) => Math.hypot(x + 0.5 - p, y + 0.5 - q, z - w) < s + 0.3))
          parts.push(c)
      }
    return parts
  })
}
