import { cell } from '../bake.ts'
import { chance, cloud, fract } from '../grain.ts'
import { box, dye, egg, melt, put, rod, slab, spin, stuff, tube } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { barrel, crate } from './town.ts'
import { taper } from './fittings.ts'

// x の向きに渡した天板。y の向きに幅 w の板を並べ、1枚ずつ端と色をずらす。
export const planks = (
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  w: number,
  seed: number,
  skin: number = stuff.wood,
) => {
  const n = Math.floor((y + b) / w),
    h = chance(n, seed, 1)
  put(
    box(x - (h - 0.5) * 0.05, y, z, a - h * 0.04, b, c),
    skin,
    x,
    y,
    y + b - n * w < cell ? 0 : 0.4 + h * 0.6,
  )
}
// 四隅の脚。
export const legs = (
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  h: number,
  r: number,
  skin: number = stuff.timber,
) => put(box(Math.abs(x) - a, Math.abs(y) - b, z - h / 2, r, r, h / 2), skin, z, x + y, 1)

const bowl = (
  x: number,
  y: number,
  z: number,
  r: number,
  band: number,
  inside: number,
  shade: number,
) => {
  const l = Math.hypot(x, y),
    q = r * (0.6 + Math.max(0, z) * 5)
  dye(Math.max(l - Math.min(q, r), z - 0.09, -z), band, 0.62, 0.2)
  dye(Math.max(l - r + 0.035, Math.abs(z - 0.075) - 0.03), inside, shade, 0.2)
}
// 倒れた杯
const mug = (x: number, y: number, z: number) => {
  put(Math.max(Math.hypot(y, z - 0.055) - 0.058, Math.abs(x) - 0.07), stuff.wood, x, y, 0.2)
  dye(Math.max(Math.hypot(y, z - 0.055) - 0.035, Math.abs(x - 0.06) - 0.02), special.cut, 0)
}
const crust = (x: number, y: number, z: number) => {
  dye(egg(x, y, z - 0.03, 0.09, 0.065, 0.065), tone.hay, x > 0.03 ? 0.78 : 0.44, 0.2)
}

// 使われて人の形に沈んだ寝具。s は枕の寄り。
const bedding = (
  x: number,
  y: number,
  z: number,
  w: number,
  long: number,
  at: number,
  seed: number,
) => {
  const sunk = 0.045 * Math.exp(-(x * x) / 0.05) * (y < 0.7 ? 1 : 0.4)
  dye(slab(x, y, z - at + sunk, w, long, 0.09, 0.05), tone.hay, 0.42, 0.36)
  dye(
    slab(
      x + w * 0.16,
      y + long - 0.24,
      z - at - 0.12 + 0.05 * Math.exp(-((x + w * 0.16) ** 2) / 0.012),
      w * 0.6,
      0.17,
      0.065,
      0.055,
    ),
    tone.linen,
    0.66,
    0.2,
  )
  // 寝ていた者の血の染み
  const stain =
    Math.hypot(x - w * 0.12, (y + long * 0.3) * 0.8) -
    0.15 +
    (cloud(x * 8, y * 8, seed) - 0.5) * 0.2
  dye(Math.max(slab(x, y, z - at + sunk - 0.008, w, long, 0.09, 0.05), stain), tone.gore, 0.62, 0.3)
}
// 足元へめくれ、片側へ垂れた毛布。
const blanket = (
  x: number,
  y: number,
  z: number,
  w: number,
  long: number,
  at: number,
  band: number,
  shade: number,
) => {
  const fold = 0.025 * Math.sin(x * 9 + y * 5) + 0.02 * Math.sin(y * 13 - x * 4)
  const edge = long * 0.1 + 0.18 * Math.sin(x * 3 + 1)
  const shell = Math.abs(box(x, y, z - at / 2 - 0.02 - fold, w, long, at / 2 + 0.04)) - 0.046
  const low = x > 0 ? 0.14 + 0.08 * Math.sin(y * 7) : at + 0.02
  const d = Math.max(shell, edge - y, low - z)
  dye(d * 0.8, band, shade + fold * 4 + (y < edge + 0.12 ? 0.16 : 0), 0.12)
  dye(
    rod(x, y - edge, z, [-w * 0.8, 0, at + 0.08], [w, 0.05, at + 0.07], 0.05),
    band,
    shade + 0.22,
    0.2,
  )
}
export function bed(x: number, y: number, z: number) {
  const f = y
  for (const s of [-1, 1]) {
    put(
      box(x - s * 0.5, f - 0.98, z - 0.5 + (s > 0 ? 0.04 : 0), 0.045, 0.045, 0.5),
      stuff.timber,
      z,
      x,
      1,
    )
    put(box(x - s * 0.5, f + 0.98, z - 0.3, 0.045, 0.045, 0.3), stuff.timber, z, x, 1)
  }
  put(
    box(x, f - 0.98, z - 0.66, 0.48, 0.042, 0.2 + 0.03 * Math.cos(x * 5)),
    stuff.wood,
    x,
    z,
    fract((z + 0.02) / 0.17) < 0.25 ? -1 : 0.8,
  )
  put(box(x, f + 0.98, z - 0.38, 0.48, 0.042, 0.12), stuff.wood, x, z, 0.5)
  put(box(Math.abs(x) - 0.49, y, z - 0.28, 0.03, 0.96, 0.08), stuff.timber, y, z, 1)
  bedding(x, f, z, 0.46, 0.94, 0.4, 2)
  blanket(x, f, z, 0.49, 0.93, 0.44, tone.verdigris, 0.36)
}
export function bedRich(x: number, y: number, z: number) {
  const f = y
  for (const [a, b, t] of [
    [-0.78, -1.02, 2.1],
    [0.78, -1.02, 1.5],
    [-0.78, 1.02, 2.14],
    [0.78, 1.02, 2.1],
  ] as const) {
    const l = Math.hypot(x - a, f - b)
    put(Math.max(l - 0.05 - 0.022 * Math.sin(z * 14), z - t, -z), stuff.wood, z, x, 0.5)
    put(box(x - a, f - b, z - 0.3, 0.07, 0.07, 0.3), stuff.timber, z, x, 1)
  }
  put(
    Math.max(box(x, f - 1.02, z - 0.85, 0.74, 0.042, 0.55), Math.hypot(x, (z - 0.7) * 1.1) - 0.84),
    stuff.wood,
    x,
    z,
    Math.abs(Math.abs(x) - 0.36) < 0.28 && Math.abs(z - 0.95) < 0.2 ? 0 : 0.8,
  )
  put(box(x, f + 1.02, z - 0.42, 0.74, 0.042, 0.2), stuff.wood, x, z, 0.6)
  put(box(Math.abs(x) - 0.77, y, z - 0.3, 0.035, 1, 0.12), stuff.timber, y, z, 1)
  bedding(x, f, z, 0.73, 0.98, 0.46, 6)
  blanket(x, f, z, 0.76, 0.97, 0.52, tone.cloth, 0.42)
  // 天蓋の枠は奥の3本に残り、布は片側だけ垂れる。
  put(rod(x, f, z, [-0.78, -1.02, 2.06], [-0.78, 1.02, 2.1], 0.04), stuff.timber, y, z, 1)
  put(rod(x, f, z, [-0.78, 1.02, 2.1], [0.78, 1.02, 2.06], 0.04), stuff.timber, x, z, 1)
  put(rod(x, f, z, [0.78, 1.02, 2.06], [0.7, -0.3, 1.0], 0.036), stuff.timber, y, z, 1)
  const wave = 0.045 * Math.sin(f * 17 + z)
  dye(
    Math.max(
      Math.abs(x + 0.8 - wave) - 0.042,
      0.42 - f - (z - 1.4) * 0.12,
      f - 1.04,
      0.3 + 0.24 * cloud(f * 5, 2, 2) - z,
      z - 2.12,
    ) * 0.7,
    tone.cloth,
    0.3 + wave * 4,
    0.16,
  )
  const sway = z - 2.1 + 0.16 * (1 - (x / 0.8) ** 2) + 0.02 * Math.sin(f * 9)
  dye(
    Math.max(
      Math.abs(sway) - 0.042,
      Math.abs(x) - 0.82,
      f - 1.04,
      0.2 + 0.4 * cloud(x * 3, 3, 1) - f,
    ) * 0.7,
    tone.cloth,
    0.34,
    0.3,
  )
}
export function cot(x: number, y: number, z: number) {
  const f = -y,
    sag = 0.07 * (1 - (x / 0.34) ** 2)
  for (const s of [-0.7, 0.72]) {
    put(rod(x, f, z, [-0.34, s, 0], [0.34, s, 0.42], 0.034), stuff.timber, z, y, 1)
    put(rod(x, f, z, [0.34, s, 0], [-0.34, s, 0.42], 0.034), stuff.timber, z, y, 1)
  }
  put(rod(Math.abs(x), y, z, [0.35, -0.95, 0.42], [0.35, 0.95, 0.42], 0.038), stuff.wood, y, x, 1)
  dye(
    Math.max(Math.abs(z - 0.42 + sag) - 0.042, Math.abs(x) - 0.34, Math.abs(y) - 0.9),
    tone.linen,
    0.46 - sag * 1.6,
    0.3,
  )
  // 丸めた毛布と、端から垂れた布
  dye(
    rod(x, f, z, [-0.24, 0.72, 0.47], [0.24, 0.68, 0.47], 0.1),
    tone.verdigris,
    0.5 + 0.12 * Math.sin(x * 40),
    0.2,
  )
  const w = 0.03 * Math.sin(y * 14)
  dye(
    Math.max(
      Math.abs(Math.hypot(Math.max(0, x - 0.3), Math.max(0, z - 0.4)) - 0.07 - w) - 0.026,
      Math.abs(f + 0.4) - 0.34,
      0.12 - z,
      0.02 - x,
    ) * 0.8,
    tone.cloth,
    0.32 + w * 5,
    0.2,
  )
}
export function straw(x: number, y: number, z: number) {
  const f = -y,
    r = Math.atan2(f, x)
  const d =
    egg(
      x,
      f,
      z,
      0.56 + 0.06 * Math.sin(r * 5),
      1.02 + 0.07 * Math.sin(r * 7 + 1),
      0.19 - 0.07 * Math.exp(-(x * x + (f * 0.6) ** 2) / 0.08),
    ) +
    (cloud(x * 5, y * 5, z * 5) - 0.5) * 0.11
  put(d, stuff.thatch, x + f * 0.4, f - x * 0.4, 0.75)
  // 敷いた布と、頭の下の束
  const h = 0.13 + 0.03 * Math.sin(x * 11 + f * 6) - 0.04 * Math.exp(-(x * x) / 0.05)
  dye(
    Math.max(
      Math.abs(z - h) - 0.032,
      Math.abs(x - 0.05 + f * 0.1) - 0.36,
      Math.abs(f + 0.12) - 0.62 + 0.06 * Math.sin(x * 12),
    ) * 0.8,
    tone.linen,
    0.5,
    0.36,
  )
  put(slab(x + 0.04, f - 0.74, z - 0.17, 0.25, 0.13, 0.08, 0.06), stuff.thatch, f, x, 0.5)
}

