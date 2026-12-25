import { cell } from '../bake.ts'
import { chance, cloud, fract } from '../grain.ts'
import {
  box,
  course,
  cup,
  dye,
  egg,
  masonry,
  put,
  rod,
  slab,
  spin,
  stuff,
  tube,
} from '../shapes.ts'
import { special, tone } from '../tones.ts'

const TAU = Math.PI * 2

// 縦板を n 枚並べた戸。蝶番の下端が原点で、板ごとに上下の端がずれる。
const leaf = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  t: number,
  n: number,
  seed: number,
  skin: number = stuff.plank,
) => {
  const p = w / n,
    i = Math.floor(x / p),
    c = chance(i, seed, 1)
  put(
    box(x - w / 2, y, z - h / 2 + c * 0.02, w / 2, t, h / 2 - 0.02),
    skin,
    z,
    x,
    x - i * p < cell ? -1 : 0.15 + c * 0.7,
  )
}
// 両面に回る鉄帯。
const strap = (x: number, y: number, z: number, at: number, long: number, t: number, s = 0.4) =>
  put(box(x - long / 2, y, z - at, long / 2, t, 0.045), stuff.iron, x, z, s)
const ring = (x: number, y: number, z: number, r: number, t = 0.03) =>
  Math.hypot(Math.hypot(x, z) - r, y) - t

