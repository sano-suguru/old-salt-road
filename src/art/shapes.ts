import { hit } from './bake.ts'
import { chance, clamp, cloud, fract, grain, step } from './grain.ts'
import { special, tone } from './tones.ts'

// 材ごとの色の付け方。u は長い向き、v は幅の向き、s は石や板ごとの番号（0〜1）。
export const stuff = {
  stone: 0,
  dressed: 1,
  plaster: 2,
  timber: 3,
  slate: 4,
  bone: 5,
  plank: 6,
  iron: 7,
  cloth: 8,
  pane: 9,
  glass: 10,
  wax: 11,
  fire: 12,
  linen: 13,
  rubble: 14,
  lead: 15,
  pallor: 16,
  vein: 17,
  earth: 18,
  gore: 19,
  door: 20,
  bark: 21,
  hide: 22,
  dark: 23,
  thatch: 24,
  flesh: 25,
  hair: 26,
  petal: 27,
  rope: 28,
  wood: 29,
  // 自然の岩。u は割れ目までの距離、v は面ごとの番号。
  crag: 30,
  // 白っぽい灰色の大岩。u と v は crag と同じ。
  pale: 31,
  // 白樺の皮。u は高さ、v は周りの位置。
  birch: 32,
  // 岩に見える、滑らかで平たい面。u は長い向き、v は幅の向き。
  nail: 33,
  // 張られて乾いた皮。
  skin: 34,
  // 楔の割れ目の光。s が大きいほど明るい。
  amber: 35,
  // 帯と明るさを直に選ぶ。u は帯の番号、v は明るさ、s が1なら苔を付けない。
  tint: 36,
  // 布や陶器など、部品ごとに色を決める物。u は帯の番号、v は明るさ、s はむら。
  dye: 37,
  // 桶や樋にたまった血の広い面。
  pool: 38,
} as const
let kind = 0,
  u = 0,
  v = 0,
  s = 0
