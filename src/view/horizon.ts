import { cosB, sinB } from './projection'
import { H, W } from './pixels'
import type { Paint } from './paint'

// 背景の四角形を一度だけ絞る。画面に投影した面と、そこから日陰が届く範囲を
// 合わせて、余白付きの画面から完全にはみ出す面だけを省く。描く順番は保つ。
export function trim(p: Paint, x: number, y: number, margin: number) {
  const { data, cos, sin, k } = p
  // ピクセルへの丸めと、影の1画素（96/1024 m）の最近傍参照を含める。
  const right = (W / 2 + margin + 4) / k
  const bottom = (H / 2 + margin + 4) / k
  const sunX = 0.8 * cos + 0.38 * sin
  const sunY = (0.8 * sin - 0.38 * cos) * sinB - cosB
  const cx = Math.round(x / 3) * 3
  const cy = Math.round(y / 3) * 3
  const end = p.count * 28
  let start = 0,
    to = 0
  for (let i = 0; i < end; i += 28) {
    let outside = 15
    for (let j = i; outside && j < i + 28; j += 7) {
      const a = data[j]!,
        b = data[j + 1]!,
        z = data[j + 2]!
      // 影の外周は CLAMP_TO_EDGE。画面外からも参照される縁の面は残す。
      if (Math.abs(a - cx - 0.8 * z) >= 47.9 || Math.abs(b - cy + 0.38 * z) >= 47.9) {
        outside = 0
        break
      }
      const u = (a - x) * cos - (b - y) * sin
      const v = ((a - x) * sin + (b - y) * cos) * sinB - (z - p.datum) * cosB
      // 影を受ける位置は元の頂点から影用の深度下限 z=-1 までの線分上。
      const s = u - sunX * (z + 1)
      const t = v - sunY * (z + 1)
      outside &=
        (u < -right && s < -right ? 1 : 0) |
        (u > right && s > right ? 2 : 0) |
        (v < -bottom && t < -bottom ? 4 : 0) |
        (v > bottom && t > bottom ? 8 : 0)
    }
    if (!outside) continue
    if (to < start && start < i) data.copyWithin(to, start, i)
    to += i - start
    start = i + 28
  }
  if (to < start && start < end) data.copyWithin(to, start, end)
  p.count = (to + end - start) / 28
}
