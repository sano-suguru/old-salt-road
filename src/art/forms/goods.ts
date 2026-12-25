import { chance, cloud, fract } from '../grain.ts'
import { box, dye, egg, melt, put, rod, slab, spin, stuff, tube } from '../shapes.ts'
import { special, tone } from '../tones.ts'
import { lamp } from './fittings.ts'

// 床や机に置く持ち物。1画素が約4 cmなので、色と輪郭の大きな塊で見分けさせ、細い物は太らせる。
type P = readonly [number, number, number]

export const bottle = (
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  band: number,
  shade: number,
  cork = true,
) => {
  const l = Math.hypot(x, y)
  // 片側に縦の照り返しを1本だけ通す。
  dye(
    Math.max(l - r, Math.abs(z - h / 2) - h / 2),
    band,
    x < -r * 0.3 && z > h * 0.25 ? shade + 0.26 : shade,
    0.1,
  )
  dye(Math.max(l - 0.034, z - h - 0.08, h - 0.02 - z), band, shade + 0.12, 0)
  if (cork) dye(Math.max(l - 0.032, Math.abs(z - h - 0.1) - 0.022), tone.hay, 0.6, 0)
}
export function waterskin(x: number, y: number, z: number) {
  const d = melt(
    egg(x + 0.04, y, z - 0.08, 0.16, 0.12, 0.09),
    rod(x, y, z, [0.06, 0, 0.09], [0.2, 0.03, 0.07], 0.05, 0.034),
    0.08,
  )
  dye(d, tone.timber, 0.78 - (Math.abs(y - 0.02) < 0.022 ? 0.3 : 0), 0.3)
  dye(rod(x, y, z, [0.2, 0.03, 0.07], [0.25, 0.035, 0.065], 0.034), tone.bone, 0.8)
  put(
    Math.max(Math.hypot(Math.hypot(x + 0.02, (y - 0.12) * 1.3) - 0.17, z - 0.03) - 0.028, 0.06 - y),
    stuff.rope,
    x,
    0,
  )
}
export function bottleWater(x: number, y: number, z: number) {
  bottle(x, y, z, 0.075, 0.18, tone.slate, 0.72)
}
export function bottleBlood(x: number, y: number, z: number) {
  const l = Math.hypot(x, y)
  dye(
    Math.max(l - 0.08, Math.abs(z - 0.09) - 0.09),
    z > 0.15
      ? tone.slate
      : x < -0.02 && z > 0.05
        ? special.spark
        : z < 0.045
          ? special.vein
          : special.blaze,
    0.8,
    0,
  )
  dye(Math.max(l - 0.034, Math.abs(z - 0.21) - 0.05), tone.slate, 0.86, 0)
  put(Math.max(l - 0.046, Math.abs(z - 0.27) - 0.03), stuff.wax)
}
export function bottleEmpty(x: number, y: number, z: number) {
  const [a, b] = level(x, y)
  const l = Math.hypot(b, z - 0.075)
  dye(Math.max(l - 0.074, Math.abs(a + 0.06) - 0.11), tone.slate, z > 0.11 ? 1 : 0.72, 0.1)
  dye(Math.max(l - 0.036, Math.abs(a - 0.1) - 0.06), tone.slate, 0.94, 0)
  dye(Math.max(l - 0.05, Math.abs(a - 0.16) - 0.022), special.cut, 0)
}
const roll = spin(0.4)
// 升の並びに揃えて寝かせる向き。小さい物の長い辺がぎざぎざになるのを防ぐ。
const level = spin(0)
export function tonic(x: number, y: number, z: number) {
  const l = Math.hypot(x, y)
  dye(egg(x, y, z - 0.085, 0.105, 0.09, 0.09), tone.ivy, x < -0.03 && z > 0.08 ? 0.98 : 0.66, 0.1)
  dye(Math.max(l - 0.034, Math.abs(z - 0.19) - 0.04), tone.ivy, 0.8)
  dye(Math.max(l - 0.055, Math.abs(z - 0.235) - 0.026), tone.linen, 0.76)
}

