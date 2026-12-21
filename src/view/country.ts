import { chapel, wardYard } from './church'
import type { House } from '../game/model'
import { mat, noise } from './palette'
import { type Paint, oak, dark, beam, tau, rock, tone, iron } from './paint'
export { land } from './ground'

export function tree(p: Paint, x: number, y: number, fruit: boolean, cut: boolean) {
  const seed = Math.floor(x * 16 + y * 8),
    h = 2.9 + noise(seed, 98) * 1.7
  p.box(x, y, 0, 0.32, 0.3, h * 0.72, beam, mat.wood)
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8,
      dx = Math.cos(a),
      dy = Math.sin(a)
    p.rod(x, y, h * 0.32, dx * 0.98, dy * 0.98, h * 0.39, 0.13, dark)
    p.rod(x, y, 0.3, 0.5 * dx, 0.5 * dy, -0.29, 0.11, beam)
  }
  if (cut) return
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4,
      r = 1.55 * Math.sqrt(i / 23),
      dx = r * Math.cos(a),
      dy = r * Math.sin(a),
      z = h - r * 0.77 + noise(seed, i) * 0.84
    const leaf = fruit ? 0x6a842d : 0x50753c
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
export function building(p: Paint, h: House, cut: boolean, wet = false) {
  if (h.name === '教会') {
    chapel(p, h, cut)
    return
  }
  if (h.name === '施療棟') wardYard(p, h, wet)
  const { x, y, w, h: height } = h,
    barn = h.name === '納屋'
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
  if (h.floor || cut) return
  const rise = Math.min(height * 0.38, 3.9)
  // 妻壁。釘打ちした切妻の上端は勾配の内側に収める。
  for (const sign of [-1, 1]) {
    const u = x + w * 0.5 * sign
    for (let i = 0; i < 10; i++) {
      p.box(
        u,
        y,
        2.53 + (rise * i) / 10,
        0.18,
        ((9.25 - i) * height) / 10,
        rise / 10 + 0.02,
        barn ? oak : 0xe9cf9f,
        mat.wood,
      )
    }
    p.box(u, y, 2.53, 0.25, 0.24, rise, beam)
    p.box(u, y, 2.46, 0.35, height + 0.39, 0.18, beam)
    for (const s of [-1, 1]) {
      p.rod(u + sign * 0.1, y, 2.7, 0, s * height * 0.28, rise * 0.4, 0.17, beam)
      p.box(u - sign * 0.07, y + (s * height) / 2, 0, 0.36, 0.38, 2.56, beam)
    }
  }
  const color =
    h.name === '施療棟'
      ? 0x845338
      : barn
        ? 0xc29652
        : noise(x | 0, y | 0) > 0.38
          ? 0xb35c39
          : 0x8d5441
  roof(p, x, y, 2.58, w, height, rise, color)
  if (h.name === '塔' || h.name === '門楼') {
    p.box(x, y, 2.5, 3.1, 3.1, 5.7, rock, mat.stone)
    p.box(x, y, 8.2, 3.36, 3.36, 0.3, beam)
    for (const s of [-1, 1]) {
      p.box(x + s * 1.56, y, 6.05, 0.05, 0.66, 1.53, iron)
      p.box(x, y + s * 1.56, 6.05, 0.66, 0.05, 1.53, iron)
    }
    for (let i = 0; i < 15; i++)
      p.box(x, y, 8.47 + i * 0.34, 3.8 - i * 0.25, 3.8 - i * 0.25, 0.35, 0x526369, mat.tile)
    p.box(x, y, 13.5, 0.1, 0.1, 1.45, iron)
    p.box(x, y, 14.5, 0.8, 0.13, 0.12, iron)
  } else if (!barn) {
    const u = x - w * 0.24,
      v = y + 0.8
    p.box(u, v, 2.63, 0.67, 0.65, rise + 0.63, rock, mat.stone)
    p.box(u, v, 3.26 + rise, 0.81, 0.77, 0.16, 0x6b5640)
    p.ground(u, v, 3.43 + rise, 0.46, 0.47, iron)
  }
}
