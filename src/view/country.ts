import { layoutVersion, marshVersion } from '../world/version'
import { homestead } from './homestead'
import { chapel, wardYard } from './church'
import type { House } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, dark, beam, tau, tone } from './paint'
export { land } from './ground'

export function tree(p: Paint, x: number, y: number, cut: boolean) {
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
    p.sprite(x, y, h - 2.29, 5.2, 4.21, 0x669352, mat.fringe)
    return
  }
  // 村の楡にも葉の厚みを持たせ、縦向きの板が落とす縞を消す。
  const leaf = 0x50753c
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
  }
}

export function building(p: Paint, h: House, cut: boolean, wet = false, version = 0, trim = false) {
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
    h.floor ? 0x737f74 : 0xad875c,
    h.floor ? mat.stone : mat.boards,
  )
  if (!h.floor)
    homestead(p, h, cut, version >= 4, version >= layoutVersion, trim, version >= marshVersion)
}
