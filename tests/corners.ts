import assert from 'node:assert/strict'
import { distance, pos, type House, type Land, type Pos } from '../src/game/model'
import { unit } from '../src/world/random'
import { move } from '../src/world/space'
import { at, water } from '../src/world/terrain'

// 地割り表と生成時の隣接候補は参照しない。現地の表戸から正面へ延ばした所の通りで判定する。
function frontages(g: Land) {
  const doors = new Map(
    g.props.filter((p) => p.house && p.kind === 'door' && !p.barred).map((p) => [p.house, p]),
  )
  return g.houses.map((h) => {
    const d = doors.get(h.id)!
    assert(d, '表戸がない ' + h.id)
    const far = distance(d, h),
      u = (d.x - h.x) / far,
      v = (d.y - h.y) / far
    const front = (m: number) => at(h.x + u * m, h.y + v * m)
    return { h, d, out: front(far + 0.7), street: front(h.reach ?? 8) }
  })
}

function pass(g: Land, a: Pos, b: Pos) {
  const p = pos(a)
  move(g, p, b.x - a.x, b.y - a.y)
  if (distance(p, b) > 1e-6) return false
  // 橋と浅瀬は通れても対岸。
  const steps = Math.max(1, Math.ceil(distance(a, b)))
  for (let i = 0; i <= steps; i++) {
    if (water(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps, g.template))
      return false
  }
  return true
}

type Front = ReturnType<typeof frontages>[number]
// 折れ線の上を、線分ごとに歩いて行けるか。
function along(points: Pos[], a: Pos, b: Pos) {
  const near = (p: Pos) => {
    let best = { i: 0, t: 0, d: Infinity }
    for (let i = 1; i < points.length; i++) {
      const s = points[i - 1]!,
        e = points[i]!,
        dx = e.x - s.x,
        dy = e.y - s.y
      const t = Math.max(
        0,
        Math.min(1, ((p.x - s.x) * dx + (p.y - s.y) * dy) / (dx * dx + dy * dy)),
      )
      const d = Math.hypot(s.x + dx * t - p.x, s.y + dy * t - p.y)
      if (d < best.d) best = { i, t, d }
    }
    return best
  }
  const from = near(a),
    to = near(b)
  if (from.d >= 1 || to.d >= 1) return undefined
  const forward = from.i < to.i || (from.i === to.i && from.t <= to.t)
  const middle = forward ? points.slice(from.i, to.i) : points.slice(to.i, from.i).toReversed()
  return [a, ...middle, b]
}
function nextDoor(g: Land, a: Front, b: Front) {
  if (a.h.id[0] !== b.h.id[0] || distance(a.street, b.street) >= 18) return false
  const ways = g.roads.flatMap((r) => {
    const way = along(r.points, a.street, b.street)
    return way ? [way] : []
  })
  if (!ways.length) return false
  const stops = [a.out, ...ways[0]!, b.out]
  return stops.every((p, i) => !i || pass(g, stops[i - 1]!, p))
}

// 五人の住民がいる家は、荒らされず、住人も去っていない。
export const inhabited = ['D-h2', 'D-h1', 'A-h1', 'E-h0', 'F-h0']
// 実際の戸から求めた一段目だけ配分を変え、乱数の生値から全棟を照合する。
export function checkCorners(g: Land, seed: number, raids: House[]) {
  const entries = frontages(g)
  const centers = new Map(raids.map((h) => [h.id[0]!, entries.find((v) => v.h === h)!]))
  const neighbors = new Set<House>()
  assert.equal(centers.size, 6)
  for (const entry of entries) {
    const { h, d } = entry
    const area = h.id[0]!
    const center = centers.get(area)!
    const fixed =
      h.id === 'D-h0' || h.name === '教会' || h.name === '施療棟' || inhabited.includes(h.id)
    const hunter = h.id === 'A-h2'
    if (entry === center) assert(!fixed && !hunter && !h.id.endsWith('-h0'), '中心の制約 ' + h.id)
    const close = !fixed && !hunter && entry !== center && nextDoor(g, center, entry)
    if (close) neighbors.add(h)
    const roll = 8 * unit(g.layoutSeed ?? seed, 'v2/' + area + '/' + h.id.slice(2) + '/damage/0')
    const raid = !fixed && !hunter && (entry === center || roll >= (close ? 3 : 7))
    const moved = !fixed && roll >= (close ? 1 : 5)
    assert.equal(h.history, raid ? 'raid' : moved ? 'moved' : 'intact', '被害の重み ' + h.id)
    assert.equal(d.hp === 0, raid, '表戸の破損 ' + h.id)
    assert.equal(d.open, raid, '表戸の開閉 ' + h.id)
  }
  return neighbors
}
