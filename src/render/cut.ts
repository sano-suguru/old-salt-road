import { clamp } from '../core/math.ts'
import { partOf, type Chamber, type Item } from '../world/site.ts'
import type { Cut, Plane } from './backdrop.ts'
import { cosB, sinB } from './screen.ts'

// 街灯のように、視線を遮らない細い柱。部屋や岩と同じだけ丸ごと抜くと姿が消える。
function slender(it: Pick<Item, 'part' | 'size'>) {
  const { solids } = partOf(it.part)
  if (solids?.length !== 1) return false
  const post = solids[0]!
  return (
    post.look === false &&
    Math.max(post.w, post.d) * it.size <= 0.35 &&
    (post.z1 - post.z0) * it.size > 1.7
  )
}
// 戸口と街灯を続けて横切る時、両方が重なった一瞬だけ街灯まで消さない。
export function blockers<T extends Pick<Item, 'part' | 'size'>>(items: T[]) {
  if (items.length < 2 || items.every(slender)) return items
  return items.filter((it) => !slender(it))
}
// 天幕などの中で、地面に置いてある低い物か。覆いを抜いても浮かず、体も隠さない。
export function laid(it: Pick<Item, 'part' | 'size' | 'z'>, over: Pick<Item, 'z'>) {
  const { hi, solids } = partOf(it.part)
  return !solids && hi[2] * it.size < 0.9 && Math.abs(it.z - over.z) < 0.3
}
// 砲座や炊事場は、見通せる木や鉄の枠のほかに、籠や風よけにもぶつかる。
// 丸ごと抜かず、足元にそれぞれの形を残す。
export function footing(it: Pick<Item, 'part'>) {
  const { solids, rooms, floors } = partOf(it.part)
  return (
    !rooms &&
    !floors &&
    !!solids &&
    solids.length > 1 &&
    solids.some((s) => s.z0 <= 0 && s.look === false && (s.stuff === 'wood' || s.stuff === 'metal'))
  )
}
// 足元を残す道具が二人の間にあっても、奥の人と、背の低い方の体が見える所まで抜く。
export function cutLimit(
  items: readonly Pick<Item, 'part'>[],
  hero: { x: number; y: number; z: number },
  rival: { x: number; y: number; z: number; tall: number } | undefined,
  px: number,
  py: number,
) {
  const deep = hero.x * px + hero.y * py,
    low = hero.z + 0.7
  if (!rival) return { front: deep, low }
  const other = rival.x * px + rival.y * py
  if (!items.some(footing)) return { front: Math.max(deep, other), low }
  return { front: Math.min(deep, other), low: Math.min(low, rival.z + rival.tall * 0.35) }
}
export function poles(items: readonly Pick<Item, 'part' | 'size'>[]) {
  return items.length > 0 && items.every(slender)
}
// 部屋の奥の壁の外にいるか。部屋の中を見せると、残した奥の壁が体を隠す。
export function behind(r: Chamber, p: { x: number; y: number }, angle: number) {
  const { turn } = r.house.item,
    c = Math.cos(turn),
    s = Math.sin(turn),
    u = (p.x - r.cx) * c + (p.y - r.cy) * s,
    v = (p.y - r.cy) * c - (p.x - r.cx) * s,
    du = u - clamp(u, -r.w / 2, r.w / 2),
    dv = v - clamp(v, -r.d / 2, r.d / 2)
  if (Math.hypot(du, dv) < 0.3) return false
  return (du * c - dv * s) * Math.sin(angle) + (du * s + dv * c) * Math.cos(angle) < 0
}
// 今いる部屋の手前の壁と天井を切る面を求める。
// back は部屋の奥の壁の面。体の周りだけ手前へ寄せて切る時に、奥の壁まで抜かないようにする。
export type Opened = { key: string; cut: Cut; back: [Plane, Plane] }
export function cutaway(r: Chamber, angle: number, z = r.z): Opened {
  // 古い家は上の階ほど傾くので、上では壁の厚みより深く切り、手前の壁を残さない。
  // 1階では壁の面で切る。深く切ると、手前の壁に沿う階段が細い板になり、上り口が分からない。
  // 列柱のある大聖堂では、柱が細い板になって残らないように、柱の太さまで切る。
  const inset = r.house.joined ? 0.5 : r.z > r.house.item.z + 1 ? 0.35 : 0.08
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
  // 続けて建てた部品まで含めた、建物の端。
  const lo: [number, number] = [1e6, 1e6],
    hi: [number, number] = [-1e6, -1e6]
  for (const { item: i } of r.house.joined ?? [r.house]) {
    const p = partOf(i.part),
      u = (i.x - item.x) * c + (i.y - item.y) * s,
      v = (i.y - item.y) * c - (i.x - item.x) * s
    lo[0] = Math.min(lo[0], u + p.lo[0] * i.size)
    lo[1] = Math.min(lo[1], v + p.lo[1] * i.size)
    hi[0] = Math.max(hi[0], u + p.hi[0] * i.size)
    hi[1] = Math.max(hi[1], v + p.hi[1] * i.size)
  }
  const plane = (
    ax: number,
    ay: number,
    near: number,
    far: number,
    face: number,
  ): [Plane, Plane, Plane, Plane] => {
    const f = ax * to[0] + ay * to[1] > 0 ? 1 : -1,
      nx = -ax * f,
      ny = -ay * f
    // near は部屋の中央から手前の壁まで、far と face は建物の奥の端と手前の端まで。
    return [
      [nx, ny, nx * r.cx + ny * r.cy - near],
      [nx, ny, nx * item.x + ny * item.y + far],
      [nx, ny, nx * item.x + ny * item.y - face - 0.5],
      [nx, ny, nx * r.cx + ny * r.cy + near + inset - 0.1],
    ]
  }
  const span = (k: 0 | 1, front: boolean) =>
    front ? ([-lo[k], hi[k]] as const) : ([hi[k], -lo[k]] as const)
  const [nearA, farA, faceA, backA] = plane(
      c,
      s,
      r.w / 2 - inset,
      ...span(0, c * to[0] + s * to[1] > 0),
    ),
    [nearB, farB, faceB, backB] = plane(
      -s,
      c,
      r.d / 2 - inset,
      ...span(1, -s * to[0] + c * to[1] > 0),
    )
  return {
    key: `${item.id}/${r.name}/${ceil.toFixed(1)}`,
    cut: { mode: 1, nearA, nearB, farA, farB, faceA, faceB, low: r.z + 0.92, ceil },
    back: [backA, backB],
  }
}
// 切った所にある点か。シェーダの opening と同じ式で、炎のように断面を持たない物を消すのに使う。
export function severed(
  { nearA, nearB, farA, farB, faceA, faceB, low, ceil }: Cut,
  p: Spot3,
  angle: number,
) {
  const vx = -Math.sin(angle) * cosB,
    vy = -Math.cos(angle) * cosB
  const cross = ([x, y, k]: Plane) => {
    const d = x * vx + y * vy,
      e = k - x * p.x - y * p.y
    return Math.abs(d) < 1e-3 ? (e >= 0 ? -1e6 : 1e6) : e / d
  }
  const roof = (p.z - ceil) / sinB,
    room = Math.max(cross(nearA), cross(nearB), roof),
    last = Math.min((p.z - low) / sinB, cross(farA), cross(farB)),
    face = Math.max(cross(faceA), cross(faceB))
  return Math.min(room, last) > 0 && face < last && (roof <= last || face - 0.7 < 0)
}
// 部屋の中の点から目へ向かう線が、手前の壁か天井を切った面を抜けるまでの距離。
export function depart({ nearA, nearB, ceil }: Cut, p: Spot3, angle: number) {
  const vx = Math.sin(angle) * cosB,
    vy = Math.cos(angle) * cosB
  const out = ([x, y, k]: Plane) => {
    const d = x * vx + y * vy
    return d > -1e-3 ? 60 : Math.max(0, (k - x * p.x - y * p.y) / d)
  }
  return Math.min(out(nearA), out(nearB), Math.max(0, (ceil - p.z) / sinB))
}
// 切る面を、主人公と間合いの敵のすぐ手前まで寄せる。
export function tighten(plane: Plane, hero: Spot3, rival: Spot3 | undefined): Plane {
  const [x, y, k] = plane,
    at = (p: Spot3) => x * p.x + y * p.y
  const near = Math.min(at(hero), rival ? at(rival) : Infinity) - 0.3
  return [x, y, Math.max(k, Math.floor(near * 3) / 3)]
}
type Spot3 = { x: number; y: number; z: number }
