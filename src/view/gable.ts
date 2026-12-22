import type { House, Pos } from '../game/model'
import { roofline } from '../game/roofline'
import { sinB, cosB } from './projection'
import { type Paint, beam, oak, tone } from './paint'
import { mat } from './palette'

// 町の二階家の棟は街路から6m以上離れても足を隠す。
// 視線を棟の長手と勾配の方向に分け、軒の平面図に入る区間だけを調べる。
export function hidesGable(p: Paint, who: Pos, h: House, margin = 0.3) {
  const x = who.x - h.x,
    y = who.y - h.y
  if (who.floor !== h.floor || Math.abs(x) > 17 || Math.abs(y) > 17) return false
  const { north, w, run, peak, rise } = roofline(h)
  const u = north ? y : x,
    v = north ? x : y
  const du = (north ? p.cos : p.sin) || 1e-12,
    dv = (north ? p.sin : p.cos) || 1e-12
  const a = -u / du,
    b = -v / dv,
    length = (w / 2 + margin) / Math.abs(du),
    depth = (run + margin) / Math.abs(dv)
  const first = Math.max(0, a - length, b - depth),
    last = Math.min(a + length, b + depth)
  if (first > last) return false
  // 屋根までの高さの差が最大になるのは、線分の端か棟を横切る点。
  const below = (t: number) =>
    (t * sinB) / cosB <= peak + 0.12 - (Math.max(0, Math.abs(v + dv * t) - margin) * rise) / run
  return below(first) || below(last) || (b > first && b < last && below(b))
}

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