// 食べ物
const loaf = (x: number, y: number, z: number, mould: boolean) => {
  // 片側をちぎられ、白い中身が見える。
  const d = Math.max(egg(x, y, z - 0.03, 0.17, 0.12, 0.11), -z)
  const torn = x - 0.08 + (cloud(y * 12, z * 12, 1) - 0.5) * 0.05
  const score = Math.abs(x + 0.02 + y * 0.5) < 0.022 && z > 0.07
  const spot = mould && cloud(x * 9, y * 9, z * 9 + 3) > 0.47
  dye(Math.max(d, torn), spot ? tone.ivy : tone.hay, spot ? 0.62 : score ? 0.9 : 0.5, 0.16)
  dye(Math.max(d, torn - 0.036), spot ? tone.moss : tone.linen, spot ? 0.5 : 0.86, 0.1)
}
export const bread = (x: number, y: number, z: number) => loaf(x, y, z, false)
export const breadMoldy = (x: number, y: number, z: number) => loaf(x, y, z, true)
export function meatRaw(x: number, y: number, z: number) {
  const d = Math.max(slab(x, y * (1 - x * 0.8), z - 0.04, 0.16, 0.12, 0.06, 0.05), -z)
  const rind = y < -0.055 - x * 0.1
  dye(
    d,
    rind ? tone.linen : tone.flesh,
    rind ? 0.86 : 0.86 - (Math.abs(x + y - 0.03) < 0.022 ? -0.13 : 0.1),
    0.3,
  )
  dye(tube(x + 0.07, y - 0.01, z - 0.1, 0.034, 0.024), tone.bone, 0.94, 0)
}
export function meatCooked(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  dye(
    Math.max(
      melt(
        egg(a + 0.06, b, z - 0.08, 0.13, 0.1, 0.09),
        rod(a, b, z, [0, 0, 0.07], [0.12, 0, 0.05], 0.05, 0.034),
        0.06,
      ),
      -z,
    ),
    tone.rust,
    z > 0.13 ? 0.76 : 0.44,
    0.4,
  )
  dye(rod(a, b, z, [0.12, 0, 0.05], [0.24, 0, 0.045], 0.03), tone.bone, 0.9, 0)
  dye(egg(a - 0.25, b, z - 0.045, 0.04, 0.05, 0.04), tone.bone, 0.9, 0)
}
export function meatDried(x: number, y: number, z: number) {
  for (const [v, s, h] of [
    [-0.07, 0.1, 0.03],
    [0.02, -0.12, 0.035],
    [0.1, 0.02, 0.03],
  ] as const) {
    const q = y - v - x * s - 0.02 * Math.sin(x * 14 + v * 40)
    dye(
      Math.max(Math.abs(x + v * 0.4) - 0.17, Math.abs(q) - 0.036, Math.abs(z - h) - 0.032),
      tone.flesh,
      0.42 + v * 2,
      0.4,
    )
  }
  put(
    Math.max(Math.abs(x + 0.08) - 0.024, Math.abs(y - 0.01) - 0.14, Math.abs(z - 0.045) - 0.04),
    stuff.rope,
    y,
    0,
  )
}
const fishAt = (x: number, y: number, z: number, band: number, back: number, belly: number) => {
  const body = egg(x, y, z - 0.04, 0.19, 0.075, 0.05)
  dye(body, x < -0.13 ? band : y < 0 ? band : band, y < 0.0 ? back : belly, 0.14)
  const t = x - 0.17
  dye(
    Math.max(Math.abs(y) - 0.03 - t * 0.75, -t, t - 0.09, Math.abs(z - 0.035) - 0.024) * 0.8,
    band,
    back + 0.1,
  )
  dye(Math.hypot(x + 0.12, y - 0.0, z - 0.08) - 0.024, special.cut, 0)
}
export function fish(x: number, y: number, z: number) {
  const [a, b] = level(x, y)
  fishAt(a, b, z, tone.slate, 0.56, 1)
}
export function fishCooked(x: number, y: number, z: number) {
  const [a, b] = level(x, y)
  fishAt(a, b, z - 0.01, tone.rust, 0.34, 0.74)
  put(rod(a, b, z, [-0.32, 0, 0.05], [0.36, 0, 0.05], 0.028), stuff.wood, a, b, 1)
}
export function stew(x: number, y: number, z: number) {
  const l = Math.hypot(x, y),
    r = 0.1 + Math.min(0.06, z * 0.7)
  dye(Math.max(l - r, z - 0.12, -z), tone.timber, 0.74, 0.2)
  const bit = Math.hypot(x - 0.03, y + 0.05) < 0.034 || Math.hypot(x + 0.06, y - 0.03) < 0.034
  dye(
    Math.max(l - 0.12, Math.abs(z - 0.11) - 0.03),
    bit ? tone.hay : tone.rust,
    bit ? 0.9 : 0.62,
    0.2,
  )
  put(rod(x, y, z, [0.04, 0.02, 0.13], [0.2, 0.1, 0.24], 0.028), stuff.wood, x, z, 1)
}
export function cabbage(x: number, y: number, z: number) {
  const l = Math.hypot(x, y, z - 0.11),
    a = Math.atan2(y, x)
  const leaf = fract(a / 1.25 + z * 2.2)
  dye(Math.max(l - 0.12 - 0.026 * leaf, -z), tone.moss, 0.56 + leaf * 0.4, 0.14)
  dye(Math.max(egg(x - 0.08, y - 0.06, z - 0.02, 0.13, 0.12, 0.035), -z), tone.moss, 0.6)
}
export function turnip(x: number, y: number, z: number) {
  const d = melt(
    egg(x, y, z - 0.085, 0.1, 0.1, 0.085),
    rod(x, y, z, [-0.06, 0.02, 0.06], [-0.19, 0.06, 0.03], 0.045, 0.026),
    0.05,
  )
  dye(d, x > 0.0 ? tone.cloth : tone.linen, x > 0.0 ? 0.62 : 0.94, 0.16)
  for (const [u, v, w] of [
    [0.24, -0.06, 0.14],
    [0.26, 0.05, 0.09],
    [0.19, 0.12, 0.13],
  ] as const)
    dye(rod(x, y, z, [0.07, 0, 0.12], [u, v, w], 0.024, 0.045), tone.moss, 0.86, 0.2)
}
const fruit = (x: number, y: number, z: number, r: number, band: number, shade: number) => {
  dye(
    egg(x, y, z - r * 0.92, r, r, r * 0.92),
    band,
    x < -r * 0.2 && z > r ? shade + 0.22 : shade,
    0.2,
  )
}
export function apple(x: number, y: number, z: number) {
  fruit(x + 0.075, y + 0.03, z, 0.082, tone.russet, 0.62)
  fruit(x - 0.09, y + 0.01, z, 0.076, tone.russet, 0.5)
  fruit(x - 0.01, y - 0.11, z, 0.072, tone.hay, 0.74)
  put(rod(x, y, z, [-0.075, -0.03, 0.13], [-0.05, -0.03, 0.19], 0.026), stuff.timber, z, x)
}
export function berries(x: number, y: number, z: number) {
  dye(Math.max(egg(x, y, z, 0.18, 0.13, 0.04), -z), tone.moss, 0.7, 0.3)
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      r = 0.05 * Math.sqrt(i)
    const u = x - Math.cos(a) * r * 1.1,
      v = y - Math.sin(a) * r * 0.8
    dye(
      egg(u, v, z - 0.07 + r * 0.2, 0.046, 0.046, 0.046),
      tone.cloth,
      u < 0 && z > 0.07 ? 1 : 0.62,
      0,
    )
  }
}
const cap = (
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  band: number,
  shade: number,
) => {
  dye(rod(x, y, z, [0, 0, 0], [0.01, 0, h], 0.04, 0.034), tone.linen, 0.84)
  dye(
    Math.max(egg(x, y, z - h, r, r, r * 0.8), h - 0.02 - z),
    band,
    Math.hypot(x + 0.02, y - 0.02) < 0.03 ? 0.95 : shade,
    0.16,
  )
}
export function mushroom(x: number, y: number, z: number) {
  cap(x + 0.06, y, z, 0.11, 0.12, tone.rust, 0.72)
  cap(x - 0.09, y - 0.05, z, 0.08, 0.07, tone.rust, 0.6)
  cap(x - 0.03, y + 0.11, z, 0.06, 0.06, tone.rust, 0.8)
}
export function egg3(x: number, y: number, z: number) {
  const l = Math.hypot(x, y)
  dye(
    Math.max(
      Math.abs(l - 0.14) - 0.05 + (cloud(x * 14, y * 14, z * 14) - 0.5) * 0.08,
      z - 0.07,
      -z,
    ),
    tone.hay,
    0.5,
    0.5,
  )
  dye(egg(x + 0.055, y + 0.01, z - 0.06, 0.055, 0.07, 0.055), tone.linen, 0.98, 0)
  dye(egg(x - 0.055, y + 0.03, z - 0.06, 0.055, 0.065, 0.055), tone.linen, 0.88, 0)
  dye(egg(x, y - 0.07, z - 0.055, 0.065, 0.055, 0.055), tone.linen, 0.96, 0)
}
export function cheese(x: number, y: number, z: number) {
  // くさびに切った残り。皮は濃く、断面は明るい。
  const l = Math.hypot(x + 0.12, y),
    a = Math.abs(Math.atan2(y, x + 0.12))
  const d = Math.max(l - 0.3, (a - 0.42) * l, Math.abs(z - 0.075) - 0.075)
  const hole = Math.hypot(x - 0.06, z - 0.08) < 0.03
  dye(d, l > 0.262 ? tone.rust : tone.wax, l > 0.262 ? 0.6 : hole ? 0.34 : 0.76, 0.1)
}
const pouch = (
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  band: number,
  shade: number,
  fill: number,
  inner: number,
  heap = 0.04,
) => {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  const w = r * (0.86 + 0.2 * Math.sin((z / h) * 2.6)) + 0.012 * Math.sin(a * 5)
  dye(
    Math.max(l - w - (z > h - 0.045 ? 0.026 : 0), -z, z - h),
    band,
    z > h - 0.045 ? shade + 0.2 : shade,
    0.2,
  )
  dye(Math.max(l - w + 0.02, z - h + 0.01 - heap * (1 - l / r), 0.02 - z), fill, inner, 0.5)
}
export function grain(x: number, y: number, z: number) {
  pouch(x, y, z, 0.15, 0.19, tone.linen, 0.5, tone.hay, 0.9, 0.07)
  dye(Math.max(egg(x - 0.17, y - 0.08, z, 0.1, 0.07, 0.035), -z), tone.hay, 0.9, 0.4)
}
export function flour(x: number, y: number, z: number) {
  pouch(x, y, z, 0.15, 0.17, tone.linen, 0.72, tone.bone, 0.96, 0.05)
  dye(Math.max(egg(x - 0.17, y - 0.06, z, 0.1, 0.08, 0.03), -z), tone.bone, 0.96, 0.2)
}
export function seeds(x: number, y: number, z: number) {
  pouch(x, y, z, 0.1, 0.12, tone.verdigris, 0.6, tone.timber, 0.86)
  put(
    Math.max(Math.abs(Math.hypot(x, y) - 0.105) - 0.02, Math.abs(z - 0.075) - 0.02),
    stuff.rope,
    x,
    0,
  )
  dye(Math.max(egg(x - 0.13, y - 0.07, z - 0.01, 0.06, 0.05, 0.026), -z), tone.timber, 0.9)
}
export function herb(x: number, y: number, z: number) {
  // 根元を縛った束。穂先に小さな花。
  const [a, b] = roll(x, y)
  const t = (a + 0.04) / 0.2
  const w = 0.034 + Math.max(0, t) * 0.085
  const d = Math.max(
    Math.hypot(b, (z - 0.05) * 1.4) - w - (cloud(x * 16, y * 16, z * 16) - 0.5) * 0.06,
    Math.abs(a - 0.0) - 0.21,
  )
  const bloom = a > 0.12 && cloud(x * 13, y * 13, z * 13) > 0.52
  dye(
    d * 0.9,
    a < -0.06 ? tone.hay : bloom ? tone.wax : tone.moss,
    a < -0.06 ? 0.6 : bloom ? 0.8 : 0.72 + 0.2 * Math.sin(b * 60),
    0.3,
  )
  put(Math.max(Math.hypot(b, z - 0.05) - 0.058, Math.abs(a + 0.05) - 0.024), stuff.rope, b, 0)
}