export function table(x: number, y: number, z: number) {
  const q = z - x * 0.012
  planks(x, y, q - 0.735, 0.7, 0.396, 0.042, 0.198, 3)
  put(box(x, y, q - 0.64, 0.58, 0.3, 0.05), stuff.timber, x, z, 1)
  legs(x, y, z, 0.58, 0.29, 0.66, 0.045)
  put(box(x, Math.abs(y) - 0.29, z - 0.15, 0.56, 0.024, 0.035), stuff.timber, x, z, 1)
  // 片付けられなかった食事
  bowl(x + 0.42, y - 0.1, q - 0.77, 0.1, tone.timber, tone.moss, 0.4)
  mug(x + 0.1, y - 0.24, q - 0.77)
  dye(
    Math.max(
      Math.hypot((x - 0.06) * 0.7, y - 0.27) - 0.1 + (cloud(x * 9, y * 9, 2) - 0.5) * 0.1,
      Math.abs(q - 0.772) - 0.022,
    ),
    tone.gore,
    0.5,
  )
}
export function tableLong(x: number, y: number, z: number) {
  const q = z - 0.02 * Math.cos(x * 1.6)
  planks(x, y, q - 0.725, 1.3, 0.417, 0.042, 0.208, 5)
  for (const s of [-0.95, 0.98]) {
    put(rod(x, y, z, [s, -0.34, 0], [s, 0.2, 0.7], 0.05), stuff.timber, z, y, 1)
    put(rod(x, y, z, [s, 0.34, 0], [s, -0.2, 0.7], 0.05), stuff.timber, z, y, 1)
    put(box(x - s, y, z - 0.66, 0.055, 0.36, 0.04), stuff.timber, y, z, 1)
  }
  put(box(x, y, z - 0.32, 0.98, 0.035, 0.045), stuff.timber, x, z, 1)
  // 片側へずれた布の道
  const side = Math.abs(Math.abs(y) - 0.425) - 0.044,
    over = Math.abs(q - 0.755) - 0.044
  const low = y > 0 ? 0.36 + 0.05 * Math.sin(x * 16) : 0.62
  dye(
    Math.max(
      Math.min(Math.max(side, low - z, q - 0.79), Math.max(over, Math.abs(y) - 0.46)),
      Math.abs(x - 0.55 - y * 0.12) - 0.25,
    ) * 0.85,
    tone.cloth,
    0.34 + 0.1 * Math.sin(x * 16),
    0.16,
  )
  bowl(x + 0.62, y - 0.2, q - 0.76, 0.1, tone.clay, tone.pallor, 0.4)
  bowl(x + 1.02, y + 0.14, q - 0.76, 0.1, tone.clay, tone.gore, 0.5)
  crust(x + 0.32, y + 0.2, q - 0.76)
}
export function tableRound(x: number, y: number, z: number) {
  const l = Math.hypot(x, y),
    q = z - y * 0.02,
    n = Math.floor((y + 0.6) / 0.2)
  put(
    Math.max(l - 0.52 - (chance(n, 2, 2) - 0.5) * 0.03, Math.abs(q - 0.735) - 0.042),
    stuff.wood,
    x,
    y,
    y + 0.6 - n * 0.2 < cell ? 0 : 0.4 + chance(n, 7, 1) * 0.6,
  )
  put(
    Math.max(l - 0.075 - 0.03 * Math.sin(z * 13), Math.abs(z - 0.38) - 0.36),
    stuff.timber,
    z,
    x,
    1,
  )
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.3
    put(
      rod(x, y, z, [Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.05], [0, 0, 0.24], 0.05),
      stuff.timber,
      z,
      x,
      1,
    )
  }
  // 溶けきった蝋燭と、伏せた杯
  put(
    Math.max(
      Math.hypot(x + 0.2, y + 0.16) - 0.09 + (cloud(x * 12, y * 12, 1) - 0.5) * 0.06,
      Math.abs(q - 0.785) - 0.024,
    ),
    stuff.wax,
  )
  taper(x + 0.2, y + 0.16, q - 0.76, 0.04, 0.1)
  mug(x - 0.24, y - 0.16, q - 0.77)
}
export function bench(x: number, y: number, z: number) {
  const q = z - 0.012 * Math.cos(x * 2.4) - x * 0.015
  planks(x, y, q - 0.42, 0.65, 0.146, 0.042, 0.146, 8)
  for (const s of [-0.48, 0.5])
    put(rod(x, Math.abs(y), z, [s, 0.17, 0], [s * 0.94, 0.08, 0.4], 0.042), stuff.timber, z, y, 1)
}
export function stool(x: number, y: number, z: number) {
  const l = Math.hypot(x, y)
  put(
    Math.max(l - 0.19, Math.abs(z - 0.42 - x * 0.05 + 0.1 * Math.max(0, 0.1 - l)) - 0.04),
    stuff.wood,
    x,
    y,
    0.75,
  )
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.6
    put(
      rod(
        x,
        y,
        z,
        [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0],
        [Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.4],
        0.034,
      ),
      stuff.timber,
      z,
      x,
      1,
    )
  }
}
const seat = (x: number, y: number, z: number, lame: boolean) => {
  for (const a of [-0.19, 0.19])
    for (const b of [-0.18, 0.18]) {
      if (lame && a > 0 && b > 0) continue
      const back = b < 0
      put(
        rod(
          x,
          y,
          z,
          [a, b * 1.08, 0],
          [a * (back ? 1.02 : 0.98), back ? -0.26 : b, back ? 0.98 - (a > 0 ? 0.05 : 0) : 0.44],
          0.034,
        ),
        stuff.timber,
        z,
        x,
        1,
      )
    }
  // 藺草を編んだ座。踏まれて真ん中が沈む。
  const dip = 0.035 * Math.exp(-(x * x + y * y) / 0.014)
  dye(
    slab(x, y, z - 0.44 + dip, 0.21, 0.2, 0.045, 0.02),
    tone.hay,
    Math.abs(Math.abs(x) - Math.abs(y)) < 0.03 ? 0.34 : 0.56,
    0.2,
  )
  put(
    box(x, y + 0.235 + (z - 0.8) * 0.06, z - 0.86 - x * 0.05, 0.2, 0.042, 0.055),
    stuff.wood,
    x,
    z,
    0.8,
  )
  if (!lame) put(box(x, y + 0.225, z - 0.66, 0.2, 0.042, 0.04), stuff.wood, x, z, 0.5)
  put(rod(x, Math.abs(y), z, [-0.19, 0.18, 0.2], [0.19, 0.18, 0.22], 0.028), stuff.timber, x, z, 1)
}
export function chair(x: number, y: number, z: number) {
  seat(x, y, z, false)
}
export function chairBroken(x: number, y: number, z: number) {
  // 横倒しにして、折れた脚を離して落とす。
  const [a, b] = fallen(x + 0.1, y)
  seat(z - 0.21 - b * 0.04, b, 0.46 - a, true)
  put(rod(x, y, z, [0.3, 0.34, 0.035], [0.62, 0.2, 0.04], 0.034), stuff.timber, x, y, 1)
}
const fallen = spin(0.35)

