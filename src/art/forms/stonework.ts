import { within, type Bit, type Shape } from '../bits.ts'
import { chance, clamp, cloud, fract } from '../grain.ts'
import type { Solid } from '../part.ts'
import { box, course, masonry, put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

// 石積みの壁と床。沼の礼拝堂と水門、鉱山の倉、森の窯で共通に使う。
export type Hole = {
  // 壁の始点からの位置、下端の高さ、幅、高さ。
  u: number
  z: number
  w: number
  h: number
  // 上の形。省くと平らなまぐさ。
  arch?: 'point' | 'round'
  // 通り抜けられるか。省くと窓として塞ぐ。
  open?: boolean
  fit?: 'lead' | 'bars' | 'pane'
  // 縁石を付けない。
  plain?: boolean
}
export type Wall = {
  a: readonly [number, number]
  b: readonly [number, number]
  z0: number
  z1: number
  thick: number
  seed: number
  holes?: readonly Hole[]
  // 上端の崩れ。u ごとに z1 から下げる長さを返す。
  drop?: (u: number) => number
  // 破れた所の縁までの距離。開口の周りを、不揃いに崩す。
  tear?: (u: number, z: number) => number
  // 石の高さと幅。
  tall?: number
  wide?: number
  // 当たり判定を付けない高い壁。
  soft?: boolean
  // 苔や水の跡を付ける高さ。これより下を暗い緑の筋で覆う。
  damp?: number
}
// 開口の縁までの距離。
export const mouth = (h: Hole, u: number, z: number) => {
  const x = Math.abs(u - h.u),
    half = h.w / 2
  if (!h.arch) return Math.max(x - half, h.z - z, z - h.z - h.h)
  if (h.arch === 'round') {
    const spring = h.z + h.h - half
    return Math.max(z > spring ? Math.hypot(x, z - spring) - half : x - half, h.z - z)
  }
  const spring = h.z + h.h - half * 1.375
  return Math.max(
    z > spring ? Math.hypot(x + half * 0.7, z - spring) - half * 1.7 : x - half,
    h.z - z,
  )
}
export function wall(o: Wall): Bit {
  const dx = o.b[0] - o.a[0],
    dy = o.b[1] - o.a[1],
    l = Math.hypot(dx, dy),
    ux = dx / l,
    uy = dy / l,
    half = o.thick / 2,
    tall = o.tall ?? 0.36,
    wide = o.wide ?? 0.66
  const form: Shape = (x, y, z) => {
    const p = x - o.a[0],
      q = y - o.a[1],
      u = p * ux + q * uy,
      v = q * ux - p * uy
    const flat = box(u - l / 2, v, z - (o.z0 + o.z1) / 2, l / 2, half, (o.z1 - o.z0) / 2)
    if (flat > 0.5) {
      put(flat - 0.05, stuff.stone)
      return
    }
    let top = -1
    if (o.drop) {
      top = z - o.z1 + o.drop(u)
      if (Math.abs(top) < 0.9) top += (cloud(u * 2, v * 2, o.seed) - 0.5) * 0.7
      top *= 0.75
    }
    let hole = 1e9
    for (const h of o.holes ?? []) {
      const m = mouth(h, u, z)
      if (m > 0.6) continue
      hole = Math.min(hole, m)
      if (!h.plain) {
        const along = Math.abs(u - h.u) < h.w / 2 - 0.02 ? u / 0.4 : z / 0.38
        const id = chance(Math.floor(along), 3, o.seed)
        put(
          Math.max(Math.abs(m) - 0.13, Math.abs(v) - half - 0.05, -m, top),
          stuff.dressed,
          u,
          z,
          fract(along) < 0.12 ? -1 : 0.15 + id * 0.6,
        )
      }
      if (h.fit === 'bars')
        put(
          Math.max(
            m,
            Math.min(
              Math.hypot((fract((u - h.u) / 0.19 + 0.5) - 0.5) * 0.19, v),
              Math.hypot(z - h.z - h.h * 0.55, v),
            ) - 0.032,
          ),
          stuff.iron,
          0,
          0,
          0.5,
        )
      else if (h.fit)
        // 硝子は下から割れ、上の縁にだけ残る。
        put(
          Math.max(
            m,
            Math.abs(v) - 0.045,
            top,
            h.fit === 'lead' ? cloud(u * 1.3, z * 0.8, o.seed + 4) * 1.1 - (z - h.z) / h.h : -1,
          ),
          h.fit === 'lead' ? stuff.lead : stuff.glass,
          u - h.u,
          z,
          0.4,
        )
    }
    if (o.tear) hole = Math.min(hole, o.tear(u, z))
    const end = Math.min(u, l - u) < 0.02
    const bump = masonry(end ? v + 40 : u, z, tall, wide, o.seed)
    let kind: number = stuff.stone,
      id = course.id
    const d = Math.max(flat + bump, -hole, top)
    if (
      d < 0.04 &&
      d > -0.2 &&
      o.damp !== undefined &&
      z < o.damp + (cloud(u * 1.6, v, 5) - 0.5) * 1.1
    ) {
      // 水に浸かっていた高さまで、垂れた水草の筋を残す。
      const weed = cloud(u * 2.2, z * 0.5, o.seed + 9)
      if (weed > 0.6) {
        kind = stuff.dye
        id = 0.12
      } else id = Math.min(id, 0.1)
    }
    if (kind === stuff.dye)
      put(d - 0.03, kind, tone.moss, 0.2 + 0.2 * cloud(u * 2.4, z * 0.8, 3), id)
    else put(d, kind, u, z, id)
  }
  const pad = half + 0.1
  return {
    form: within(
      [Math.min(o.a[0], o.b[0]) - pad, Math.min(o.a[1], o.b[1]) - pad, o.z0 - 0.1],
      [Math.max(o.a[0], o.b[0]) + pad, Math.max(o.a[1], o.b[1]) + pad, o.z1 + 0.1],
      form,
    ),
    solids: o.soft ? [] : cutWall(o, l, ux, uy),
  }
}
function cutWall(o: Wall, l: number, ux: number, uy: number): Solid[] {
  const turn = Math.atan2(uy, ux),
    out: Solid[] = [],
    open = (o.holes ?? []).filter((h) => h.open)
  const cuts = [0, l, ...open.flatMap((h) => [h.u - h.w / 2, h.u + h.w / 2])]
  if (o.drop) for (let u = 1; u < l; u++) cuts.push(u)
  cuts.sort((a, b) => a - b)
  const add = (a: number, b: number, z0: number, z1: number) => {
    if (b - a < 0.04 || z1 - z0 < 0.05) return
    const u = (a + b) / 2
    out.push({
      x: o.a[0] + ux * u,
      y: o.a[1] + uy * u,
      w: b - a,
      d: o.thick,
      z0,
      z1,
      turn,
      stuff: 'stone',
    })
  }
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i]!,
      b = cuts[i + 1]!,
      m = (a + b) / 2,
      top = o.z1 - (o.drop ? o.drop(m) : 0)
    const h = open.find((q) => Math.abs(m - q.u) < q.w / 2)
    if (h) {
      add(a, b, o.z0, h.z)
      add(a, b, h.z + h.h * (h.arch ? 0.86 : 1), top)
    } else add(a, b, o.z0, top)
  }
  return out
}
// 敷いた石。目地は暗くしすぎず、角の欠けた石をまとめて置く。
export const flags =
  (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z: number,
    deep = 0.6,
    seed = 1,
    size = 0.8,
  ): Shape =>
  (x, y, z2) => {
    const d = box(
      x - (x0 + x1) / 2,
      y - (y0 + y1) / 2,
      z2 - z + deep / 2,
      (x1 - x0) / 2,
      (y1 - y0) / 2,
      deep / 2,
    )
    if (d > 0.4) {
      put(d - 0.05, stuff.stone)
      return
    }
    const j = Math.floor(y / size),
      u = x / size + (j & 1) * 0.5 + chance(j, 2, seed) * 0.3,
      i = Math.floor(u),
      id = chance(i, j, seed)
    const seam =
      Math.min(fract(u), 1 - fract(u), fract(y / size), 1 - fract(y / size)) * size < 0.03
    put(
      d + (seam ? 0.03 : (id - 0.5) * 0.04),
      stuff.stone,
      x,
      y,
      seam ? -1 : clamp(0.12 + id * 0.7, 0, 0.86),
    )
  }
// 石の塊。面に目地を付ける。
export const blockwork =
  (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    seed: number,
    tall = 0.4,
    wide = 0.75,
    rough = 0,
  ): Shape =>
  (x, y, z) => {
    const cx = x - (x0 + x1) / 2,
      cy = y - (y0 + y1) / 2,
      a = (x1 - x0) / 2,
      b = (y1 - y0) / 2
    const d = box(cx, cy, z - (z0 + z1) / 2, a, b, (z1 - z0) / 2)
    if (d > 0.5) {
      put(d - 0.05 - rough * 0.3, stuff.stone)
      return
    }
    const over = z > z1 - 0.06,
      side = Math.abs(cx) - a > Math.abs(cy) - b
    const bump = over
      ? masonry(x, y, 0.5, wide, seed + 2)
      : masonry(side ? y + 7 : x, z, tall, wide, seed)
    const worn = rough ? (cloud(x * 1.6, y * 1.6, z * 1.6 + seed) - 0.5) * rough : 0
    put(d + bump + worn, stuff.stone, x, z, course.id)
  }
