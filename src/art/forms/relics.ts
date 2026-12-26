import { chance, clamp, cloud, fract, grain, step } from '../grain.ts'
import { box, egg, face, facet, hull, melt, put, rod, stuff } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { crust, stones, type Stone } from './rocks.ts'

type P = readonly [number, number, number]
type Form = (x: number, y: number, z: number) => void
const TAU = Math.PI * 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const bump = (at: number, wide: number, v: number) => Math.exp(-(((v - at) / wide) ** 2))
// 1つの式へまとめる。
export const join =
  (...forms: readonly Form[]): Form =>
  (x, y, z) => {
    for (const f of forms) f(x, y, z)
  }

// 点の間を滑らかにつなぐ。
export function curve(p: readonly P[], parts = 3): P[] {
  const out: P[] = []
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)]!,
      b = p[i]!,
      c = p[i + 1]!,
      d = p[Math.min(p.length - 1, i + 2)]!
    for (let k = 0; k < parts; k++) {
      const t = k / parts
      const at = (q: 0 | 1 | 2) =>
        b[q] +
        0.5 *
          t *
          (c[q] -
            a[q] +
            t * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q] + t * (3 * (b[q] - c[q]) + d[q] - a[q])))
      out.push([at(0), at(1), at(2)])
    }
  }
  return [...out, p[p.length - 1]!]
}
// 乾きかけた筋。膜と黒い血を混ぜ、赤一色にしない。
function meat(d: number, along: number, across: number, id: number) {
  const line = grain(along * 1.4, across * 9, id * 9),
    film = cloud(along * 0.9, across * 1.4, id * 5 + 3)
  const t = film > 0.62 ? tone.pallor : film < 0.4 ? tone.gore : tone.flesh
  crust(
    d,
    stuff.tint,
    t,
    (film > 0.62 ? 0.3 : film < 0.4 ? 0.36 : 0.1) + 0.32 * step(0.3, 0.7, line),
    1,
  )
}
// 曲がった太い線。範囲の外は中心までの距離だけで抜ける。
export type Cord = {
  path: readonly P[]
  r: number
  end?: number
  stuff: number
  // 材へ渡す番号。tint の時は u が帯、v が明るさ。
  u?: number
  v?: number
  s?: number
}
export function cords(list: readonly Cord[], k = 0): Form {
  const all = list.map((c) => {
    const n = c.path.length - 1,
      end = c.end ?? c.r
    const parts = c.path.slice(1).map((b, i) => {
      const a = c.path[i]!,
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2] as const,
        far = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(c.r, end)
      return { c, a, b, m, far, r: mix(c.r, end, i / n), t: mix(c.r, end, (i + 1) / n) }
    })
    // 線ごとの囲みで先に抜ける。髪は数百本の区間になるので、1段だけでは遅い。
    const middle = (q: 0 | 1 | 2) => {
      const v = c.path.map((p) => p[q])
      return (Math.min(...v) + Math.max(...v)) / 2
    }
    const x = middle(0),
      y = middle(1),
      z = middle(2)
    const far =
      Math.max(...c.path.map((p) => Math.hypot(p[0] - x, p[1] - y, p[2] - z))) + Math.max(c.r, end)
    return { x, y, z, far, parts }
  })
  return (x, y, z) => {
    let best = 1e9,
      own = all[0]!.parts[0]!
    for (const g of all) {
      const near = Math.hypot(x - g.x, y - g.y, z - g.z) - g.far
      if (near > best + k || near > 0.8) {
        if (near < best) best = near
        continue
      }
      for (const q of g.parts) {
        const far = Math.hypot(x - q.m[0], y - q.m[1], z - q.m[2]) - q.far
        if (far > best + k || far > 0.8) {
          if (far < best) best = far
          continue
        }
        const d = rod(x, y, z, q.a, q.b, q.r, q.t)
        if (d < best) own = q
        best = k ? melt(best, d, k) : Math.min(best, d)
      }
    }
    const { c, a, b } = own
    if (c.stuff === stuff.tint) {
      put(best, c.stuff, c.u ?? tone.bone, c.v ?? 0.5, c.s ?? 1)
      return
    }
    // 筋のある材は、線に沿う位置と周りの位置を渡す。
    const up = Math.abs(b[2] - a[2]) > Math.hypot(b[0] - a[0], b[1] - a[1])
    put(
      best,
      c.stuff,
      up ? z : x + y,
      up ? Math.atan2(y - a[1], x - a[0]) * c.r : z + (x - y) * 0.5,
      c.s ?? 0.5,
    )
  }
}
// 角材と板。w は横、h は縦の半分の厚み。
export type Bar = { a: P; b: P; w: number; h: number; stuff?: number; s?: number }
export function bars(list: readonly Bar[]): Form {
  const all = list.map((q, i) => {
    const [a, b] = [q.a, q.b],
      l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l],
      flat = Math.hypot(u[0], u[1]),
      s: P = flat < 0.05 ? [1, 0, 0] : [-u[1] / flat, u[0] / flat, 0]
    const n: P = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]
    const m: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
    return {
      m,
      u,
      s,
      n,
      l: l / 2,
      w: q.w,
      h: q.h,
      kind: q.stuff ?? stuff.timber,
      tag: q.s ?? chance(i, 3, 5),
    }
  })
  return (x, y, z) => {
    for (const q of all) {
      const p = x - q.m[0],
        r = y - q.m[1],
        t = z - q.m[2]
      const far = Math.hypot(p, r, t) - q.l - Math.max(q.w, q.h)
      if (far > 0.35) {
        put(far, q.kind)
        continue
      }
      const e = p * q.u[0] + r * q.u[1] + t * q.u[2],
        f = p * q.s[0] + r * q.s[1] + t * q.s[2],
        g = p * q.n[0] + r * q.n[1] + t * q.n[2]
      // 端は筋ごとに折れ残りの長さを変える。
      const worn =
        Math.abs(e) > q.l - 0.2
          ? 0.12 * chance(Math.floor((f + g) * 24), 3, Math.floor(q.tag * 99))
          : 0
      put(box(e, f, g, q.l - worn, q.w, q.h) - 0.008, q.kind, e, f + g, q.tag)
    }
  }
}
// 車輪。軸は y を向く。gone は欠けた角度の範囲。
export function wheelAt(x: number, y: number, z: number, r: number, gone = 0) {
  const l = Math.hypot(x, z)
  if (l > r + 0.4 || Math.abs(y) > 0.5) return
  const a = Math.atan2(z, x),
    miss = gone && Math.abs(a - 1) < gone ? 0.2 : -1
  put(Math.max(Math.abs(l - r) - 0.07, Math.abs(y) - 0.065, miss), stuff.timber, a, l, 2)
  put(Math.max(Math.abs(l - r - 0.07) - 0.022, Math.abs(y) - 0.05, miss), stuff.iron, 0, 0, 0.6)
  put(
    Math.max(
      Math.abs(fract((a * 10) / TAU) - 0.5) * l * 0.628 - 0.036,
      l - (miss > 0 ? 0.6 * r : r),
      Math.abs(y) - 0.036,
    ),
    stuff.timber,
    l,
    a,
    2,
  )
  put(Math.max(l - 0.13, Math.abs(y) - 0.13), stuff.iron, 0, 0, 0.3)
}
// 二点の間に渡した鎖。環を互い違いに並べる。
export function links(from: P, to: P, sag = 0, size = 0.3): Form {
  const v: P = [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
    l = Math.hypot(...v),
    u: P = [v[0] / l, v[1] / l, v[2] / l],
    flat = Math.hypot(u[0], u[1]),
    s: P = flat < 0.05 ? [1, 0, 0] : [-u[1] / flat, u[0] / flat, 0],
    n: P = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]
  return (x, y, z) => {
    const p = x - from[0],
      q = y - from[1],
      r = z - from[2]
    const t = p * u[0] + q * u[1] + r * u[2],
      k = clamp(t / l),
      f = p * s[0] + q * s[1] + r * s[2],
      g = p * n[0] + q * n[1] + r * n[2] + sag * 4 * k * (1 - k) * Math.sign(n[2] || 1)
    const out = Math.max(-t, t - l, Math.hypot(f, g) - size * 0.4)
    if (out > 0.3) {
      put(out, stuff.iron)
      return
    }
    const i = Math.floor(t / size),
      odd = i & 1,
      e = (fract(t / size) - 0.5) * size
    const ring = Math.hypot(Math.max(Math.abs(e) - size * 0.3, 0), odd ? f : g) - size * 0.27
    put(
      Math.max(Math.abs(ring) - size * 0.115, Math.abs(odd ? g : f) - size * 0.12, -t, t - l),
      stuff.iron,
      0,
      0,
      odd,
    )
  }
}
// 鎖を留める輪。軸は y。
const hoop = (x: number, y: number, z: number, r: number, t: number) =>
  put(Math.hypot(Math.hypot(x, z) - r, y) - t, stuff.iron, 0, 0, 0.5)

