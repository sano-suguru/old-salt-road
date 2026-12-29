import { chance, fract, grain } from '../grain.ts'
import { box, egg, put, rod, stuff, tube } from '../shapes.ts'
import { tone } from '../tones.ts'

// 酒場の表に出した物。屋号を読まなくても、樽と杯で酒場だと分かるようにする。

// 杯の形。(u, v) は板の面で +v が上。中なら負。
const mug = (u: number, v: number, s: number) => {
  const p = u / s,
    q = v / s
  return (
    Math.min(
      Math.max(Math.abs(p + 0.18) - 0.4 + q * 0.05, Math.abs(q) - 0.6),
      Math.max(Math.abs(Math.hypot((p - 0.24) * 1.05, q * 0.95) - 0.36) - 0.09, 0.2 - p),
    ) * s
  )
}
// 横に寝かせた樽。+y が通りへ向いた鏡板。
function lying(x: number, y: number, z: number, r: number, long: number, seed: number) {
  const a = Math.atan2(z, x),
    l = Math.hypot(x, z),
    t = y / long,
    belly = r * (1 - 0.2 * t * t),
    stave = fract(a * 2.8)
  if (Math.abs(t) > 1.3 || l > r + 0.4) return
  const shell = Math.max(l - belly, Math.abs(y) - long),
    face = Math.max(l - belly * 0.87, Math.abs(y) - long - 0.02)
  put(
    Math.max(shell, -Math.max(l - belly * 0.86, long - 0.1 - Math.abs(y))) +
      (stave < 0.06 ? 0.025 : 0),
    stuff.plank,
    y,
    a * 0.4,
    chance(Math.floor(a * 2.8), seed, 1),
  )
  put(Math.max(face, Math.abs(y) - long + 0.07), stuff.timber, x, z, seed)
  for (const q of [-0.92, -0.5, 0.5, 0.92])
    put(
      Math.max(Math.abs(l - r * (1 - 0.2 * q * q)) - 0.04, Math.abs(t - q) - 0.055 / long),
      stuff.iron,
      a,
      y,
    )
}
// 表に据えた大樽二つと、上に載せた小樽。鏡板に杯の焼き印がある。
export function tuns(x: number, y: number, z: number) {
  const r = 0.92
  for (const [i, cx] of [-1, 1].entries()) {
    const px = x - cx,
      pz = z - 1.16
    lying(px, y, pz, r, 0.95, i + 3)
    const mark = mug(px, pz, 0.68)
    put(Math.max(mark, Math.abs(y - 0.9) - 0.045), stuff.dye, tone.hay, 0.75, 0.1)
    put(
      Math.max(Math.abs(mark) - 0.035, Math.abs(y - 0.9) - 0.06),
      stuff.dye,
      tone.earth,
      0.05,
      0.1,
    )
    // 栓と、下で受ける桶。
    put(rod(px, y, z, [0, 0.85, 0.5], [0, 1.24, 0.46], 0.055, 0.04), stuff.timber, x, z, 4)
    put(rod(px, y, z, [0, 1.1, 0.42], [0, 1.1, 0.68], 0.028), stuff.iron)
    for (const s of [-0.62, 0.62]) {
      const wedge = Math.max(box(px - s, y, z - 0.2, 0.3, 0.9, 0.24), -(Math.hypot(px, pz) - r))
      put(wedge, stuff.timber, y, z, 2)
    }
  }
  lying(x - 0.02, y + 0.12, z - 2.52, 0.6, 0.68, 9)
  const l = Math.hypot(x + 1, y - 1.2)
  put(
    Math.max(l - 0.24 - z * 0.12, z - 0.34, 0.02 - z, -Math.max(l - 0.2 - z * 0.12, 0.08 - z)),
    stuff.plank,
    z,
    Math.atan2(y - 1.2, x + 1),
    3,
  )
  // こぼれて染みた酒。
  const spill = Math.hypot((x + 0.5) / 1.5, (y - 1.35) / 0.5) - 0.8 + 0.4 * grain(x * 3, y * 3, 2)
  put(Math.max(spill * 0.4, Math.abs(z) - 0.02), stuff.tint, tone.gore, 0.1, 1)
}
// 通りへ突き出した看板。板の両面に杯を彫り、上の灯りで照らす。
export function tavernSign(x: number, y: number, z: number) {
  put(box(x, y, z - 2.1, 0.11, 0.11, 2.1) + 0.02 * grain(z * 3, x * 9, 1), stuff.timber, z, x, 1)
  put(rod(x, y, z, [-0.35, 0, 4], [1.95, 0, 4], 0.09), stuff.timber, x, y, 2)
  put(rod(x, y, z, [0, 0, 3.1], [0.85, 0, 3.95], 0.06), stuff.timber, z, y, 3)
  const u = x - 1.12,
    w = z - 3
  for (const e of [-0.5, 0.5]) put(rod(u, y, w, [e, 0, 0.6], [e, 0, 0.98], 0.03), stuff.iron)
  const board = Math.max(box(u, y, w, 0.78, 0.06, 0.66), Math.abs(u) + Math.abs(w) * 0.55 - 0.98)
  put(board, stuff.dye, tone.earth, 0.14 + 0.1 * grain(u * 2, w * 14, 3), 0.1)
  put(Math.max(Math.abs(board + 0.05) - 0.035, Math.abs(y) - 0.085), stuff.timber, u, w, 5)
  const cup = mug(u, w, 0.72)
  put(Math.max(cup, Math.abs(y) - 0.09), stuff.dye, tone.hay, 0.85, 0.1)
  put(Math.max(Math.abs(cup) - 0.02, Math.abs(y) - 0.095), stuff.dye, tone.earth, 0.05, 0.1)
  // 看板の先に下げた灯り。
  const lx = x - 2.05 + 0.12,
    lz = z - 3.62
  put(rod(lx, y, lz, [0, 0, 0.12], [0, 0, 0.4], 0.02), stuff.iron)
  put(egg(lx, y, lz, 0.1, 0.1, 0.13), stuff.fire)
  put(
    Math.max(
      Math.abs(tube(lx, y, lz, 0.15, 0.18)) - 0.022,
      Math.abs(fract(Math.atan2(y, lx) * 0.64) - 0.5) > 0.2 ? 1 : -1,
    ),
    stuff.iron,
  )
}
