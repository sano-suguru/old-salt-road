import { load, nodeLimit } from '../game/limits'
import { distance, type Game, type Pos } from '../game/model'
import { blocked } from './space'
type Node = Pos & { cost: number; score: number; first?: Pos }
// 21節。局所的な迂回路を0.5 m格子で探索し、最初の一歩だけ確定する。
// 長距離を一度に引かず、音源が変われば次の分岐で選び直す。
export function detour(
  g: Game,
  a: Pos,
  b: Pos,
  radius: number,
  crawl = false,
  arrived?: (point: Pos) => boolean,
) {
  if (a.floor !== b.floor) return undefined
  const meter = load(g)
  const queue: Node[] = [{ ...a, cost: 0, score: distance(a, b) }]
  const best = new Map<number, number>()
  const solid = new Map<number, boolean>()
  const key = (x: number, y: number) =>
    Math.round((x - a.x) * 2) + Math.round((y - a.y) * 2) * 16384
  const clear = (x: number, y: number) => {
    const id = key(x, y)
    let ok = solid.get(id)
    if (ok === undefined) {
      ok = !blocked(g, { x, y, floor: a.floor }, radius, crawl)
      solid.set(id, ok)
    }
    return ok
  }
  let closest = queue[0]!
  for (let budget = 240; budget > 0 && queue.length; budget--) {
    // 探索中の格子や不完全な一歩は持ち越さない。残り枠が尽きたら次のtickで
    // 現在の目的地と地形からやり直す。経路なし(undefined)とは区別する。
    if (meter.nodes >= nodeLimit) return null
    ++meter.nodes
    let k = 0
    for (let i = 1; i < queue.length; i++) if (queue[i]!.score < queue[k]!.score) k = i
    const n = queue[k]!,
      tail = queue.pop()!
    if (k < queue.length) queue[k] = tail
    if ((best.get(key(n.x, n.y)) ?? Infinity) < n.cost) continue
    if (distance(n, b) < distance(closest, b)) closest = n
    if (arrived ? arrived(n) : distance(n, b) < 0.55) return n.first
    for (let dx = -0.5; dx <= 0.5; dx += 0.5)
      for (let dy = -0.5; dy <= 0.5; dy += 0.5) {
        if (!dx && !dy) continue
        const x = n.x + dx,
          y = n.y + dy,
          id = key(x, y),
          cost = n.cost + (dx && dy ? Math.SQRT1_2 : 0.5)
        if ((best.get(id) ?? Infinity) <= cost || !clear(x, y)) continue
        if (dx && dy && (!clear(n.x, y) || !clear(x, n.y))) continue
        best.set(id, cost)
        const point = { x, y, floor: n.floor }
        queue.push({ ...point, first: n.first ?? point, cost, score: cost + distance(point, b) })
      }
  }
  // 柱を選ぶ場合は、壁を隔てて近づいただけの地点は到達に数えない。
  return arrived ? undefined : closest.first
}
