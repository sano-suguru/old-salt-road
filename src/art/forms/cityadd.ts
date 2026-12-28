import { chance, clamp, cloud, fract } from '../grain.ts'
import type { House } from '../house.ts'
import { box, egg, put, rod, stuff, tube, dye } from '../shapes.ts'
import { tone } from '../tones.ts'
import { canvas, hem } from './cloth.ts'
import { beam, type Shape, roofLine, lay, trim, tiles } from './city.ts'

// 布の日除け。front へ out だけ張り出し、支えの間でたるむ。赤く染めるのは垂れた縁だけ。
export const awning =
  (x0: number, x1: number, y: number, z: number, out: number, seed: number) =>
  (x: number, py: number, pz: number) => {
    const v = (py - y) / out,
      mid = (x0 + x1) / 2,
      half = (x1 - x0) / 2
    if (v < -0.6 || v > 1.7 || Math.abs(x - mid) > half + 0.9 || pz > z + 0.8 || pz < z - 2.8)
      return
    const bay = Math.abs(fract((x - x0) / half) - 0.5) * 2,
      sag = (1 - bay * bay) * (0.13 + 0.09 * chance(Math.floor((x - x0) / half), 1, seed))
    // 雨水の溜まる手前寄りがいちばん深い。
    const at = z - 0.62 * v * out - sag * Math.sin(clamp(v) ** 1.4 * Math.PI) * 1.5 - sag * 0.4 * v
    const tear = cloud(x * 0.8 + seed, py * 0.7, z) > 0.66 + 0.1 * (1 - v),
      ends = Math.max(Math.abs(x - mid) - half, tear ? 0.05 : -1)
    canvas(
      Math.max(Math.abs(pz - at) - 0.05, ends, py - y - out - 0.03, y - py) * 0.8,
      x,
      v * out * 1.2,
      9,
      seed,
      0,
      0.08 * bay - 0.05,
    )
    const low = 0.24 + 0.05 * Math.sin(x * 9) + 0.12 * (cloud(x * 1.6, 4, seed) - 0.5)
    hem(
      Math.max(
        Math.abs(py - y - out - 0.02 * Math.sin(x * 12)) - 0.045,
        pz - at - 0.03,
        at - low - pz,
        ends,
      ) * 0.8,
      x,
      pz,
      seed,
    )
    for (const e of [x0 + 0.08, x1 - 0.08]) {
      beam(x, py, pz, [e, y + out - 0.06, 0], [e, y + out - 0.06, z - 0.62 * out - 0.04], 0.055, e)
      beam(x, py, pz, [e, y, z - 0.03], [e, y + out, z - 0.62 * out - 0.04], 0.045, e)
    }
  }

// 壁から突き出した鉄の腕に下げる看板。
export const sign =
  (x: number, y: number, z: number, band: number, mark: 'mug' | 'bell' | 'key' | 'loaf') =>
  (px: number, py: number, pz: number) => {
    const u = px - x,
      v = py - y - 0.62,
      w = pz - z
    if (Math.abs(u) > 1 || Math.abs(v) > 1.6 || Math.abs(w) > 1.3) return
    put(rod(u, v, w, [0, -0.62, 0.42], [0, 0.4, 0.42], 0.035), stuff.iron, 0, 0, 0.3)
    put(rod(u, v, w, [0, -0.62, 0.05], [0, 0.05, 0.42], 0.028), stuff.iron, 0, 0, 0.3)
    for (const e of [-0.26, 0.26]) put(rod(u, v, w, [0, e, 0.2], [0, e, 0.42], 0.022), stuff.iron)
    const board = box(u, v, w - 0.02, 0.045, 0.36, 0.27)
    put(board, stuff.timber, v, w, 2)
    const face = Math.max(Math.abs(u) - 0.075, 0)
    const ink =
      mark === 'mug'
        ? Math.min(box(0, v, w, 0, 0.12, 0.15), Math.abs(Math.hypot(v - 0.16, w) - 0.08) - 0.03)
        : mark === 'bell'
          ? Math.max(Math.abs(v) - 0.09 - Math.max(0, 0.04 - w) * 0.5, Math.abs(w) - 0.16)
          : mark === 'key'
            ? Math.min(
                Math.abs(Math.hypot(v + 0.14, w) - 0.08) - 0.03,
                box(0, v - 0.08, w, 0, 0.17, 0.03),
              )
            : egg(0, v, w, 1, 0.22, 0.12)
    put(Math.max(ink, face), stuff.dye, band, 0.6, 0.1)
  }