// 手当て
export function bandage(x: number, y: number, z: number) {
  const l = Math.hypot(x, z - 0.075)
  dye(
    Math.max(l - 0.078, Math.abs(y) - 0.075),
    tone.linen,
    Math.abs(y) > 0.034 ? (l < 0.03 || (l > 0.046 && l < 0.062) ? 0.4 : 0.8) : 0.92,
    0.08,
  )
  dye(
    Math.max(Math.abs(z - 0.022) - 0.024, Math.abs(y - 0.01) - 0.065, Math.abs(x - 0.13) - 0.14),
    tone.linen,
    0.84,
    0.1,
  )
}
export function cloth(x: number, y: number, z: number) {
  // 三つに畳んだ布。角が一つめくれる。
  const [a, b] = roll(x, y)
  const lay = Math.floor(z / 0.046)
  dye(
    Math.max(slab(a + (lay & 1) * 0.02, b, z - 0.068, 0.15, 0.115, 0.07, 0.02), -z),
    tone.cloth,
    fract(z / 0.0834) < 0.5 && b > 0.085 ? 0.24 : 0.62,
    0.16,
  )
  dye(
    Math.max(Math.abs(z - 0.02) - 0.024, Math.abs(a - 0.15) + Math.abs(b - 0.08) - 0.12),
    tone.cloth,
    0.74,
    0.1,
  )
}
export function splint(x: number, y: number, z: number) {
  for (const v of [-0.055, 0.055])
    put(box(x + v * 0.6, y - v, z - 0.03, 0.25, 0.034, 0.03), stuff.wood, x, y, 1)
  for (const u of [-0.12, 0.11])
    dye(
      Math.max(Math.abs(x - u) - 0.044, Math.abs(y) - 0.11, Math.abs(z - 0.04) - 0.042),
      tone.linen,
      0.9,
      0.1,
    )
  dye(rod(x, y, z, [0.12, 0.1, 0.03], [0.17, 0.2, 0.025], 0.03), tone.linen, 0.8)
}
export function salve(x: number, y: number, z: number) {
  const l = Math.hypot(x, y)
  dye(Math.max(l - 0.095, z - 0.1, -z, Math.min(0.055 - l, z - 0.07)), tone.clay, 0.62, 0.1)
  dye(Math.max(l - 0.066, Math.abs(z - 0.09) - 0.024), tone.verdigris, 0.98, 0.1)
  // 外した布蓋
  dye(
    Math.max(Math.hypot(x - 0.15, y - 0.07) - 0.075, Math.abs(z - 0.022) - 0.024),
    tone.linen,
    0.7,
  )
}
export function needle(x: number, y: number, z: number) {
  const l = Math.hypot(x + 0.06, y)
  put(Math.max(l - 0.07, Math.abs(z - 0.07) - 0.07), stuff.wood, x, y, 1)
  dye(Math.max(l - 0.064, Math.abs(z - 0.07) - 0.045), tone.cloth, 0.74, 0.1)
  put(Math.max(l - 0.075, Math.abs(Math.abs(z - 0.07) - 0.06) - 0.02), stuff.wood, x, y, 1)
  dye(rod(x, y, z, [0.02, 0.09, 0.03], [0.21, -0.02, 0.03], 0.026), tone.iron, 1, 0)
  dye(rod(x, y, z, [-0.03, 0.05, 0.03], [0.03, 0.1, 0.025], 0.024), tone.cloth, 0.74)
}