export function begin() {
  hit.d = 1e9
}
export function put(d: number, stuffKind: number, a = 0, b = 0, c = 0) {
  if (d >= hit.d) return
  hit.d = d
  kind = stuffKind
  u = a
  v = b
  s = c
}
export const nearest = () => kind
const set = (t: number, shade: number, bare = 0) => {
  hit.tone = t
  hit.shade = shade
  hit.soft = bare
}
// 形が決まった後に一度だけ呼び、材の色を決める。
export function finish(x: number, y: number, z: number) {
  // 深い所は色を使わない。前の点の色を残すと、部品が変わったかの判定が狂う。
  set(0, 0)
  if (hit.d >= 0 || hit.d < -0.2) return
  const fine = grain(x * 9, y * 9, z * 9)
  switch (kind) {
    case stuff.stone:
      if (s < 0) return set(tone.stone, 0.24)
      return set(
        s > 0.88 ? tone.sandstone : s < 0.14 ? tone.cobble : tone.stone,
        0.42 + (s > 0.88 ? -0.08 : (s - 0.5) * 0.14) + (cloud(x * 3, y * 3, z * 3) - 0.5) * 0.14,
      )
    case stuff.dressed:
      return set(
        tone.sandstone,
        s < 0 ? 0.2 : 0.48 + s * 0.14 + (cloud(x * 2.4, y * 2.4, z * 2.4) - 0.5) * 0.16,
      )
    case stuff.plaster: {
      // 雨の筋と、縁からの汚れ。
      const run = cloud(u * 3.4, s * 9, v * 0.42),
        low = cloud(u * 1.1, v * 1.1, s * 5)
      return set(tone.plaster, 0.8 - 0.26 * step(0.48, 0.78, run) - 0.24 * step(0.45, 0.75, low))
    }
    case stuff.timber:
      return set(tone.timber, 0.36 + step(0.35, 0.65, grain(u * 1.1, v * 9, s * 9)) * 0.16)
    case stuff.bark:
      return set(tone.drift, 0.2 + step(0.35, 0.65, grain(u * 1.6, v * 5, 3)) * 0.3)
    case stuff.slate:
      if (s < 0) return set(tone.slate, 0.13)
      // 1枚ごとに上は暗く、下の縁は明るい。
      return set(
        tone.slate,
        0.34 + s * 0.16 + 0.26 * step(0.5, 0.95, v) - (u < 0.1 ? 0.08 : 0) + (fine - 0.5) * 0.06,
      )
    case stuff.bone: {
      const old = cloud(x * 1.3, y * 1.3, z * 0.7)
      return set(tone.bone, 0.56 + 0.3 * step(0.3, 0.7, old) - 0.38 * step(0.022, 0.006, v))
    }
    case stuff.plank:
      return set(
        tone.drift,
        s < 0 ? 0.06 : 0.28 + s * 0.26 + step(0.4, 0.6, grain(u * 1.2, v * 8, s * 9)) * 0.12,
      )
    case stuff.door:
      return set(tone.verdigris, s < 0 ? 0.05 : 0.26 + s * 0.2, 1)
    case stuff.iron:
      return set(cloud(x * 2.4, y * 2.4, z * 2.4) > 0.6 ? tone.rust : tone.iron, 0.3 + s * 0.2, 1)
    case stuff.cloth:
      return set(tone.cloth, 0.3 + s * 0.2 + cloud(x * 3, y * 3, z * 1.2) * 0.4, 1)
    case stuff.linen: {
      const wet = cloud(x * 2.6 + 4, y * 2.6, z * 2.6)
      if (wet > 0.62) return set(tone.gore, 0.34 + wet * 0.3, 1)
      return set(tone.linen, 0.42 + cloud(x * 4, y * 4, z * 4) * 0.36, 1)
    }
    case stuff.pane:
    case stuff.glass: {
      const bar = Math.min(
        Math.abs(fract(u * 4.2 + 0.5) - 0.5),
        Math.abs(fract(v * 4.2 + 0.5) - 0.5),
      )
      if (bar < 0.1) return set(tone.iron, 0.3, 1)
      const broken = chance(Math.floor(u * 4.2 + 0.5), Math.floor(v * 4.2 + 0.5), s * 70) > 0.68
      if (kind === stuff.glass) return set(broken ? special.cut : special.glass, 0, 1)
      return set(fine > 0.62 ? special.glare : special.pane, 0, 1)
    }
    case stuff.lead: {
      const j = Math.floor(v / 0.3),
        p = u / 0.24 + (j & 1) * 0.5
      if (fract(p) < 0.18 || fract(v / 0.3) < 0.15) return set(tone.iron, 0.25, 1)
      const q = chance(Math.floor(p), j, 4)
      return set(
        q < 0.3 ? special.gold : q < 0.62 ? special.ruby : q < 0.86 ? special.azure : special.cut,
        0,
        1,
      )
    }
    case stuff.wax:
      return set(tone.wax, 0.62 + fine * 0.25, 1)
    case stuff.fire:
      return set(fine < 0.4 ? special.flare : special.fire, 0, 1)
    case stuff.rubble:
      return set(tone.mire, 0.4 + s * 0.2 + fine * 0.16)
    case stuff.pallor:
      return set(tone.pallor, 0.42 + fine * 0.2)
    case stuff.earth:
      return set(tone.earth, 0.34 + cloud(x * 3, y * 3, z * 3) * 0.3)
    case stuff.gore:
      return set(tone.gore, 0.36 + fine * 0.4, 1)
    case stuff.vein: {
      const flow = grain(x * 5, y * 5, z * 5)
      return set(
        flow > 0.9
          ? special.spark
          : flow > 0.74
            ? special.blaze
            : flow > 0.45
              ? special.vein
              : special.ember,
        0,
        1,
      )
    }
    case stuff.pool: {
      // 全体を光らせると溶岩に見えるので、暗い面に光る筋だけを走らせる。
      const thread = Math.abs(cloud(x * 2.4, y * 2.4, 7) - 0.5)
      if (thread < 0.045)
        return set(
          thread < 0.012 ? special.blaze : thread < 0.028 ? special.vein : special.ember,
          0,
          1,
        )
      return set(
        tone.gore,
        0.08 + 0.2 * grain(x * 3, y * 7, 9) + (grain(x * 9, y * 9, 10) > 0.86 ? 0.18 : 0),
        1,
      )
    }
    case stuff.thatch:
      return set(
        tone.hay,
        0.14 +
          0.42 * s +
          step(0.35, 0.7, grain(u * 1.4, v * 11, 3)) * 0.24 -
          0.2 * step(0.55, 0.8, cloud(u * 0.7, v * 0.7, 2)),
      )
    case stuff.flesh: {
      // 肉は筋に沿って明暗を付け、筋の間に薄い膜を残す。
      const line = grain(u * 1.6, v * 7, s * 9)
      return set(
        line > 0.72 ? tone.pallor : tone.flesh,
        0.24 + line * 0.4 + (cloud(x * 2, y * 2, z * 2) - 0.5) * 0.4,
        1,
      )
    }
    case stuff.hair:
      return set(tone.timber, 0.05 + step(0.3, 0.8, grain(u * 0.7, v * 13, s * 9)) * 0.42)
    case stuff.petal:
      return set(tone.linen, 0.6 + 0.4 * fine, 1)
    case stuff.rope:
      return set(tone.hay, fract((u + v) / 0.08) < 0.4 ? 0.12 : 0.4 + fine * 0.2, 1)
    // 磨かれた家具の木。
    case stuff.wood:
      return set(
        tone.timber,
        s < 0 ? 0.1 : 0.4 + s * 0.22 + step(0.35, 0.65, grain(u * 1.1, v * 9, s * 9)) * 0.2,
        1,
      )
    case stuff.dye:
      return set(u, v + (cloud(x * 5, y * 5, z * 5) - 0.5) * s, 1)
    case stuff.hide:
      return set(tone.iron, 0.1 + fine * 0.16, 1)
    case stuff.crag:
    case stuff.pale: {
      const pale = kind === stuff.pale,
        old = cloud(x * 0.9, y * 0.9, z * 1.5)
      if (u < 0.045) return set(pale ? tone.pallor : tone.stone, pale ? 0.2 : 0.16)
      return set(
        pale ? (old > 0.6 ? tone.bone : tone.pallor) : tone.stone,
        (pale ? 0.6 : 0.46) + (v - 0.5) * 0.16 + (old - 0.5) * 0.3 + (fine - 0.5) * 0.07,
      )
    }
    case stuff.birch: {
      // 横に短い黒い傷。まとまって出る所と、白いままの所を作る。
      const row = Math.floor(u / 0.11),
        scar = chance(row, 5, 3) + grain(v * 7, row * 3.7, 2) * 0.9
      return set(
        tone.linen,
        scar > 1.22 || cloud(v * 3, u * 1.2, 4) > 0.7 ? 0.12 : 0.7 + (fine - 0.5) * 0.3,
      )
    }
    case stuff.nail:
      return set(
        tone.bone,
        0.55 + step(0.3, 0.7, grain(v * 2.2, u * 0.12, 3)) * 0.14 - (cloud(x, y, z) - 0.5) * 0.24,
      )
    case stuff.skin: {
      const thin = cloud(u * 0.8 + 2, v * 0.8, 5),
        net = Math.abs(cloud(u * 0.9 + 3, v * 0.9, 8) - 0.5)
      return set(
        net < 0.014 ? tone.gore : thin > 0.66 ? tone.flesh : tone.pallor,
        net < 0.014 ? 0.6 : 0.42 - (thin - 0.5) * 0.7 + (fine - 0.5) * 0.08,
        1,
      )
    }
    case stuff.amber: {
      const flow = grain(x * 4, y * 4, z * 2.5) + s - 0.5
      return set(
        flow > 0.8
          ? special.fire
          : flow > 0.5
            ? special.spark
            : flow > 0.25
              ? special.blaze
              : special.vein,
        0,
        1,
      )
    }
    case stuff.tint:
      return set(u, v + (fine - 0.5) * 0.12, s)
    default:
      return set(special.cut, 0, 1)
  }
}