// 棚に並ぶ壺や包み。x の向きに p ごとの升へ1つずつ置く。
const wares = (
  x: number,
  y: number,
  z: number,
  half: number,
  seed: number,
  p = 0.2,
  tall = 0.24,
) => {
  if (Math.abs(x) > half || z > tall + 0.1 || z < -0.1) return
  const i = Math.floor((x + half) / p),
    u = x + half - (i + 0.5) * p,
    c = chance(i, seed, 5)
  if (c < 0.3) return
  const h = tall * (0.5 + 0.5 * chance(i, seed, 6)),
    l = Math.hypot(u, y - (chance(i, seed, 8) - 0.5) * 0.08),
    band = c > 0.82 ? tone.verdigris : c > 0.6 ? tone.clay : c > 0.44 ? tone.pallor : tone.hay
  const r = p * 0.42 * (z > h * 0.7 ? 0.6 : 1)
  dye(
    Math.max(l - r, z - h, -z),
    z > h - 0.045 ? tone.linen : band,
    z > h - 0.045 ? 0.5 : 0.56,
    0.16,
  )
}
// 立てた本。厚みは2升ずつで、所々抜けて隣が倒れかかる。
export const tomes = (x: number, y: number, z: number, half: number, seed: number) => {
  if (Math.abs(x) > half || z > 0.4 || z < -0.1) return
  const p = cell * 2,
    lean = chance(Math.floor((x + half) / (p * 5)), seed, 2) > 0.7 ? 0.32 : 0,
    i = Math.floor((x + half - z * lean) / p),
    c = chance(i, seed, 3)
  if (chance(Math.floor(i / 3), seed, 4) < 0.24) return
  const h = 0.2 + 0.09 * c
  const band = [tone.cloth, tone.timber, tone.verdigris, tone.rust, tone.timber, tone.hay][
    Math.floor(chance(i, seed, 9) * 6)
  ]!
  dye(
    box(0, y + (c - 0.5) * 0.04, z - h / 2, p / 2, 0.09, h / 2),
    band,
    y > 0.02 && Math.abs(z - h * 0.72) < 0.022 ? 0.72 : 0.34 + 0.2 * chance(i, seed, 5),
    0.06,
  )
}
// 前の開いた箱棚。
const carcass = (
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  h: number,
  seed: number,
  skin: number,
) => {
  const shell = Math.max(
    box(x, y, z - h / 2, a, b, h / 2),
    -box(x, y - 0.05, z - h / 2, a - 0.045, b, h / 2 - 0.045),
  )
  put(
    shell,
    skin,
    z,
    x,
    Math.abs(y + b) < 0.05 && fract((x + a) / 0.21) < 0.2
      ? -1
      : 0.3 + chance(Math.floor((x + a) / 0.21), seed, 3) * 0.4,
  )
}
export function shelf(x: number, y: number, z: number) {
  const q = x - (z - 0.8) * 0.02
  put(box(Math.abs(q) - 0.5, y, z - 0.8, 0.03, 0.16, 0.8), stuff.timber, z, y, 1)
  for (const [i, at] of [0.12, 0.52, 0.92, 1.32].entries()) {
    // 3段目は片方の釘が抜けて傾く。
    const w = z - at - (i === 2 ? q * 0.12 : 0)
    put(box(q, y, w, 0.5, 0.16, 0.042), stuff.plank, x, y, 0.8)
    if (i < 3)
      wares(
        q,
        y,
        w - 0.03,
        i === 2 ? 0.34 : 0.44,
        12 + i,
        i === 1 ? 0.25 : 0.2,
        i === 1 ? 0.3 : 0.24,
      )
  }
  dye(slab(q - 0.2, y, z - 1.4, 0.18, 0.12, 0.06, 0.03), tone.linen, 0.5, 0.3)
  put(rod(q, y, z, [-0.5, -0.15, 0.15], [0.5, -0.15, 1.5], 0.03), stuff.timber, x, z, 1)
}
export function shelfBooks(x: number, y: number, z: number) {
  carcass(x, y, z, 0.56, 0.17, 1.9, 4, stuff.wood)
  for (const [i, at] of [0.05, 0.42, 0.79, 1.16, 1.53].entries()) {
    if (i) put(box(x, y, z - at, 0.53, 0.15, 0.042), stuff.wood, x, y, 0.9)
    tomes(x, y - 0.02, z - at - 0.024, 0.5, 21 + i)
  }
  // 床へ落ちた1冊
  dye(
    box(...turned(x - 0.3, y - 0.27), z - 0.04, 0.12, 0.085, 0.04),
    z > 0.06 ? tone.timber : tone.linen,
    0.55,
  )
}
const turned = spin(0.5)
export function cupboard(x: number, y: number, z: number) {
  put(slab(x, y, z - 0.86, 0.52, 0.21, 0.8, 0.02), stuff.wood, z, x, 0.15)
  // 下の戸は塗り、上の戸は半開きで暗い。
  for (const s of [-1, 1]) {
    const u = x - s * 0.245
    const chipped = cloud(x * 3, 1, z * 3) > 0.62
    if (chipped) put(box(u, y - 0.215, z - 0.44, 0.21, 0.026, 0.3), stuff.wood, z, x, 0.3)
    else
      dye(
        box(u, y - 0.215, z - 0.44, 0.21, 0.026, 0.3),
        tone.verdigris,
        Math.abs(u) < 0.13 && Math.abs(z - 0.44) < 0.22 ? 0.32 : 0.52,
        0.2,
      )
    put(
      box(u, y - 0.215, z - 1.23, 0.21, 0.026, 0.3),
      stuff.wood,
      z,
      x,
      Math.abs(u) < 0.13 && Math.abs(z - 1.23) < 0.22 ? 0.2 : 0.8,
    )
    put(egg(u + s * 0.16, y - 0.25, z - 0.52, 0.03, 0.03, 0.035), stuff.iron, 0, 0, 1)
  }
  put(box(x, y - 0.02, z - 0.84, 0.55, 0.24, 0.035), stuff.wood, x, y, 1)
  put(box(x, y - 0.02, z - 1.68, 0.57, 0.25, 0.04), stuff.wood, x, y, 1)
  legs(x, y, z, 0.46, 0.15, 0.1, 0.05)
}
export function cupboardOpen(x: number, y: number, z: number) {
  carcass(x, y, z - 0.06, 0.52, 0.21, 1.6, 9, stuff.wood)
  put(box(x, y - 0.02, z - 0.84, 0.52, 0.22, 0.042), stuff.wood, x, y, 1)
  put(box(x, y - 0.02, z - 1.68, 0.57, 0.25, 0.04), stuff.wood, x, y, 1)
  put(box(x, y, z - 1.24, 0.48, 0.17, 0.042), stuff.wood, x, y, 0.8)
  wares(x, y, z - 0.88, 0.46, 31, 0.18, 0.22)
  wares(x - 0.1, y, z - 1.27, 0.34, 33, 0.18, 0.2)
  wares(x, y, z - 0.11, 0.42, 35, 0.27, 0.34)
  legs(x, y, z, 0.46, 0.15, 0.1, 0.05)
  // 左の戸は開き、右の戸は外れて立てかけてある。
  const [a, b] = wide(x + 0.52, y - 0.21)
  dye(
    box(a - 0.24, b, z - 0.44, 0.24, 0.042, 0.32),
    tone.verdigris,
    Math.abs(a - 0.24) < 0.14 && Math.abs(z - 0.44) < 0.22 ? 0.32 : 0.52,
    0.2,
  )
  const q = y - 0.44 + z * 0.3
  dye(
    box(x - 0.42, q, z - 0.32, 0.22, 0.042, 0.32),
    tone.verdigris,
    Math.abs(x - 0.42) < 0.13 && Math.abs(z - 0.32) < 0.22 ? 0.3 : 0.5,
    0.2,
  )
}
const wide = spin(1.9)