// 材料
export function nails(x: number, y: number, z: number) {
  for (const [u, v, w, h] of [
    [0, -0.03, 0.3, 0.03],
    [0.01, 0.06, 2.6, 0.03],
    [-0.05, 0, 1.4, 0.07],
    [0.12, 0.05, -0.6, 0.03],
  ] as const) {
    const c = Math.cos(w) * 0.1,
      s = Math.sin(w) * 0.1
    dye(rod(x, y, z, [u - c, v - s, h], [u + c, v + s, h], 0.026), tone.iron, 0.66, 0)
    dye(Math.hypot(x - u + c, y - v + s, z - h) - 0.04, tone.iron, 1, 0)
  }
}
export function plankItem(x: number, y: number, z: number) {
  put(box(x, y + 0.04, z - 0.028, 0.45, 0.085, 0.028), stuff.plank, x, y, 0.5)
  const [a, b] = nudge(x, y)
  put(
    Math.max(
      box(a - 0.03, b - 0.03, z - 0.08, 0.42, 0.075, 0.028),
      a > 0.36 && b < 0.02 ? 0.03 : -1,
    ),
    stuff.plank,
    a,
    b,
    1,
  )
}
const nudge = spin(0.12)
export function stoneItem(x: number, y: number, z: number) {
  const n = (cloud(x * 9, y * 9, z * 9) - 0.5) * 0.06
  for (const [u, v, r, s] of [
    [0.07, -0.03, 0.12, 0.6],
    [-0.12, 0.04, 0.09, 0.8],
    [0.03, 0.13, 0.066, 0.7],
  ] as const) {
    const [a, b] = nudge(x - u, y - v)
    dye(Math.max(slab(a, b, z - r * 0.62, r, r * 0.8, r * 0.7, 0.03) + n, -z), tone.stone, s, 0.2)
  }
}
export function scrap(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  dye(
    Math.max(
      Math.abs(z - 0.04 - a * 0.16 - b * 0.1) - 0.024,
      Math.abs(a) - 0.15,
      Math.abs(b) - 0.1,
      a + b - 0.17,
    ),
    tone.rust,
    0.64,
    0.4,
  )
  dye(
    Math.max(
      Math.abs(Math.hypot(x - 0.08, y - 0.08) - 0.08) - 0.028,
      Math.abs(z - 0.1) - 0.026,
      0.02 - x,
    ),
    tone.iron,
    0.94,
    0.2,
  )
  dye(rod(x, y, z, [-0.18, 0.12, 0.03], [0.12, -0.13, 0.13], 0.03), tone.iron, 0.7)
}
export function rope(x: number, y: number, z: number) {
  const l = Math.hypot(x, y * 1.15),
    a = Math.atan2(y, x)
  for (const i of [0, 1])
    put(
      Math.hypot(l - 0.13 + i * 0.012, z - 0.045 - i * 0.066) - 0.045,
      stuff.rope,
      a * 0.13,
      z * 0.4,
    )
  put(rod(x, y, z, [0.12, 0.05, 0.04], [0.26, 0.13, 0.03], 0.034), stuff.rope, x, y)
  put(
    Math.max(Math.abs(l - 0.13) - 0.07, Math.abs(a - 2.4) - 0.22, Math.abs(z - 0.08) - 0.095),
    stuff.rope,
    z,
    l,
  )
}
export function leather(x: number, y: number, z: number) {
  // 巻いた革を紐で留める。端は床へ広がる。
  const l = Math.hypot(x, z - 0.075)
  const roll2 = Math.max(l - 0.082, Math.abs(y) - 0.2)
  dye(roll2, tone.rust, Math.abs(y) > 0.16 && l < 0.05 && l > 0.02 ? 0.2 : 0.46, 0.2)
  dye(
    Math.max(
      Math.abs(z - 0.022) - 0.024,
      Math.abs(y) - 0.2 + 0.05 * Math.sin(x * 30),
      Math.abs(x - 0.1) - 0.13,
    ),
    tone.rust,
    0.7,
    0.2,
  )
  put(Math.max(l - 0.094, Math.abs(y - 0.06) - 0.024), stuff.rope, z, x)
}
export function tallow(x: number, y: number, z: number) {
  const [a, b] = nudge(x, y)
  dye(slab(a, b, z - 0.06, 0.13, 0.09, 0.06, 0.03), tone.linen, b > 0.05 ? 0.78 : 1, 0.06)
  dye(slab(a - 0.17, b - 0.08, z - 0.04, 0.055, 0.045, 0.04, 0.02), tone.linen, 0.9, 0.06)
}
const log = (x: number, y: number, z: number, cy: number, cz: number, r: number, shift: number) => {
  const l = Math.hypot(y - cy, z - cz),
    e = Math.abs(x - shift)
  if (e > 0.21) dye(Math.max(l - r, e - 0.25), tone.hay, l > r - 0.03 ? 0.46 : 0.86, 0)
  else put(Math.max(l - r, e - 0.25), stuff.bark, x, l)
}
export function wood(x: number, y: number, z: number) {
  log(x, y, z, -0.08, 0.075, 0.075, 0)
  log(x, y, z, 0.08, 0.07, 0.07, 0.04)
  log(x, y, z, 0.0, 0.19, 0.065, -0.03)
}
export function charcoal(x: number, y: number, z: number) {
  const n = (cloud(x * 14, y * 14, z * 14) - 0.5) * 0.09
  dye(
    Math.max(egg(x, y, z, 0.18, 0.14, 0.12) + n, -z),
    tone.iron,
    0.08 + (cloud(x * 10, y * 10, z * 10) > 0.6 ? 0.2 : 0),
    0.1,
  )
  dye(rod(x, y, z, [0.13, 0.08, 0.035], [0.24, 0.0, 0.035], 0.036), tone.iron, 0.16)
}
export function flint(x: number, y: number, z: number) {
  dye(
    Math.max(slab(x + 0.08, y, z - 0.045, 0.085, 0.07, 0.05, 0.02) + (x + 0.08 + y) * 0.3, -z),
    tone.slate,
    0.34,
    0.3,
  )
  // 弓なりの火打ち金
  dye(
    Math.max(
      Math.abs(Math.hypot(x - 0.09, y - 0.03) - 0.085) - 0.028,
      Math.abs(z - 0.03) - 0.026,
      -0.03 - x + 0.06,
    ),
    tone.iron,
    1,
    0,
  )
  dye(box(x - 0.06, y - 0.03, z - 0.03, 0.028, 0.1, 0.026), tone.iron, 0.8, 0)
}

// 灯り
export function torchItem(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  put(rod(a, b, z, [-0.34, 0, 0.035], [0.18, 0, 0.06], 0.034), stuff.wood, a, b, 1)
  dye(
    rod(a, b, z, [0.16, 0, 0.07], [0.32, 0, 0.075], 0.065, 0.07),
    a > 0.27 ? tone.iron : tone.linen,
    a > 0.27 ? 0.1 : fract(a / 0.083) < 0.5 ? 0.44 : 0.72,
    0.1,
  )
}
export const lanternItem = (x: number, y: number, z: number) => lamp(x, y, z, false)
export function candleItem(x: number, y: number, z: number) {
  // 紐で束ねた3本。
  const [a, b] = level(x, y)
  for (const [v, h, u] of [
    [-0.06, 0.036, 0],
    [0.04, 0.036, 0.03],
    [-0.01, 0.1, -0.02],
  ] as const) {
    dye(
      rod(a - u, b - v, z, [-0.17, 0, h], [0.15, 0, h], 0.038),
      tone.wax,
      v < 0 ? 0.92 : 0.74,
      0.04,
    )
    dye(rod(a - u, b - v, z, [0.17, 0, h], [0.215, 0, h], 0.022), tone.iron, 0.1, 0)
  }
  dye(Math.max(Math.abs(a + 0.03) - 0.022, Math.abs(b + 0.01) - 0.115, z - 0.15), tone.hay, 0.36, 0)
}

// 武器と防具。刃は1画素の明るい縁を持つ板として寝かせる。
const lay = (x: number, y: number, z: number, a: P, b: P, r: number, s = 1) =>
  put(rod(x, y, z, a, b, r), stuff.wood, x, y, s)
