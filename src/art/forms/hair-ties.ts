import { join, within, type Shape } from '../bits.ts'
import { chance } from '../grain.ts'
import { put, stuff } from '../shapes.ts'
import { cords, curve, type Cord } from './relics.ts'
import type { P } from './timberwork.ts'

// 神の髪で編んだ綱と、上の枝から下りる太い束。森の吊られた物すべてに使う。
const TAU = Math.PI * 2

// 長い線は短く分けて渡す。範囲の外で早く抜ける。
const chop = (c: Cord, size = 4): Cord[] => {
  const n = c.path.length - 1,
    end = c.end ?? c.r,
    out: Cord[] = []
  for (let i = 0; i < n; i += size) {
    const j = Math.min(n, i + size)
    out.push({
      ...c,
      path: c.path.slice(i, j + 1),
      r: c.r + ((end - c.r) * i) / n,
      end: c.r + ((end - c.r) * j) / n,
    })
  }
  return out
}
// 三つ編みの綱。二点か、折れ線に沿って編む。
export function braid(path: readonly P[], r: number, seed = 1, turns = 1.1): Shape {
  const spine = path.length > 2 ? curve(path, 3) : path
  const at = (t: number): P => {
    const k = Math.min(spine.length - 2, Math.floor(t * (spine.length - 1))),
      f = t * (spine.length - 1) - k,
      a = spine[k]!,
      b = spine[k + 1]!
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
  }
  let long = 0
  for (let i = 1; i < spine.length; i++)
    long += Math.hypot(...([0, 1, 2] as const).map((q) => spine[i]![q] - spine[i - 1]![q]))
  const n = Math.max(3, Math.ceil(long / (r * 3.6)))
  const list: Cord[] = [0, 1, 2].map((s) => ({
    path: Array.from({ length: n + 1 }, (_, i): P => {
      const t = i / n,
        c = at(t),
        a = at(Math.max(0, t - 0.02)),
        b = at(Math.min(1, t + 0.02)),
        ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        l = Math.hypot(ux, uy, uz) || 1,
        flat = Math.hypot(ux, uy)
      const e: P = flat / l < 0.1 ? [1, 0, 0] : [-uy / flat, ux / flat, 0],
        w: P = [
          (uy * e[2] - uz * e[1]) / l,
          (uz * e[0] - ux * e[2]) / l,
          (ux * e[1] - uy * e[0]) / l,
        ]
      const f = ((i * turns) / 4 + s / 3) * TAU + seed,
        p = Math.cos(f) * r * 0.62,
        q = Math.sin(f) * r * 0.5
      return [c[0] + e[0] * p + w[0] * q, c[1] + e[1] * p + w[1] * q, c[2] + e[2] * p + w[2] * q]
    }),
    r: r * 0.56,
    stuff: stuff.hair,
    s: 0.2 + 0.3 * s,
  }))
  const pad = r * 1.4
  const side = (q: 0 | 1 | 2, f: typeof Math.min, by: number) => f(...spine.map((p) => p[q])) + by
  return within(
    [side(0, Math.min, -pad), side(1, Math.min, -pad), side(2, Math.min, -pad)],
    [side(0, Math.max, pad), side(1, Math.max, pad), side(2, Math.max, pad)],
    cords(
      list.flatMap((c) => chop(c)),
      0.02,
    ),
  )
}
// 髪の太い束。z1 の太さ r から始まり、z0 へ向けて細い房にほどける。
export type Mane = {
  x: number
  y: number
  z0: number
  z1: number
  r: number
  seed: number
  // 締めた高さ。ここだけ細くなる。
  tie?: number
  count?: number
}
export function mane(o: Mane): Shape {
  const n = o.count ?? 15,
    tall = o.z1 - o.z0,
    ties = o.tie === undefined ? -1 : (o.z1 - o.tie) / tall
  const list: Cord[] = Array.from({ length: n }, (_line, i) => {
    const q = (k: number) => chance(i, k, o.seed),
      ring = Math.sqrt((i + 0.4) / n),
      a = i * 2.4 + o.seed,
      end = 0.6 + 0.4 * q(1)
    const parts = Math.max(4, Math.round(tall / 0.9))
    return {
      path: Array.from({ length: parts + 1 }, (_, k): P => {
        const t = (k / parts) * end,
          held = ties < 0 ? 0 : Math.exp(-(((t - ties) / 0.07) ** 2)),
          wide = o.r * ring * (1 - 0.45 * t) * (1 - 0.55 * held) + 0.16 * t * t * q(3),
          turn = a + t * 1.6 + 0.35 * Math.sin(t * 5 + i),
          sway = 0.16 * o.r * Math.sin(t * 4 + o.seed)
        return [o.x + Math.cos(turn) * wide + sway, o.y + Math.sin(turn) * wide, o.z1 - t * tall]
      }),
      r: o.r * (0.3 + 0.12 * q(4)),
      end: 0.03,
      stuff: stuff.hair,
      s: q(5),
    }
  })
  const hair = cords(
      list.flatMap((c) => chop(c, 3)),
      0.05,
    ),
    pad = o.r * 1.5 + 0.2
  const tie: Shape = (x, y, z) => {
    if (o.tie === undefined || Math.abs(z - o.tie) > 0.5) return
    const l = Math.hypot(x - o.x - 0.1 * o.r, y - o.y),
      e = z - o.tie
    put(
      Math.max(l - o.r * 0.78 - 0.03 * Math.cos(e * 50), Math.abs(e) - 0.17),
      stuff.rope,
      e,
      (x + y) * 0.2,
    )
  }
  return within(
    [o.x - pad, o.y - pad, o.z0 - 0.1],
    [o.x + pad, o.y + pad, o.z1 + o.r],
    join(hair, tie),
  )
}
