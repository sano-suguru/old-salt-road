import { partOf, type Chamber } from '../world/site.ts'
import type { Cut, Plane } from './backdrop.ts'

// 今いる部屋の手前の壁と天井を切る面を求める。
export function cutaway(r: Chamber, angle: number): { key: string; cut: Cut } {
  const inset = 0.35
  const { item } = r.house,
    c = Math.cos(item.turn),
    s = Math.sin(item.turn),
    to = [Math.sin(angle), Math.cos(angle)] as const
  const part = partOf(item.part)
  const plane = (ax: number, ay: number, near: number, far: number): [Plane, Plane] => {
    const f = ax * to[0] + ay * to[1] > 0 ? 1 : -1,
      nx = -ax * f,
      ny = -ay * f
    // 古い家は上の階ほど傾くので、壁の厚みより深く切り、手前の壁を残さない。
    // near は部屋の中央から手前の壁まで、far は建物の奥の端まで。
    return [
      [nx, ny, nx * r.cx + ny * r.cy - near],
      [nx, ny, nx * item.x + ny * item.y + far],
    ]
  }
  const fa = c * to[0] + s * to[1] > 0,
    fb = -s * to[0] + c * to[1] > 0
  const [nearA, farA] = plane(c, s, r.w / 2 - inset, (fa ? -part.lo[0] : part.hi[0]) * item.size),
    [nearB, farB] = plane(-s, c, r.d / 2 - inset, (fb ? -part.lo[1] : part.hi[1]) * item.size)
  return {
    key: `${item.id}/${r.name}/${r.z.toFixed(1)}`,
    cut: { mode: 1, nearA, nearB, farA, farB, low: r.z + 0.92, ceil: r.z + r.tall - 0.24 },
  }
}