const steel = (d: number, shade = 0.78, vary = 0.16) => dye(d, tone.iron, shade, vary)
export function sword(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  const taper = 0.05 - Math.max(0, a - 0.38) * 0.35
  // 刃こぼれと、鍔寄りの錆
  const nick = a > 0.12 && a < 0.2 && b > 0.02
  dye(
    Math.max(
      Math.abs(b) - taper,
      Math.abs(z - 0.035) - 0.026,
      -0.22 - a,
      a - 0.5,
      nick ? 0.03 : -1,
    ),
    a < -0.1 ? tone.rust : tone.iron,
    a < -0.1 ? 0.6 : b < 0 ? 0.98 : 0.66,
    0.1,
  )
  steel(box(a + 0.22, b, z - 0.04, 0.034, 0.13, 0.034), 0.5)
  dye(rod(a, b, z, [-0.24, 0, 0.04], [-0.38, 0, 0.04], 0.036), tone.timber, 0.6)
  steel(Math.hypot(a + 0.42, b, z - 0.045) - 0.05, 0.9)
}
const axeHead = (a: number, b: number, z: number, u: number, size: number) => {
  // 柄の先 u から +b 側へ広がる刃。
  const v = b / size
  dye(
    Math.max(
      Math.abs(a - u) - size * (0.34 + 0.5 * Math.max(0, v)),
      -0.045 - b,
      b - size - 0.02 + ((a - u) / size) ** 2 * size * 0.3,
      Math.abs(z - 0.045) - 0.03,
    ) * 0.85,
    tone.iron,
    b > size * 0.72 ? 1 : 0.5,
    0.1,
  )
}
export function greataxe(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  lay(a, b, z, [-0.62, 0, 0.04], [0.46, 0, 0.045], 0.036, 0.7)
  axeHead(a, b, z, 0.32, 0.26)
  steel(box(a - 0.32, b + 0.07, z - 0.045, 0.06, 0.05, 0.03), 0.6)
  dye(Math.max(Math.hypot(b, z - 0.04) - 0.046, Math.abs(a + 0.4) - 0.1), tone.cloth, 0.44, 0.2)
}
export function hatchet(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  lay(a, b, z, [-0.26, 0, 0.035], [0.2, 0, 0.045], 0.034)
  axeHead(a, b, z, 0.13, 0.15)
}
export function bow(x: number, y: number, z: number) {
  // 弓なりの木と、まっすぐな弦。
  const [a, b] = level(x, y)
  const c = b - 0.13 + 0.42 * a * a
  put(
    Math.max(
      Math.abs(c) - 0.036 + Math.abs(a) * 0.014,
      Math.abs(a) - 0.56,
      Math.abs(z - 0.036) - 0.034,
    ) * 0.92,
    stuff.wood,
    a,
    b,
    Math.abs(a) < 0.08 ? -1 : 1,
  )
  dye(
    Math.max(Math.abs(b) - 0.022, Math.abs(a) - 0.55, Math.abs(z - 0.03) - 0.022),
    tone.linen,
    0.8,
    0,
  )
}
export function knife(x: number, y: number, z: number) {
  const [a, b] = level(x, y)
  dye(
    Math.max(Math.abs(b) - 0.052 + Math.max(0, a - 0.1) * 0.3, -a, a - 0.27, z - 0.05),
    tone.iron,
    b < 0 ? 1 : 0.66,
    0,
  )
  dye(rod(a, b, z, [-0.03, 0, 0.036], [-0.19, 0, 0.036], 0.042), tone.timber, 0.66)
  dye(box(a, b, z - 0.03, 0.024, 0.066, 0.036), tone.iron, 0.4, 0)
}
export function pickaxe(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  lay(a, b, z, [-0.44, 0, 0.035], [0.32, 0, 0.045], 0.036)
  const c = a - 0.32 + 0.8 * b * b
  steel(
    Math.max(
      Math.abs(c) - 0.058 + Math.abs(b) * 0.12,
      Math.abs(b) - 0.3,
      Math.abs(z - 0.045) - 0.034,
    ) * 0.85,
    Math.abs(b) > 0.22 ? 1 : 0.56,
  )
}
export function hook(x: number, y: number, z: number) {
  // 引き寄せるための鉤。柄は布で巻く。
  const [a, b] = roll(x, y)
  dye(
    rod(a, b, z, [-0.34, 0, 0.035], [-0.1, 0, 0.035], 0.042),
    tone.linen,
    fract(a / 0.083) < 0.5 ? 0.4 : 0.62,
  )
  steel(rod(a, b, z, [-0.1, 0, 0.035], [0.16, 0, 0.035], 0.03), 0.6)
  const l = Math.hypot(a - 0.17, b - 0.1)
  steel(
    Math.max(
      Math.abs(l - 0.1) - 0.03,
      a < 0.15 && b < 0.12 ? 0.04 : -1,
      Math.abs(z - 0.035) - 0.03,
    ),
    0.9,
  )
}
export function mace(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  lay(a, b, z, [-0.32, 0, 0.04], [0.14, 0, 0.055], 0.036)
  const w = Math.atan2(z - 0.09, b)
  steel(
    Math.max(egg(a - 0.23, b, z - 0.09, 0.12, 0.1, 0.09) + (Math.sin(w * 6) > 0 ? 0 : 0.02), -z),
    Math.sin(w * 6) > 0 ? 0.92 : 0.4,
  )
  steel(rod(a, b, z, [0.33, 0, 0.09], [0.4, 0, 0.09], 0.036, 0.022), 0.9)
}
export function spear(x: number, y: number, z: number) {
  const [a, b] = nudge(x, y)
  lay(a, b, z, [-0.82, 0, 0.032], [0.5, 0, 0.036], 0.032)
  const w = a < 0.6 ? (a - 0.5) * 0.7 : (0.8 - a) * 0.36
  dye(
    Math.max(Math.abs(b) - w, 0.5 - a, a - 0.8, Math.abs(z - 0.036) - 0.028) * 0.85,
    tone.iron,
    b < 0 ? 1 : 0.66,
    0,
  )
  dye(Math.max(Math.hypot(b, z - 0.036) - 0.048, Math.abs(a - 0.46) - 0.05), tone.cloth, 0.54)
}
export function crossbow(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  put(slab(a + 0.04, b, z - 0.05, 0.32, 0.042, 0.05, 0.015), stuff.wood, a, b, 1)
  const c = a - 0.24 + 0.7 * b * b
  steel(Math.max(Math.abs(c) - 0.038, Math.abs(b) - 0.32, Math.abs(z - 0.08) - 0.03) * 0.88, 0.7)
  dye(
    Math.max(
      Math.abs(a - 0.1 - Math.abs(b) * 0.2) - 0.024,
      Math.abs(b) - 0.31,
      Math.abs(z - 0.095) - 0.022,
    ),
    tone.linen,
    0.8,
    0,
  )
  steel(Math.max(Math.abs(Math.hypot(a - 0.32, b) - 0.06) - 0.024, Math.abs(z - 0.05) - 0.026), 0.9)
}
export function fork(x: number, y: number, z: number) {
  const [a, b] = nudge(x, y)
  lay(a, b, z, [-0.74, 0, 0.032], [0.36, 0, 0.036], 0.033)
  steel(Math.max(Math.abs(a - 0.38) - 0.03, Math.abs(b) - 0.13, Math.abs(z - 0.04) - 0.028), 0.6)
  for (const s of [-0.115, 0, 0.115])
    steel(rod(a, b, z, [0.38, s, 0.04], [s > 0.1 ? 0.6 : 0.68, s, 0.03], 0.028, 0.022), 0.94)
}
export function shield(x: number, y: number, z: number) {
  // 凧形の盾を裏返さず寝かせる。塗りは剥げ、縁が割れている。
  const w = 0.24 - Math.max(0, x) ** 2 * 0.85 - Math.max(0, -x - 0.2) * 0.8
  const e = Math.max(Math.abs(y) - w, Math.abs(x) - 0.36)
  const bulge = z - 0.045 - 0.05 * (1 - (y / 0.26) ** 2)
  const notch = Math.hypot(x + 0.16, y - 0.25) - 0.07
  const cross = Math.abs(y) < 0.034 || Math.abs(x + 0.1) < 0.034
  const bare = cloud(x * 6, y * 6, 1) > 0.6
  dye(
    Math.max(e, Math.abs(bulge) - 0.034, -notch) * 0.8,
    e > -0.045 ? tone.iron : bare ? tone.timber : cross ? tone.linen : tone.cloth,
    e > -0.045 ? 0.72 : bare ? 0.6 : cross ? 0.72 : 0.5,
    0.1,
  )
}
export function buckler(x: number, y: number, z: number) {
  const l = Math.hypot(x, y),
    rise = z - 0.04 - 0.05 * (1 - (l / 0.19) ** 2)
  if (l > 0.145) steel(Math.max(l - 0.19, Math.abs(rise) - 0.03) * 0.85, 0.9)
  else
    put(
      Math.max(l - 0.19, Math.abs(rise) - 0.03) * 0.85,
      stuff.wood,
      x,
      y,
      fract((y + 0.2) / 0.1) < 0.4 ? -1 : 1,
    )
  steel(egg(x, y, z - 0.08, 0.066, 0.066, 0.06), 0.98)
}
const dart = (
  x: number,
  y: number,
  z: number,
  v: number,
  turn: number,
  long: number,
  h: number,
  seed: number,
) => {
  const c = Math.cos(turn),
    s = Math.sin(turn),
    a = x * c + (y - v) * s,
    b = (y - v) * c - x * s
  put(
    Math.max(Math.abs(b) - 0.022, Math.abs(z - h) - 0.022, Math.abs(a) - long),
    stuff.wood,
    a,
    b,
    1,
  )
  dye(
    Math.max(
      Math.abs(b) - 0.045 + Math.max(0, a - long) * 0.4,
      Math.abs(z - h) - 0.024,
      long - 0.02 - a,
      a - long - 0.09,
    ),
    tone.iron,
    1,
    0,
  )
  dye(
    Math.max(Math.abs(b) - 0.05, Math.abs(z - h) - 0.024, Math.abs(a + long - 0.05) - 0.06),
    tone.linen,
    chance(seed, 1, 1) > 0.4 ? 0.9 : 0.6,
    0,
  )
}
export const arrow = (x: number, y: number, z: number) => dart(x, y, z, 0, 0.4, 0.28, 0.03, 1)
export function arrows(x: number, y: number, z: number) {
  // 革の矢筒からこぼれた束
  dye(
    Math.max(rod(x, y, z, [-0.3, 0, 0.085], [0.08, 0, 0.085], 0.085), x - 0.06),
    tone.timber,
    0.56 + (Math.abs(x + 0.22) < 0.03 || x > 0.0 ? 0.3 : 0),
    0.16,
  )
  for (const [v, t, h] of [
    [-0.05, -0.12, 0.05],
    [0.0, 0.03, 0.11],
    [0.055, 0.12, 0.05],
  ] as const) {
    const q = y - v - (x - 0.06) * t
    put(
      Math.max(Math.abs(q) - 0.022, Math.abs(z - h) - 0.022, Math.abs(x - 0.18) - 0.13),
      stuff.wood,
      x,
      y,
      1,
    )
    dye(
      Math.max(Math.abs(q) - 0.044, Math.abs(z - h) - 0.03, Math.abs(x - 0.33) - 0.06),
      tone.linen,
      0.8 + v * 2,
      0,
    )
  }
}
export function bolts(x: number, y: number, z: number) {
  // 羽根を揃えて紐で縛った束と、抜け落ちた1本
  for (const [v, h] of [
    [-0.1, 0.03],
    [0, 0.03],
    [-0.05, 0.085],
  ] as const)
    dart(x, y, z, v, 0.4, 0.15, h, 1)
  const [a, b] = roll(x, y + 0.05)
  dye(Math.max(Math.abs(a) - 0.022, Math.abs(b) - 0.1, z - 0.11), tone.cloth, 0.6, 0)
  dart(x, y, z, 0.15, 0.1, 0.14, 0.03, 3)
}

