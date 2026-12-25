import { chance, clamp, cloud, fract, step } from '../grain.ts'
import { box, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { type Flight, quarter } from './fortress-frame.ts'
import { ashlar, lay, type Rect, TAU } from './fortress-skin.ts'
import { Trim } from './fortress-trim.ts'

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

// 部品を組む道具。壁や階段を1回書くと、形と当たり判定の両方ができる。
export class Mason extends Trim {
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
      t = r.t ?? (z < 0.35 && !r.ghost ? z + 0.8 : 0.22),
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
      // 床の裏は画面に出ない。模様を付けずに容量を減らす。
      if (w < z - 0.12) {
        lay(d, stuff.tint, tone.stone, 0.2, 1)
        return
      }
      if (skin === 'plank') {
        const n = Math.floor(y / 0.3)
        const gap = fract(y / 0.3) < 0.13
        lay(
          d,
          stuff.tint,
          tone.drift,
          gap
            ? 0.1
            : 0.27 +
                chance(n, n0, 9) * 0.16 +
                0.1 * step(0.4, 0.6, cloud(x * 0.5, n * 3.7, n0)) -
                (fract(x / 2.6 + chance(n, 3, n0)) < 0.02 ? 0.16 : 0),
          1,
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
      if (e < 0.022) lay(d, stuff.tint, tone.stone, 0.26, 0)
      else if (skin === 'bone' ? id < 0.8 : false)
        lay(d, stuff.tint, tone.bone, 0.46 + id * 0.14, 0)
      else
        lay(
          d,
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
  protected sound(q: Rect, z: number): Rect[] {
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
      if (e < 0.024 && l > 0.8) lay(d, stuff.tint, tone.stone, 0.26, 0)
      else lay(d, stuff.tint, tone.stone, 0.42 + (id - 0.5) * 0.12, 0)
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
    // 大きな輪の一部だけの階段もあるので、弧の通る所だけを範囲にする。
    const arc = Array.from({ length: 33 }, (_, i) => a + ((b - a) * i) / 32),
      xs = arc.flatMap((t) => [cx + Math.cos(t) * r0, cx + Math.cos(t) * r1]),
      ys = arc.flatMap((t) => [cy + Math.sin(t) * r0, cy + Math.sin(t) * r1])
    this.add(
      [Math.min(...xs) - 0.1, Math.min(...ys) - 0.1, z0 - 0.1],
      [Math.max(...xs) + 0.1, Math.max(...ys) + 0.1, z1],
      (x, y, z) => {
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
          ashlar(
            Math.max(side + 0.05, -depth, z0 - z),
            l < r0 + 0.2 ? Math.atan2(q, p) * r0 : l,
            z,
            {
              seed: 8,
              bone: () => 0.4,
              tall: 0.36,
              wide: 0.7,
            },
          )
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
      },
    )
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
}