export const box = (x: number, y: number, z: number, a: number, b: number, c: number) => {
  const p = Math.abs(x) - a,
    q = Math.abs(y) - b,
    r = Math.abs(z) - c
  const e = Math.max(p, 0),
    f = Math.max(q, 0),
    g = Math.max(r, 0)
  return Math.sqrt(e * e + f * f + g * g) + Math.min(Math.max(p, q, r), 0)
}
export const tube = (x: number, y: number, z: number, r: number, h: number) => {
  const p = Math.sqrt(x * x + y * y) - r,
    q = Math.abs(z) - h
  const e = Math.max(p, 0),
    f = Math.max(q, 0)
  return Math.sqrt(e * e + f * f) + Math.min(Math.max(p, q), 0)
}
type P = readonly [number, number, number]
export function rod(x: number, y: number, z: number, a: P, b: P, r: number, t = r) {
  const ux = b[0] - a[0],
    uy = b[1] - a[1],
    uz = b[2] - a[2],
    px = x - a[0],
    py = y - a[1],
    pz = z - a[2]
  const h = clamp((px * ux + py * uy + pz * uz) / Math.max(ux * ux + uy * uy + uz * uz, 1e-8))
  return Math.hypot(px - ux * h, py - uy * h, pz - uz * h) - (r + (t - r) * h)
}
export const egg = (x: number, y: number, z: number, a: number, b: number, c: number) =>
  (Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2) - 1) * Math.min(a, b, c)