// 屋根より上へ段になって伸びる妻壁。
export const steps = (h: House, seed: number): Shape => {
  const { top, mid, half, crest } = roofLine(h),
    run = 0.62,
    tan = Math.tan(h.pitch)
  return (x, y, z) => {
    const e = Math.abs(x) - h.long
    if (z < top - 0.7 || e < -1.2) return
    const ay = Math.abs(y - mid),
      n = Math.floor((ay + run / 2) / run),
      up = Math.min(crest + 0.55, crest - (n * run - run / 2) * tan + 0.3)
    const d = Math.max(
      Math.abs(e + 0.06) - 0.2,
      z - up,
      ay - half - 0.24,
      top - 0.3 - z,
      Math.abs(x) - h.long < -0.5 ? 1 : -1,
    )
    lay(d, y, z, seed)
    trim(Math.max(Math.abs(e + 0.06) - 0.27, Math.abs(z - up) - 0.06, ay - half - 0.3), y, 0.2)
  }
}

// 円い張り出し塔。下は持ち送りで細り、上に尖った瓦屋根を載せる。
export const turret =
  (cx: number, cy: number, r: number, z0: number, z1: number, rise: number, seed: number): Shape =>
  (x, y, z) => {
    const u = x - cx,
      v = y - cy,
      l = Math.hypot(u, v)
    if (l > r + 1.4 || z < z0 - 2.2) return
    const a = Math.atan2(v, u)
    const body = Math.max(l - r + Math.max(0, z0 - z) * 0.62, z - z1, z0 - 1.3 - z)
    if (z < z0) {
      const f = fract((z - z0) / 0.3)
      trim(body - 0.05 * f, a * r, z, 0.3)
    } else {
      const k = fract((a / (Math.PI * 2)) * 6 + 0.25) - 0.5,
        w = Math.max(Math.abs(k) * (r * 1.05) - 0.2, Math.abs(z - z1 + 0.85) - 0.42)
      put(Math.max(body, -Math.max(w, 0.12 - (r - l) - 0.2)), stuff.plaster, a * r, z, seed)
      put(Math.max(body + 0.1, w), stuff.glass, k * r, z, seed)
      const post = Math.min(
        Math.abs(Math.abs(k) - 0.5) * r - 0.075,
        Math.abs(z - z0 - 0.09) - 0.1,
        Math.abs(z - z1 + 0.09) - 0.1,
        Math.abs(z - z1 + 1.36) - 0.06,
      )
      put(Math.max(body - 0.05, post, -w), stuff.timber, z, a * r, seed)
    }
    const wide = r + 0.32,
      slope = Math.hypot(rise, wide),
      height = ((l - wide) * rise + (z - z1 + 0.1) * wide) / slope
    if (z > z1 - 0.6) {
      tiles(height, ((z1 + rise - z) * slope) / rise, a * r * 0.8, z1 - 0.12 - z, seed, 0.69)
      put(Math.max(height + 0.13, z1 - 0.12 - z), stuff.dark)
      put(
        rod(u, v, z, [0, 0, z1 + rise - 0.25], [0, 0, z1 + rise + 0.55], 0.05, 0.02),
        stuff.iron,
        0,
        0,
        0.6,
      )
    }
  }

// 地面から立ち上がり、屋根の上へ抜ける煙突。
export const stack =
  (cx: number, cy: number, w: number, d: number, z1: number, seed: number): Shape =>
  (x, y, z) => {
    const u = x - cx,
      v = y - cy
    if (Math.abs(u) > w + 0.9 || Math.abs(v) > d + 0.9) return
    const slim = clamp((z - 2.2) / 0.9) * 0.34
    lay(
      Math.max(Math.abs(u) - w * (1 - slim * 0.4), Math.abs(v) - d * (1 - slim), z - z1),
      Math.abs(u) > w - 0.12 ? v : u,
      z + 1,
      seed,
      0.24,
      0.42,
    )
    trim(
      Math.max(
        box(u, v, z - z1, w + 0.02, d * (1 - slim) + 0.09, 0.09),
        -tube(u, v, z - z1, 0.18, 0.4),
      ),
      u,
      0.2,
    )
  }

// 斜めの突っかい棒。傾いた壁を外から支える。
export const prop = (
  x: number,
  y: number,
  z: number,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
) => {
  beam(x, y, z, a, b, 0.1, 2)
  put(box(x - a[0], y - a[1], z - 0.06, 0.24, 0.24, 0.1), stuff.stone, x, z, 0.4)
}