const chestBody = (x: number, y: number, z: number) => {
  const n = Math.floor(z / 0.16)
  const d = Math.max(box(x, y, z - 0.19, 0.42, 0.25, 0.19), -box(x, y, z - 0.3, 0.375, 0.205, 0.22))
  put(d, stuff.wood, x, z, z - n * 0.16 < cell ? 0 : 0.35 + chance(n, 4, 4) * 0.4)
  for (const s of [-0.4, 0, 0.4])
    put(
      Math.max(
        box(x - s, y, z - 0.19, 0.035, 0.265, 0.195),
        -box(x, y, z - 0.3, 0.375, 0.205, 0.3),
      ),
      stuff.iron,
      0,
      0,
      0.4,
    )
}
const lid = (x: number, y: number, z: number, hollow: boolean) => {
  // 丸い蓋。蝶番は奥の下端。
  const l = Math.hypot(y * 0.72, z + 0.05)
  let d = Math.max(l - 0.19, -z, Math.abs(x) - 0.42)
  if (hollow) d = Math.max(d, -Math.max(l - 0.15, Math.abs(x) - 0.38))
  put(d, stuff.wood, x, y, fract((y + 0.4) / 0.13) < 0.3 ? 0 : 0.85)
  for (const s of [-0.4, 0, 0.4]) {
    let e = Math.max(l - 0.205, -z, Math.abs(x - s) - 0.035)
    if (hollow) e = Math.max(e, 0.15 - l)
    put(e, stuff.iron, 0, 0, 0.6)
  }
}
export function chest(x: number, y: number, z: number) {
  chestBody(x, y, z)
  lid(x, y, z - 0.38 - (x > 0 ? 0.0 : 0.008), false)
  put(slab(x, y - 0.27, z - 0.34, 0.07, 0.03, 0.075, 0.01), stuff.iron, 0, 0, 1)
  dye(box(x, y - 0.3, z - 0.33, 0.022, 0.03, 0.03), special.cut, 0)
}
export function chestOpen(x: number, y: number, z: number) {
  chestBody(x, y, z)
  // 蓋は奥へ倒れ、中を荒らした布が縁から垂れる。
  const [a, b] = agape(y + 0.25, z - 0.38)
  lid(x, a - 0.25, b, true)
  dye(
    egg(x + 0.1, y, z - 0.2, 0.26, 0.18, 0.12) + (cloud(x * 6, y * 6, z * 6) - 0.5) * 0.1,
    tone.linen,
    0.44,
    0.4,
  )
  const w = 0.03 * Math.sin(x * 22)
  dye(
    Math.max(
      Math.abs(Math.max(Math.abs(y) - 0.25, z - 0.39) - 0.03 - w * 0.6) - 0.026,
      Math.abs(x - 0.2) - 0.13,
      0.1 + x * 0.3 - z,
      -0.05 - y + 0.1,
    ) * 0.8,
    tone.cloth,
    0.36 + w * 5,
    0.16,
  )
}
const agape = spin(1.75)
export function wardrobe(x: number, y: number, z: number) {
  const q = x - (z - 1) * 0.012
  put(slab(q, y, z - 1, 0.56, 0.27, 0.92, 0.02), stuff.wood, z, x, 0.1)
  for (const s of [-1, 1]) {
    const u = q - s * 0.265,
      e = Math.max(Math.abs(u) / 0.15, Math.abs(z - 1.36) / 0.42, 0),
      f = Math.max(Math.abs(u) / 0.15, Math.abs(z - 0.52) / 0.28)
    put(
      box(u, y - 0.275, z - 1.02, 0.245, 0.026, 0.84),
      stuff.wood,
      z,
      x,
      e < 1 || f < 1 ? 0.15 : 0.85,
    )
    put(egg(u + s * 0.19, y - 0.31, z - 1, 0.03, 0.03, 0.05), stuff.iron, 0, 0, 1)
  }
  // 頂の飾りは片側が欠けている。
  put(
    Math.max(box(q, y - 0.01, z - 1.96, 0.61, 0.31, 0.05), x > 0.44 && y > 0.12 ? 0.04 : -1),
    stuff.wood,
    x,
    y,
    1,
  )
  put(box(q, y, z - 0.06, 0.58, 0.29, 0.06), stuff.timber, x, y, 1)
}
export function wardrobeOpen(x: number, y: number, z: number) {
  const q = x - (z - 1) * 0.012
  carcass(q, y, z - 0.08, 0.56, 0.27, 1.84, 14, stuff.wood)
  put(box(q, y - 0.01, z - 1.96, 0.61, 0.31, 0.05), stuff.wood, x, y, 1)
  put(box(q, y, z - 0.06, 0.58, 0.29, 0.06), stuff.timber, x, y, 1)
  put(rod(q, y, z, [-0.52, 0.02, 1.7], [0.52, 0.02, 1.7], 0.03), stuff.timber, x, z, 1)
  // 残された服。1着は床へ落ちている。
  for (const [u, band, long, s] of [
    [-0.34, tone.cloth, 1.0, 0.34],
    [-0.12, tone.linen, 0.8, 0.6],
    [0.3, tone.verdigris, 1.15, 0.44],
  ] as const) {
    const w = 0.02 * Math.sin(y * 30 + z * 3)
    dye(
      Math.max(
        Math.abs(q - u - w) - 0.045 - (1.62 - z) * 0.03,
        Math.abs(y) - 0.15 - (1.62 - z) * 0.05,
        z - 1.66 + Math.abs(y) * 0.5,
        1.62 - long - z,
      ) * 0.85,
      band,
      s + w * 5,
      0.2,
    )
  }
  dye(
    egg(x - 0.1, y - 0.4, z, 0.28, 0.17, 0.11) + (cloud(x * 7, y * 7, z * 7) - 0.5) * 0.12,
    tone.linen,
    0.5,
    0.5,
  )
  const [a, b] = wide(x + 0.55, y - 0.27)
  put(
    box(a - 0.26, b, z - 1.02, 0.26, 0.042, 0.84),
    stuff.wood,
    z,
    x,
    Math.abs(a - 0.26) < 0.16 && Math.abs(Math.abs(z - 1) - 0.42) < 0.32 ? 0.15 : 0.85,
  )
  const [c, d] = shut(x - 0.55, y - 0.27)
  put(
    box(c - 0.26, d, z - 1.02, 0.26, 0.042, 0.84),
    stuff.wood,
    z,
    x,
    Math.abs(c - 0.26) < 0.16 && Math.abs(Math.abs(z - 1) - 0.42) < 0.32 ? 0.15 : 0.85,
  )
}
const shut = spin(0.62)
export function cradle(x: number, y: number, z: number) {
  // 揺れて止まったまま傾く。
  const q = x * 0.995 - (z - 0.2) * 0.1,
    w = z + x * 0.1
  for (const s of [-0.34, 0.34])
    put(
      Math.max(Math.abs(Math.hypot(q, w - 0.62) - 0.58) - 0.035, Math.abs(y - s) - 0.035, w - 0.2),
      stuff.timber,
      x,
      z,
      1,
    )
  const a = 0.2 + (w - 0.12) * 0.3
  const out = Math.max(
    Math.abs(q) - a,
    Math.abs(y) - 0.42 - (w - 0.12) * 0.12,
    0.1 - w,
    w - (y < -0.2 ? 0.62 : 0.42),
  )
  put(
    Math.max(out, -Math.max(Math.abs(q) - a + 0.045, Math.abs(y) - 0.38, 0.15 - w)),
    stuff.wood,
    y,
    z,
    fract(w / 0.16) < 0.22 ? 0 : 0.8,
  )
  put(
    Math.max(
      Math.abs(Math.hypot(q, (w - 0.56) * 1.1) - 0.27) - 0.03,
      Math.abs(y + 0.3) - 0.17,
      0.56 - w,
    ),
    stuff.wood,
    y,
    x,
    0.6,
  )
  // 空の寝具と、縁に掛かった布
  dye(slab(q, y, w - 0.18, 0.19, 0.36, 0.06, 0.04), tone.linen, 0.52, 0.3)
  dye(egg(q - 0.02, y + 0.24, w - 0.26, 0.12, 0.08, 0.05), tone.linen, 0.75, 0.1)
  const f = 0.02 * Math.sin(y * 24)
  dye(
    Math.max(
      Math.abs(Math.max(q - a, w - 0.42) - 0.03 - f) - 0.026,
      Math.abs(y - 0.16) - 0.17,
      0.2 + y * 0.4 - w,
      0.06 - q,
    ) * 0.8,
    tone.cloth,
    0.4 + f * 6,
    0.14,
  )
}
export function rug(x: number, y: number, z: number) {
  const a = Math.abs(x + 0.02 * Math.sin(y * 5)),
    b = Math.abs(y + 0.02 * Math.sin(x * 4)),
    e = Math.min(0.9 - a, 0.6 - b)
  // めくれた角と、擦り切れた穴
  const curl = x > 0.55 && y > 0.25 ? (x + y - 0.8) ** 2 * 0.5 : 0
  const hole = Math.hypot(x + 0.36, y - 0.16) - 0.16 + (cloud(x * 7, y * 7, 3) - 0.5) * 0.2
  const band =
    e < 0.05
      ? tone.hay
      : e < 0.17
        ? tone.verdigris
        : Math.abs(Math.abs(x) + Math.abs(y) * 1.4 - 0.42) < 0.05
          ? tone.hay
          : tone.cloth
  dye(
    Math.max(Math.abs(z - 0.02 - curl) - 0.024, -e, hole < 0 ? 0.03 : -1),
    band,
    (band === tone.cloth ? 0.34 : 0.4) - 0.16 * cloud(x * 2, y * 2, 8),
    0.14,
  )
}
export function puddleRug(x: number, y: number, z: number) {
  // 血を吸って波打った敷物。
  const e =
    Math.min(0.62 - Math.abs(x - y * 0.1), 0.42 - Math.abs(y)) +
    (cloud(x * 5, y * 5, 2) - 0.5) * 0.08
  const wave = 0.02 + 0.024 * Math.max(0, Math.sin(x * 9 + y * 5))
  const wet = Math.hypot(x - 0.12, (y + 0.05) * 1.2) - 0.36 + (cloud(x * 4, y * 4, 5) - 0.5) * 0.4
  dye(
    Math.max(Math.abs(z - wave) - 0.026, -e),
    wet < 0 ? tone.gore : tone.linen,
    wet < 0 ? 0.55 : 0.46 + (Math.abs(e - 0.09) < 0.024 ? -0.16 : 0),
    0.24,
  )
  dye(
    Math.max(
      Math.hypot((x - 0.5) * 0.8, y + 0.26) - 0.2 + (cloud(x * 5, y * 5, 1) - 0.5) * 0.24,
      Math.abs(z - 0.01) - 0.022,
    ),
    tone.gore,
    0.42,
    0.2,
  )
}
export function desk(x: number, y: number, z: number) {
  // 傾いた書き物の面と、奥の小引き出し。
  const slope = z - 0.78 + (y - 0.1) * 0.2
  put(
    Math.max(Math.abs(slope) - 0.042, Math.abs(x) - 0.55, Math.abs(y - 0.06) - 0.27),
    stuff.wood,
    x,
    y,
    0.9,
  )
  put(
    box(x, y, z - 0.68, 0.52, 0.28, 0.07),
    stuff.wood,
    x,
    z,
    fract((x + 0.52) / 0.35) < 0.14 ? 0 : 0.5,
  )
  legs(x, y, z, 0.48, 0.25, 0.64, 0.036)
  put(
    box(x, y + 0.26, z - 0.96, 0.54, 0.09, 0.16),
    stuff.wood,
    x,
    z,
    fract((x + 0.54) / 0.216) < 0.24 || Math.abs(z - 0.96) < 0.022 ? -1 : 0.6,
  )
  put(box(x - 0.3, y + 0.14, z - 0.9, 0.09, 0.08, 0.055), stuff.wood, x, z, 1)
  // 書きかけの紙、墨の壺、垂れた墨
  dye(
    Math.max(Math.abs(slope - 0.045) - 0.022, box(...tilted(x + 0.12, y - 0.1), 0, 0.15, 0.11, 1)),
    tone.linen,
    fract((y + x * 0.2) / 0.1) < 0.4 && Math.abs(x + 0.12) < 0.11 ? 0.45 : 0.82,
    0.06,
  )
  dye(tube(x - 0.2, y + 0.05, z - 0.87, 0.045, 0.05), tone.iron, 0.2)
  dye(
    Math.max(Math.abs(slope - 0.04) - 0.02, Math.hypot(x - 0.24, (y - 0.1) * 0.6) - 0.055),
    tone.slate,
    0.08,
  )
  put(taperAt(x + 0.42, y + 0.26, z - 1.12), stuff.wax)
}
const tilted = spin(0.25)
const taperAt = (x: number, y: number, z: number) => Math.max(Math.hypot(x, y) - 0.04, z - 0.1, -z)
export function lectern(x: number, y: number, z: number) {
  put(
    Math.max(
      Math.hypot(x, y) - 0.06 - (Math.abs(z - 0.6) < 0.05 ? 0.04 : 0),
      Math.abs(z - 0.55) - 0.55,
    ),
    stuff.wood,
    z,
    x,
    0.6,
  )
  put(slab(x, y, z - 0.06, 0.25, 0.22, 0.06, 0.03), stuff.timber, x, y, 1)
  // 読む側（+y）が低い。開いた本が載る。
  const s = z - 1.14 + y * 0.6
  put(
    Math.max(Math.abs(s) * 0.86 - 0.042, Math.abs(x) - 0.33, Math.abs(y) - 0.24),
    stuff.wood,
    x,
    y,
    0.7,
  )
  put(
    Math.max(Math.abs(s - 0.05) * 0.86 - 0.04, Math.abs(x) - 0.33, Math.abs(y - 0.23) - 0.03),
    stuff.timber,
    x,
    y,
    1,
  )
  const page = s - 0.065 - 0.03 * Math.cos((Math.abs(x) - 0.12) * 11)
  dye(
    Math.max(Math.abs(page) * 0.86 - 0.028, Math.abs(x) - 0.25, Math.abs(y + 0.01) - 0.17),
    tone.linen,
    Math.abs(x) < 0.022 ? 0.2 : x > 0.05 && y < 0.02 && y > -0.12 && x < 0.2 ? 0.44 : 0.8,
    0.1,
  )
  dye(
    Math.max(Math.abs(s - 0.04) * 0.86 - 0.024, Math.abs(x) - 0.28, Math.abs(y + 0.01) - 0.2),
    tone.cloth,
    0.3,
  )
  // しおりの紐
  dye(rod(x, y, z, [0.02, 0.2, 1.08], [0.05, 0.28, 0.8], 0.028), tone.cloth, 0.6)
}
export function altar(x: number, y: number, z: number) {
  const chip = x > 0.7 && z > 0.72 ? (cloud(x * 6, y * 6, z * 6) - 0.2) * 0.12 : 0
  put(box(x, y, z - 0.07, 0.92, 0.42, 0.07), stuff.dressed, x, z, fract(x / 0.62) < 0.06 ? -1 : 0.1)
  put(
    box(x, y, z - 0.48, 0.78, 0.31, 0.4),
    stuff.dressed,
    x,
    z,
    Math.abs(Math.abs(x) - 0.38) < 0.24 && Math.abs(z - 0.46) < 0.22 ? 0 : 0.6,
  )
  put(box(x, y, z - 0.93, 0.9, 0.4, 0.06) + chip, stuff.dressed, x, z, 0.95)
  // 前へ垂れた布。血が中央から滴る。
  const w = 0.014 * Math.sin(x * 20)
  const cloth = Math.max(
    Math.abs(Math.max(y - 0.4, z - 0.99) - w) - 0.05,
    Math.abs(x + 0.05) - 0.46,
    -0.3 - y,
    0.46 + 0.1 * Math.abs(x) - z,
  )
  const red =
    Math.abs(x + 0.08) - 0.13 + 0.08 * cloud(x * 9, z * 5, 1) + Math.max(0, 0.8 - z) * 0.12
  dye(
    cloth * 0.85,
    red < 0 ? tone.gore : tone.linen,
    red < 0 ? 0.6 : 0.62 + w * 7 - (z < 0.56 && z > 0.5 ? 0.2 : 0),
    0.14,
  )
  // 二本の蝋燭と杯
  for (const [u, h] of [
    [-0.66, 0.2],
    [0.62, 0.12],
  ] as const)
    taper(x - u, y + 0.12, z - 0.99, 0.045, h)
  const l = Math.hypot(x + 0.05, y + 0.12),
    q = z - 1
  dye(
    Math.max(l - (q > 0.1 ? 0.035 + (q - 0.1) * 0.6 : q > 0.04 ? 0.035 : 0.075), q - 0.22, -q),
    tone.wax,
    0.46,
    0.3,
  )
}
export function pew(x: number, y: number, z: number) {
  const q = z - x * 0.01
  put(box(x, y - 0.04, q - 0.44, 0.86, 0.2, 0.042), stuff.wood, x, y, 0.85)
  put(
    box(x, y + 0.2 + (z - 0.7) * 0.1, q - 0.72, 0.86, 0.042, 0.2),
    stuff.wood,
    x,
    z,
    Math.abs(q - 0.68) < 0.022 ? -1 : 0.55,
  )
  put(box(x, y + 0.2, q - 0.94, 0.88, 0.05, 0.03), stuff.timber, x, z, 1)
  put(
    Math.max(
      box(Math.abs(x) - 0.87, y, z - 0.48, 0.04, 0.26, 0.48),
      Math.hypot(Math.max(0, y), Math.max(0, z - 0.6)) - 0.24,
    ),
    stuff.timber,
    z,
    y,
    1,
  )
  // 膝掛けの布が置かれたまま
  dye(
    slab(x - 0.42, y - 0.03, q - 0.51, 0.17, 0.13, 0.045, 0.03) + 0.02 * Math.sin(x * 16),
    tone.cloth,
    0.4,
    0.3,
  )
}
export function screenWood(x: number, y: number, z: number) {
  // 三つ折りの衝立。布張りの1枚が裂けている。
  const i = x < -0.42 ? -1 : x > 0.42 ? 1 : 0
  const f = i === 0 ? y - x * 0.12 : y - i * 0.05 - (Math.abs(x) - 0.42) * (i > 0 ? 0.62 : 0.5)
  const u = x - i * 0.8
  const edge = Math.max(Math.abs(u) - 0.4, Math.abs(z - 0.86) - 0.78),
    inner = Math.max(Math.abs(u) - 0.345, Math.abs(z - 0.86) - 0.72)
  put(Math.max((Math.abs(f) - 0.066) * 0.4, edge, -inner) * 0.85, stuff.timber, z, x, 1)
  put(
    Math.max(Math.abs(f) - 0.056, Math.abs(u) - 0.36, Math.abs(z - 0.62) - 0.03) * 0.85,
    stuff.timber,
    x,
    z,
    1,
  )
  const torn = i === 1 && Math.abs(u + (z - 1.1) * 0.3) < 0.09 - Math.abs(z - 1.15) * 0.2
  if (!torn)
    dye(
      Math.max((Math.abs(f) - 0.046) * 0.6, inner) * 0.85,
      z < 0.62 ? tone.timber : tone.linen,
      z < 0.62 ? 0.5 : 0.52 - 0.3 * Math.max(0, cloud(u * 4, i, z * 2) - 0.5),
      0.12,
    )
}
export function mirror(x: number, y: number, z: number) {
  // 銀の大鏡。枠の頂は尖り、面に大きなひびが走る。
  const q = y + (z - 0.9) * 0.08
  const arch = z > 1.45 ? Math.hypot(Math.abs(x) + 0.24, z - 1.45) - 0.66 : Math.abs(x) - 0.42
  const body = Math.max(arch, 0.14 - z)
  put(Math.max(body, -body - 0.075, Math.abs(q) - 0.05) * 0.9, stuff.iron, 0, 0, 1)
  dye(Math.max(body + 0.05, Math.abs(q + 0.06) - 0.034) * 0.9, tone.timber, 0.2)
  const crack = Math.min(
    Math.abs(x - 0.06 + (z - 1.2) * 0.45),
    z > 1 ? Math.abs(x + 0.08 - (z - 1.2) * 0.7) : 1,
  )
  const sheen = fract(x * 0.9 + z * 0.62 + 0.1)
  const glass = Math.max(body + 0.055, Math.abs(q - 0.01) - 0.044) * 0.9
  if (crack < 0.02) dye(glass, special.cut, 0)
  else dye(glass, tone.slate, sheen < 0.2 ? 1 : sheen < 0.3 ? 0.84 : 0.62, 0.12)
  for (const s of [-1, 1]) {
    put(rod(x, y, z, [s * 0.4, 0.3, 0.03], [s * 0.42, 0, 0.3], 0.045), stuff.iron, 0, 0, 0.6)
    put(rod(x, y, z, [s * 0.4, -0.3, 0.03], [s * 0.42, 0, 0.3], 0.045), stuff.iron, 0, 0, 0.6)
    put(egg(Math.abs(x) - 0.44, q, z - 1.44, 0.07, 0.06, 0.09), stuff.iron, 0, 0, 1)
  }
  put(rod(x, q, z, [0, 0, 1.98], [0, 0, 2.18], 0.05, 0.03), stuff.iron, 0, 0, 1)
}
export function organ(x: number, y: number, z: number) {
  // 机に載る大きさの手風琴。管が低い方へ並び、横のふいごを手であおぐ。
  put(slab(x, y, z - 0.42, 0.44, 0.24, 0.13, 0.02), stuff.wood, x, z, 0.5)
  legs(x, y, z, 0.38, 0.18, 0.34, 0.036)
  const i = Math.floor((x + 0.42) / 0.105),
    u = x + 0.42 - (i + 0.5) * 0.105,
    tall = 1.28 - i * 0.075 - (i === 5 ? 0.24 : 0)
  if (i >= 0 && i < 8 && i !== 6) {
    dye(
      Math.max(
        Math.hypot(u, y + 0.08) - 0.045,
        Math.abs(z - (0.54 + tall) / 2) - (tall - 0.54) / 2,
      ),
      tone.wax,
      z > 0.62 && z < 0.7 && y > -0.08 ? 0.08 : 0.42,
      0.16,
    )
  }
  put(box(x, y + 0.08, z - 0.86 + x * 0.3, 0.46, 0.08, 0.042), stuff.wood, x, z, 0.9)
  // 鍵盤
  dye(
    box(x, y - 0.27, z - 0.5, 0.36, 0.06, 0.034),
    tone.bone,
    fract((x + 0.36) / 0.125) < 0.33 ? 0.12 : 0.76,
    0.06,
  )
  // ふいご
  const w = z - 0.44 + (x - 0.44) * 0.1
  dye(
    box(x - 0.58, y, w, 0.13, 0.2, 0.1 + (x - 0.44) * 0.35),
    tone.timber,
    fract(z / 0.085) < 0.5 ? 0.16 : 0.6,
    0.1,
  )
  put(box(x - 0.58, y, z - 0.6 - (x - 0.44) * 0.3, 0.15, 0.21, 0.042), stuff.wood, x, y, 0.8)
}
export function painting(x: number, y: number, z: number) {
  // 壁に斜めに残った肖像。顔は削られている。原点は下端。
  const [u, w] = askew(x, z - 0.42)
  const frame = Math.max(Math.abs(u) - 0.3, Math.abs(w) - 0.38)
  dye(
    Math.max(frame, -Math.max(Math.abs(u) - 0.235, Math.abs(w) - 0.315), Math.abs(y) - 0.04),
    tone.wax,
    0.36,
    0.3,
  )
  const head = Math.hypot(u * 1.1, w - 0.1) < 0.115,
    robe = w < 0.02 && Math.abs(u) < 0.08 + (0.02 - w) * 0.5,
    slash = Math.abs(u * 0.8 + w * 0.6 - 0.05) < 0.03 && w > -0.1
  dye(
    Math.max(Math.abs(u) - 0.24, Math.abs(w) - 0.32, Math.abs(y + 0.01) - 0.026),
    slash ? special.cut : head ? tone.pallor : robe ? tone.cloth : tone.slate,
    head ? 0.8 : robe ? 0.44 : 0.46,
    0.14,
  )
}
const askew = spin(-0.1)
export function clothLine(x: number, y: number, z: number) {
  for (const s of [-1.3, 1.3])
    put(rod(x, y, z, [s, 0, 0], [s * 1.03, 0, 1.9], 0.05), stuff.bark, z, x)
  const line = 1.82 - 0.2 * (1 - (x / 1.33) ** 2)
  put(Math.max(Math.hypot(y, (z - line) * 0.95) - 0.028, Math.abs(x) - 1.33), stuff.rope, x, 0)
  for (const [u, w, h, band, s] of [
    [-0.78, 0.26, 0.7, tone.linen, 0.6],
    [-0.22, 0.2, 0.5, tone.linen, 0.42],
    [0.62, 0.34, 0.92, tone.cloth, 0.28],
  ] as const) {
    const f = 0.05 * Math.sin(x * 14 + z * 2) * Math.min(1, (line - z) * 2)
    const hem = line - h + 0.12 * cloud(x * 6, u, 2) + (x - u) * 0.12
    dye(
      Math.max(Math.abs(y - f) - 0.042, Math.abs(x - u) - w, z - line - 0.04, hem - z) * 0.75,
      band,
      s + f * 3,
      0.16,
    )
  }
}
export function barricade(x: number, y: number, z: number) {
  // 横倒しの机を盾にし、樽と箱と椅子で支える。
  const q = y - 0.24 + (z - 0.4) * 0.16
  put(
    box(x + 0.2, q, z - 0.42 - x * 0.02, 0.72, 0.042, 0.41),
    stuff.wood,
    x,
    z,
    fract((z + 0.02) / 0.2) < 0.21 ? 0 : 0.5 + 0.5 * chance(Math.floor((z + 0.02) / 0.2), 3, 3),
  )
  for (const [u, w] of [
    [-0.78, 0.2],
    [0.38, 0.22],
    [-0.76, 0.66],
  ] as const)
    put(rod(x, y, z, [u, 0.2, w], [u + 0.03, -0.32, w - 0.03], 0.042), stuff.timber, y, z, 1)
  barrel(x - 0.76, y + 0.02, z)
  crate(...yaw(x - 0.12, y + 0.24), z)
  // 上に投げ上げた椅子
  const [a, b] = heave(x + 0.36, z - 0.9)
  seat(a, -y - 0.12, 0.5 - b, false)
  dye(
    egg(x + 0.86, y - 0.05, z - 0.14, 0.24, 0.3, 0.2) + 0.03 * Math.sin(x * 14 + y * 6),
    tone.hay,
    0.46,
    0.3,
  )
  put(rod(x, y, z, [-1, 0.34, 0.24], [0.98, 0.3, 0.98], 0.05), stuff.plank, x, z, 0.9)
  put(rod(x, y, z, [0.96, 0.36, 0.14], [0.1, 0.34, 1.12], 0.05), stuff.plank, x, z, 0.4)
}
const yaw = spin(0.35),
  heave = spin(0.5)
