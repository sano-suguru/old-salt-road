import { stoneDeck } from './surfaces'
import type { crossings } from '../world/terrain'
import { type Paint, beam, oak, rock, tone, dark, iron } from './paint'
import { mat, noise } from './palette'
import { water } from '../world/terrain'

// 接岸判定と同じ標識を中心にする。板の先は舟底より内陸で止める。
export function quay(p: Paint, x: number, y: number) {
  p.box(x - 2.95, y - 1.4, 0, 0.16, 0.16, 1.55, beam, mat.wood)
  p.box(x - 2.95, y - 1.4, 1.1, 1.23, 0.12, 0.4, oak, mat.wood)
  for (const j of [-1, 1]) {
    p.box(x - 2.95, y - 1.4 + j * 0.071, 1.24, 0.51, 0.039, 0.065, iron)
    p.box(x - 2.95, y - 1.4 + j * 0.071, 1.3, 0.075, 0.03, 0.16, iron)
  }
  p.box(x, y - 0.55, -0.09, 6.4, 2.1, 0.1, dark)
  for (let i = -10; i <= 10; i++) {
    const k = noise(i, x)
    p.box(
      x + i * 0.3,
      y - 0.53,
      0,
      0.284,
      1.99 + k * 0.08,
      0.065,
      tone(oak, 0.73 + k * 0.23),
      mat.wood,
    )
    for (const end of [-1, 1]) p.ground(x + i * 0.3, y - 0.5 + end * 0.86, 0.072, 0.05, 0.05, iron)
  }
  for (const s of [-1, 1]) {
    const u = x + 2.95 * s
    for (const v of [y + 0.31, y - 1.4]) {
      p.box(u, v, 0, 0.28, 0.28, 0.53, beam, mat.wood)
      p.box(u, v, 0.52, 0.28, 0.28, 0.06, oak)
      p.box(u, v, 0.36, 0.32, 0.32, 0.12, 0xd1ab62, mat.wood)
    }
    for (let i = 0; i < 6; i++) {
      const t = i / 6
      p.rod(
        u,
        y - 1.4 + t * 1.71,
        0.43 - 0.67 * t * (1 - t),
        0,
        1.71 / 6,
        (0.67 * (2 * t - 1 + 1 / 6)) / 6,
        0.051,
        0xd3ae69,
      )
    }
  }
}

// 光を受ける側の石と湿った土を水面に少し重ね、升目の段差を隠す。
export function shore(p: Paint, x: number, y: number, template: number | undefined, low: boolean) {
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    if (water(x + dx, y + dy, template)) continue
    const u = x + dx * 0.5,
      v = y + dy * 0.5
    if (v === 1614 && (Math.abs(u - 1554) < 3.2 || Math.abs(u - 2540) < 3.2)) continue
    const r = noise(7 * u, 5 * v),
      a = Math.atan2(dy, dx)
    if (u >= 1550 && u < 1569 && v >= 1614 && v <= 1622) {
      p.box(u, v, -0.06, 0.44, 1, 0.18, 0x857a68, mat.stone, a)
      p.box(u, v, 0.12, 0.48, 0.972, 0.07, tone(rock, 0.85 + 0.16 * r), 0, a)
      if (Math.floor(u + v) % 4 === 0)
        p.box(u - dx * 0.22, v - dy * 0.22, 0, 0.24, 0.24, 0.45, beam, mat.wood)
      continue
    }
    const track = Math.abs(y - 1510) < 3.2 || Math.abs(y - 490) < 2.5 || Math.abs(y - 1540) < 2.5
    p.ground(u + dx * 0.14, v + dy * 0.14, -0.01, 0.48 + r * 0.54, 1.4, 0x73573b, mat.leaf, a)
    if (track) continue
    const clump = noise(Math.floor(u / 3), Math.floor(v / 3))
    if (clump < 0.35 || r < 0.24) {
      p.box(
        u,
        v,
        -0.04,
        0.15 + r * 0.24,
        0.31 + clump * 0.37,
        0.11 + 0.1 * r,
        tone(rock, 0.6 + 0.36 * clump),
        0,
        a + r,
      )
      continue
    }
    p.sprite(u, v, 0, 1.28, 0.41, 0x546536, mat.grass, 0.125)
    for (let i = 0; i < (low ? 2 : 6); i++) {
      const k = noise(x * 2 + i, y * 2),
        t = noise(x * 2, y * 2 + i)
      const bx = u + k * 0.69 - 0.33,
        by = v + t * 0.69 - 0.33,
        h = 0.31 + k * 0.72
      p.rod(bx, by, -0.01, t * 0.26, 0.07, h, 0.068, t > 0.55 ? 0x796f59 : 0x5d5944)
      if (k > 0.63) p.rod(bx + t * 0.26, by + 0.07, h - 0.04, 0.025, 0, 0.22, 0.098, 0x784529)
    }
  }
}

// 欄干は川の蛇行によらず道と平行に通す。土の道に少し掛けて橋詰をつくる。
export function span(p: Paint, b: (typeof crossings)[number]) {
  const { x, y, w, h } = b
  p.ground(x, y, stoneDeck, w, h, 0xb6ab95, mat.stone)
  for (const s of [-1, 1]) {
    const v = y + s * (h / 2 - 0.13)
    p.box(x, v, 0, w, 0.28, 0.39, rock, mat.stone)
    for (let j = 0; j < w; j++) p.box(x + (j + 0.5) - w / 2, v, 0.39, 0.98, 0.33, 0.12, 0xb0a28a)
    for (const t of [-1, 1]) {
      const u = x + t * (w / 2 - 0.25)
      p.box(u, v, 0, 0.48, 0.48, 0.72, rock, mat.stone)
      p.box(u, v, 0.72, 0.57, 0.57, 0.12, 0xb4ae9c)
    }
    p.ground(x, y + s * 0.72, 0.013, w, 0.12, 0x837564)
  }
}
