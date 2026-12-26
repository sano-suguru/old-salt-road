import { partOf, type Chamber } from '../world/site.ts'
import type { Cut, Plane } from './backdrop.ts'
import { cosB, sinB } from './screen.ts'

// 今いる部屋の手前の壁と天井を切る面を求める。
export function cutaway(r: Chamber, angle: number, z = r.z): { key: string; cut: Cut } {
  const inset = 0.35
  // 塔の階段のように狭くて高い部屋では、頭の上の踊り場に隠れないよう、いる高さに合わせて上を切る。
  const step = 0.9,
    rise =
      r.tall > Math.max(r.w, r.d) * 1.2
        ? Math.ceil(Math.max(0, z - r.z) / step) * step + 2.05
        : r.tall,
    ceil = r.z + Math.min(r.tall - 0.24, rise)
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
    key: `${item.id}/${r.name}/${ceil.toFixed(1)}`,
    cut: { mode: 1, nearA, nearB, farA, farB, low: r.z + 0.92, ceil },
  }
}
// 切った所にある点か。シェーダの opening と同じ式で、炎のように断面を持たない物を消すのに使う。
export function severed({ nearA, nearB, farA, farB, low, ceil }: Cut, p: Spot3, angle: number) {
  const vx = -Math.sin(angle) * cosB,
    vy = -Math.cos(angle) * cosB
  const cross = ([x, y, k]: Plane) => {
    const d = x * vx + y * vy,
      e = k - x * p.x - y * p.y
    return Math.abs(d) < 1e-3 ? (e >= 0 ? -1e6 : 1e6) : e / d
  }
  const room = Math.max(cross(nearA), cross(nearB), (p.z - ceil) / sinB)
  return Math.min(room, (p.z - low) / sinB, cross(farA), cross(farB)) > 0
}
type Spot3 = { x: number; y: number; z: number }