export const melt = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

// 角を丸めた箱。r は角の丸み。
export const slab = (x: number, y: number, z: number, a: number, b: number, c: number, r: number) =>
  box(x, y, z, a - r, b - r, c - r) - r
// 上の開いた器。l は中心からの距離、底は z=0、t は壁と底の厚み。
export const cup = (l: number, z: number, r: number, h: number, t = 0.045) =>
  Math.max(l - r, z - h, -z, Math.min(r - t - l, z - t))
// 決まった角度だけ回した座標を返す。
export const spin = (turn: number) => {
  const cos = Math.cos(turn),
    sin = Math.sin(turn)
  return (x: number, y: number) => [x * cos + y * sin, y * cos - x * sin] as const
}
// 帯と明るさを直に決めて塗る。
export const dye = (d: number, band: number, shade: number, vary = 0.12) =>
  put(d, stuff.dye, band, shade, vary)

// 積んだ石。目地のへこみを返し、石ごとの番号を course へ書く。
export const course = { id: 0 }
export function masonry(along: number, z: number, tall: number, wide: number, seed: number) {
  const row = Math.floor(z / tall),
    k = along / wide + fract(row * 0.5 + chance(row, seed, 3) * 0.3),
    c = Math.floor(k)
  course.id = chance(c, row, seed * 7)
  const a = fract(k) * wide,
    b = (z / tall - row) * tall
  const edge = Math.min(a, wide - a, b, tall - b)
  if (edge < 0.03) {
    course.id = -1
    return 0.035
  }
  return (course.id - 0.5) * 0.035 + Math.max(0, 0.08 - edge) * 0.3
}

// 割れた岩の面。升ごとに傾いた平面を返し、割れ目までの距離と面の番号を face へ書く。
export const face = { edge: 1, id: 0 }
export function facet(x: number, y: number, z: number, size: number, seed: number) {
  const p = x / size - 0.5,
    q = y / size - 0.5,
    r = z / size - 0.5
  const i = Math.floor(p),
    j = Math.floor(q),
    k = Math.floor(r)
  let first = 1e9,
    second = 1e9,
    id = 0,
    a = 0,
    b = 0,
    c = 0
  for (let n = 0; n < 8; n++) {
    const ci = i + (n & 1),
      cj = j + ((n >> 1) & 1),
      ck = k + (n >> 2)
    const h = chance(ci, cj, ck * 31 + seed)
    const du = p - ci - (h - 0.5) * 0.8,
      dv = q - cj - (fract(h * 251) - 0.5) * 0.8,
      dw = r - ck - (fract(h * 6007) - 0.5) * 0.8
    const far = du * du + dv * dv + dw * dw
    if (far < first) {
      second = first
      first = far
      id = h
      a = du
      b = dv
      c = dw
    } else if (far < second) second = far
  }
  face.edge = (Math.sqrt(second) - Math.sqrt(first)) * size
  face.id = fract(id * 97)
  return (
    (face.id -
      0.5 +
      a * (fract(id * 389) - 0.5) * 1.6 +
      b * (fract(id * 1213) - 0.5) * 1.6 +
      c * (fract(id * 3571) - 0.5) * 1.6) *
    size
  )
}
// 平らな面で囲まれた岩。a, b, c は半分の大きさ。
export function hull(a: number, b: number, c: number, seed: number, count = 13) {
  const planes = Array.from({ length: count }, (_, i) => {
    const up = 1 - (2 * (i + 0.5)) / count + (chance(i, 1, seed) - 0.5) * 0.3,
      turn = i * 2.4 + (chance(i, 2, seed) - 0.5) * 1.1,
      flat = Math.sqrt(Math.max(0, 1 - up * up))
    const nu = (Math.cos(turn) * flat) / a,
      nv = (Math.sin(turn) * flat) / b,
      nw = up / c,
      l = Math.hypot(nu, nv, nw)
    const n = [nu / l, nv / l, nw / l] as const
    return [
      ...n,
      Math.hypot(n[0] * a, n[1] * b, n[2] * c) * (0.74 + 0.2 * chance(i, 3, seed)),
    ] as const
  })
  return (x: number, y: number, z: number) => {
    let d = -1e9
    for (const p of planes) {
      const e = x * p[0] + y * p[1] + z * p[2] - p[3]
      if (e > d) d = e
    }
    return d
  }
}