// 鍵と書き付け
const key = (x: number, y: number, z: number, band: number, shade: number) => {
  const [a, b] = roll(x, y)
  dye(
    Math.max(Math.abs(Math.hypot(a + 0.11, b) - 0.062) - 0.028, Math.abs(z - 0.03) - 0.026),
    band,
    shade,
    0.06,
  )
  dye(rod(a, b, z, [-0.05, 0, 0.03], [0.17, 0, 0.03], 0.027), band, shade, 0.06)
  for (const u of [0.09, 0.165])
    dye(box(a - u, b - 0.06, z - 0.03, 0.024, 0.045, 0.026), band, shade - 0.14, 0)
}
export const keyIron = (x: number, y: number, z: number) => key(x, y, z, tone.iron, 0.86)
export const keyBrass = (x: number, y: number, z: number) => key(x, y, z, tone.wax, 0.56)
export function keyBone(x: number, y: number, z: number) {
  key(x, y, z, tone.bone, 0.96)
  dye(rod(x, y, z, [-0.12, -0.04, 0.03], [-0.24, 0.08, 0.025], 0.026), tone.cloth, 0.64)
}
export function note(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  const curl = 0.02 + Math.max(0, a - 0.06) ** 2 * 6 + Math.max(0, -b - 0.1) * 0.3
  const ink = fract((b + 0.15) / 0.0834) < 0.5 && a > -0.09 && a < 0.06 && Math.abs(b) < 0.11
  dye(
    Math.max(Math.abs(z - curl) - 0.026, Math.abs(a) - 0.13, Math.abs(b) - 0.165, a + b - 0.24) *
      0.9,
    tone.linen,
    ink ? 0.5 : 0.94,
    0.05,
  )
  dye(
    Math.max(Math.hypot(a + 0.07, b - 0.13) - 0.035, Math.abs(z - 0.045) - 0.03),
    tone.cloth,
    0.8,
    0,
  )
}
export function book(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  const cover = box(a, b, z - 0.055, 0.15, 0.115, 0.055),
    page = Math.max(Math.abs(z - 0.055) - 0.034, -0.11 - a)
  if (page < 0 && (a > 0.1 || Math.abs(b) > 0.075))
    dye(Math.max(cover, a - 0.13, Math.abs(b) - 0.1), tone.linen, 0.8, 0.08)
  else dye(cover, tone.cloth, a < -0.11 ? 0.3 : 0.5, 0.14)
  dye(box(a - 0.01, b, z - 0.115, 0.055, 0.045, 0.024), tone.wax, 0.6, 0.1)
}
export function map(x: number, y: number, z: number) {
  // 折り目の付いた大きな紙。片端は巻いたまま。
  const [a, b] = nudge(x, y)
  const fold = 0.026 + 0.024 * Math.abs((((a + 0.25) / 0.12) % 2) - 1)
  const river = Math.abs(b - 0.05 * Math.sin(a * 12) - 0.02) < 0.022,
    wedge = Math.hypot(a - 0.09, b + 0.07) < 0.034
  dye(
    Math.max(Math.abs(z - fold) - 0.026, Math.abs(a) - 0.25, Math.abs(b) - 0.17) * 0.85,
    wedge ? tone.cloth : river ? tone.slate : tone.linen,
    wedge ? 0.8 : river ? 0.7 : 0.88,
    0.08,
  )
  dye(rod(a, b, z, [-0.25, -0.18, 0.05], [-0.25, 0.18, 0.05], 0.045), tone.linen, 0.7)
}
export function coin(x: number, y: number, z: number) {
  const l = Math.hypot(x, y)
  dye(Math.max(l - 0.075, Math.abs(z - 0.022) - 0.024), tone.wax, l < 0.035 ? 0.34 : 0.6, 0)
}
export function coins(x: number, y: number, z: number) {
  for (const [u, v, n] of [
    [-0.06, -0.04, 4],
    [0.09, -0.02, 2],
    [0.0, 0.1, 1],
    [0.17, 0.09, 1],
  ] as const) {
    const h = n * 0.0417
    dye(
      Math.max(Math.hypot(x - u, y - v) - 0.066, Math.abs(z - h / 2) - h / 2),
      tone.wax,
      Math.floor(z / 0.0417) & 1 && z < h - 0.03 ? 0.3 : 0.6,
      0,
    )
  }
}
export function ring(x: number, y: number, z: number) {
  dye(Math.hypot(Math.hypot(x, (z - 0.085) * 1.05) - 0.07, y) - 0.03, tone.wax, 0.62, 0)
  dye(Math.hypot(x, y, z - 0.18) - 0.042, special.ruby, 0)
}
export function whiteStone(x: number, y: number, z: number) {
  // 神の骨。割れ目の奥だけが赤く光る。
  const [a, b] = roll(x, y)
  const d = Math.max(
    slab(a, b, z - 0.085 - a * 0.1, 0.15, 0.1, 0.085, 0.04) +
      (cloud(x * 8, y * 8, z * 8) - 0.5) * 0.06,
    -z,
  )
  const crack = Math.abs(a - 0.02 + b * 0.6 - z * 0.3)
  dye(d, crack < 0.024 ? special.blaze : tone.bone, 0.94, 0.12)
}