// ---- 村を囲む五つの岩と、花の丘の岩 ----
export type Finger = {
  tall: number
  wide: number
  // 上端が +y へ寄る長さ。
  bend: number
  seed: number
  // 平たい面の残り具合（0〜1）と、割れて落ちた側。
  nail: number
  chip: number
  // 縦の裂け目の位置と、深さ。
  split: number
  gap: number
}
// 岩に見せるため、面の割れと段を先に目立たせ、節と爪は大きな起伏としてだけ残す。
export const finger = (o: Finger): Form => {
  const zt = o.tall * 0.74,
    joint = o.tall * 0.42,
    chops = [0, 1, 2].map((i) => {
      const a = chance(i, 1, o.seed) * Math.PI + (i === 2 ? 0.4 : 0),
        w = 0.5 + 0.3 * chance(i, 2, o.seed),
        flat = Math.sqrt(1 - w * w)
      return {
        u: Math.cos(a) * flat,
        v: Math.sin(a) * flat,
        w,
        z: o.tall * (0.94 + 0.12 * i + 0.08 * chance(i, 3, o.seed)) + (o.wide * 0.16 * flat) / w,
      }
    })
  return (x, y, z) => {
    const t = clamp(z / o.tall),
      cy = -o.bend * 0.45 + o.bend * t * t
    const girth =
        1.02 -
        0.16 * t +
        0.075 * bump(0.42, 0.07, t) +
        0.05 * bump(0.72, 0.12, t) -
        0.05 * bump(0.55, 0.06, t),
      rx = (o.wide / 2) * girth,
      v = y - cy,
      // 腹の側は上でふくらみ、背の側は平たい。
      ry = rx * (v > 0 ? 0.9 + 0.09 * bump(0.76, 0.12, t) : 0.86)
    const ez = Math.max(0, z - zt) / (o.tall - zt),
      ex = x / rx,
      ey = v / ry
    // 肩を大きく斜めに落とし、指先らしい丸い輪郭を崩す。
    let shoulder = -9
    for (const c of chops) shoulder = Math.max(shoulder, x * c.u + v * c.v + (z - c.z) * c.w)
    const d0 = Math.max(
      (Math.sqrt(ex * ex + ey * ey + ez * ez) - 1) * Math.min(rx, ry, ez > 0.4 ? o.tall - zt : 9),
      shoulder,
    )
    if (d0 > 1.2 || d0 < -1.6) {
      if (d0 < -1.6) put(1, stuff.dark)
      else put(d0 - 0.7, stuff.pale)
      return
    }
    // 背の上半分に、つるりとした平たい面が残る。下の縁は弧を描く。
    // 上に縁を設けると、そこで水平に切れて黒い芯が見える。
    const nu = x / (o.wide * 0.33),
      nz = (z - o.tall * 0.6) / (o.tall * 0.385),
      edge = Math.max(Math.abs(nu) - 1 + 0.16 * Math.max(0, nz - 0.7), -nz + 0.16 * nu * nu),
      gone =
        nu * o.chip >
        0.1 + 0.9 * o.nail - 0.9 * nz * (1 - o.nail) + 0.4 * (cloud(x * 0.7, z * 0.7, o.seed) - 0.5)
    const plate = v < 0 && edge < 0 && !gone
    const rim = v < 0 ? bump(0.05, 0.07, edge) * (gone ? 0.3 : 1) : 0
    const a = facet(x + o.seed * 7, y, z * 0.72, 2.3, o.seed),
      crack = face.edge,
      id = face.id
    const b = facet(x, y + o.seed * 3, z * 0.8, 0.85, o.seed + 9)
    // 節の皺。岩の層の段に紛れる深さにとどめる。
    let fold = 0
    for (const q of [joint - 0.32, joint + 0.1, joint + 0.55])
      fold +=
        bump(q + 0.22 * Math.sin(x * 0.6 + q), 0.1, z) *
        (v > 0 ? 0.32 : 0.15) *
        step(1.1, 0.5, Math.abs(ex)) *
        step(0.36, 0.6, cloud(x * 0.5, q, o.seed))
    const course = 0.16 * (0.5 - fract((z + 1.6 * cloud(x * 0.3, y * 0.3, o.seed)) / 1.9))
    const cleft = Math.abs(
        x - o.split - 0.5 * Math.sin(z * 0.5 + o.seed) - 0.2 * Math.sin(z * 1.7),
      ),
      deep =
        o.gap * step(0.42, 0.04, cleft) * step(o.tall * 0.12, o.tall * 0.3, z) * step(-0.4, 2.2, v)
    if (plate) {
      const worn = step(0.62, 0.7, cloud(x * 0.6, z * 0.5, o.seed + 4)) * 0.12
      const line = Math.abs(cloud(x * 0.5, z * 0.32, o.seed + 8) - 0.5)
      const d = (d0 - 0.1 + worn + 0.1 * rim) * 0.8,
        core = -d0 - 0.52
      if (core > d && d < -0.15) put(core, stuff.dark)
      else
        put(d, worn > 0.05 ? stuff.pale : stuff.nail, line < 0.008 ? 0.3 : z, worn > 0.05 ? id : x)
      return
    }
    const d =
      d0 +
      a * 0.22 +
      b * 0.15 +
      course * 1.2 +
      fold +
      deep +
      rim * 0.34 +
      (cloud(x * 2.4, y * 2.4, z * 2.4) - 0.5) * 0.12
    const dark = (crack < 0.07 && cloud(x * 0.5, y * 0.5, z * 0.5) > 0.48) || deep > 0.4
    // 芯は凹凸を足す前の面から測って抜く。段の深い所で殻に穴が開かない。
    const core = -(d0 + fold + deep + rim * 0.34) - 0.52
    if (core > d * 0.78 && d < -0.15) put(core, stuff.dark)
    else put(d * 0.78, stuff.pale, dark ? 0 : 1, id)
  }
}
// 節の間の筒。+x を向き、両端は折れた岩の面で終わる。
export const phalanx = (long: number, wide: number, seed: number): Form => {
  const mid = wide * 0.38
  return (x, y, z) => {
    const t = x / long,
      swell = 0.92 + 0.1 * bump(-0.46, 0.13, t) + 0.09 * bump(0.45, 0.12, t),
      r = (wide / 2) * swell,
      side = (Math.hypot(y / r, (z - mid) / (r * 0.9)) - 1) * r * 0.9,
      end = Math.abs(x) - long / 2
    const d0 = Math.max(side, end)
    if (d0 > 1.2) {
      put(d0 - 0.6, stuff.pale)
      return
    }
    if (d0 < -1.6) {
      put(1, stuff.dark)
      return
    }
    const a = facet(x * 0.8, y, z + seed * 5, 2.2, seed),
      crack = face.edge,
      id = face.id,
      b = facet(x, y + seed, z, 0.8, seed + 3)
    let fold = 0
    for (const q of [-3.9, -3.45, 3.5, 3.95])
      fold +=
        bump(q + 0.2 * Math.sin(y * 0.7), 0.1, x) *
        0.3 *
        (z > mid ? 1 : 0.4) *
        step(0.36, 0.58, cloud(y * 0.5, z * 0.4, q))
    const dome = Math.hypot(y / r, (z - mid) / r)
    const d =
      Math.max(side + a * 0.22 + fold, end + a * 0.34 + 0.5 * dome * dome - 0.15) +
      b * 0.15 +
      (cloud(x * 2.4, y * 2.4, z * 2.4) - 0.5) * 0.12
    const core = -(d0 + fold) - 0.52
    if (core > d * 0.78 && d < -0.15) put(core, stuff.dark)
    else
      put(d * 0.78, stuff.pale, crack < 0.07 && cloud(x * 0.5, y * 0.5, z * 0.5) > 0.46 ? 0 : 1, id)
  }
}
// 花の丘の岩。並んで曲がった三つの大岩で、間に人が入れない暗い隙間がある。
export function fist(x: number, y: number, z: number) {
  const id = clamp(Math.round(x / 1.62), -1, 1),
    u = x - id * 1.62,
    size = id ? 0.93 : 1.04
  const cy = y + 0.6 + id * 0.1,
    cz = z - 0.7
  // 横から見ると弧を描く太い筒。手前へ巻き込む。
  const turn = Math.atan2(cz, cy),
    ring = Math.hypot(cy, cz) - 1.35 * size,
    knob = 0.13 * bump(1.25, 0.34, turn) + 0.09 * bump(0.1, 0.25, turn)
  const d0 = Math.hypot(u / 0.86, ring / 1.06) * 0.9 - 0.86 * size - knob
  if (d0 > 1) {
    put(d0 - 0.4, stuff.crag)
    return
  }
  if (d0 < -1.2) {
    put(1, stuff.dark)
    return
  }
  const a = facet(x + 3, y, z * 0.8, 1.5, 8),
    crack = face.edge,
    tag = face.id
  let fold = 0
  for (const q of [0.62, 0.72, 1.78, 1.9])
    fold += bump(q, 0.035, turn) * 0.15 * step(0.4, 0.6, cloud(x * 0.8, q * 3, 2))
  crust(
    (d0 + a * 0.15 + facet(x, y, z + 7, 0.6, 5) * 0.12 + fold) * 0.8,
    stuff.crag,
    crack < 0.05 && cloud(x, y, z) > 0.5 ? 0 : 1,
    tag,
  )
}
// 閉じたまぶたのような、低く丸い岩。
export function eye(x: number, y: number, z: number) {
  const dome = egg(x, y + 0.1, z + 0.25, 1.35, 1.05, 1.25)
  if (dome > 0.9) {
    put(dome - 0.3, stuff.pale)
    return
  }
  // 合わせ目は手前の低い所に弧を描き、その上に沿って皺が重なる。
  const line = z - 0.34 - 0.2 * (x / 1.2) ** 2,
    front = step(-0.1, 0.35, y)
  const seam = bump(0, 0.055, line) * 0.24 * front,
    lip = (bump(0.13, 0.07, line) + 0.6 * bump(-0.11, 0.06, line)) * 0.09 * front
  let fold = 0
  for (const q of [0.36, 0.52, 0.72])
    fold +=
      bump(q + 0.1 * (x / 1.2) ** 2, 0.03, line) *
      0.05 *
      front *
      step(0.4, 0.62, cloud(x * 1.2, q * 4, 3))
  const a = facet(x + 5, y, z, 0.8, 6),
    id = face.id,
    crack = face.edge
  const d =
    dome +
    seam -
    lip +
    fold +
    a * 0.075 * (1 - 0.6 * front) +
    (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.07
  crust(d * 0.8, stuff.pale, seam > 0.09 || (crack < 0.04 && cloud(x, y, z) > 0.52) ? 0 : 1, id)
}

// ---- 楔 ----
export type Wedge = {
  tall: number
  // x へ傾く角度と、割れ目の光の強さ。
  tilt: number
  glow: number
  // 周りの地面が持ち上がる量。
  heave: number
  seed: number
}
const half = (r: number) => 0.86 + 0.034 * r
export function wedge(o: Wedge): Form {
  const cos = Math.cos(o.tilt),
    sin = Math.sin(o.tilt)
  const rubble: Stone[] = Array.from({ length: 11 }, (_, i) => {
    const a = i * 0.571 + chance(i, 1, o.seed) * 0.4,
      s = 0.32 + 0.34 * chance(i, 2, o.seed),
      e = 1.55 + 0.7 * chance(i, 3, o.seed)
    return {
      x: Math.cos(a) * e,
      y: Math.sin(a) * e,
      z: 0.05 + o.heave * 0.3,
      a: s * 1.5,
      b: s * 1.1,
      c: s * 0.8,
      turn: a,
      tilt: 0.25 + o.heave * 0.5,
      seed: o.seed * 9 + i,
    }
  })
  const ground = stones(rubble)
  const hung: Form[] = [
    links([half(o.tall * 0.62) + 0.2, 0.2, o.tall * 0.6], [half(2) + 0.35, 0.35, 0.3], 0, 0.42),
    links(
      [-0.35, half(o.tall * 0.8) + 0.2, o.tall * 0.78],
      [-0.5, half(3) + 0.28, o.tall * 0.36],
      0,
      0.42,
    ),
  ]
  return (x, y, z) => {
    const p = x * cos - z * sin,
      r = x * sin + z * cos,
      a = Math.abs(p),
      b = Math.abs(y),
      w = half(r)
    ground(x, y, z)
    if (Math.max(a, b) - w > 1 || r > o.tall + 1) {
      put(Math.max(Math.max(a, b) - w - 0.5, r - o.tall - 0.6), stuff.iron)
      return
    }
    // 面に沿う位置。4面で別の傷にする。
    const wide = a > b,
      u = wide ? y : p,
      side = wide ? (p > 0 ? 0 : 1) : y > 0 ? 2 : 3
    const top = r - o.tall + 0.25 + 0.25 * cloud(p * 1.3, y * 1.3, 2)
    const chips = facet(p, y, r * 0.8, 1.1, o.seed) * 0.07,
      vein = Math.abs(cloud(u * 0.75 + side * 7, r * 0.42, o.seed + side) - 0.5)
    const lit = vein < 0.012 + 0.02 * o.glow * step(o.tall, 0, r) && r < o.tall - 0.8
    // 文字のような傷。升ごとに2〜3本の短い線を刻む。
    const cu = Math.floor(u / 0.4 + 0.5),
      cr = Math.floor(r / 0.52),
      fu = u - cu * 0.4,
      fr = (fract(r / 0.52) - 0.5) * 0.52,
      q = chance(cu + side * 9, cr, o.seed)
    let mark = 0
    if (Math.abs(cu) < 2 && q > 0.2 && r > 1.4 && r < o.tall - 1.6) {
      const lean = (fract(q * 13) - 0.5) * 0.9
      if (Math.abs(fu - fr * lean) < 0.032 && Math.abs(fr) < 0.19) mark = 1
      if (
        Math.abs(fr - (fract(q * 57) - 0.5) * 0.3 - fu * (fract(q * 91) - 0.5) * 2) < 0.03 &&
        Math.abs(fu) < 0.13
      )
        mark = 1
      if (fract(q * 311) > 0.5 && Math.abs(fr + 0.13) < 0.026 && Math.abs(fu) < 0.1) mark = 1
    }
    const core = Math.max(Math.max(a, b) - w + 0.1 + chips, (a + b) * Math.SQRT1_2 - w * 1.3, top)
    if (lit) crust(core + 0.05, stuff.amber, 0, 0, o.glow)
    else
      crust(
        core + mark * 0.06,
        stuff.tint,
        tone.cobble,
        mark ? 0.03 : 0.25 + 0.16 * face.id + 0.12 * cloud(p, y, r * 0.6),
      )
    // 角を押さえる鉄と、回した帯。
    const shell = Math.max(a, b) - w - 0.03,
      strap = w - 0.27 - Math.min(a, b) + 0.05 * grain(r * 1.5, side, 3)
    const torn = cloud(p * 0.5 + 8, y * 0.5, r * 0.35 + o.seed) > 0.66 ? 0.3 : 0
    put(
      Math.max(shell, strap + torn, top - 0.06, -r - 0.8, w - 0.22 - Math.max(a, b)),
      stuff.iron,
      0,
      0,
      0.4,
    )
    const n = Math.round((r - 1.1) / 2.3),
      band = r - 1.1 - n * 2.3
    if (r < o.tall - 1) {
      put(
        Math.max(shell - 0.06, Math.abs(band) - 0.15, w - 0.2 - Math.max(a, b)),
        stuff.iron,
        0,
        0,
        0.7,
      )
      const rivet = (fract(u / 0.44 + 0.5) - 0.5) * 0.44
      put(Math.hypot(rivet, band, Math.max(a, b) - w - 0.1) - 0.065, stuff.iron, 0, 0, 1)
    }
    // 打たれて潰れた頭
    const head = r - o.tall + 0.55
    put(
      Math.max(
        Math.max(a, b) - w - 0.2 - 0.12 * step(-0.2, 0.5, head) + 0.1 * cloud(p * 2, y * 2, r * 2),
        Math.abs(head) - 0.42 - 0.16 * (cloud(p * 1.4, y * 1.4, 6) - 0.5),
        (a + b) * Math.SQRT1_2 - w * 1.34,
        w - 0.5 - Math.max(a, b) - step(0, 0.3, head),
      ),
      stuff.iron,
      0,
      0,
      0.8,
    )
    for (const f of hung) f(p, y, r)
    hoop(p - w - 0.12, y - 0.2, r - o.tall * 0.6, 0.24, 0.07)
    hoop(y - w - 0.12, p + 0.35, r - o.tall * 0.78, 0.24, 0.07)
    // 根元の裂け目から漏れる光
    if (o.glow > 0.3)
      put(
        Math.hypot(p, y) - w * 1.42 + (cloud(x * 2, y * 2, 3) - 0.5) * 1.1 > 0 ? 0.4 : z - 0.06,
        stuff.amber,
        0,
        0,
        o.glow,
      )
  }
}
// 光の柱の根元。z=0 を楔の頭に合わせて載せる。
export function beacon(x: number, y: number, z: number) {
  const a = Math.abs(x),
    b = Math.abs(y),
    m = Math.max(a, b)
  const torn = 1.05 + 0.5 * cloud(x * 1.6, y * 1.6, 2),
    ring = m - 1.24 - z * 0.12 + 0.1 * cloud(x * 2, y * 2, z * 2)
  put(Math.max(ring, 0.98 + z * 0.14 - m, z - torn, -z), stuff.iron, 0, 0, 0.7)
  put(
    Math.max(m - 1.02, z - 0.35 - 0.4 * (1 - m) - 0.3 * cloud(x * 3, y * 3, 5), -z),
    stuff.amber,
    0,
    0,
    1,
  )
  for (let i = 0; i < 5; i++) {
    const t = i * 1.26 + 0.3,
      e = i ? 0.55 : 0,
      h = i ? 0.8 + 0.7 * chance(i, 2, 2) : 2
    put(
      Math.max(
        (Math.hypot(x - Math.cos(t) * e, y - Math.sin(t) * e) - 0.26 * (1 - z / h)) * 0.9,
        z - h,
      ),
      stuff.amber,
      0,
      0,
      1,
    )
  }
}

// ---- 骨 ----
// 太い骨の柱。上端は斜めに折れ、折れ口に細かい穴が覗く。
export function shaft(
  path: readonly P[],
  thick: readonly number[],
  seed: number,
  snap: number,
): Form {
  const n = path.length - 1
  return (x, y, z) => {
    let d = 1e9,
      at = 0,
      nx = 0,
      ny = 0,
      nz = 0,
      girth = 1,
      past = 0
    for (let i = 0; i < n; i++) {
      const a = path[i]!,
        b = path[i + 1]!,
        ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        l = ux * ux + uy * uy + uz * uz
      const raw = ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / l,
        h = clamp(raw)
      const ex = x - a[0] - ux * h,
        ey = y - a[1] - uy * h,
        ez = z - a[2] - uz * h,
        r = mix(thick[i]!, thick[i + 1]!, h),
        e = Math.hypot(ex, ey, ez) - r
      if (e < d) {
        d = e
        at = i + h
        nx = ex
        ny = ey
        nz = ez
        girth = r
        past = i === n - 1 ? (raw - 1) * Math.sqrt(l) : -9
      }
    }
    if (d > 1) {
      put(d - 0.2, stuff.bone)
      return
    }
    const round = Math.atan2(ny, nx),
      long = at * 1.3
    d +=
      (cloud(long * 1.4, round * 1.6 + 5, seed) - 0.5) * 0.24 * girth +
      0.045 * girth * Math.sin(round * 5 + 3 * cloud(x * 0.5, y * 0.5, z * 0.5))
    const crack = Math.abs(cloud(long * 0.7, round * 1.1 + 4, seed + 5) - 0.5)
    // 折れ口は片側へ長く裂ける。
    const cut =
      past +
      girth * snap * (0.9 + Math.cos(round - 1) * 0.8 + (grain(round * 5, 1, seed) - 0.5) * 0.9)
    const core = Math.hypot(nx, ny, nz)
    if (cut > d - 0.04 && cut > -0.5)
      crust(
        Math.max(d, cut + (core < girth * 0.5 ? 0.05 + 0.1 * grain(x * 7, y * 7, z * 7) : 0)) * 0.8,
        stuff.tint,
        tone.bone,
        core < girth * 0.5 ? 0.24 + 0.4 * grain(x * 7, y * 7, z * 7) : 0.6,
        1,
      )
    else crust(Math.max(d, cut) * 0.82, stuff.bone, long, crack)
  }
}
// 地面から突き出た、先の尖った骨。
export function spur(x: number, y: number, z: number) {
  for (const [px, py, lean, turn, tall, r] of [
    [0, 0, 0.7, 0.3, 2.3, 0.42],
    [-0.55, 0.35, 0.45, 1.4, 1.35, 0.27],
    [0.62, 0.42, 0.55, -0.6, 0.95, 0.22],
  ] as const) {
    const t = clamp(z / tall, -0.3, 1),
      cx = px + Math.cos(turn) * lean * t * t,
      cy = py + Math.sin(turn) * lean * t * t,
      g = r * (1 - 0.86 * Math.max(t, 0)) + 0.02,
      l = Math.hypot(x - cx, y - cy)
    const a = Math.atan2(y - cy, x - cx),
      crack = Math.abs(cloud(z * 1.2 + px * 9, a * 1.1, 3) - 0.5)
    put(
      Math.max(
        l - g - 0.05 * r * Math.sin(a * 5 + z * 2) - (cloud(x * 3, y * 3, z * 2) - 0.5) * 0.1,
        z - tall,
      ) * 0.8,
      stuff.bone,
      z,
      crack,
    )
  }
  spurFoot(x, y, z)
}
const spurFoot = stones([
  { x: 0.5, y: -0.4, z: 0.02, a: 0.4, b: 0.3, c: 0.2, turn: 0.5, tilt: 0.3, seed: 61 },
  { x: -0.6, y: -0.2, z: 0, a: 0.34, b: 0.26, c: 0.2, turn: 2, tilt: -0.3, seed: 62 },
  { x: 0.05, y: 0.62, z: 0, a: 0.36, b: 0.24, c: 0.16, turn: 3, seed: 63 },
])
// 岩に見える背骨の一つ。穴の開いた弧と、三つの突起を持つ。
export function vertebra(x: number, y: number, z: number) {
  const far = Math.max(Math.abs(x) - 2.1, Math.abs(y) - 1.9, z - 2.7)
  if (far > 0.7) {
    put(far, stuff.pale)
    return
  }
  // 円い胴は x を軸に横たわり、両端の面がくぼむ。
  const l = Math.hypot(y * 0.92, z - 0.72)
  let d = Math.max(
    l - 1.02 - 0.16 * (x / 0.95) ** 2,
    Math.abs(x) - 0.92 + 0.14 * Math.max(0, 0.8 - l),
  )
  const ring = Math.hypot(Math.hypot(y, (z - 1.75) * 0.95) - 0.62, x * 0.62) - 0.27
  d = melt(d, ring, 0.25)
  d = melt(d, rod(x, y, z, [0.1, 0, 2.2], [1.15, 0, 2.62], 0.3, 0.16), 0.3)
  for (const s of [-1, 1]) {
    d = melt(d, rod(x, y, z, [0, s * 0.7, 1.4], [0.5, s * 1.68, 1.72 - s * 0.24], 0.27, 0.17), 0.3)
    d = melt(d, rod(x, y, z, [-0.2, s * 0.5, 1.9], [-0.85, s * 0.55, 2.1], 0.2, 0.15), 0.2)
  }
  const a = facet(x + 2, y, z, 0.9, 12),
    id = face.id,
    crack = face.edge
  crust(
    (d + a * 0.08 + (cloud(x * 2.4, y * 2.4, z * 2.4) - 0.5) * 0.14) * 0.8,
    stuff.pale,
    crack < 0.04 && cloud(x, y, z) > 0.52 ? 0 : 1,
    id,
  )
}
// 白い杭の並びに見える歯。大きさと傾きを揃えず、1本は折れている。
export function teeth(x: number, y: number, z: number) {
  const n = clamp(Math.round(x / 0.82), -3, 3)
  if (n === 2) put(1, stuff.bone)
  for (const m of [n - 1, n, n + 1]) {
    if (m < -3 || m > 3 || m === 2) continue
    const q = (k: number) => chance(m, k, 14),
      tall = m === -1 ? 0.75 : 1.25 + 0.6 * q(1),
      lean = (q(2) - 0.5) * 0.3,
      u = x - m * 0.82 - lean * z,
      v = y - 0.12 * m * m * 0.4 + 0.3 - 0.1 * z,
      t = clamp(z / tall)
    const w = 0.33 + 0.05 * Math.sin(Math.PI * t) - 0.12 * t * t,
      e = 0.27 - 0.16 * t * t
    const top =
      z -
      tall +
      0.5 * Math.max(0, Math.abs(u) - 0.1) +
      (m === -1 ? 0.8 * (cloud(u * 3, v * 3, 4) - 0.5) : 0)
    const d = Math.max(egg(u, v, 0, w, e, 1), top)
    const crack = Math.abs(cloud(u * 2 + m * 5, z * 1.1, 6) - 0.5)
    const gum = z < 0.3 + 0.12 * cloud(x * 3, 1, 2)
    put(d * 0.8, gum ? stuff.tint : stuff.bone, gum ? tone.drift : z, gum ? 0.34 : crack * 1.4)
  }
  put(
    Math.max(egg(x, y + 0.1, z + 0.12, 3, 0.62, 0.3), -z - 0.6) +
      (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.16,
    stuff.pale,
    1,
    0.3,
  )
}

// ---- 髪 ----
export type Tress = { r: number; tall: number; seed: number; locks: number }
// 幹に見える髪の束。大きな束と細い筋を二重に重ね、上では束がほどけて垂れる。
export function tress(o: Tress): Form {
  // ほどけた髪は、同じ所から出た数本ずつの房にする。
  const loose: Cord[] = Array.from({ length: o.locks * 5 }, (_, i) => {
    const g = Math.floor(i / 5),
      q = (k: number) => chance(g, k, o.seed),
      e = (k: number) => chance(i, k, o.seed + 40) - 0.5,
      a = g * 2.4 + q(1) + e(1) * 0.7,
      z = o.tall * (0.55 + 0.4 * q(2)) + e(2) * 0.5,
      far = o.r + 0.12 + 0.55 * q(3) * (0.6 + e(3)),
      fall = (1.6 + 4 * q(4)) * (1 + e(4) * 0.7)
    const at = (l: number, h: number, t = 0): P => [Math.cos(a + t) * l, Math.sin(a + t) * l, h]
    const drift = e(5) * 0.7
    return {
      path: curve([
        at(o.r * 0.6, z + 1.1),
        at(o.r * 0.95, z + 0.35),
        at(far, z - 0.5, drift * 0.3),
        at(far + 0.1 * q(5), z - fall * 0.6, drift * 0.6),
        at(far + e(6) * 0.3, z - fall, drift),
      ]),
      r: 0.07 + 0.035 * q(6),
      end: 0.03,
      stuff: stuff.hair,
      s: chance(i, 7, o.seed),
    }
  })
  const hung = cords(loose, 0.05),
    n = 9 + (o.seed % 3)
  return (x, y, z) => {
    hung(x, y, z)
    const l = Math.hypot(x, y),
      grow = o.r * (1 + 0.85 * Math.exp(-Math.max(z, -0.3) / 0.75) - 0.12 * (z / o.tall))
    if (l > grow + 0.8) {
      put(Math.max(l - grow - 0.4, z - o.tall), stuff.hair)
      return
    }
    const sway = 0.12 * Math.sin(z * 0.5 + o.seed),
      turn =
        Math.atan2(y, x - sway) +
        0.16 * z +
        0.3 * Math.sin(z * 0.45 + o.seed) +
        0.5 * (cloud(x * 0.8, y * 0.8, z * 0.25) - 0.5)
    const p = (turn / TAU + 2) * n,
      c = fract(p) - 0.5,
      id = chance(Math.floor(p) % n, 3, o.seed),
      f = fract(p * 4) - 0.5
    const strand =
      grow * (0.86 + 0.16 * id) +
      0.3 * grow * (Math.sqrt(1 - 3.4 * c * c > 0 ? 1 - 3.4 * c * c : 0) - 0.7) -
      0.09 * f * f
    crust(
      Math.max(Math.hypot(x - sway, y) - strand, z - o.tall) * 0.72,
      stuff.hair,
      z + id * 4,
      turn * o.r * 1.4,
      id,
    )
  }
}
// 髪の根元。皮膚のように張った土が、束を締めて盛り上がる。
export function follicle(x: number, y: number, z: number) {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  const rise = 0.72 * bump(0.72, 0.42, l) + 0.05 * Math.sin(a * 7 + l * 3) * step(1.3, 0.6, l)
  const d = Math.max(z - rise - (cloud(x * 2.2, y * 2.2, 2) - 0.5) * 0.22, l - 1.42, -z - 0.6)
  const bare = l < 0.86 + 0.24 * (cloud(x * 1.6, y * 1.6, 5) - 0.5) * 2
  put(
    d * 0.7,
    bare ? stuff.tint : stuff.earth,
    bare ? tone.pallor : 0,
    bare ? 0.2 + 0.24 * grain(a * 9, l * 2, 1) : 0,
    0,
  )
  for (let i = 0; i < 16; i++) {
    const t = i * 0.4 + chance(i, 1, 6) * 0.4,
      e = 0.42 + 0.1 * chance(i, 2, 6)
    put(
      rod(
        x,
        y,
        z,
        [Math.cos(t) * e, Math.sin(t) * e, 0.1],
        [Math.cos(t + 0.3) * 0.28, Math.sin(t + 0.3) * 0.28, 0.95 + 0.55 * chance(i, 3, 6)],
        0.09,
        0.04,
      ),
      stuff.hair,
      z,
      t * 0.4,
      chance(i, 4, 6),
    )
  }
}
// 上から垂れて床に溜まる髪。w は幅の半分。
export function curtain(w: number, tall: number, count: number, r: number, seed: number): Form {
  const list: Cord[] = Array.from({ length: count }, (_, i) => {
    const q = (k: number) => chance(i, k, seed),
      // 数本ずつ寄り合い、間に向こうが見える隙間を残す。
      n = Math.max(1, Math.round(count / 5)),
      home = ((i % n) + 0.5 + 0.5 * (chance(i % n, 1, seed + 5) - 0.5)) / n,
      x = (home * 2 - 1) * w + (q(1) - 0.5) * 0.36,
      y = (q(2) - 0.5) * 0.4,
      wave = (k: number) => (chance(i % n, k, seed + 9) - 0.5) * 0.36 + (q(k) - 0.5) * 0.2,
      // 細い束は床に着かず、途中で切れる。
      short = q(4) < 0.28 || w < 0.4 ? 0.3 + 1.3 * q(5) : 0
    const path: P[] = [
      [x * 0.94, y * 0.6, tall],
      [x + wave(11), y, tall * 0.74],
      [x + wave(12), y * 1.2, tall * 0.48 + short * 0.5],
      [x + wave(13), y + 0.05, tall * 0.2 + short * 0.9],
      [x + wave(14), y + 0.02, 0.1 + short],
    ]
    // 床に着いた先は、手前か奥へ流れて溜まる。
    if (!short) {
      const side = q(6) < 0.62 ? 1 : -1
      path.push(
        [x + wave(14) + (q(7) - 0.5) * 0.5, y + side * 0.32, 0.06],
        [x + wave(14) + (q(7) - 0.5) * 1.1, y + side * (0.4 + 0.3 * q(8)), 0.05],
      )
    }
    return {
      path: curve(path, 2),
      r: r * (0.75 + 0.5 * q(9)),
      end: r * 0.4,
      stuff: stuff.hair,
      s: q(10),
    }
  })
  return cords(list, 0.04)
}

// ---- 神の血 ----
// 地面の裂け目。両端は y=0 で幅を揃え、続けて並べられる。
export function fissure(x: number, y: number, z: number) {
  if (Math.abs(y) > 1.3) {
    put(Math.abs(y) - 1.1, stuff.crag)
    return
  }
  const free = step(2.02, 1.3, Math.abs(x)),
    line = free * (0.24 * Math.sin(x * 2.1) + 0.1 * Math.sin(x * 5.3 + 1)),
    v = Math.abs(y - line),
    wide = 0.2 + free * 0.16 * (cloud(x * 1.6, 3, 1) - 0.4)
  const a = facet(x + 4, y, z, 0.62, 3),
    id = face.id,
    crack = face.edge
  const worn = step(0.35, 0.65, cloud(x * 1.1, y > line ? 3 : 8, 4)),
    lip = (0.07 + 0.13 * worn) * bump(wide + 0.1, 0.16, v) + 0.03 * step(0.9, 0.3, v)
  const bank = Math.max(
    z - lip - a * (0.06 + 0.1 * worn) * step(0.8, 0.35, v) + 0.02,
    wide - v,
    v - 0.62 - 0.4 * (cloud(x * 2.2, y * 2.2, 6) - 0.5) * free,
    Math.abs(x) - 2.02,
    -0.3 - z,
  )
  if (v > 0.34 + 0.2 * worn) put(bank * 0.75, stuff.earth)
  else put(bank * 0.75, stuff.crag, crack < 0.035 ? 0 : 1, id)
  put(
    Math.max(
      z - 0.035 - 0.05 * (cloud(x * 4, y * 4, 1) - 0.5),
      v - wide - 0.06,
      Math.abs(x) - 2.02,
      -0.3 - z,
    ),
    stuff.vein,
  )
}
// 床石が割れて開いた口。手前（+y）から段が下り、底の血が光る。
export function breach(x: number, y: number, z: number) {
  const q = Math.hypot(x / 1.3, y / 0.95),
    rim = (q - 1) * 0.95 + (cloud(x * 1.7, y * 1.7, 5) - 0.5) * 0.34,
    low = Math.max(rim, -0.15 - z)
  put(Math.max(z - 0.035, low), stuff.vein)
  // 奥の口から、血の光が漏れる。
  put(Math.max(z - 0.05, low + 0.14, y + 0.12 + 0.12 * Math.sin(x * 6)), stuff.amber, x, y, 1)
  // 奥ほど暗い段。段の間から光が漏れる。
  for (let i = 0; i < 4; i++) {
    const v = y - 0.66 + i * 0.36,
      wide = 0.86 - i * 0.07
    put(
      Math.max(box(x, v, z - 0.02, wide, 0.12, 0.05), rim + 0.04),
      stuff.tint,
      tone.stone,
      0.4 - i * 0.1,
      1,
    )
  }
  // 持ち上がった床石。手前は開けておく。
  const a = Math.atan2(y / 0.95, x / 1.3)
  for (let i = 0; i < 9; i++) {
    if (i === 6) continue
    const at = Math.PI * (0.72 + i * 0.2) + (chance(i, 1, 6) - 0.5) * 0.4,
      c = Math.cos(at),
      n = Math.sin(at),
      size = 0.55 + 0.75 * chance(i, 3, 2),
      far = 0.96 + 0.3 * chance(i, 2, 8),
      yaw = (chance(i, 4, 4) - 0.5) * 1.1
    if (Math.abs(Math.atan2(Math.sin(a - at), Math.cos(a - at))) > 1) continue
    const dx = x - c * 1.52 * far,
      dy = y - n * 1.16 * far,
      cy = Math.cos(at + yaw),
      sy = Math.sin(at + yaw),
      out = dx * cy + dy * sy,
      side = dy * cy - dx * sy,
      up = z - 0.17 * size + out * (0.25 + 0.5 * chance(i, 6, 3))
    put(box(out, side, up, 0.34 * size, 0.3 * size, 0.055) * 0.85, stuff.stone, side, out, 0.8)
  }
  // 床を走る割れ目。
  const l = Math.hypot(x, y)
  for (let i = 0; i < 6; i++) {
    const at = 0.4 + i * 1.05 + chance(i, 5, 1) * 0.5,
      out = x * Math.cos(at) + y * Math.sin(at)
    if (out < 0.8) continue
    const side = y * Math.cos(at) - x * Math.sin(at) - 0.12 * Math.sin(out * 5 + i)
    put(Math.max(Math.abs(side) - 0.07 * (1 - l / 2.5), l - 2.3, z - 0.045, -0.1 - z), stuff.vein)
  }
}
export function pool(x: number, y: number, z: number) {
  const l = Math.hypot(x, y * 1.15),
    a = Math.atan2(y, x),
    r = 0.95 + 0.5 * (cloud(Math.cos(a) * 1.3 + 4, Math.sin(a) * 1.3, 2) - 0.5)
  put(Math.max(z - 0.03, l - r, -0.2 - z), stuff.vein)
  // 縁では固まって、黒い皮になる。
  const skin = Math.abs(l - r - 0.03) - 0.1 - 0.12 * cloud(x * 3, y * 3, 7)
  put(Math.max(z - 0.06 - 0.03 * cloud(x * 5, y * 5, 1), skin, -0.2 - z), stuff.gore)
  if (cloud(x * 2.1, y * 2.1, 9) > 0.62)
    put(Math.max(z - 0.045, l - r * 0.92, -0.2 - z), stuff.gore)
}
// 湧き出し口。低い石囲いと、汲むための桶と樋。
export function spring(x: number, y: number, z: number) {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  const n = 13,
    p = (a / TAU + 1) * n,
    row = z < 0.3 ? 0 : 1,
    seam = Math.min(fract(p + row * 0.5), 1 - fract(p + row * 0.5)) * ((TAU * 1.1) / n),
    id = chance(Math.floor(p + row * 0.5) % n, row, 3)
  const gone = row === 1 && id > 0.72
  const wall = Math.max(
    Math.abs(l - 1.08) - 0.2 - 0.05 * id,
    z - (gone ? 0.3 : 0.62 + 0.06 * id),
    -0.4 - z,
  )
  put(
    (wall +
      (seam < 0.03 || Math.abs(z - 0.3) < 0.02 ? 0.04 : 0) +
      (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.06) *
      0.9,
    stuff.stone,
    a,
    z,
    seam < 0.03 || Math.abs(z - 0.3) < 0.02 ? -1 : id,
  )
  const boil = 0.3 + 0.1 * bump(0, 0.4, Math.hypot(x + 0.15, y + 0.1))
  put(Math.max(z - boil, l - 0.95, -0.2 - z), stuff.vein)
  // 湧き口の割れた岩
  springRock(x, y, z)
  // 樋
  const u = x - 1.75,
    v = y - 0.5,
    w = z - 0.36 + u * 0.12
  put(
    Math.max(box(u, v, w, 0.7, 0.17, 0.12), -box(u, v, w - 0.08, 0.72, 0.1, 0.12)),
    stuff.plank,
    u,
    v,
    0.6,
  )
  put(Math.max(box(u, v, w - 0.01, 0.7, 0.1, 0.03)), stuff.vein)
  put(box(u - 0.45, v, z - 0.12, 0.07, 0.12, 0.16), stuff.timber, z, v, 1)
  // 桶
  const e = x - 1.5,
    f = y + 0.62,
    g = Math.hypot(e, f)
  put(
    Math.max(g - 0.2 - 0.12 * z, z - 0.42, -Math.max(g - 0.15 - 0.12 * z, 0.3 - z)),
    stuff.plank,
    z,
    Math.atan2(f, e) * 0.3,
    chance(Math.floor(Math.atan2(f, e) * 2.4), 2, 2),
  )
  for (const q of [0.1, 0.33])
    put(
      Math.max(Math.abs(g - 0.22 - 0.12 * z) - 0.025, Math.abs(z - q) - 0.03),
      stuff.iron,
      0,
      0,
      0.6,
    )
  put(Math.max(g - 0.18, Math.abs(z - 0.28) - 0.03), stuff.vein)
}
const springRock = stones([
  { x: -0.5, y: -0.45, z: 0.45, a: 0.5, b: 0.36, c: 0.62, turn: 0.8, tilt: 0.3, seed: 71 },
  { x: 0.1, y: -0.62, z: 0.34, a: 0.36, b: 0.26, c: 0.42, turn: 2, tilt: -0.3, seed: 72 },
])
// 固まった血の結晶。面ごとに明るさを変え、割れ口だけを強く光らせる。
export const crystal: Form = (() => {
  const spikes = Array.from({ length: 11 }, (_, i) => {
    const q = (k: number) => chance(i, k, 8),
      a = i * 2.4,
      e = i ? 0.2 + 0.4 * q(1) : 0,
      tall = i ? 0.35 + 0.6 * q(2) * (1 - e * 0.5) : 1.35
    return {
      x: Math.cos(a) * e,
      y: Math.sin(a) * e,
      tall,
      r: 0.1 + 0.09 * q(3) + (i ? 0 : 0.06),
      lx: Math.cos(a) * e * 0.8,
      ly: Math.sin(a) * e * 0.8,
      turn: q(4) * 2,
    }
  })
  return (x, y, z) => {
    put(
      egg(x, y, z + 0.08, 0.85, 0.75, 0.2) + (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.14,
      stuff.gore,
    )
    for (const s of spikes) {
      const t = z / s.tall,
        u = x - s.x - s.lx * t,
        v = y - s.y - s.ly * t,
        a = Math.atan2(v, u) + s.turn,
        l = Math.hypot(u, v),
        side = Math.floor((a / TAU + 2) * 6)
      const six = l * Math.cos((fract((a / TAU + 2) * 6) - 0.5) * (TAU / 6)),
        d = Math.max(six - s.r * (1 - 0.25 * t), (six + (z - s.tall) * 0.55) * 0.85, -0.2 - z)
      const q = chance(side, Math.floor(s.tall * 90), 4)
      const ink =
        Math.abs(l - six) > s.r * 0.13 && t > 0.2
          ? special.blaze
          : q < 0.4
            ? special.ember
            : q < 0.85
              ? special.vein
              : special.blaze
      put(d * 0.85, stuff.tint, ink, 0, 1)
    }
  }
})()

// ---- 肉と皮 ----
// 岩の間から肉の束が膨らむ壁。両端は同じ形にして並べられる。
export function fleshWall(x: number, y: number, z: number) {
  const out = Math.max(Math.abs(x) - 2.04, -0.75 - y, z - 3.1)
  if (out > 0.6 || y > 1.4) {
    put(Math.max(out, y - 1), stuff.crag)
    return
  }
  const share = step(1.2, 1.9, Math.abs(x)),
    e = x > 0 ? x - 4 : x
  const both = (f: (q: number, seed: number) => number) =>
    (share < 1 ? f(clamp(x, -2, 2), 5) * (1 - share) : 0) + (share > 0 ? f(e, 1) * share : 0)
  // 肉は斜めの帯にまとめ、岩との境を深く落とす。
  const mask = both((q, s) => cloud(q * 0.62 + z * 0.4 + s, z * 0.5 - q * 0.3, s)),
    soft = step(0.47, 0.56, mask)
  const stone = both((q, s) => facet(q + s * 3, y, z, 0.95, s)),
    crack = face.edge,
    id = face.id
  const along = x * 0.62 + z * 0.78,
    over = both((q, s) => z * 0.62 - q * 0.78 + 0.22 * Math.sin(q * 1.3 + s) + s * 3),
    band = fract(over / 0.42) - 0.5,
    swell = 0.24 * Math.sqrt(Math.max(0, 1 - 3.6 * band * band))
  const rock = y - 0.12 - 0.22 * (1 - z / 3) - stone * 0.32,
    flesh = y - 0.02 - 0.3 * soft - swell * soft
  const lid = z - 2.95 - 0.2 * (stone + 0.2)
  const glow = Math.abs(mask - 0.5) < 0.016 && cloud(x * 1.2, z * 1.2, 6) > 0.46
  if (soft > 0.5) {
    const d = Math.max(flesh, lid, out) * 0.75
    if (glow) crust(d, stuff.vein)
    else meat(d, along, over, chance(Math.floor(over / 0.42), 1, 2))
  } else
    crust(
      Math.max(rock, lid, out) * 0.75,
      glow ? stuff.vein : stuff.crag,
      crack < 0.045 ? 0 : 1,
      id,
    )
}
export function fleshMound(x: number, y: number, z: number) {
  const l = Math.hypot(x, y)
  if (l > 1.9) {
    put(l - 1.6, stuff.flesh)
    return
  }
  const a = Math.atan2(y, x),
    top = egg(x, y, z + 0.1, 1.1, 0.95, 0.85)
  // 筋は頂から放射状に流れ、束の間が落ち込む。
  const p = (a / TAU + 1) * 8 + 0.8 * Math.sin(l * 2.6) + (cloud(x * 1.5, y * 1.5, z) - 0.5) * 1.6,
    band = fract(p) - 0.5,
    id = chance(Math.floor(p), 2, 5)
  const d =
    top -
    0.16 * Math.sqrt(Math.max(0, 1 - 3.8 * band * band)) * step(0.1, 0.5, l) +
    (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.14
  const glow = Math.abs(band) > 0.46 && id > 0.55 && l > 0.3
  if (glow) crust(d * 0.72, stuff.vein)
  else meat(d * 0.72, l + z, a * 0.9, id)
  moundRock(x, y, z)
}
const moundRock = stones([
  { x: 0.95, y: 0.45, z: 0.1, a: 0.45, b: 0.34, c: 0.4, turn: 0.4, tilt: 0.4, seed: 81 },
  { x: -0.95, y: 0.35, z: 0.08, a: 0.4, b: 0.3, c: 0.34, turn: 2.2, tilt: -0.3, seed: 82 },
  { x: 0.2, y: -0.95, z: 0.08, a: 0.42, b: 0.3, c: 0.32, turn: 1.2, seed: 84 },
])
// 二本の柱の間に張った皮。上下を紐で引き、破れと継ぎ目がある。
export const drape: Form = (() => {
  const frame = bars([
    { a: [-1.52, 0, -0.5], b: [-1.42, 0, 2.75], w: 0.075, h: 0.075 },
    { a: [1.5, 0.05, -0.5], b: [1.44, 0, 2.6], w: 0.075, h: 0.075 },
    { a: [-1.75, 0, 2.52], b: [1.72, 0, 2.44], w: 0.06, h: 0.06 },
  ])
  const ties: Cord[] = Array.from({ length: 14 }, (_, i) => {
    const t = (i % 7) / 6
    return i < 7
      ? {
          path: [
            [-1.2 + 2.4 * t, 0, 2.18 - 0.08 * Math.sin(t * 9)],
            [-1.24 + 2.5 * t, 0, 2.5],
          ] as P[],
          r: 0.03,
          stuff: stuff.rope,
        }
      : {
          path: [
            [i & 1 ? 1.18 : -1.18, 0, 0.5 + t * 1.6],
            [i & 1 ? 1.48 : -1.48, 0, 0.42 + t * 1.75],
          ] as P[],
          r: 0.03,
          stuff: stuff.rope,
        }
  })
  const cord = cords(ties)
  return (x, y, z) => {
    frame(x, y, z)
    cord(x, y, z)
    // 縁は紐の間で弓なりにへこむ。
    const eu = 1.3 - 0.13 * Math.abs(Math.sin(z * 5.6)) - Math.abs(x),
      et = 2.24 - 0.1 * Math.abs(Math.sin(x * 7.4)) - z,
      eb = z - 0.34 - 0.24 * cloud(x * 2.2, 1, 3)
    const hole = egg(x - 0.42, 0, z - 0.95, 0.24, 1, 0.33) + (cloud(x * 5, z * 5, 2) - 0.5) * 0.2
    const sag =
      y -
      0.16 * Math.sin((x / 1.3) * 1.4 + 1.4) * Math.sin(z * 1.2) -
      0.04 * Math.sin(x * 6 + z * 3)
    const seam = Math.abs(x + 0.34 + 0.1 * Math.sin(z * 2)) < 0.03
    put(
      Math.max(Math.abs(sag) - 0.035, -eu, -et, -eb, -hole) * 0.8,
      seam ? stuff.tint : stuff.skin,
      seam ? tone.gore : x,
      seam ? 0.7 : z,
      1,
    )
  }
})()
// 地面から岩へ張りつめた腱。細い束を撚り、両端は広がって食い込む。
export const tendon: Form = (() => {
  const list: Cord[] = []
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU,
      path: P[] = []
    for (let k = 0; k <= 8; k++) {
      const t = k / 8,
        e = 0.11 + 0.3 * Math.abs(t - 0.5) ** 3 * 8,
        q = a + t * 2.2
      path.push([-2 + 4 * t, Math.cos(q) * e, 0.35 + 1.25 * t + Math.sin(q) * e * 0.8])
    }
    list.push({ path, r: 0.075, stuff: stuff.flesh, s: chance(i, 1, 3) })
  }
  // 切れて垂れた束
  list.push({
    path: [
      [0.6, 0.1, 1.15],
      [0.75, 0.24, 0.8],
      [0.66, 0.3, 0.35],
    ],
    r: 0.05,
    end: 0.02,
    stuff: stuff.flesh,
    s: 0.8,
  })
  const body = cords(list, 0.05),
    ends = stones([
      { x: -2.05, z: 0.1, a: 0.42, b: 0.5, c: 0.42, turn: 0.3, seed: 91 },
      { x: 2.05, z: 0.75, a: 0.42, b: 0.52, c: 1.15, turn: 0.2, tilt: -0.1, seed: 92 },
    ])
  return join(body, ends)
})()

// ---- 死の跡 ----
const lie = (x: number, y: number, z: number) => {
  let d = egg(x + 0.78, y, z - 0.13, 0.14, 0.11, 0.14)
  d = melt(d, egg(x + 0.38, y, z - 0.13, 0.34, 0.26, 0.17), 0.12)
  d = melt(d, egg(x - 0.12, y, z - 0.12, 0.32, 0.2, 0.15), 0.14)
  for (const s of [-1, 1]) {
    d = melt(d, rod(x, y, z, [0.1, s * 0.09, 0.12], [0.55, s * 0.1, 0.16], 0.1, 0.075), 0.1)
    d = melt(d, rod(x, y, z, [0.55, s * 0.1, 0.16], [0.92, s * 0.08, 0.08], 0.075, 0.05), 0.08)
  }
  return d
}
// 布を掛けた遺体。布は体の高い所から皺を寄せて地面へ流れ、足先だけが出る。
export function shroud(x: number, y: number, z: number) {
  const d = lie(x, y, z * 0.86)
  if (d > 0.7) {
    put(d - 0.2, stuff.linen)
    return
  }
  for (const s of [-1, 1]) {
    put(egg(x - 1.02, y - s * 0.1, z - 0.13, 0.055, 0.05, 0.13), stuff.pallor)
    put(rod(x, y, z, [0.75, s * 0.08, 0.1], [1.0, s * 0.1, 0.07], 0.05), stuff.pallor)
  }
  const spread =
      Math.hypot((x + 0.05) / 0.98, y / 0.42) - 1 + 0.3 * (cloud(x * 2.6, y * 2.6, 3) - 0.5),
    flat = Math.max(spread * 0.4, z - 0.04, -z - 0.1)
  // 皺は胸と膝から床へ向かって走らせ、体の上は張ったままにする。
  const side = step(0.1, 0.26, Math.abs(y)),
    fold = 2 * Math.abs(Math.sin(x * 6.3 + 7 * cloud(x * 1.6, y * 1.2, 1))) - 1
  const sheet = Math.max(
    melt(d - 0.03, flat, 0.1) + 0.02 * fold * side,
    x - 0.88 - 0.06 * Math.sin(y * 9),
  )
  const stain =
    Math.hypot((x + 0.4) / 0.2, (y - 0.03) / 0.13) + 0.9 * (cloud(x * 5, y * 5, 6) - 0.5)
  put(
    sheet * 0.8,
    stuff.tint,
    stain < 0.9 ? tone.gore : tone.linen,
    stain < 0.9
      ? 0.62
      : 0.66 -
          0.16 * side * (0.5 - 0.5 * fold) +
          0.2 * (cloud(x * 3, y * 3, z * 3) - 0.5) -
          0.14 * step(0.12, 0.02, z),
    1,
  )
  // 風で飛ばないように置いた石
  for (const [px, py] of [
    [-0.55, 0.43],
    [0.35, 0.41],
    [-0.1, -0.42],
  ] as const)
    put(
      egg(x - px, y - py, z - 0.06, 0.1, 0.085, 0.075) + (cloud(x * 8, y * 8, z * 8) - 0.5) * 0.05,
      stuff.stone,
      0,
      0,
      0.5,
    )
}
// 倒れた人。向き、曲がり方、服の色を番号で変える。手と足先は肌を見せる。
type Body = { x: number; y: number; z: number; turn: number; tip: number; seed: number }
export function bodies(list: readonly Body[]): Form {
  const all = list.map((b) => {
    const q = (k: number) => chance(b.seed, k, 33),
      garb = [tone.drift, tone.linen, tone.cloth, tone.hay, tone.iron, tone.timber][
        Math.floor(q(1) * 6)
      ]!,
      hose = [tone.drift, tone.timber, tone.mire][Math.floor(q(2) * 3)]!
    const c: Cord[] = []
    const cloth = (path: P[], r: number, end: number, u = garb, v = 0.42) =>
      c.push({ path, r, end, stuff: stuff.tint, u, v })
    cloth(
      [
        [-0.46, 0, 0],
        [-0.1, 0.02, 0.02],
        [0.06, 0, 0],
      ],
      0.19,
      0.17,
    )
    for (const s of [-1, 1]) {
      const e = (q(3 + s) - 0.5) * 0.9,
        f = s * (0.3 + 0.35 * q(6 + s)),
        elbow: P = [-0.42 + e * 0.5, f, 0.04],
        hand: P = [-0.42 + e, f + s * 0.12 * q(9 + s) + 0.1, -0.06]
      cloth([[-0.42, s * 0.16, 0], elbow], 0.085, 0.07)
      c.push({ path: [elbow, hand], r: 0.055, end: 0.045, stuff: stuff.pallor })
      const knee: P = [0.5, s * (0.12 + 0.2 * q(12 + s)), 0.1 * q(14 + s)],
        foot: P = [0.84 - 0.2 * q(16 + s), knee[1] + (q(18 + s) - 0.5) * 0.3, -0.04]
      cloth([[0.06, s * 0.09, 0], knee, foot], 0.115, 0.075, hose, 0.36)
      c.push({
        path: [foot, [foot[0] + 0.1, foot[1], foot[2] + 0.07]],
        r: 0.05,
        stuff: q(20) < 0.5 ? stuff.pallor : stuff.hide,
      })
    }
    c.push({
      path: [
        [-0.56, 0, 0.02],
        [-0.72, 0.03, 0.02],
      ],
      r: 0.08,
      end: 0.125,
      stuff: q(21) < 0.6 ? stuff.hair : stuff.linen,
      s: 0.9,
    })
    return {
      ...b,
      form: cords(c, 0.02),
      cos: Math.cos(b.turn),
      sin: Math.sin(b.turn),
      up: Math.cos(b.tip),
      dip: Math.sin(b.tip),
    }
  })
  return (x, y, z) => {
    for (const b of all) {
      const p = x - b.x,
        q = y - b.y,
        r = z - b.z,
        far = Math.hypot(p, q, r) - 1.05
      if (far > 0.3) {
        put(far, stuff.linen)
        continue
      }
      const u = p * b.cos + q * b.sin
      b.form(u * b.up + r * b.dip, -p * b.sin + q * b.cos, -u * b.dip + r * b.up)
    }
  }
}
// 布で巻かれた遺体。頭と足の側を細く絞り、紐で縛る。
const wrapped = (x: number, y: number, z: number, b: Body) => {
  const p = x - b.x,
    q = y - b.y,
    r = z - b.z
  if (Math.hypot(p, q, r) > 1.25) return
  const u = p * Math.cos(b.turn) + q * Math.sin(b.turn),
    v = -p * Math.sin(b.turn) + q * Math.cos(b.turn),
    w = r - u * Math.sin(b.tip)
  let d = egg(u + 0.12, v, w, 0.72, 0.23, 0.19)
  d = melt(d, egg(u - 0.5, v, w, 0.42, 0.13, 0.13), 0.12)
  d = melt(d, egg(u + 0.8, v, w, 0.16, 0.13, 0.14), 0.1)
  const tie = Math.min(Math.abs(u + 0.62), Math.abs(u + 0.12), Math.abs(u - 0.42)) < 0.04
  put(
    d + (tie ? 0.02 : 0) + 0.015 * Math.sin(u * 30 + v * 12),
    stuff.tint,
    tie ? tone.hay : [tone.linen, tone.drift, tone.linen, tone.hay][b.seed % 4]!,
    tie ? 0.2 : 0.5 + 0.3 * (cloud(u * 3, v * 4, b.seed) - 0.5),
    1,
  )
}
const layer = (n: number, z: number, turn: number, gap: number, seed: number): Body[] =>
  Array.from({ length: n }, (_, i) => {
    const q = (k: number) => chance(i, k, seed),
      off = (i - (n - 1) / 2) * gap
    return {
      x: -Math.sin(turn) * off + (q(1) - 0.5) * 0.4,
      y: Math.cos(turn) * off + (q(2) - 0.5) * 0.1,
      z: z + 0.05 * q(3),
      turn: turn + (q(4) - 0.5) * 0.36 + (q(5) < 0.5 ? Math.PI : 0),
      tip: (q(6) - 0.5) * 0.12,
      seed: seed + i,
    }
  })
// 巻かれた遺体を積んだ上に、間に合わなかった人をそのまま載せた山。
export const corpses: Form = (() => {
  const under = [...layer(6, 0.16, 0.1, 0.42, 3), ...layer(4, 0.46, 0.35, 0.44, 12)],
    over = bodies([
      { x: 0.1, y: 0.1, z: 0.82, turn: 0.9, tip: 0.1, seed: 5 },
      { x: 0.35, y: 1.12, z: 0.3, turn: -0.5, tip: -0.1, seed: 9 },
      { x: -1.05, y: -0.1, z: 0.42, turn: 1.9, tip: 0.42, seed: 14 },
      { x: 0.95, y: -0.4, z: 0.52, turn: -0.4, tip: 0.34, seed: 21 },
      { x: -0.35, y: -0.55, z: 0.76, turn: 2.6, tip: -0.12, seed: 28 },
    ])
  return (x, y, z) => {
    put(Math.max(egg(x, y, z, 1.05, 1.05, 0.55), 0.02), stuff.linen)
    for (const b of under) wrapped(x, y, z, b)
    over(x, y, z)
  }
})()

const mound = (x: number, y: number, z: number, a: number, b: number, h: number) =>
  put(
    (egg(x, y, z + 0.08, a, b, h + 0.08) + (cloud(x * 3.4, y * 3.4, z * 3.4) - 0.5) * 0.17) * 0.85,
    stuff.earth,
  )
// 土を盛った墓。周りに石を並べる。頭は -x。
export const barrow: Form = join(
  (x, y, z) => mound(x, y, z, 1.08, 0.5, 0.36),
  stones(
    Array.from({ length: 15 }, (_, i) => {
      const a = (i / 15) * TAU + 0.1 * chance(i, 1, 4),
        s = 0.1 + 0.07 * chance(i, 2, 4)
      return {
        x: Math.cos(a) * 1.12,
        y: Math.sin(a) * 0.55,
        z: 0.03,
        a: s * 1.2,
        b: s,
        c: s * 0.8,
        turn: a,
        seed: 100 + i,
        count: 9,
      }
    }),
  ),
)
export const cross: Form = join(
  (x, y, z) => mound(x, y - 0.75, z, 0.45, 0.8, 0.26),
  bars([
    { a: [-0.1, 0, -0.5], b: [0.1, 0.03, 1.45], w: 0.06, h: 0.05 },
    { a: [-0.38, 0.07, 1.04], b: [0.5, 0.08, 1.1], w: 0.045, h: 0.055 },
  ]),
  cords([
    {
      path: [
        [-0.02, 0.1, 1.0],
        [0.14, 0.1, 1.16],
        [0.02, -0.05, 1.18],
        [0.02, 0.12, 0.98],
      ],
      r: 0.032,
      stuff: stuff.rope,
    },
    // 掛けられた頭巾の切れ端
    {
      path: [
        [0.36, 0.1, 1.12],
        [0.4, 0.15, 0.86],
        [0.36, 0.13, 0.62],
      ],
      r: 0.07,
      end: 0.025,
      stuff: stuff.linen,
    },
  ]),
)
// 掘りかけの墓。地面を掘れないので、暗い底と縁の土で深さを見せる。
export const pit: Form = join(
  (x, y, z) => {
    const e = box(x, y, 0, 0.95, 0.36, 1) + 0.1 * (cloud(x * 3, y * 3, 2) - 0.5)
    put(Math.max(e, z - 0.03, -0.3 - z), stuff.dark)
    put(
      Math.max(
        z - 0.17 * bump(0.12, 0.16, e) - 0.05 * cloud(x * 5, y * 5, 1),
        0.01 - e,
        e - 0.42,
        -0.3 - z,
      ) * 0.8,
      stuff.earth,
    )
  },
  (x, y, z) => mound(x + 0.1, y + 1, z, 1.05, 0.42, 0.5),
  bars([
    { a: [0.7, -0.75, 0.2], b: [0.95, -1.0, 1.35], w: 0.025, h: 0.025 },
    { a: [0.62, -0.68, -0.02], b: [0.7, -0.75, 0.32], w: 0.11, h: 0.02, stuff: stuff.iron },
    { a: [-1.2, 0.62, 0.05], b: [0.5, 0.72, 0.07], w: 0.12, h: 0.025, stuff: stuff.plank },
    { a: [-0.9, 0.86, 0.06], b: [0.9, 0.95, 0.05], w: 0.11, h: 0.025, stuff: stuff.plank },
  ]),
)
// 墓石。broken は上が割れて足元に落ちた物。
export const headstone = (broken: boolean): Form => {
  const lean = broken ? -0.16 : 0.1,
    fallen = hull(0.32, 0.24, 0.1, 7, 12)
  return (x, y, z) => {
    mound(x, y - 0.7, z, 0.5, 0.8, 0.2)
    const u = x - lean * z,
      v = y + (broken ? 0.12 : 0.05) * z
    const arch = z > 0.72 ? Math.hypot(u, z - 0.72) - 0.4 : Math.abs(u) - 0.4
    const wear = (cloud(x * 4, y * 4, z * 4) - 0.5) * 0.07
    // 浅い枠と、削れた文字の列
    const inner = z > 0.72 ? Math.hypot(u, z - 0.72) - 0.31 : Math.max(Math.abs(u) - 0.31, 0.2 - z)
    const row =
      Math.abs(fract(z / 0.13) - 0.5) < 0.18 &&
      Math.abs(u) < 0.24 &&
      z > 0.25 &&
      z < 0.72 &&
      chance(Math.floor(u / 0.055), Math.floor(z / 0.13), 3) > 0.35
    const face0 = Math.abs(v) - 0.1 + (v > 0 && inner < 0 ? 0.035 : 0) + (v > 0 && row ? 0.02 : 0)
    const snap = broken ? z - 0.66 - 0.34 * u - 0.1 * (cloud(u * 5, 1, 2) - 0.5) : z - 1.2
    put(Math.max(arch, face0, snap, -0.5 - z) + wear, stuff.stone, u, z, v > 0 && row ? -1 : 0.45)
    if (!broken) {
      // 上に彫られた、目を閉じた顔
      const m = Math.hypot(u, (z - 0.86) * 0.86, (v - 0.07) * 2) - 0.14
      put(
        m,
        stuff.stone,
        u,
        z,
        Math.abs(Math.abs(u) - 0.055) < 0.03 && Math.abs(z - 0.88) < 0.022 ? -1 : 0.6,
      )
    } else put(fallen(x - 0.42, y - 0.42, z - 0.08) + wear, stuff.stone, x, y, 0.5)
    put(box(u, v, z - 0.06, 0.5, 0.18, 0.09) + wear, stuff.stone, u, z, 0.2)
  }
}
// 頭骨。+y を向く。
const skull = (x: number, y: number, z: number, s: number) => {
  const u = x / s,
    v = y / s,
    w = z / s
  let d = melt(
    egg(u, v + 0.03, w, 0.135, 0.165, 0.14),
    box(u, v - 0.09, w + 0.12, 0.055, 0.045, 0.05) - 0.02,
    0.05,
  )
  d = Math.max(d, 0.056 - Math.hypot(Math.abs(u) - 0.062, v - 0.13, w - 0.01))
  const socket = Math.hypot(Math.abs(u) - 0.062, v - 0.12, w - 0.01) < 0.078
  const nose = Math.abs(u) < 0.022 && v > 0.08 && w < -0.03 && w > -0.075
  put(
    d * s,
    stuff.tint,
    socket || nose ? special.cut : tone.bone,
    socket || nose ? 0 : 0.68 + w * 1.2,
    1,
  )
}
export const bones: Form = (() => {
  const long: Cord[] = Array.from({ length: 54 }, (_, i) => {
    const q = (k: number) => chance(i, k, 9),
      e = Math.sqrt(q(1)) * 0.92,
      a = q(2) * TAU,
      h = 0.44 * (1 - e) + 0.05,
      t = q(3) * TAU,
      l = 0.12 + 0.13 * q(4),
      x = Math.cos(a) * e,
      y = Math.sin(a) * e * 0.85,
      up = (q(5) - 0.4) * 0.2
    return {
      path: [
        [x - Math.cos(t) * l, y - Math.sin(t) * l, h - up],
        [x + Math.cos(t) * l, y + Math.sin(t) * l, h + up],
      ] as P[],
      r: 0.026 + 0.016 * q(6),
      stuff: stuff.tint,
      u: tone.bone,
      v: 0.42 + 0.36 * q(7),
    }
  })
  const shafts = cords(long),
    heads = Array.from({ length: 8 }, (_, i) => {
      const a = i * 2.4 + 0.4,
        e = 0.22 + 0.62 * chance(i, 1, 6)
      return {
        x: Math.cos(a) * e,
        y: Math.sin(a) * e * 0.85,
        z: 0.5 * (1 - e) + 0.14,
        s: 0.86 + 0.2 * chance(i, 2, 6),
        t: (chance(i, 3, 6) - 0.5) * 1.6,
      }
    })
  return (x, y, z) => {
    put(
      egg(x, y, z + 0.06, 0.95, 0.8, 0.46) + (cloud(x * 6, y * 6, z * 6) - 0.5) * 0.16,
      stuff.tint,
      tone.bone,
      0.2,
      1,
    )
    shafts(x, y, z)
    for (const h of heads) {
      const p = x - h.x,
        q = y - h.y
      if (p * p + q * q > 0.12) continue
      skull(
        p * Math.cos(h.t) + q * Math.sin(h.t),
        -p * Math.sin(h.t) + q * Math.cos(h.t),
        z - h.z,
        h.s,
      )
    }
  }
})()
// 垂れた襤褸。裾は裂けて長さが揃わない。
const rag = (
  x: number,
  y: number,
  z: number,
  top: number,
  w: number,
  long: number,
  u: number,
  v: number,
  seed: number,
) => {
  const t = (top - z) / long
  if (t < -0.2 || t > 1.3) return
  const hem = 1 - 0.5 * grain((x / w) * 3 + 9, seed, 2) * (0.4 + Math.abs(x / w) * 0.6),
    q = y - 0.09 * Math.sin(x * 9 + seed + t * 2) * (0.4 + t)
  const hole = cloud(x * 4, z * 3, seed) > 0.68 && t > 0.35
  put(
    Math.max(
      Math.abs(q) - 0.036,
      Math.abs(x) - w * (1 + 0.16 * t),
      z - top,
      (top - z - long * hem) * 0.6,
      hole ? 0.05 : -1,
    ) * 0.8,
    stuff.tint,
    u,
    v - 0.16 * t + 0.16 * Math.sin(x * 9 + seed + t * 2) + 0.3 * (cloud(x * 3, z * 2, seed) - 0.5),
    1,
  )
}
// 杭に掛けられた者。布に包まれた影だけを見せる。
export const impaled: Form = join(
  bars([
    { a: [0, 0, -0.5], b: [0.12, 0, 3.3], w: 0.075, h: 0.075 },
    { a: [-0.42, 0.02, 1.95], b: [0.62, 0.02, 2.05], w: 0.045, h: 0.045 },
  ]),
  cords(
    [
      {
        path: [
          [0.08, 0.16, 2.35],
          [0.07, 0.2, 1.95],
          [0.05, 0.17, 1.5],
        ],
        r: 0.15,
        end: 0.17,
        stuff: stuff.linen,
      },
      {
        path: [
          [0.08, 0.2, 2.4],
          [0.02, 0.31, 2.52],
        ],
        r: 0.09,
        end: 0.12,
        stuff: stuff.linen,
      },
      {
        path: [
          [-0.06, 0.16, 2.28],
          [-0.4, 0.13, 2.02],
          [-0.44, 0.17, 1.66],
        ],
        r: 0.065,
        end: 0.04,
        stuff: stuff.linen,
      },
      {
        path: [
          [0.2, 0.16, 2.28],
          [0.55, 0.13, 2.12],
          [0.6, 0.17, 1.76],
        ],
        r: 0.065,
        end: 0.04,
        stuff: stuff.linen,
      },
    ],
    0.08,
  ),
  cords([
    {
      path: [
        [-0.02, 0.18, 1.45],
        [-0.06, 0.2, 0.95],
      ],
      r: 0.06,
      end: 0.045,
      stuff: stuff.pallor,
    },
    {
      path: [
        [0.12, 0.18, 1.45],
        [0.14, 0.2, 1.0],
      ],
      r: 0.06,
      end: 0.045,
      stuff: stuff.pallor,
    },
    {
      path: [
        [-0.2, 0.05, 1.92],
        [0.06, 0.36, 1.86],
        [0.34, 0.05, 1.98],
      ],
      r: 0.035,
      stuff: stuff.rope,
    },
  ]),
  (x, y, z) => rag(x - 0.06, y - 0.2, z, 2.05, 0.27, 1.15, tone.drift, 0.42, 3),
  (x, y, z) => mound(x, y, z, 0.5, 0.45, 0.16),
)
export const caged: Form = join(
  bars([
    { a: [0, 0, -0.5], b: [0.1, 0, 4.5], w: 0.1, h: 0.1 },
    { a: [-0.35, 0, 4.2], b: [1.55, 0, 4.42], w: 0.08, h: 0.08 },
    { a: [0.05, 0, 3.35], b: [0.85, 0, 4.3], w: 0.055, h: 0.055 },
  ]),
  links([1.36, 0, 4.36], [1.36, 0, 3.55], 0, 0.2),
  (x, y, z) => {
    // 籠は風に吹かれて傾いたまま錆びついている。
    const u = x - 1.36 - (3.5 - z) * 0.07,
      w = z - 2.55,
      l = Math.hypot(u, y),
      a = Math.atan2(y, u),
      skin = 0.42 - (w > 0.55 ? (w - 0.55) * 0.8 : 0) - (w < -0.7 ? (-0.7 - w) * 0.4 : 0)
    if (l > 1 || Math.abs(w) > 1.4) {
      put(Math.max(l - 0.8, Math.abs(w) - 1.2), stuff.iron)
      return
    }
    put(
      Math.max(
        Math.abs(l - skin) - 0.03,
        Math.abs(fract((a * 9) / TAU) - 0.5) * l * 0.698 - 0.03,
        Math.abs(w) - 1,
      ),
      stuff.iron,
      0,
      0,
      0.3,
    )
    for (const q of [-0.95, -0.25, 0.5])
      put(Math.max(Math.abs(l - skin) - 0.045, Math.abs(w - q) - 0.04), stuff.iron, 0, 0, 0.7)
    put(Math.max(l - 0.36, Math.abs(w + 0.95) - 0.03), stuff.iron, 0, 0, 0.2)
  },
  cords(
    [
      {
        path: [
          [1.3, -0.06, 1.75],
          [1.24, -0.1, 2.15],
          [1.34, 0.04, 2.45],
        ],
        r: 0.17,
        end: 0.13,
        stuff: stuff.linen,
      },
      {
        path: [
          [1.36, 0.08, 2.5],
          [1.42, 0.17, 2.6],
        ],
        r: 0.1,
        end: 0.12,
        stuff: stuff.linen,
      },
      {
        path: [
          [1.3, 0, 1.75],
          [1.52, 0.22, 2.05],
          [1.5, 0.3, 1.68],
        ],
        r: 0.09,
        end: 0.055,
        stuff: stuff.linen,
      },
    ],
    0.06,
  ),
  // 格子の間から垂れた腕
  cords([
    {
      path: [
        [1.42, 0.08, 2.36],
        [1.52, 0.44, 2.12],
        [1.53, 0.52, 1.72],
        [1.55, 0.54, 1.6],
      ],
      r: 0.05,
      end: 0.035,
      stuff: stuff.pallor,
    },
  ]),
)

// ---- 古戦場 ----
// 旗。高さ 4 m。cloth の帯なので、地域ごとの色が付く。
export const standard = (torn: boolean, seed: number): Form =>
  join(
    bars([
      { a: [0, 0, -0.5], b: [torn ? 0.75 : 0.08, 0, torn ? 3.5 : 4.15], w: 0.045, h: 0.045 },
      ...(torn
        ? [{ a: [0.42, 0, 2.62] as P, b: [1.25, 0.05, 2.32] as P, w: 0.032, h: 0.032 }]
        : [{ a: [-0.62, 0.05, 3.72] as P, b: [0.78, 0.05, 3.8] as P, w: 0.035, h: 0.035 }]),
    ]),
    torn
      ? (x, y, z) => {
          rag(x - 0.62, y - 0.04, z, 2.56, 0.2, 1.75, tone.cloth, 0.5, seed)
          rag(x - 1.02, y - 0.06, z, 2.42, 0.13, 0.95, tone.cloth, 0.44, seed + 3)
        }
      : (x, y, z) => {
          const u = x - 0.08,
            t = (3.76 - z) / 2.5
          if (t < -0.1 || t > 1.2 || Math.abs(u) > 0.9) {
            put(Math.max(Math.abs(u) - 0.7, 1.2 - z, z - 3.9, Math.abs(y) - 0.3), stuff.cloth)
            return
          }
          // 布は横木から重く垂れ、縦の襞が裾へ向かって深くなる。
          const wave = Math.sin(u * 8 + t * 1.6 + seed),
            q = y - 0.06 - (0.03 + 0.1 * t) * wave - 0.1 * t * t,
            hem = 1 - 0.3 * grain(u * 5 + 9, 2, seed) - 0.12 * Math.abs(u),
            tear = Math.max(
              Math.abs(u - 0.2 - 0.05 * Math.sin(z * 5)) - 0.05 * (t - 0.45) * 2,
              0.45 - t,
            ),
            hole = Math.hypot(u + 0.26, (z - 2.45) * 0.8) - 0.09 - 0.06 * cloud(x * 6, z * 6, 1)
          const d = Math.max(
            Math.abs(q) - 0.036,
            Math.abs(u) - 0.6 + 0.05 * t,
            -t,
            (t - hem) * 1.4,
            -tear,
            -hole,
          )
          // 紋は、鉄の楔を囲む輪。
          const ring = Math.hypot(u, z - 2.92),
            mark =
              (ring < 0.32 && ring > 0.23) ||
              (Math.abs(u) < 0.09 - Math.max(0, 2.75 - z) * 0.09 && z < 3.1 && z > 1.95)
          put(
            d * 0.75,
            stuff.tint,
            mark ? tone.linen : tone.cloth,
            (mark ? 0.62 : 0.46) +
              0.2 * wave -
              0.16 * step(0.6, 1, t) +
              0.3 * (cloud(u * 3, z * 1.4, 3) - 0.5),
            1,
          )
        },
    (x, y, z) => mound(x, y, z, 0.42, 0.38, 0.2),
  )
// 斜めに組んだ杭の列。長さ 3 m。
export const palisade: Form = join(
  bars([
    { a: [-1.55, 0, 0.62], b: [1.55, 0.03, 0.66], w: 0.09, h: 0.09 },
    ...Array.from({ length: 9 }, (_, i) => {
      const x = -1.32 + i * 0.33,
        s = i & 1 ? 1 : -1,
        q = chance(i, 1, 5)
      return {
        a: [x - 0.05, -s * 0.62, -0.3] as P,
        b: [
          x + 0.12 * (q - 0.5),
          s * (0.62 + 0.15 * q),
          1.35 + 0.25 * q - (i === 5 ? 0.6 : 0),
        ] as P,
        w: 0.05,
        h: 0.05,
      }
    }),
  ]),
  (x, y, z) => {
    // 尖らせた先は生木の色
    for (let i = 0; i < 9; i++) {
      if (i === 5) continue
      const s = i & 1 ? 1 : -1,
        q = chance(i, 1, 5),
        t: P = [-1.32 + i * 0.33 + 0.12 * (q - 0.5), s * (0.62 + 0.15 * q), 1.35 + 0.25 * q]
      put(
        rod(x, y, z, t, [t[0] + 0.02, t[1] + s * 0.12, t[2] + 0.2], 0.062, 0.012),
        stuff.tint,
        tone.hay,
        0.42,
        1,
      )
    }
    rag(x - 0.5, y - 0.52, z, 1.12, 0.2, 0.7, tone.cloth, 0.4, 4)
  },
)
// 車の付いた破城槌。屋根は半分落ち、槌は片方の鎖が切れて前へ突っ込んでいる。
export const ram: Form = join(
  bars([
    { a: [-2, -0.75, 0.5], b: [1.7, -0.75, 0.56], w: 0.1, h: 0.1 },
    { a: [-2, 0.75, 0.5], b: [1.7, 0.75, 0.34], w: 0.1, h: 0.1 },
    ...[-1.7, 0, 1.4].map((x) => ({
      a: [x, -0.85, 0.5] as P,
      b: [x, 0.85, 0.44] as P,
      w: 0.08,
      h: 0.08,
    })),
    ...[-1.7, 0, 1.4].flatMap((x, i) => [
      { a: [x, -0.8, 0.5] as P, b: [x + 0.05, -0.05, 2.3 - i * 0.05] as P, w: 0.075, h: 0.075 },
      {
        a: [x, 0.8, 0.45] as P,
        b: [x + 0.05, i === 2 ? 0.5 : 0.05, i === 2 ? 1.2 : 2.3] as P,
        w: 0.075,
        h: 0.075,
      },
    ]),
    { a: [-1.95, 0, 2.32], b: [1.0, 0, 2.24], w: 0.08, h: 0.08 },
    ...Array.from({ length: 11 }, (_, i) => {
      const x = -1.95 + i * 0.27
      return {
        a: [x, -0.02, 2.36] as P,
        b: [x + 0.03 * chance(i, 1, 1), -0.95, 0.95 + (i % 4 === 2 ? 0.6 : 0)] as P,
        w: 0.125,
        h: 0.022,
        stuff: stuff.plank,
      }
    }),
    ...Array.from({ length: 4 }, (_, i) => ({
      a: [-1.95 + i * 0.27, 0.02, 2.36] as P,
      b: [-1.93 + i * 0.27, 0.95, 0.95 + i * 0.2] as P,
      w: 0.125,
      h: 0.022,
      stuff: stuff.plank,
    })),
    { a: [0.2, 1.05, 0.06], b: [1.5, 1.35, 0.1], w: 0.13, h: 0.025, stuff: stuff.plank },
    { a: [-0.6, 1.1, 0.05], b: [0.1, 1.5, 0.07], w: 0.13, h: 0.025, stuff: stuff.plank },
  ]),
  (x, y, z) => {
    for (const [wx, wy, wz, gone] of [
      [-1.5, -0.98, 0.46, 0],
      [1.25, -0.98, 0.5, 0],
      [-1.5, 0.98, 0.46, 0.7],
    ] as const)
      wheelAt(x - wx, y - wy, z - wz, 0.46, gone)
    // 外れて倒れた車輪
    wheelAt(x - 1.75, z - 0.08 - (y - 1.1) * 0.1, y - 1.1, 0.46)
    const a: P = [-1.7, 0, 1.35],
      b: P = [2.1, 0.05, 0.62]
    put(
      rod(x, y, z, a, b, 0.21, 0.23) + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.05,
      stuff.bark,
      x,
      Math.atan2(y, z - 1),
      0.5,
    )
    const e = (x - 2.1) * 0.982 - (z - 0.62) * 0.19,
      l = Math.hypot(y - 0.05, (z - 0.62) * 0.982 + (x - 2.1) * 0.19)
    put(Math.max(l - 0.3 + Math.max(0, e) * 0.55, Math.abs(e - 0.1) - 0.34), stuff.iron, 0, 0, 0.8)
    for (const q of [-1.2, -2.6])
      put(Math.max(l - 0.265, Math.abs(e - q) - 0.05), stuff.iron, 0, 0, 0.5)
  },
  links([-1.2, 0, 2.2], [-1.2, 0, 1.45], 0, 0.2),
  links([0.6, 0.02, 2.2], [0.64, 0.1, 1.5], 0, 0.2),
)
// 横倒しの攻城塔。根元が -x、頂が +x。上になった面の板が抜けて、骨組みが見える。
export const tower: Form = (() => {
  const w = 1.15
  const z0 = 0.05,
    wide = (x: number) => w * (1 - 0.045 * (x + 3.4))
  const edge = (x: number, y: number, z: number): P => [
    x,
    y * wide(x),
    z0 + (z + 1) * wide(x) + 0.03 * (x + 3.4),
  ]
  const frame: Bar[] = []
  for (const [y, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    frame.push({ a: edge(-3.4, y, z), b: edge(y > 0 && z > 0 ? 1.9 : 3.4, y, z), w: 0.1, h: 0.1 })
  for (let i = 0; i < 5; i++) {
    const x = -3.3 + i * 1.62
    for (const s of [-1, 1]) {
      frame.push({ a: edge(x, -1, s), b: edge(x, 1, s), w: 0.075, h: 0.075 })
      frame.push({ a: edge(x, s, -1), b: edge(x, s, 1), w: 0.075, h: 0.075 })
    }
    if (i < 4)
      frame.push(
        { a: edge(x, 1, -1), b: edge(x + 1.62, 1, 1), w: 0.055, h: 0.055 },
        { a: edge(x, -1, 1), b: edge(x + 1.62, 1, 1), w: 0.055, h: 0.055 },
      )
  }
  // 手前の面と上の面の板。まとまった所だけ残す。
  for (let i = 0; i < 25; i++) {
    const x = -3.25 + i * 0.268,
      keep = cloud(x * 0.7, 3, 4)
    if (keep > 0.42 || i < 5)
      frame.push({
        a: edge(x, 1.06, -1),
        b: edge(x, 1.06, keep > 0.52 ? 1 : 0.1 + chance(i, 1, 17) * 0.6),
        w: 0.125,
        h: 0.022,
        stuff: stuff.plank,
      })
    if (cloud(x * 0.7, 9, 4) > 0.47)
      frame.push({
        a: edge(x, -1, 1.07),
        b: edge(x, 0.9 - chance(i, 2, 17) * 0.7, 1.07),
        w: 0.125,
        h: 0.022,
        stuff: stuff.plank,
      })
    frame.push({
      a: edge(x, -1.05, -1),
      b: edge(x, -1.05, 1),
      w: 0.13,
      h: 0.022,
      stuff: stuff.plank,
    })
  }
  frame.push(
    { a: [1.5, 1.6, 0.06], b: [3.2, 2.0, 0.09], w: 0.12, h: 0.024, stuff: stuff.plank },
    { a: [-0.6, 1.5, 0.05], b: [0.5, 1.9, 0.08], w: 0.12, h: 0.024, stuff: stuff.plank },
    { a: [2.1, 1.35, 0.1], b: [2.5, 2.1, 0.12], w: 0.07, h: 0.07 },
  )
  const wood = bars(frame)
  return join(wood, (x, y, z) => {
    // 底に付いていた車輪は横を向いて宙に浮く。
    for (const [wy, wz, gone] of [
      [-0.8, 0.4, 0],
      [0.85, 0.4, 0],
      [-0.8, 2, 0],
      [0.85, 2, 0.8],
    ] as const)
      wheelAt(z - wz, y - wy, x + 3.85, 0.42, gone)
    for (const wz of [0.4, 2])
      put(rod(x, y, z, [-3.85, -0.95, wz], [-3.85, 1, wz], 0.06), stuff.timber, y, z, 1)
    // 火を防ぐために張った濡れ皮の残り
    const top = z0 + 2.12 * wide(x) + 0.03 * (x + 3.4)
    const u = x - 1.9
    if (Math.abs(u) < 1.2) {
      const over = y > wide(x) ? z - top + (y - wide(x)) * 6 : z - top
      const hang = Math.max(
        Math.abs(y - wide(x) - 0.12 - 0.05 * Math.sin(x * 7)) - 0.035,
        z - top,
        top - 0.75 - 0.6 * cloud(x * 2, 1, 5) - z,
      )
      put(
        Math.max(
          Math.min(Math.max(Math.abs(over) - 0.045, -0.35 - y, y - wide(x) - 0.12), hang),
          Math.abs(u) - 0.72 - 0.25 * cloud(y * 2, z * 2, 3),
        ) * 0.8,
        stuff.tint,
        tone.drift,
        0.3 + 0.3 * cloud(x * 2.4, y * 2.4, z * 2.4),
        1,
      )
    }
  })
})()
// 投石機。腕は折れて前へ倒れている。
export const engine: Form = join(
  bars([
    { a: [-1.7, -0.7, 0.42], b: [1.6, -0.7, 0.42], w: 0.1, h: 0.12 },
    { a: [-1.7, 0.7, 0.42], b: [1.6, 0.7, 0.42], w: 0.1, h: 0.12 },
    { a: [-1.5, -0.8, 0.42], b: [-1.5, 0.8, 0.42], w: 0.09, h: 0.1 },
    { a: [1.4, -0.8, 0.42], b: [1.4, 0.8, 0.42], w: 0.09, h: 0.1 },
    { a: [0.3, -0.7, 0.5], b: [0.3, -0.62, 1.95], w: 0.09, h: 0.1 },
    { a: [0.3, 0.7, 0.5], b: [0.3, 0.62, 1.95], w: 0.09, h: 0.1 },
    { a: [0.3, -0.85, 1.92], b: [0.3, 0.85, 1.92], w: 0.12, h: 0.1 },
    { a: [1.3, -0.7, 0.5], b: [0.36, -0.64, 1.72], w: 0.06, h: 0.07 },
    { a: [1.3, 0.7, 0.5], b: [0.36, 0.64, 1.72], w: 0.06, h: 0.07 },
    { a: [-0.35, 0, 0.55], b: [0.14, 0.02, 1.5], w: 0.09, h: 0.09 },
    { a: [0.05, 0.05, 1.42], b: [-1.95, 0.55, 0.62], w: 0.085, h: 0.085 },
  ]),
  (x, y, z) => {
    for (const [wx, wy] of [
      [-1.25, -0.9],
      [1.15, -0.9],
      [1.15, 0.9],
      [-1.25, 0.9],
    ] as const)
      wheelAt(x - wx, y - wy, z - 0.36, 0.36)
    // 撚り縄の束
    const l = Math.hypot(x + 0.35, z - 0.55)
    put(
      Math.max(l - 0.19 - 0.02 * Math.sin(y * 60), Math.abs(y) - 0.56),
      stuff.rope,
      y,
      Math.atan2(z, x) * 0.2,
    )
    // 石を載せる匙
    const u = x + 2.12,
      v = y - 0.6,
      w = z - 0.62
    put(
      Math.max(Math.hypot(u, v, w) - 0.3, 0.24 - Math.hypot(u, v, w - 0.06), w - 0.12),
      stuff.iron,
      0,
      0,
      0.5,
    )
    engineShot(x, y, z)
  },
  cords([
    {
      path: [
        [0.3, 0.3, 1.9],
        [-0.1, 0.5, 1.2],
        [-0.5, 0.75, 0.5],
        [-0.8, 1.15, 0.06],
        [-1.1, 1.2, 0.05],
      ],
      r: 0.03,
      stuff: stuff.rope,
    },
  ]),
)
const engineShot = stones([
  { x: 0.7, y: 1.35, z: 0.17, a: 0.23, b: 0.22, c: 0.22, seed: 121, count: 18 },
  { x: 1.12, y: 1.25, z: 0.16, a: 0.21, b: 0.2, c: 0.2, seed: 122, count: 18 },
  { x: 0.95, y: 1.3, z: 0.47, a: 0.2, b: 0.2, c: 0.19, seed: 123, count: 18 },
])
// 塹壕の土留め。表は +y。x の両端は柱の中心で切り、並べてつなげる。
export const revetment: Form = join(
  bars([
    ...[-1.5, 0, 1.5].map((x, i) => ({
      a: [x, 0.08, -0.5] as P,
      b: [x + (i === 1 ? 0.05 : 0), -0.02, 1.72 + (i === 1 ? 0.12 : 0)] as P,
      w: 0.08,
      h: 0.08,
    })),
    ...Array.from({ length: 7 }, (_, i) => {
      const z = 0.1 + i * 0.225,
        short = i === 4 ? 0.35 : 1.5
      return [
        {
          a: [-1.5, -0.1 + 0.02 * (i & 1), z] as P,
          b: [0.0, -0.09, z + 0.03 * (chance(i, 1, 1) - 0.5)] as P,
          w: 0.022,
          h: 0.105,
          stuff: stuff.plank,
        },
        {
          a: [0.0, -0.1, z] as P,
          b: [short, -0.09 + (i === 4 ? 0.12 : 0), z - (i === 4 ? 0.1 : 0)] as P,
          w: 0.022,
          h: 0.105,
          stuff: stuff.plank,
        },
      ]
    }).flat(),
    { a: [0.95, 0.75, -0.2], b: [0.75, 0.05, 1.3], w: 0.055, h: 0.055 },
  ]),
  (x, y, z) => {
    put(
      Math.max(
        y + 0.14,
        -0.75 - y,
        z - 1.62 - 0.16 * cloud(x * 2, y * 2, 3),
        Math.abs(x) - 1.52,
        -0.5 - z,
      ),
      stuff.earth,
    )
    // 上に積んだ土嚢
    const row = z > 1.86 ? 1 : 0,
      n = Math.round((x - row * 0.26) / 0.52),
      u = x - row * 0.26 - n * 0.52
    if (Math.abs(n) < 3 && !(row && (n === 0 || n > 1)) && z > 1.3)
      put(
        Math.max(egg(u, y + 0.38, z - 1.74 - row * 0.2, 0.3, 0.22, 0.13), Math.abs(x) - 1.52) +
          0.02 * Math.sin(u * 30) * step(0.18, 0.26, Math.abs(u)),
        stuff.tint,
        tone.hay,
        0.24 + 0.16 * chance(n, row, 3),
        0,
      )
  },
)
// 横転した荷車。片輪は空を向き、積み荷がこぼれる。
export const wreck: Form = (() => {
  const c = Math.cos(1.05),
    s = -Math.sin(1.05)
  const body = bars([
    ...Array.from({ length: 5 }, (_, i) => ({
      a: [-1.3, -0.52 + i * 0.26, 0.5] as P,
      b: [1.3, -0.52 + i * 0.26, 0.5] as P,
      w: 0.12,
      h: 0.025,
      stuff: stuff.plank,
    })),
    ...[-0.62, 0.62].flatMap((y) =>
      [0.66, 0.9].map((z, i) => ({
        a: [-1.3, y, z] as P,
        b: [y > 0 && i ? 0.4 : 1.3, y * 1.04, z] as P,
        w: 0.022,
        h: 0.1,
        stuff: stuff.plank,
      })),
    ),
    ...[-1.2, 0, 1.2].flatMap((x) => [
      { a: [x, -0.68, 0.45] as P, b: [x, -0.7, 1.1] as P, w: 0.04, h: 0.04 },
      { a: [x, -0.65, 0.42] as P, b: [x, 0.65, 0.42] as P, w: 0.05, h: 0.05 },
    ]),
    { a: [1.2, -0.3, 0.42], b: [2.35, -0.34, 0.34], w: 0.045, h: 0.045 },
    { a: [1.2, 0.3, 0.42], b: [1.75, 0.31, 0.4], w: 0.045, h: 0.045 },
    { a: [-0.55, -0.85, 0.36], b: [-0.55, 0.85, 0.36], w: 0.05, h: 0.05 },
  ])
  return (x, y, z) => {
    // 荷台ごと手前へ倒す。
    const v = (y - 0.25) * c + (z - 0.5) * s,
      w = -(y - 0.25) * s + (z - 0.5) * c + 0.5
    body(x, v, w)
    wheelAt(x + 0.55, v - 0.92, w - 0.36, 0.5)
    wheelAt(x + 0.55, v + 0.92, w - 0.36, 0.5, 0.9)
    wreckLoad(x, y, z)
    for (const [px, py, t] of [
      [0.55, 1.35, 0.4],
      [-0.15, 1.5, 1.2],
      [0.2, 1.05, 2.4],
    ] as const) {
      const a = (x - px) * Math.cos(t) + (y - py) * Math.sin(t),
        b = -(x - px) * Math.sin(t) + (y - py) * Math.cos(t)
      put(
        egg(a, b, z - 0.16, 0.36, 0.23, 0.19) +
          0.03 * Math.sin(a * 26) * step(0.2, 0.3, Math.abs(a)),
        stuff.tint,
        tone.hay,
        0.36 + 0.24 * cloud(x * 4, y * 4, z * 4),
        1,
      )
    }
  }
})()
const wreckLoad: Form = (x, y, z) => {
  // 口の開いた袋から、麦がこぼれている。
  put(
    Math.max(egg(x - 1.05, y - 1.25, z, 0.5, 0.36, 0.1), -z) +
      (cloud(x * 8, y * 8, 1) - 0.5) * 0.03,
    stuff.tint,
    tone.hay,
    0.72,
    1,
  )
}
// 馬の骨。横向きに倒れ、肋骨が立つ。頭は -x。
export const horse: Form = (() => {
  const bone = { stuff: stuff.tint, u: tone.bone, v: 0.6 },
    list: Cord[] = []
  list.push({
    path: [
      [-0.85, -0.2, 0.16],
      [-0.4, -0.32, 0.22],
      [0.1, -0.34, 0.24],
      [0.6, -0.28, 0.22],
      [0.95, -0.18, 0.18],
    ],
    r: 0.075,
    ...bone,
  })
  // 首は曲がって地面に着く。
  list.push({
    path: [
      [-0.85, -0.2, 0.16],
      [-1.15, -0.32, 0.14],
      [-1.4, -0.2, 0.11],
      [-1.5, 0.02, 0.12],
    ],
    r: 0.075,
    end: 0.06,
    ...bone,
  })
  for (let i = 0; i < 10; i++) {
    const x = -0.72 + i * 0.145,
      h = 0.62 * Math.sin(Math.PI * (0.24 + 0.066 * i)),
      snap = i === 3 || i === 7
    list.push({
      path: [
        [x, -0.32, 0.26],
        [x + 0.02, -0.22, 0.2 + h * 0.75],
        [x + 0.05, 0.05, 0.18 + h],
        ...(snap ? [] : [[x + 0.07, 0.34, 0.12 + h * 0.62] as P]),
      ],
      r: 0.03,
      end: 0.022,
      ...bone,
      v: 0.7,
    })
    list.push({
      path: [
        [x, -0.3, 0.2],
        [x + 0.03, 0.02, 0.07],
        [x + 0.07, 0.36, 0.05],
      ],
      r: 0.026,
      ...bone,
      v: 0.4,
    })
  }
  for (const [x, y, k] of [
    [-0.62, 0.12, 0],
    [-0.5, 0.05, 1],
    [0.92, 0.0, 2],
    [1.02, -0.06, 3],
  ] as const) {
    const q = chance(k, 1, 4) * 0.4
    list.push({
      path: [
        [x, y, 0.14 + k * 0.02],
        [x + 0.18 - q, y + 0.5, 0.08],
        [x - 0.12 + q, y + 0.86, 0.06],
        [x + 0.06 + q, y + 1.14, 0.06],
      ],
      r: 0.045,
      end: 0.032,
      ...bone,
      v: 0.56,
    })
    list.push({
      path: [
        [x + 0.06 + q, y + 1.14, 0.06],
        [x + 0.13 + q, y + 1.24, 0.05],
      ],
      r: 0.055,
      stuff: stuff.hide,
    })
  }
  const frame = cords(list)
  return (x, y, z) => {
    frame(x, y, z)
    put(
      egg(x - 0.98, y + 0.1, z - 0.16, 0.24, 0.2, 0.13) + (cloud(x * 6, y * 6, z * 6) - 0.5) * 0.08,
      stuff.tint,
      tone.bone,
      0.52,
      1,
    )
    // 長い頭骨
    const u = x + 1.54,
      v = y - 0.12
    let d = egg(u, v, z - 0.14, 0.13, 0.17, 0.13)
    d = melt(d, rod(x, y, z, [-1.55, 0.22, 0.14], [-1.62, 0.62, 0.09], 0.095, 0.055), 0.07)
    d = Math.max(d, 0.055 - Math.hypot(u - 0.09, v - 0.05, z - 0.21))
    put(
      d,
      stuff.tint,
      Math.hypot(u - 0.09, v - 0.05, z - 0.2) < 0.075 ? special.cut : tone.bone,
      0.74,
      1,
    )
  }
})()