export function door(x: number, y: number, z: number) {
  // 裾と取っ手の周りは塗りが剥げている。
  const worn =
    cloud(x * 2.4, 3, z * 1.5) +
    (z < 0.4 ? 0.2 - z * 0.3 : 0) +
    (x > 0.7 && z > 0.7 && z < 1.3 ? 0.1 : 0)
  leaf(x, y, z, 1, 2, 0.045, 5, 2, worn > 0.6 ? stuff.plank : stuff.door)
  const b = Math.abs(z - 1) - 0.72
  put(box(x - 0.5, y + 0.06, b, 0.47, 0.03, 0.07), stuff.timber, x, z, 1)
  put(
    Math.max(
      Math.abs((z - 1) * 0.55 - (x - 0.5) * 0.84) - 0.055,
      Math.abs(y + 0.06) - 0.03,
      Math.abs(z - 1) - 0.68,
      Math.abs(x - 0.5) - 0.45,
    ),
    stuff.timber,
    z,
    x,
    1,
  )
  strap(x, y - 0.02, z, 0.34, 0.66, 0.05)
  strap(x, y - 0.02, z, 1.68, 0.74, 0.05)
  put(ring(x - 0.86, y - 0.075, z - 0.98, 0.065), stuff.iron, 0, 0, 1)
}
export function doorOld(x: number, y: number, z: number) {
  const q = x + (z - 1) * 0.02,
    i = Math.floor(q / 0.2),
    jag = (chance(Math.floor(q / cell), 3, 3) - 0.5) * 0.2
  // 真ん中の板が割れて落ち、端の板は裾が腐っている。
  if (!(
    (i === 2 && z > 0.55 + jag && z < 1.3 + jag) ||
    (i === 3 && z < 0.34 + jag) ||
    (i === 1 && z > 1.82 + jag)
  ))
    leaf(q, y, z, 1, 2, 0.045, 5, 7)
  for (const at of [0.42, 1.62])
    put(box(x - 0.5, y + 0.06, z - at, 0.46, 0.03, 0.075), stuff.timber, x, z, 1)
  // 後から打った当て板
  put(rod(x, y - 0.06, z, [0.1, 0, 1.08], [0.92, 0, 1.34], 0.05), stuff.wood, x, z, 1)
  strap(x, y - 0.02, z, 1.62, 0.4, 0.05, 0)
  put(ring(x - 0.87, y - 0.07, z - 0.92, 0.055), stuff.iron, 0, 0, 0.6)
}
export function doorIron(x: number, y: number, z: number) {
  leaf(x, y, z, 1, 2, 0.055, 4, 5, stuff.timber)
  put(
    Math.max(
      box(x - 0.5, y, z - 1, 0.5, 0.07, 1),
      0.44 - Math.max(Math.abs(x - 0.5), Math.abs(z - 1) - 0.5),
    ),
    stuff.iron,
    x,
    z,
    0.2,
  )
  for (const at of [0.42, 0.98, 1.4]) {
    strap(x, y, z, at, 1, 0.075, 0.5)
    // 鋲は2升ごとの塊にして、点の列に見せない。
    const u = (fract(x / 0.25) - 0.5) * 0.25
    put(box(u, y, z - at, 0.035, 0.1, 0.035), stuff.iron, 0, 0, 1)
  }
  dye(box(x - 0.5, y, z - 1.7, 0.17, 0.08, 0.07), special.cut, 0)
  for (const u of [0.42, 0.58])
    put(box(x - u, y, z - 1.7, 0.025, 0.09, 0.09), stuff.iron, 0, 0, 0.9)
  put(slab(x - 0.84, y, z - 0.98, 0.09, 0.11, 0.13, 0.02), stuff.iron, 0, 0, 1)
  put(ring(x - 0.84, y - 0.12, z - 0.9, 0.06), stuff.iron, 0, 0, 1)
}
export function doorCell(x: number, y: number, z: number) {
  const p = 1 / 6,
    i = Math.round(x / p),
    bent = i === 3 ? 0.05 * Math.sin(z * 3.1) : 0
  put(
    Math.max(
      Math.hypot(x - i * p - (i === 0 ? 0.03 : i === 6 ? -0.03 : 0) - bent, y) - 0.033,
      Math.abs(z - 1) - 1,
      -x,
      x - 1,
    ),
    stuff.iron,
    0,
    0,
    0.7,
  )
  for (const at of [0.07, 0.72, 1.34, 1.94])
    put(box(x - 0.5, y, z - at, 0.5, 0.045, 0.04), stuff.iron, 0, 0, 0.1)
  put(slab(x - 0.84, y, z - 1.03, 0.12, 0.08, 0.14, 0.02), stuff.iron, 0, 0, 1)
  dye(box(x - 0.84, y, z - 1, 0.024, 0.1, 0.05), special.cut, 0)
}
export function gate(x: number, y: number, z: number) {
  const rot = z < 0.16 + 0.2 * cloud(x * 3, 1, 1) && x > 0.5
  if (!rot) leaf(x, y, z, 1.2, 2.6, 0.05, 6, 11)
  for (const at of [0.35, 1.3, 2.3])
    put(box(x - 0.6, y + 0.075, z - at, 0.58, 0.04, 0.09), stuff.timber, x, z, 1)
  for (const at of [0.35, 1.3])
    put(
      rod(x, y + 0.075, z, [0.12, 0, at + 0.05], [1.08, 0, at + 0.92], 0.07),
      stuff.timber,
      x,
      z,
      1,
    )
  strap(x, y - 0.02, z, 0.42, 0.95, 0.06)
  strap(x, y - 0.02, z, 2.24, 0.95, 0.06)
  for (const u of [0.95, 1.12])
    put(box(x - u, y - 0.09, z - 1.3, 0.03, 0.04, 0.1), stuff.iron, 0, 0, 0.8)
}
export function shutter(x: number, y: number, z: number) {
  const frame = Math.max(
    box(x - 0.25, y, z - 0.5, 0.25, 0.04, 0.5),
    0.07 - Math.min(0.25 - Math.abs(x - 0.25), 0.5 - Math.abs(z - 0.5)) > 0 ? -1 : 1,
  )
  put(frame, stuff.timber, z, x, 1)
  const i = Math.floor((z - 0.07) / 0.125)
  // 羽板は1枚外れ、1枚は垂れている。
  if (i !== 4) {
    const drop = i === 3 ? (x - 0.25) * 0.24 : 0
    put(
      box(x - 0.25, y + (fract((z - 0.07) / 0.125) - 0.5) * 0.05, z - 0.5 + drop, 0.2, 0.042, 0.44),
      stuff.door,
      x,
      z,
      fract((z - 0.07 + drop) / 0.125) < 0.34 ? -1 : 0.4 + chance(i, 2, 2) * 0.6,
    )
  }
  strap(x, y, z, 0.16, 0.24, 0.05)
  strap(x, y, z, 0.84, 0.24, 0.05)
}
export function plank(x: number, y: number, z: number) {
  const q = z - 0.1 - x * 0.03,
    split = x > 0.36 && Math.abs(q + 0.01) < 0.022
  put(split ? 0.04 : box(x + (q > 0 ? 0.03 : 0), y, q, 0.58, 0.042, 0.09), stuff.plank, x, q, 0.75)
  for (const u of [-0.5, 0.48]) put(box(x - u, y - 0.03, q, 0.03, 0.03, 0.03), stuff.iron, 0, 0, 1)
}
export function windowPane(x: number, y: number, z: number) {
  const p = box(x, y, z - 0.5, 0.45, 0.042, 0.45)
  // 菱形の鉛桟は斜めの2方向で割る。
  const a = (fract((x + z) / 0.29) - 0.5) * 0.29,
    b = (fract((x - z) / 0.29 + 0.5) - 0.5) * 0.29
  const lead = Math.min(Math.abs(a), Math.abs(b)) < 0.024
  if (lead) dye(p, tone.iron, 0.24, 0)
  else dye(p, cloud(x * 3, 1, z * 3) > 0.56 ? special.glare : special.pane, 0)
  sash(x, y, z)
}
// 灯りの点いた窓の内側を、人の影が横切る途中。at は窓の中の左右の位置（-1〜1）。
export const windowShade = (at: number) => (x: number, y: number, z: number) => {
  const u = x - at * 0.5,
    body = Math.min(
      Math.hypot(u * 1.1, z - 0.66) - 0.13,
      Math.abs(u) - 0.05 - 0.2 * Math.min(1, Math.max(0, (0.55 - z) / 0.16)),
    ),
    p = box(x, y, z - 0.5, 0.45, 0.042, 0.45)
  if (body < 0 && z < 0.8) dye(p, special.cut, 0)
  else windowPane(x, y, z)
  sash(x, y, z)
}
const sash = (x: number, y: number, z: number) => {
  put(
    Math.max(box(x, y, z - 0.5, 0.5, 0.04, 0.5), 0.43 - Math.max(Math.abs(x), Math.abs(z - 0.5))),
    stuff.timber,
    x + z,
    y,
    1,
  )
}
export function windowBroken(x: number, y: number, z: number) {
  const a = (fract((x + z) / 0.29) - 0.5) * 0.29,
    b = (fract((x - z) / 0.29 + 0.5) - 0.5) * 0.29
  const cx = Math.floor((x + z) / 0.29),
    cy = Math.floor((x - z) / 0.29 + 0.5)
  // 穴は中央やや右の一つにまとめる。
  const hole = Math.hypot(x - 0.1, (z - 0.55) * 0.9) - 0.3 + (chance(cx, cy, 6) - 0.5) * 0.18
  const lead = Math.min(Math.abs(a), Math.abs(b)) < 0.024
  const p = Math.max(box(x, y, z - 0.5, 0.45, 0.042, 0.45), hole < (lead ? -0.12 : 0) ? 0.05 : -1)
  if (lead) dye(p, tone.iron, 0.24, 0)
  else dye(p, special.glass, 0)
  sash(x, y, z)
}
export function curtain(x: number, y: number, z: number) {
  put(rod(x, y, z, [-0.68, 0, 2.06], [0.68, 0, 2.02], 0.034), stuff.iron, 0, 0, 0.7)
  // 右端の輪が外れて垂れ、裾は破れている。
  const sag = x > 0.18 ? (x - 0.18) ** 2 * 2.6 : 0,
    fold = 0.05 * Math.sin(x * 21 + Math.sin(z * 2) * 0.8),
    hem = 0.12 + 0.2 * cloud(x * 5, 2, 2) + (x < -0.3 ? 0.25 : 0)
  const d = Math.max(
    Math.abs(y - fold) - 0.042,
    Math.abs(x + 0.02 * z) - 0.56,
    z - 2 + sag,
    hem - z,
  )
  dye(d * 0.7, tone.cloth, 0.3 + fold * 3.4 + (z < 0.5 ? -0.12 : 0), 0.14)
}
export const ladder = (tall: number) => (x: number, y: number, z: number) => {
  // 段の間隔は 2.75/10 m。上下に継いでも揃う。
  const s = tall / Math.round(tall / 0.275),
    i = Math.floor(z / s),
    q = z - (i + 0.5) * s,
    drop = (chance(i, 4, 4) - 0.5) * 0.09
  put(box(Math.abs(x) - 0.23, y, z - tall / 2, 0.034, 0.04, tall / 2), stuff.timber, z, x, 1)
  put(
    Math.max(Math.hypot(y - 0.01, q - x * drop) - 0.034, Math.abs(x) - 0.27),
    stuff.wood,
    x,
    y,
    0.4 + chance(i, 1, 4) * 0.6,
  )
}
export function chainPost(x: number, y: number, z: number) {
  const a = Math.atan2(y, x),
    l = Math.hypot(x - z * 0.05, y)
  put(Math.max(l - 0.085, z - 0.9 + x * 0.5, -z - 0.1), stuff.bark, z, a * 0.3, 1)
  // 縄と鎖で擦れて細くなった所
  put(Math.max(l - 0.1, Math.abs(z - 0.58) - 0.05), stuff.iron, 0, 0, 0.3)
  // 地面に落ちて蛇行する鎖。環は1つおきに向きを変える。
  put(rod(x, y, z, [0.1, 0.02, 0.56], [0.26, 0.12, 0.05], 0.03), stuff.iron, 0, 0, 1)
  if (x > 0.2 && x < 0.95) {
    const bend = 0.12 + 0.12 * Math.sin((x - 0.26) * 8)
    const f = fract(x / 0.11)
    put(
      Math.max((Math.abs(y - bend) - (f < 0.6 ? 0.045 : 0.024)) * 0.6, z - 0.045, -z),
      stuff.iron,
      0,
      0,
      f < 0.6 ? 1 : 0,
    )
  }
  put(ring(x - 0.98, z - 0.03, y - 0.05, 0.11, 0.034), stuff.iron, 0, 0, 0.9)
}
export function cage(x: number, y: number, z: number) {
  const qx = Math.abs(x),
    qy = Math.abs(y),
    p = 0.2
  const u = (fract(x / p + 0.5) - 0.5) * p,
    v = (fract(y / p + 0.5) - 0.5) * p
  const open = y > 0.4 && x > -0.3 && x < 0.3 && z > 0.12 && z < 1.05
  if (!open) {
    put(
      Math.max(Math.hypot(u, qy - 0.48) - 0.03, Math.abs(z - 0.62) - 0.58, qx - 0.6),
      stuff.iron,
      0,
      0,
      0.6,
    )
    put(
      Math.max(Math.hypot(v, qx - 0.6) - 0.03, Math.abs(z - 0.62) - 0.58, qy - 0.48),
      stuff.iron,
      0,
      0,
      0.6,
    )
  }
  for (const at of [0.06, 0.62, 1.2])
    if (!(open && at === 0.62))
      put(
        Math.max(box(x, y, z - at, 0.64, 0.52, 0.04), Math.min(0.56 - qx, 0.44 - qy)),
        stuff.iron,
        0,
        0,
        0.2,
      )
  put(
    Math.max(
      box(x, y, z - 1.2, 0.6, 0.48, 0.042),
      Math.min(Math.abs(u), 0.02) - 0.03 > 0 ? 1 : Math.abs(u) - 0.03,
    ),
    stuff.iron,
    0,
    0,
    0.5,
  )
  // 開いた戸
  const [a, b] = swing(x - 0.32, y - 0.5)
  put(
    Math.max(
      box(a - 0.29, b, z - 0.6, 0.29, 0.042, 0.46),
      Math.abs((fract(a / 0.19) - 0.5) * 0.19) - 0.03 > 0 && Math.abs(z - 0.6) < 0.4 ? 0.04 : -1,
    ),
    stuff.iron,
    0,
    0,
    0.8,
  )
  put(
    egg(x + 0.1, y + 0.1, z - 0.08, 0.42, 0.3, 0.07) + (cloud(x * 5, y * 5, 1) - 0.5) * 0.1,
    stuff.thatch,
    x + y,
    y,
    0.4,
  )
}
const swing = spin(1.15)
export function stocks(x: number, y: number, z: number) {
  for (const s of [-0.62, 0.62])
    put(box(x - s, y, z - 0.62, 0.065, 0.07, 0.68), stuff.timber, z, x, 1)
  for (const s of [-0.62, 0.62])
    put(box(x - s, y, z - 0.05, 0.08, 0.36, 0.05), stuff.timber, y, x, 1)
  const holes = Math.min(
    Math.hypot(x, z - 0.96) - 0.11,
    Math.hypot(Math.abs(x) - 0.33, z - 0.96) - 0.06,
  )
  for (const s of [-1, 1]) {
    const lift = s > 0 ? 0.02 + (x + 0.6) * 0.05 : 0
    put(
      Math.max(box(x, y, z - 0.96 - s * 0.12 - lift, 0.6, 0.045, 0.115), -holes),
      stuff.plank,
      x,
      z,
      0.6 + s * 0.3,
    )
  }
  dye(Math.max(box(x - 0.05, y - 0.03, z - 0.83, 0.1, 0.03, 0.09), -holes), tone.gore, 0.4)
  put(slab(x - 0.55, y - 0.07, z - 0.97, 0.05, 0.03, 0.06, 0.01), stuff.iron, 0, 0, 1)
}
export function lanternHook(x: number, y: number, z: number) {
  // 壁に打つ腕。灯りは手前へ吊る。
  put(box(x, y + 0.02, z - 2, 0.045, 0.03, 0.17), stuff.iron, 0, 0, 0.2)
  put(rod(x, y, z, [0, 0, 2.08], [0, 0.36, 2.12], 0.03), stuff.iron, 0, 0, 0.6)
  put(rod(x, y, z, [0, 0, 1.88], [0, 0.24, 2.1], 0.03), stuff.iron, 0, 0, 0.3)
  lamp(x, y - 0.36, z - 1.72)
}
// 手提げの灯り。底が原点で、高さは0.36 m。
export function lamp(x: number, y: number, z: number, lit = true) {
  const l = Math.hypot(x, y)
  dye(tube(x, y, z - 0.025, 0.125, 0.025), tone.iron, 0.44)
  dye(Math.max(l - 0.145 + Math.max(0, z - 0.25) * 1.1, 0.235 - z, z - 0.34), tone.iron, 0.6, 0.2)
  dye(
    Math.max(
      Math.hypot(Math.abs(x) - 0.085, Math.abs(y) - 0.085) - 0.024,
      Math.abs(z - 0.14) - 0.11,
    ),
    tone.iron,
    0.4,
  )
  // 消えている間は、煤けた角の板だけが薄く透ける。
  const horn = tube(x, y, z - 0.14, 0.088, 0.09)
  if (lit) put(horn, stuff.fire)
  else dye(horn, tone.wax, z < 0.1 ? 0.62 : 0.44, 0.1)
  put(ring(x, y, z - 0.375, 0.05, 0.027), stuff.iron, 0, 0, 0.9)
}
// 使いかけの蝋燭。垂れた蝋を片側に付ける。
export const taper = (x: number, y: number, z: number, r: number, h: number) => {
  const l = Math.hypot(x, y)
  put(Math.max(l - r - (x > 0 ? 0.014 : 0), z - h, -z), stuff.wax)
  put(Math.max(l - r * 1.75, z - 0.035, -z), stuff.wax)
}
export function sconce(x: number, y: number, z: number) {
  dye(slab(x, y, z - 1.62, 0.09, 0.03, 0.17, 0.02), tone.wax, 0.26, 0.2)
  put(rod(x, y, z, [0, 0, 1.52], [0, 0.17, 1.52], 0.03), stuff.iron, 0, 0, 0.8)
  put(cup(Math.hypot(x, y - 0.17), z - 1.52, 0.085, 0.07), stuff.iron, 0, 0, 0.5)
  taper(x, y - 0.17, z - 1.56, 0.036, 0.14)
}
export function candle(x: number, y: number, z: number) {
  put(Math.max(Math.hypot(x, y) - 0.09, z - 0.04, -z), stuff.iron, 0, 0, 0.6)
  put(ring(x + 0.1, z - 0.04, y, 0.04, 0.025), stuff.iron, 0, 0, 0.9)
  taper(x, y, z - 0.03, 0.036, 0.15)
}
export const candleSpots = Array.from({ length: 9 }, (_, i) => {
  const a = i * 2.4,
    r = 0.075 * Math.sqrt(i + 0.3) * 1.25
  return {
    x: Math.cos(a) * r,
    y: Math.sin(a) * r * 0.8,
    h: Math.max(0.05, 0.3 - i * 0.03 + chance(i, 2, 8) * 0.06),
  }
})
export function candles(x: number, y: number, z: number) {
  put(egg(x + 0.02, y, z, 0.27, 0.2, 0.06) + (cloud(x * 6, y * 6, 1) - 0.5) * 0.08, stuff.wax)
  for (const c of candleSpots) taper(x - c.x, y - c.y, z, 0.036 + c.h * 0.03, c.h)
}
export const branches = [
  [-0.26, 0, 1.42],
  [0.26, 0.02, 1.46],
  [0, 0.22, 1.42],
  [0, 0, 1.58],
] as const
export function candelabra(x: number, y: number, z: number) {
  const q = x - z * 0.02,
    l = Math.hypot(q, y)
  put(
    Math.max(
      l - 0.035 - (Math.abs(z - 0.8) < 0.04 || Math.abs(z - 0.35) < 0.03 ? 0.03 : 0),
      z - 1.5,
      -z,
    ),
    stuff.iron,
    0,
    0,
    0.7,
  )
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.5
    put(
      rod(q, y, z, [0, 0, 0.2], [Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.02], 0.034),
      stuff.iron,
      0,
      0,
      0.4,
    )
  }
  for (const [a, b, c] of branches) {
    if (a || b) {
      put(rod(q, y, z, [0, 0, 1.2], [a, b, c - 0.14], 0.03), stuff.iron, 0, 0, 0.7)
      put(rod(q, y, z, [a, b, c - 0.14], [a, b, c - 0.03], 0.03), stuff.iron, 0, 0, 0.7)
    }
    put(tube(q - a, y - b, z - c + 0.02, 0.07, 0.022), stuff.iron, 0, 0, 1)
    taper(q - a, y - b, z - c, 0.036, 0.12)
  }
}
export const chandelierSpots = Array.from({ length: 6 }, (_, i) => {
  const a = (i * TAU) / 6 + 0.3
  return { x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5 }
})
export function chandelier(x: number, y: number, z: number) {
  // 天井から下げる輪。片側の鎖が伸びて傾く。
  const q = z - x * 0.12,
    l = Math.hypot(x, y)
  put(
    Math.max(Math.abs(l - 0.5) - 0.045, Math.abs(q - 0.05) - 0.045),
    stuff.timber,
    Math.atan2(y, x),
    l,
    1,
  )
  put(Math.max(Math.abs(l - 0.5) - 0.055, Math.abs(q - 0.05) - 0.022), stuff.iron, 0, 0, 0.4)
  for (let i = 0; i < 3; i++) {
    const a = i * 2.09 + 0.1
    put(
      rod(x, y, q, [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.1], [0, 0, 0.72], 0.03),
      stuff.iron,
      0,
      0,
      0.6,
    )
  }
  put(
    rod(x, y, z, [0, 0, 0.7], [0, 0, 1.2], 0.034),
    stuff.iron,
    0,
    0,
    fract(z / 0.12) < 0.5 ? 0 : 1,
  )
  chandelierSpots.forEach((c, i) => {
    put(tube(x - c.x, y - c.y, q - 0.11, 0.065, 0.022), stuff.iron, 0, 0, 0.9)
    if (i !== 4) taper(x - c.x, y - c.y, q - 0.12, 0.036, 0.09 + chance(i, 6, 6) * 0.08)
  })
}
export function hearth(x: number, y: number, z: number) {
  // 奥が高く、手前が低い石囲い。
  const out = box(x, y, z - 0.35, 0.72, 0.5, 0.35),
    rim = y < -0.26 ? 0.86 : Math.abs(x) > 0.48 ? 0.42 - (x > 0 ? 0.08 : 0) : 0.17
  const wall = Math.max(
    box(x, y, z - 0.43, 0.72, 0.5, 0.43),
    -box(x, y - 0.14, z - 0.6, 0.48, 0.42, 0.5),
    z - rim + cloud(x * 3, y * 3, 2) * 0.08,
  )
  if (out < 0.4)
    put(
      wall + masonry(Math.abs(x) > 0.46 && y > -0.26 ? y : x, z, 0.21, 0.36, 8),
      stuff.stone,
      x,
      z,
      course.id,
    )
  // 石囲いの内側は煤で黒い。
  dye(Math.max(box(x, y + 0.27, z - 0.45, 0.46, 0.035, 0.34)), tone.slate, 0.1, 0.1)
  dye(
    egg(x, y - 0.12, z - 0.1, 0.46, 0.34, 0.09) + (cloud(x * 6, y * 6, 1) - 0.5) * 0.06,
    tone.pallor,
    0.46,
    0.3,
  )
  for (const [a, b, c, e, f, g] of [
    [-0.3, 0.02, 0.17, 0.26, 0.16, 0.2],
    [-0.24, 0.24, 0.16, 0.3, 0.02, 0.24],
    [-0.06, -0.12, 0.17, 0.1, 0.32, 0.32],
  ] as const) {
    const d = rod(x, y, z, [a, b, c], [e, f, g], 0.055)
    dye(
      d + (cloud(x * 9, y * 9, z * 9) - 0.5) * 0.03,
      x > 0.16 ? tone.timber : tone.iron,
      x > 0.16 ? 0.55 : 0.12,
      0.3,
    )
  }
  // 自在の腕と鎖
  put(rod(x, y, z, [-0.6, -0.1, 0.35], [-0.6, -0.1, 1.2], 0.034), stuff.iron, 0, 0, 0.5)
  put(rod(x, y, z, [-0.6, -0.1, 1.17], [0.08, 0.08, 1.2], 0.034), stuff.iron, 0, 0, 0.8)
  put(rod(x, y, z, [-0.6, -0.1, 0.92], [-0.34, -0.03, 1.17], 0.03), stuff.iron, 0, 0, 0.5)
  put(
    rod(x, y, z, [0.04, 0.07, 1.18], [0.04, 0.07, 0.94], 0.03),
    stuff.iron,
    0,
    0,
    fract(z / 0.1) < 0.5 ? 0 : 1,
  )
  put(ring(x - 0.08, y - 0.07, z - 0.9, 0.045, 0.026), stuff.iron, 0, 0, 1)
}
export function stove(x: number, y: number, z: number) {
  // 泥で塗った炉。角が落ち、口の上だけ煤けている。
  const body =
    slab(x, y, z - 0.5, 0.5, 0.4, 0.5, 0.09) + (cloud(x * 2.6, y * 2.6, z * 2.6) - 0.5) * 0.09
  const soot = Math.abs(x + 0.06) < 0.24 && y > 0.3 && z > 0.5 && z < 0.95 - Math.abs(x + 0.06)
  const d = Math.max(body, -box(x + 0.06, y - 0.4, z - 0.36, 0.18, 0.3, 0.16))
  if (z < 0.18) put(d, stuff.stone, x, z, fract(x / 0.3) < 0.12 ? -1 : 0.4)
  else if (soot) dye(d, tone.clay, 0.12)
  else dye(d, tone.clay, 0.4, 0.34)
  dye(box(x + 0.06, y - 0.16, z - 0.24, 0.16, 0.2, 0.03), tone.pallor, 0.3, 0.4)
  // 開いた鉄の扉
  const [a, b] = ajar(x - 0.12, y - 0.42)
  put(box(a - 0.16, b, z - 0.37, 0.16, 0.042, 0.17), stuff.iron, 0, 0, 0.7)
  put(
    Math.max(Math.abs(Math.hypot(x + 0.16, y - 0.04) - 0.15) - 0.035, Math.abs(z - 1.01) - 0.035),
    stuff.iron,
    0,
    0,
    0.9,
  )
  dye(tube(x + 0.16, y - 0.04, z - 0.99, 0.13, 0.03), tone.iron, 0.1)
  // 煙突は途中で折れて傾く。
  put(
    rod(x, y, z, [0.24, -0.2, 0.9], [0.3, -0.22, 1.75], 0.1),
    stuff.iron,
    0,
    0,
    fract(z / 0.4) < 0.12 ? 1 : 0.2,
  )
}
const ajar = spin(0.9)
export function wellhead(x: number, y: number, z: number) {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x)
  if (l < 1.1 && z < 1.1) {
    const top = 0.78 + (cloud(a * 1.2, 2, 2) - 0.5) * 0.14 - (a > 1.9 && a < 2.7 ? 0.2 : 0)
    put(
      Math.max(l - 0.72, 0.52 - l, z - top, -z - 0.1) + masonry(a * 0.7, z, 0.26, 0.37, 4),
      stuff.stone,
      a,
      z,
      course.id,
    )
    dye(Math.max(l - 0.54, Math.abs(z - 0.16) - 0.042), special.water, 0)
  }
  for (const s of [-1, 1])
    put(box(x - s * 0.62 - (z - 1) * 0.03, y, z - 1.1, 0.055, 0.06, 1.1), stuff.timber, z, y, 1)
  // 巻き軸と縄
  put(rod(x, y, z, [-0.66, 0, 1.24], [0.86, 0, 1.28], 0.045), stuff.wood, x, y, 1)
  put(Math.max(Math.hypot(y, z - 1.26) - 0.1, Math.abs(x + 0.06) - 0.18), stuff.rope, x, 0)
  put(rod(x, y, z, [0.84, 0, 1.28], [0.86, 0.2, 1.12], 0.034), stuff.iron, 0, 0, 0.7)
  put(rod(x, y, z, [0.84, 0.2, 1.12], [1, 0.2, 1.12], 0.034), stuff.wood, x, y, 1)
  put(rod(x, y, z, [0.02, 0.1, 1.24], [0.06, 0.1, 0.72], 0.026), stuff.rope, 0, z)
  pail(x - 0.06, y - 0.1, z - 0.46)
  // 板葺きの小屋根。手前の端が抜けている。
  const q = z - 2.22 + 0.05 * Math.cos(x * 2.4),
    fall = q + Math.abs(y) * 0.72,
    i = Math.floor((x + 0.04) / 0.2),
    gone = (i === 2 && y > 0.22) || (i === -1 && y < -0.42)
  put(
    Math.max(
      Math.abs(fall) * 0.8 - 0.042,
      Math.abs(x) - 0.86,
      Math.abs(y) - 0.56 - chance(i, 2, 3) * 0.08,
      gone ? 0.05 : -1,
    ),
    stuff.plank,
    y,
    x,
    fract((x + 0.04) / 0.2) < 0.22 ? -1 : 0.2 + chance(i, 1, 3) * 0.7,
  )
  put(rod(x, y, z, [-0.9, 0, 2.2], [0.9, 0, 2.22], 0.05), stuff.timber, x, y, 1)
}
// 釣瓶と手桶。底が原点で、高さは0.28 m。
export function pail(x: number, y: number, z: number, fill = true) {
  const l = Math.hypot(x, y),
    a = Math.atan2(y, x),
    r = 0.135 + z * 0.16
  if (l > 0.5 || z > 0.7) {
    put(Math.max(l - 0.22, z - 0.55), stuff.plank)
    return
  }
  put(
    Math.max(l - r, z - 0.28, -z, Math.min(r - 0.042 - l, z - 0.05)),
    stuff.wood,
    z,
    a,
    chance(Math.floor(a * 1.9), 3, 1),
  )
  for (const q of [0.1])
    put(Math.max(Math.abs(l - r) - 0.024, Math.abs(z - q) - 0.024), stuff.iron, 0, 0, 0.4)
  if (fill) dye(Math.max(l - r + 0.03, Math.abs(z - 0.19) - 0.042), special.water, 0)
}
export function bucket(x: number, y: number, z: number) {
  pail(x, y, z)
  // 倒れた取っ手
  put(
    Math.max(
      Math.abs(Math.hypot(x, (y - 0.02) * 0.9) - 0.2) - 0.026,
      Math.abs(z - 0.28 - y * 0.42) - 0.026,
      -y,
    ),
    stuff.iron,
    0,
    0,
    0.9,
  )
}
export function trough(x: number, y: number, z: number) {
  // 丸太をくり抜いた水槽。端が割れ、水は半分しかない。
  const q = z - 0.34 - x * 0.02
  const log = Math.max(
    Math.hypot(y, q * 0.95) - 0.31,
    Math.abs(x) - 0.84 + 0.05 * cloud(y * 6, q * 6, 1),
    q - 0.17,
  )
  const hollow = Math.max(Math.hypot(y, q - 0.1) - 0.22, Math.abs(x) - 0.7)
  const split = x > 0.5 && y > 0 && q > 0.02 ? 0.05 : -1
  const cut = Math.abs(x) > 0.79
  if (cut)
    dye(Math.max(log, -hollow, split), tone.hay, 0.4 + 0.2 * Math.cos(Math.hypot(y, q) * 60), 0.1)
  else put(Math.max(log, -hollow, split), stuff.bark, x, Math.atan2(q, y) * 0.3)
  dye(
    Math.max(Math.abs(q - 0.02) - 0.042, Math.abs(y) - 0.23, Math.abs(x) - 0.71),
    special.water,
    0,
  )
  for (const s of [-0.5, 0.52]) put(box(x - s, y, z - 0.06, 0.07, 0.3, 0.07), stuff.timber, y, x, 1)
}
export function winch(x: number, y: number, z: number) {
  for (const s of [-0.5, 0.5]) {
    put(rod(x, y, z, [s, -0.36, 0], [s, 0, 0.86], 0.06), stuff.timber, z, y, 1)
    put(rod(x, y, z, [s, 0.36, 0], [s, 0, 0.86], 0.06), stuff.timber, z, y, 1)
    put(box(x - s, y, z - 0.05, 0.06, 0.45, 0.05), stuff.timber, y, x, 1)
  }
  const q = z - 0.8,
    l = Math.hypot(y, q)
  put(Math.max(l - 0.09, Math.abs(x) - 0.66), stuff.wood, x, y, 0.6)
  put(Math.max(l - 0.16 - (x < 0.1 ? 0.035 : 0), Math.abs(x) - 0.36), stuff.rope, x * 1.1, 0)
  // 歯止めの付いた鉄の歯車と、十字の握り
  const a = Math.atan2(q, y)
  put(
    Math.max(l - 0.2 - (fract((a * 10) / TAU) < 0.5 ? 0.045 : 0), Math.abs(x + 0.42) - 0.034),
    stuff.iron,
    0,
    0,
    0.8,
  )
  for (const t of [0.5, 2.07])
    put(
      rod(
        x,
        y,
        q,
        [0.64, Math.cos(t) * -0.42, Math.sin(t) * -0.42],
        [0.64, Math.cos(t) * 0.42, Math.sin(t) * 0.42],
        0.036,
      ),
      stuff.wood,
      z,
      y,
      1,
    )
  put(rod(x, y, z, [0.02, 0.17, 0.74], [0.06, 0.62, 0.03], 0.034), stuff.rope, 0, z)
}
export const lever = (tilt: number) => (x: number, y: number, z: number) => {
  put(
    slab(x, y, z - 0.09, 0.26, 0.17, 0.12, 0.03) + (cloud(x * 6, y * 6, z * 6) - 0.5) * 0.05,
    stuff.stone,
    x,
    z,
    0.5,
  )
  put(Math.max(box(x, y, z - 0.25, 0.16, 0.09, 0.12), 0.034 - Math.abs(y)), stuff.iron, 0, 0, 0.4)
  const u = Math.sin(tilt),
    w = Math.cos(tilt)
  put(rod(x, y, z, [0, 0, 0.26], [u * 0.8, 0, 0.26 + w * 0.8], 0.034), stuff.iron, 0, 0, 0.8)
  put(
    rod(x, y, z, [u * 0.66, 0, 0.26 + w * 0.66], [u * 0.88, 0, 0.26 + w * 0.88], 0.05),
    stuff.wood,
    z,
    x,
    1,
  )
}
export function pulley(x: number, y: number, z: number) {
  // 梁から下げる滑車。原点は荷の付く鉤の下端。
  put(box(Math.abs(x) - 0.075, y, z - 1.16, 0.028, 0.1, 0.2), stuff.timber, z, y, 1)
  put(Math.max(Math.hypot(y, z - 1.14) - 0.14, Math.abs(x) - 0.04), stuff.wood, y, z, 0.8)
  put(rod(x, y, z, [-0.12, 0, 1.14], [0.12, 0, 1.14], 0.034), stuff.iron, 0, 0, 1)
  put(ring(x, y, z - 1.42, 0.06, 0.03), stuff.iron, 0, 0, 0.7)
  put(rod(x, y, z, [0, 0.14, 1.12], [0, 0.15, 0.3], 0.03), stuff.rope, 0, z)
  put(rod(x, y, z, [0, -0.14, 1.12], [0.04, -0.2, 0.55], 0.03), stuff.rope, 0, z)
  put(
    Math.max(ring(y - 0.15 - 0, x, z - 0.16, 0.09, 0.034), y < 0.1 && z > 0.14 ? 0.05 : -1),
    stuff.iron,
    0,
    0,
    0.9,
  )
  put(rod(x, y, z, [0, 0.15, 0.24], [0, 0.15, 0.34], 0.05), stuff.iron, 0, 0, 0.5)
}
const bell = (x: number, y: number, z: number, r: number, h: number) => {
  const l = Math.hypot(x, y),
    t = z / h,
    out = r * (0.56 + 0.44 * (1 - Math.min(1, Math.max(0, t))) ** 2.4)
  dye(
    Math.max(l - out, -z, z - h, Math.min(out - 0.045 - l, z - h + 0.06)),
    t < 0.16 ? tone.wax : tone.verdigris,
    t < 0.16 ? 0.36 : 0.52,
    0.3,
  )
  put(rod(x, y, z, [0, 0, h * 0.7], [0.03, 0, -0.03], 0.03), stuff.iron, 0, 0, 0.6)
}
export function bellSmall(x: number, y: number, z: number) {
  put(box(x, y + 0.02, z - 2.1, 0.05, 0.03, 0.16), stuff.timber, z, x, 1)
  put(rod(x, y, z, [0, 0, 2.18], [0, 0.34, 2.2], 0.034), stuff.iron, 0, 0, 0.6)
  bell(x, y - 0.3, z - 1.86, 0.14, 0.24)
  put(rod(x, y, z, [0.03, 0.3, 1.86], [0.05, 0.33, 1.3], 0.026), stuff.rope, 0, z)
  put(egg(x - 0.05, y - 0.33, z - 1.28, 0.045, 0.045, 0.05), stuff.rope, 0, z)
}
export function bellHammer(x: number, y: number, z: number) {
  // 鐘を打つ人の背丈ほどの槌。台に吊って前後に振る。
  for (const s of [-0.5, 0.5]) {
    put(rod(x, y, z, [s, -0.34, 0], [s, 0, 1.75], 0.065), stuff.timber, z, y, 1)
    put(rod(x, y, z, [s, 0.34, 0], [s, 0, 1.75], 0.065), stuff.timber, z, y, 1)
  }
  put(rod(x, y, z, [-0.62, 0, 1.72], [0.62, 0, 1.7], 0.07), stuff.timber, x, y, 1)
  put(rod(x, y, z, [0, 0, 1.7], [0, 0.18, 0.5], 0.05), stuff.wood, z, x, 1)
  const d = slab(x, (y - 0.2) * 0.98 + (z - 0.44) * 0.15, z - 0.44, 0.19, 0.34, 0.18, 0.05)
  put(d, stuff.iron, 0, 0, 0.35)
  for (const s of [-0.14, 0.5])
    put(slab(x, y - s, z - 0.44, 0.21, 0.035, 0.2, 0.03), stuff.iron, 0, 0, 1)
}