export function coffin(x: number, y: number, z: number) {
  casket(x, y, z)
  coffinLid(x, y, z - 0.4)
}
// 肩の張った六角の外形。頭は -y。
const shape6 = (x: number, y: number) =>
  Math.max(
    Math.abs(y) - 0.95,
    Math.abs(x) - 0.33 + (y > -0.45 ? (y + 0.45) * 0.1 : (-0.45 - y) * 0.24),
  )
const casket = (x: number, y: number, z: number) => {
  const o = shape6(x, y)
  put(
    Math.max(o, Math.abs(z - 0.2) - 0.2, Math.min(-o - 0.05, z - 0.05)),
    stuff.plank,
    y,
    z,
    fract(z / 0.2) < 0.2 ? -1 : 0.4,
  )
}
const coffinLid = (x: number, y: number, z: number) => {
  const o = shape6(x, y)
  put(
    Math.max(o - 0.025, Math.abs(z - 0.035) - 0.042),
    stuff.plank,
    y,
    x,
    Math.abs(x + 0.06) < 0.021 ? -1 : 0.8,
  )
  put(
    Math.max(
      Math.min(box(x, y + 0.2, 0, 0.034, 0.34, 1), box(x, y + 0.36, 0, 0.16, 0.034, 1)),
      Math.abs(z - 0.08) - 0.03,
    ),
    stuff.iron,
    0,
    0,
    0.7,
  )
}
export function coffinOpen(x: number, y: number, z: number) {
  casket(x, y, z)
  // 中は空で、敷き布に人の形と染みが残る。
  const o = shape6(x, y)
  const stain = Math.hypot(x * 1.6, y * 0.7 + 0.1) - 0.34 + (cloud(x * 6, y * 6, 1) - 0.5) * 0.2
  dye(
    Math.max(o + 0.045, Math.abs(z - 0.1 + 0.02 * Math.sin(y * 12)) - 0.035),
    stain < 0 ? tone.gore : tone.linen,
    stain < 0 ? 0.6 : 0.56,
    0.24,
  )
  // 外れた蓋は横へ立てかける。
  const [a, b] = leanTo(x - 0.62, z)
  coffinLid(b + 0.02 - 0.34, y - 0.12, -a)
}
const leanTo = spin(-0.42)
export function bier(x: number, y: number, z: number) {
  // 布を掛けた遺体を載せる担架。
  put(rod(Math.abs(x), y, z, [0.3, -1.15, 0.5], [0.3, 1.15, 0.5], 0.04), stuff.timber, y, x, 1)
  for (const s of [-0.7, 0.7]) {
    put(rod(Math.abs(x), y, z, [0.34, s, 0], [0.28, s, 0.5], 0.04), stuff.timber, z, y, 1)
    put(box(x, y - s, z - 0.2, 0.32, 0.026, 0.03), stuff.timber, x, z, 1)
  }
  put(
    box(x, y, z - 0.52, 0.3, 0.86, 0.042),
    stuff.plank,
    y,
    x,
    fract((x + 0.3) / 0.15) < 0.3 ? -1 : 0.5,
  )
  let d = egg(x, y - 0.06, z - 0.6, 0.24, 0.62, 0.15)
  d = melt(d, egg(x, y + 0.68, z - 0.64, 0.12, 0.14, 0.14), 0.14)
  d = melt(d, egg(x, y - 0.74, z - 0.66, 0.13, 0.08, 0.14), 0.12)
  const drape = Math.max(
    Math.abs(Math.abs(x) - 0.33 - 0.02 * Math.sin(y * 15)) - 0.03,
    Math.abs(y + 0.02) - 0.78,
    0.26 + 0.07 * Math.sin(y * 5) - z,
    z - 0.56,
  )
  const blood = Math.hypot(x * 1.3, y + 0.16) - 0.16 + (cloud(x * 7, y * 7, 1) - 0.5) * 0.18
  const band = blood < 0 && z > 0.6 ? tone.gore : tone.linen
  dye(
    Math.min(melt(d, box(x, y + 0.02, z - 0.55, 0.33, 0.79, 0.024), 0.08), drape) * 0.9,
    band,
    band === tone.gore ? 0.7 : 0.6 + 0.08 * Math.sin(y * 15),
    0.16,
  )
  // 布からこぼれた腕
  dye(rod(x, y, z, [0.26, -0.2, 0.56], [0.44, -0.14, 0.42], 0.045), tone.pallor, 0.6)
  dye(rod(x, y, z, [0.44, -0.14, 0.42], [0.45, -0.1, 0.18], 0.042, 0.034), tone.pallor, 0.56)
}