// 板を継いだ手すり。u は長さの向き。
export const rail = (u: number, v: number, z: number, u0: number, u1: number, tall = 0.95) => {
  const mid = (u0 + u1) / 2,
    half = (u1 - u0) / 2
  if (Math.abs(u - mid) > half + 0.9 || Math.abs(v) > 0.9 || z > tall + 0.9 || z < -0.9) return
  const n = Math.max(1, Math.round((half * 2) / 1.2)),
    k = ((u - u0) / (half * 2)) * n,
    p = ((fract(k + 0.5) - 0.5) * half * 2) / n
  put(
    Math.max(
      box(p, v, z - tall / 2, 0.055, 0.055, tall / 2 + 0.03),
      Math.abs(u - mid) - half - 0.06,
    ),
    stuff.timber,
    z,
    u,
    1,
  )
  put(box(u - mid, v, z - tall, half + 0.05, 0.05, 0.04), stuff.timber, u, z, 2)
  put(box(u - mid, v, z - tall * 0.5, half, 0.03, 0.045), stuff.timber, u, z, 3)
}

// 屋根から立ち上がる大きな切妻の窓。wide は半分の幅、low は壁の下端、back は奥行き。
export const lucarne =
  (
    cx: number,
    wide: number,
    face: number,
    low: number,
    high: number,
    back: number,
    salt: number,
    wood = false,
  ): Shape =>
  (x, y, z) => {
    const u = x - cx,
      a = Math.abs(u),
      v = y - face,
      crest = low + high + wide * 1.05
    if (a > wide + 1.2 || v > 1.2 || v < -back - 1 || z < low - 0.9 || z > crest + 1) return
    const roof = a * 0.724 + (z - crest) * 0.69,
      body = Math.max(a - wide, v, -v - back, low - z, roof + 0.05)
    put(
      Math.max(body, -Math.max(a - 0.3, Math.abs(z - low - 0.75) - 0.42, -v - 0.12)),
      stuff.plaster,
      u,
      z,
      salt,
    )
    if (body < 0.4) {
      const post = Math.min(
        Math.abs(a - wide + 0.08) - 0.09,
        Math.abs(a - 0.37) - 0.07,
        Math.abs(z - low - 0.12) - 0.13,
        Math.abs(z - low - high) - 0.08,
        Math.abs(a * 0.8 - (z - low - 0.1) * 0.6 - 0.2) - 0.05,
      )
      put(
        Math.max(body - 0.06, post, -Math.max(a - 0.3, Math.abs(z - low - 0.75) - 0.42), -v - 0.25),
        stuff.timber,
        z,
        u,
        salt,
      )
      put(
        Math.max(a - 0.32, Math.abs(z - low - 0.75) - 0.44, Math.abs(v + 0.1) - 0.04),
        stuff.glass,
        u,
        z - low,
        salt,
      )
    }
    tiles(
      roof,
      a * 0.69 - (z - crest) * 0.724,
      v + 40,
      Math.max(v - 0.28, -v - back, a - wide - 0.26),
      salt + 2,
      0.7,
      wood,
    )
    put(
      Math.max(Math.abs(roof) - 0.1, Math.abs(v - 0.2) - 0.07, a - wide - 0.28),
      stuff.timber,
      a,
      z,
      5,
    )
  }

// 壁に打ち付けた当て板。斜めの板を数枚重ねる。
export const patch =
  (cu: number, cz: number, y: number, w: number, h: number, salt: number): Shape =>
  (x, py, z) => {
    const u = x - cu,
      v = z - cz
    if (Math.abs(u) > w + 0.8 || Math.abs(v) > h + 0.8 || Math.abs(py - y) > 0.9) return
    const t = v + u * (0.1 + 0.1 * salt),
      n = Math.floor(t / 0.27)
    const trimmed = w * (0.72 + 0.4 * chance(n, salt, 2))
    put(
      Math.max(
        Math.abs(u) - trimmed,
        Math.abs(v) - h,
        Math.abs(fract(t / 0.27) - 0.5) * 0.27 - 0.115,
        Math.abs(py - y) - 0.05,
      ),
      stuff.plank,
      u,
      t,
      chance(n, salt, 3),
    )
  }

// 鐘。口は下を向き、z は口の高さ。
export const bell = (x: number, y: number, z: number, r: number, band: number = tone.rust) => {
  const l = Math.hypot(x, y),
    t = z / (r * 1.9)
  if (l > r + 1 || t > 1.8 || t < -0.8) return
  const skin =
    r * (t < 0.2 ? 1 - t * 1.4 : 0.74 - 0.2 * (t - 0.2)) * (t > 0.86 ? 1 - (t - 0.86) * 3 : 1)
  const d = Math.max(l - skin, -z, z - r * 1.95) * 0.75
  dye(
    Math.max(d, -Math.max(l - skin + r * 0.14, z - r * 1.6)),
    band,
    0.5 + (fract(t * 3.2) < 0.18 ? 0.2 : 0),
    0.3,
  )
  put(rod(x, y, z, [0, 0, r * 1.9], [0, 0, r * 2.25], r * 0.12), stuff.iron, 0, 0, 0.4)
}
