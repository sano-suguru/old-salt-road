import type { House } from '../game/model'
import { type Paint, beam, oak, tone } from './paint'
import { mat } from './palette'

// 奥の家の一階は見せず、軒と天井の断面だけを残す。
export function ceiling(p: Paint, h: House, color: number) {
  const { x, y, w, h: d } = h
  p.box(x, y, 2.44, w + 0.36, d + 0.36, 0.22, beam, mat.wood)
  p.ground(x, y, 2.67, w, d, 0x926d4b, mat.boards)
  for (const s of [-1, 1]) {
    p.box(x + s * (w / 2 - 0.16), y, 2.64, 0.61, d + 0.44, 0.18, color, mat.tile)
    p.box(x, y + s * (d / 2 - 0.16), 2.64, w - 0.9, 0.61, 0.18, tone(color, 0.88), mat.tile)
  }
  // 大梁の両端を火打梁で受ける。梁の間からは板張りの天井が見える。
  for (const s of [-1, 1]) {
    const end = x + s * w * 0.277
    p.box(end, y, 2.67, 0.22, d - 0.9, 0.16, beam, mat.wood)
    for (const a of [-1, 1]) {
      const edge = y + a * (d / 2 - 0.51)
      p.rod(end, edge - a * 1.06, 2.77, -s * 1.26, a * 1.06, 0, 0.13, beam)
      p.box(end, edge, 2.82, 0.28, 0.29, 0.08, oak)
    }
  }
}
