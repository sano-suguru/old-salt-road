import { chance, clamp, cloud, fract, step } from '../grain.ts'
import { box, egg, rod, slab, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import {
  ashlar,
  type Bond,
  carved,
  lay,
  mix,
  type P,
  type Rect,
  TAU,
  tiles,
} from './fortress-skin.ts'
import { Walls } from './fortress-wall.ts'

// 胸壁、柵、骨、屋根。
export class Trim extends Walls {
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
            d + (groove ? 0.03 : 0),
            stuff.tint,
            tone.bone,
            (groove ? 0.42 : 0.7) +
              (id - 0.5) * 0.16 -
              0.3 * clamp(0.5 - up) +
              (cloud(x * 0.9, y * 0.9, w * 0.9) - 0.5) * 0.2,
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
        if (r > 0.17)
          d += (cloud(run * 0.9 + seed, (x + y) * 0.8, z * 0.5) - 0.5) * Math.min(0.12, r * 0.36)
        const crack = r > 0.16 ? Math.abs(cloud(run * 0.8 + seed, (x - y) * 0.9, seed) - 0.5) : 1
        lay(d * 0.9, o.stuff ?? stuff.bone, run, crack < 0.018 ? crack : 1, 0.5)
      },
    )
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
      // たわみは折れ線にする。面の向きの種類が減り、容量が小さくなる。
      const part = clamp(Math.abs(u) / hl) * 2.5,
        bend = part < 0.5 ? 0 : part < 1.5 ? (part - 0.5) * 0.36 : 0.36 + (part - 1.5) * 0.64,
        zr = top - (o.sag ?? 0.15) * (1 - bend)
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
}
