import { cargo } from './goods'
import { type Paint, oak, iron, cream, wood, beam, dark } from './paint'
import { imprint } from './sections'

// 製材所に引き寄せた一本。荷にした後と同じ長さ・木口。古い桟と木屑は取り去らない。
export function timber(p: Paint, x: number, y: number, ready: boolean) {
  p.ground(x, y, 0.02, 1.35, 0.67, 0x705237, 0, -0.07)
  for (const s of [-1, 1]) {
    const u = x + s * 0.35
    p.box(u, y, 0.025, 0.19, 1.02, 0.104, wood)
    p.box(u, y, 0.13, 0.13, 0.65, 0.012, oak)
    for (const d of [-1, 1]) {
      p.box(u, y + d * 0.31, 0.13, 0.18, 0.13, 0.14, beam)
      p.box(u, y + d * 0.31, 0.27, 0.18, 0.13, 0.03, oak)
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = i * 2.28
    p.ground(
      x + 0.71 * Math.cos(a),
      y + 0.36 * Math.sin(a),
      0.032,
      0.15,
      0.06,
      i % 3 ? oak : cream,
      0,
      a,
    )
  }
  if (ready) imprint(p, cargo('log', 1)!, x, y, 0.143, 0.21)
}

// 坑口の使い古した敷板に留め金の片割れ。錆の残る山形の帯鉄を二片だけ拾える。
export function offcuts(p: Paint, x: number, y: number, ready: boolean) {
  p.ground(x, y, 0.018, 1.13, 0.89, 0x5c3c2d, 0, 0.15)
  for (let i = -1; i <= 1; i++) {
    p.box(x + i * 0.07, y + i * 0.263, 0.025, 1.02, 0.23, 0.079, i ? beam : wood)
    p.box(x - 0.32 + i * 0.07, y + i * 0.263, 0.104, 0.13, 0.23, 0.036, 0xaf5532)
    p.box(x - 0.32 + i * 0.07, y + i * 0.263, 0.14, 0.07, 0.07, 0.045, iron)
  }
  if (!ready) return
  for (const s of [-1, 1]) {
    const a = 0.14 * s,
      u = x + 0.06 - s * 0.05,
      v = y + 0.194 * s,
      // 折り返しの向きが逆の二片。端に鋲を抜いた穴が一つずつ残る。
      dx = s * 0.35 * Math.cos(a),
      dy = s * 0.35 * Math.sin(a)
    p.box(u, v, 0.111, 0.89, 0.216, 0.12, iron, 0, a)
    p.box(u, v, 0.231, 0.89, 0.216, 0.06, 0x89aab3, 0, a)
    p.box(u - dx * 0.4, v - dy * 0.4, 0.291, 0.265, 0.095, 0.012, 0xecf3ea, 0, a)
    p.box(u + dx, v + dy, 0.29, 0.19, 0.216, 0.154, 0x517989, 0, a)
    p.box(u + dx, v + dy, 0.444, 0.19, 0.216, 0.021, 0xc5dbdf, 0, a)
    p.box(u - dx, v - dy, 0.291, 0.09, 0.09, 0.02, dark, 0, a)
  }
}