// 投げ物と仕掛け
export function lure(x: number, y: number, z: number) {
  // 骨と鈴を縛った鳴り物。
  dye(rod(x, y, z, [-0.17, -0.05, 0.04], [0.12, 0.06, 0.04], 0.032), tone.bone, 0.9)
  dye(rod(x, y, z, [-0.1, 0.1, 0.035], [0.13, -0.06, 0.05], 0.03), tone.bone, 0.74)
  put(Math.hypot(x, y, z - 0.05) - 0.06, stuff.rope, x, y)
  for (const [u, v] of [
    [0.15, -0.12],
    [0.19, 0.03],
  ] as const) {
    const w = z - 0.05
    dye(
      Math.hypot(x - u, y - v, w) - 0.052,
      Math.abs(w) < 0.02 && y > v ? special.cut : tone.wax,
      0.76,
      0,
    )
  }
}
export function pot(x: number, y: number, z: number) {
  const l = Math.hypot(x, y),
    r = 0.075 + 0.055 * Math.sin(Math.min(1, z / 0.2) * 2.9 + 0.2)
  dye(Math.max(l - r, z - 0.2, -z), tone.clay, Math.abs(z - 0.12) < 0.02 ? 0.4 : 0.7, 0.16)
  dye(Math.max(l - 0.085, Math.abs(z - 0.215) - 0.026), tone.linen, 0.8)
  put(Math.max(Math.abs(l - 0.075) - 0.03, Math.abs(z - 0.185) - 0.022), stuff.rope, x, y)
}
export function snare(x: number, y: number, z: number) {
  put(rod(x, y, z, [-0.17, 0, 0], [-0.13, 0, 0.2], 0.034), stuff.wood, z, x, 1)
  put(rod(x, y, z, [-0.14, 0, 0.16], [-0.02, 0.03, 0.03], 0.024), stuff.rope, x, z)
  put(
    Math.max(Math.abs(Math.hypot(x - 0.1, y - 0.03) - 0.12) - 0.026, Math.abs(z - 0.03) - 0.026),
    stuff.rope,
    Math.atan2(y, x - 0.1) * 0.12,
    0,
  )
}
export function fishingRod(x: number, y: number, z: number) {
  const [a, b] = nudge(x, y)
  put(rod(a, b, z, [-0.66, 0, 0.035], [0.72, 0.04, 0.03], 0.034, 0.022), stuff.wood, a, b, 1)
  dye(Math.max(Math.hypot(b, z - 0.04) - 0.05, Math.abs(a + 0.5) - 0.09), tone.linen, 0.6)
  dye(rod(a, b, z, [0.72, 0.04, 0.025], [0.3, 0.2, 0.02], 0.021), tone.linen, 0.9, 0)
  dye(egg(a - 0.3, b - 0.2, z - 0.03, 0.05, 0.036, 0.034), tone.cloth, 0.84, 0)
}

// 道具
export function spade(x: number, y: number, z: number) {
  const [a, b] = nudge(x, y)
  lay(a, b, z, [-0.46, 0, 0.034], [0.22, 0, 0.04], 0.034)
  lay(a, b, z, [-0.48, -0.08, 0.034], [-0.48, 0.08, 0.034], 0.034)
  dye(
    Math.max(
      Math.abs(b) - 0.12 + Math.max(0, a - 0.36) * 0.5,
      Math.abs(a - 0.34) - 0.15,
      Math.abs(z - 0.035 - Math.abs(b) * 0.1) - 0.028,
    ),
    a > 0.42 ? tone.earth : tone.iron,
    a > 0.42 ? 0.7 : Math.abs(b) < 0.024 ? 0.96 : 0.64,
    0.2,
  )
}
export function saw(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  const wide2 = 0.085 - (a + 0.12) * 0.09
  const teeth = b > wide2 - 0.045 && fract(a / 0.0834) < 0.5
  dye(
    Math.max(
      Math.abs(b) - wide2,
      Math.abs(a - 0.13) - 0.25,
      Math.abs(z - 0.03) - 0.024,
      teeth ? 0.03 : -1,
    ),
    tone.iron,
    0.88,
    0.2,
  )
  put(
    Math.max(slab(a + 0.19, b, z - 0.036, 0.085, 0.1, 0.038, 0.03), 0.034 - Math.hypot(a + 0.2, b)),
    stuff.wood,
    a,
    b,
    1,
  )
}
export function hammer(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  lay(a, b, z, [-0.24, 0, 0.034], [0.14, 0, 0.045], 0.034)
  steel(slab(a - 0.15, b - 0.01, z - 0.05, 0.05, 0.11, 0.05, 0.01), b > 0.06 ? 0.94 : 0.56)
}
export function hammerGreat(x: number, y: number, z: number) {
  const [a, b] = nudge(x, y)
  lay(a, b, z, [-0.7, 0, 0.05], [0.4, 0, 0.1], 0.04, 0.6)
  dye(
    Math.max(Math.hypot(b, z - 0.055) - 0.052, Math.abs(a + 0.5) - 0.14),
    tone.linen,
    fract(a / 0.125) < 0.34 ? 0.36 : 0.6,
  )
  steel(slab(a - 0.44, b, z - 0.12, 0.11, 0.23, 0.115, 0.03), 0.5, 0.3)
  for (const s of [-0.2, 0.2])
    steel(slab(a - 0.44, b - s, z - 0.12, 0.125, 0.035, 0.12, 0.02), 0.94)
}
export function whetstone(x: number, y: number, z: number) {
  const [a, b] = roll(x, y)
  dye(
    slab(a, b, z - 0.04 + 0.02 * Math.exp(-(a * a) / 0.006), 0.16, 0.055, 0.045, 0.012),
    tone.sandstone,
    a > 0.03 ? 0.9 : 0.66,
    0.1,
  )
  dye(
    Math.max(Math.hypot((a - 0.02) * 0.7, b - 0.11) - 0.05, Math.abs(z - 0.012) - 0.02),
    tone.slate,
    0.6,
  )
}

