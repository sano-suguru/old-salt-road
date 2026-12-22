import { homestead } from './homestead'
import { chapel, wardYard } from './church'
import type { House } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, oak, dark, beam, tau, tone } from './paint'
export { land } from './ground'

export function tree(p: Paint, x: number, y: number, fruit: boolean, cut: boolean) {
  const seed = Math.floor(x * 16 + y * 8),
    h = 2.9 + noise(seed, 98) * 1.7
  // 手前の木の枝が、通過中の荷車や手元の道具と重ならないようにする。
  p.box(x, y, 0, 0.32, 0.3, cut ? 1.24 : h * 0.72, beam, mat.wood)
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8,
      dx = Math.cos(a),
      dy = Math.sin(a)
    if (!cut) p.rod(x, y, h * 0.32, dx * 0.98, dy * 0.98, h * 0.39, 0.13, dark)
    p.rod(x, y, 0.3, 0.5 * dx, 0.5 * dy, -0.29, 0.11, beam)
  }
  if (cut) {
    p.sprite(x, y, h - 2.29, 5.2, 4.21, fruit ? 0x809444 : 0x669352, mat.fringe)
    return
  }
  // 村の果樹にも葉の厚みを持たせ、縦向きの板が落とす縞を消す。
  const leaf = fruit ? 0x6a842d : 0x50753c
  for (let i = 0; i < 3; i++) {
    const r = 2.08 - i * 0.31
    p.quad(
      x - r,
      y - r,
      h - 0.87 + i * 0.61,
      2 * r,
      0,
      0,
      0,
      2 * r,
      0,
      tone(leaf, 0.82 + i * 0.08),
      mat.leaf,
    )
  }
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4,
      r = 1.55 * Math.sqrt(i / 23),
      dx = r * Math.cos(a),
      dy = r * Math.sin(a),
      z = h - r * 0.77 + noise(seed, i) * 0.84
    p.sprite(
      x + dx,
      y + dy,
      z - 0.8,
      1.55 + noise(i, seed),
      1.46 + noise(seed, i),
      tone(leaf, 1.28 - dx * 0.25 + dy * 0.1 - r * 0.15),
      mat.leaf,
    )
    if (fruit && i > 12) p.box(x + dx, y + dy, z - 0.47, 0.16, 0.16, 0.19, 0xd04528)
  }
}

export function roof(
  p: Paint,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  rise: number,
  color: number,
) {
  const w = width + 0.8,
    h = height * 0.5 + 0.4
  for (const s of [-1, 1]) {
    p.quad(
      x - w / 2,
      y,
      z + rise,
      w,
      0,
      0,
      0,
      h * s,
      -rise,
      tone(color, s > 0 ? 1.06 : 0.79),
      mat.tile,
      w / 8,
      Math.hypot(h, rise) / 8,
    )
    p.box(x, y + h * s, z - 0.17, w + 0.08, 0.18, 0.19, beam, mat.wood)
    for (const side of [-1, 1]) p.rod(x + w * 0.5 * side, y, z + rise, 0, s * h, -rise, 0.19, oak)
  }
  p.box(x, y, z + rise - 0.06, w + 0.2, 0.27, 0.19, tone(color, 0.87), mat.wood)
}
export function building(
  p: Paint,
  h: House,
  cut: boolean,
  wet = false,
  modern = false,
  backyards = false,
) {
  if (h.name === '教会') {
    chapel(p, h, cut)
    return
  }
  if (h.name === '施療棟') wardYard(p, h, wet)
  const { x, y, w, h: height } = h
  p.box(
    x,
    y,
    -0.06,
    w + 0.19,
    height + 0.19,
    0.135,
    h.floor ? 0x737f74 : 0xb48e60,
    h.floor ? mat.stone : mat.wood,
  )
  if (!h.floor) homestead(p, h, cut, modern, backyards)
}
