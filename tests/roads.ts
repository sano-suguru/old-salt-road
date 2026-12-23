import design from '../data/design.json' with { type: 'json' }
import { distance, pos, type Land, type Pos } from '../src/game/model'
import { blocked, move } from '../src/world/space'
import { centre } from '../src/world/terrain'

// 確定した街道の端点、車道指定、閉門中の歩行路を照合する。
export const reverse = (id: string) => id[1]! + id[0]!

export function routes(g: Land) {
  return design.roads.map(({ ends, targetM, cart }, i) => {
    const id = ends.join('')
    const { points, cart: wide } = g.roads[i]!
    if (
      wide !== cart ||
      distance(points[0]!, centre(ends[0]!)) ||
      distance(points.at(-1)!, centre(ends[1]!))
    )
      throw Error(id + 'の端点か車道の指定が違う')
    // 城門を開ける前は、軍道から門楼脇を回って同じ道に復帰する。
    const foot = id === 'BE' ? [points[0]!, ...g.roads.at(-1)!.points, ...points.slice(1)] : points
    return { id, targetM, cart, points, foot }
  })
}

function walk(g: Land, points: Pos[]) {
  const p = pos(points[0]!)
  let total = 0
  if (blocked(g, p)) return 0
  for (const goal of points.slice(1)) {
    if (goal.floor !== p.floor) return 0
    total += distance(p, goal)
    // ゲームと同じ半径0.30mで一歩を最大0.15mに刻み、曲がり角でも座標を補正しない。
    move(g, p, goal.x - p.x, goal.y - p.y)
    if (distance(p, goal) > 0.000001) return 0
  }
  return total
}

export function connections(g: Land) {
  const open = new Set<string>()
  for (const { id, foot, targetM } of routes(g)) {
    for (const [key, path] of [
      [id, foot],
      [reverse(id), foot.toReversed()],
    ] as const) {
      const length = walk(g, path)
      if (!length) continue
      if (Math.abs(length / targetM - 1) > 0.1)
        throw Error(key + 'の徒歩が設計距離を外れた ' + length)
      open.add(key)
    }
  }
  return open
}

// 片道だけ通れた場合も検出する。各方向の辺を除外し、六地域それぞれから探索する。
export function disconnected(open: Set<string>, remove?: string) {
  for (const { id } of design.regions) {
    const seen = new Set([id])
    for (const here of seen)
      for (const key of open)
        if (key[0] === here && key !== remove && reverse(key) !== remove) seen.add(key[1]!)
    if (seen.size !== design.regions.length) return id
  }
  return undefined
}