// 着る物。袖と襟の形で、畳んだ布と見分けられるようにする。
const shirt = (x: number, y: number, long: number, sleeve: number) => {
  const body = box(x, y - 0.02, 0, 0.15 + Math.max(0, y) * 0.12, long, 1)
  const u = Math.abs(x) - 0.15,
    v = y + long - 0.1 - u * (x > 0 ? 0.7 : 0.25)
  return Math.min(body, Math.max(Math.abs(v) - 0.062, -u - 0.05, u - sleeve))
}
const garment = (
  x: number,
  y: number,
  z: number,
  long: number,
  sleeve: number,
  h: number,
  band: number,
  shade: number,
  vary: number,
  seed: number,
) => {
  const e = shirt(x, y, long, sleeve),
    fold = 0.024 * Math.sin(x * 17 + y * 7 + seed) + 0.016 * Math.sin(y * 21 + seed * 3)
  const neck = Math.hypot(x, y + long) - 0.055
  dye(Math.max(e, z - h - fold, -z) * 0.85, neck < 0 ? special.cut : band, shade + fold * 5, vary)
}
export function mail(x: number, y: number, z: number) {
  garment(x, y, z, 0.24, 0.13, 0.07, tone.iron, fract(y / 0.0834) < 0.5 ? 0.78 : 0.52, 0.1, 1)
}
export function gambeson(x: number, y: number, z: number) {
  garment(
    x,
    y,
    z,
    0.24,
    0.16,
    0.09,
    tone.linen,
    fract((x + 0.5) / 0.125) < 0.34 ? 0.36 : 0.66,
    0.1,
    2,
  )
  dye(box(x, y - 0.12, z - 0.07, 0.17, 0.026, 0.045), tone.timber, 0.5)
}
export function coat(x: number, y: number, z: number) {
  garment(x, y, z, 0.3, 0.18, 0.08, tone.timber, Math.abs(x) < 0.022 ? 0.2 : 0.6, 0.2, 3)
  dye(
    Math.max(Math.abs(Math.hypot(x, y + 0.27) - 0.08) - 0.03, Math.abs(z - 0.1) - 0.03, -0.3 - y),
    tone.hay,
    0.6,
  )
}
export function cloak(x: number, y: number, z: number) {
  // 肩から広がる一枚布と頭巾。
  const w = 0.13 + (y + 0.3) * 0.36,
    fold = 0.03 * Math.sin((x / Math.max(w, 0.05)) * 9)
  dye(
    Math.max(Math.abs(x) - w, Math.abs(y) - 0.31 + 0.03 * Math.sin(x * 14), z - 0.05 - fold, -z) *
      0.85,
    tone.verdigris,
    0.5 + fold * 7,
    0.14,
  )
  dye(
    Math.max(egg(x, y + 0.3, z - 0.04, 0.12, 0.1, 0.09), -z),
    tone.verdigris,
    Math.hypot(x, y + 0.27) < 0.05 && z > 0.08 ? 0.1 : 0.62,
  )
  dye(Math.hypot(x, y + 0.2, z - 0.09) - 0.034, tone.wax, 0.8, 0)
}
export function hat(x: number, y: number, z: number) {
  const l = Math.hypot(x, y)
  dye(
    Math.max(
      l - 0.19 + 0.02 * Math.sin(Math.atan2(y, x) * 2),
      Math.abs(z - 0.026 - x * 0.08) - 0.026,
    ),
    tone.timber,
    0.5,
    0.2,
  )
  dye(
    Math.max(
      l - 0.105 + Math.max(0, z - 0.06) * 0.3,
      z - 0.16 + Math.max(0, 0.06 - Math.abs(y)) * 0.6,
      -z,
    ),
    z < 0.085 ? tone.cloth : tone.timber,
    z < 0.085 ? 0.6 : 0.66,
    0.16,
  )
}
export function boots(x: number, y: number, z: number) {
  // 片方は倒れている。
  dye(
    Math.min(
      rod(x + 0.09, y + 0.02, z, [0, 0, 0.05], [0, -0.02, 0.24], 0.055, 0.066),
      Math.max(egg(x + 0.09, y - 0.07, z - 0.03, 0.055, 0.12, 0.065), -z),
    ),
    tone.timber,
    z > 0.21 ? 0.86 : z < 0.04 ? 0.24 : 0.62,
    0.2,
  )
  dye(
    Math.min(
      rod(x, y, z, [0.06, 0.03, 0.06], [0.24, -0.04, 0.065], 0.06, 0.068),
      rod(x, y, z, [0.05, 0.02, 0.06], [0.07, 0.13, 0.05], 0.056, 0.05),
    ),
    tone.timber,
    x > 0.23 ? 0.14 : 0.54,
    0.2,
  )
}
export function helm(x: number, y: number, z: number) {
  // 目の隙と鼻筋。側面にへこみ。
  const dent = 0.03 * Math.exp(-((x - 0.1) ** 2 + (z - 0.17) ** 2) / 0.003)
  const d = Math.max(egg(x, y, z - 0.1, 0.13, 0.15, 0.17) + dent, -z)
  const slit = y > 0.06 && Math.abs(z - 0.13) < 0.024 && Math.abs(x) > 0.02
  dye(d, slit ? special.cut : tone.iron, Math.abs(x) < 0.024 ? 1 : z < 0.045 ? 0.5 : 0.76, 0.14)
}
export function gloves(x: number, y: number, z: number) {
  for (const [u, v, t] of [
    [-0.08, 0, 1],
    [0.09, 0.03, -1],
  ] as const) {
    const a = x - u - (y - v) * 0.2 * t,
      b = y - v
    const palm = Math.max(slab(a, b, z - 0.035, 0.058, 0.13, 0.036, 0.024), -z)
    dye(
      Math.min(palm, rod(a, b, z, [t * 0.04, 0.0, 0.035], [t * 0.1, -0.06, 0.03], 0.03)),
      tone.timber,
      b > 0.07 ? 0.9 : Math.abs(a) < 0.02 && b < -0.05 ? 0.3 : 0.66,
      0.1,
    )
  }
}
export function sackItem(x: number, y: number, z: number) {
  // 口を縛った遺品の袋。赤い布切れと剣の柄が覗く。
  const a = Math.atan2(y, x),
    fold = 0.012 * Math.sin(a * 6)
  dye(
    Math.max(
      melt(
        egg(x, y, z - 0.11, 0.18, 0.15, 0.14) + fold,
        rod(x, y, z, [0, 0, 0.2], [0.03, 0, 0.31], 0.04, 0.085),
        0.08,
      ),
      -z,
    ),
    tone.hay,
    0.56 + fold * 12,
    0.2,
  )
  put(
    Math.max(Math.abs(Math.hypot(x - 0.01, y) - 0.05) - 0.03, Math.abs(z - 0.235) - 0.026),
    stuff.rope,
    a * 0.1,
    0,
  )
  dye(rod(x, y, z, [0.05, 0.05, 0.22], [0.12, 0.13, 0.1], 0.036, 0.045), tone.cloth, 0.7)
  put(rod(x, y, z, [-0.02, 0.0, 0.25], [-0.1, 0.0, 0.42], 0.03), stuff.wood, z, x, 1)
  steel(Math.hypot(x + 0.1, y, z - 0.43) - 0.042, 0.95)
}
