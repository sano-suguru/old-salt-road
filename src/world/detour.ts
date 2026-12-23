import { load, nodeLimit } from '../game/limits'
import { distance, type Game, type Pos } from '../game/model'
import { blocked } from './space'
// u・v は出発点からの0.5 m格子の番号、left は目的地までの直線距離。
type Node = Pos & { u: number; v: number; cost: number; left: number; first?: Pos }
const budget = 240
// 一度の探索で出発点から budget 格子より先へは進まない。
const span = 2 * budget + 4
const best = new Float64Array(span * span)
const solid = new Uint8Array(span * span)
// 探索のたびに配列を消去せず、今回の番号が付いた升だけを有効とする。
const reached = new Uint32Array(span * span)
const tested = new Uint32Array(span * span)
let turn = 0

// 局所的な迂回路を0.5 m格子で探索し、最初の一歩だけ確定する。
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
  if (turn === 0xffff_ffff) {
    reached.fill(0)
    tested.fill(0)
    turn = 0
  }
  turn++
  const from = distance(a, b)
  const queue: Node[] = [{ ...a, u: 0, v: 0, cost: 0, left: from }]
  const scores = [from]
  const key = (u: number, v: number) => u + budget + 2 + (v + budget + 2) * span
  const clear = (x: number, y: number, id: number) => {
    if (tested[id] !== turn) {
      tested[id] = turn
      solid[id] = blocked(g, { x, y, floor: a.floor }, radius, crawl) ? 1 : 0
    }
    return !solid[id]
  }
  let closest = queue[0]!
  for (let rest = budget; rest > 0 && queue.length; rest--) {
    // 探索中の格子や不完全な一歩は持ち越さない。残り枠が尽きたら次のtickで
    // 現在の目的地と地形からやり直す。経路なし(undefined)とは区別する。
    if (meter.nodes >= nodeLimit) return null
    ++meter.nodes
    let k = 0
    for (let i = 1; i < scores.length; i++) if (scores[i]! < scores[k]!) k = i
    const n = queue[k]!,
      tail = queue.pop()!,
      score = scores.pop()!
    if (k < queue.length) {
      queue[k] = tail
      scores[k] = score
    }
    const here = key(n.u, n.v)
    if (reached[here] === turn && best[here]! < n.cost) continue
    if (n.left < closest.left) closest = n
    if (arrived ? arrived(n) : n.left < 0.55) return n.first
    for (let du = -1; du <= 1; du++)
      for (let dv = -1; dv <= 1; dv++) {
        if (!du && !dv) continue
        const x = n.x + du / 2,
          y = n.y + dv / 2,
          u = n.u + du,
          v = n.v + dv,
          id = key(u, v),
          cost = n.cost + (du && dv ? Math.SQRT1_2 : 0.5)
        if ((reached[id] === turn && best[id]! <= cost) || !clear(x, y, id)) continue
        if (du && dv && (!clear(n.x, y, key(n.u, v)) || !clear(x, n.y, key(u, n.v)))) continue
        reached[id] = turn
        best[id] = cost
        const point = { x, y, floor: n.floor }
        const left = distance(point, b)
        queue.push({ ...point, u, v, first: n.first ?? point, cost, left })
        scores.push(cost + left)
      }
  }
  // 柱を選ぶ場合は、壁を隔てて近づいただけの地点は到達に数えない。
  return arrived ? undefined : closest.first
}
