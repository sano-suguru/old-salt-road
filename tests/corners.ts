import assert from 'node:assert/strict'
import { distance, pos, type House, type Land, type Pos } from '../src/game/model'
import { unit } from '../src/world/random'
import { barrier, move } from '../src/world/space'
import { at, water } from '../src/world/terrain'

// 地割り表と生成時の隣接候補は参照しない。現地の玄関から道へ延ばした垂線で判定する。
function frontages(g: Land) {
  const doors = new Map(
    g.props.filter((p) => p.house && p.kind === 'door' && !p.barred).map((p) => [p.house, p]),
  )
  const streets = g.roads.filter(
    ({ points }) => points.length === 2 && points[0]!.y === points[1]!.y,
  )
  return g.houses.map((h) => {
    const d = doors.get(h.id)!
    assert(d, '表戸がない ' + h.id)
    const sign = Math.sign(d.y - h.y)
    const road = streets.find(({ points: [a, b] }) => {
      const length = (a!.y - d.y) * sign
      return length >= 2 && length <= 8 && (a!.x - d.x) * (b!.x - d.x) <= 0
    })
    return { h, d, sign, road, out: at(d.x, d.y + sign * 0.7) }
  })
}

function pass(g: Land, a: Pos, b: Pos) {
  const p = pos(a)
  move(g, p, b.x - a.x, b.y - a.y)
  if (distance(p, b) > 1e-6) return false
  // 橋と浅瀬は通れても対岸。
  const steps = Math.max(1, Math.ceil(distance(a, b)))
  for (let i = 0; i <= steps; i++) {
    if (
      water(
        a.x + ((b.x - a.x) * i) / steps,
        a.y + ((b.y - a.y) * i) / steps,
        g.template,
        g.generatorVersion,
      )
    )
      return false
  }
  return true
}

type Front = ReturnType<typeof frontages>[number]
function nextDoor(g: Land, a: Front, b: Front) {
  if (!a.road || a.road !== b.road) return false
  if (a.sign === b.sign ? distance(a.d, b.d) >= 16 : a.d.x !== b.d.x) return false
  if (barrier(g, a.out, b.out, 'sight')) return false
  const y = a.road.points[0]!.y
  const p = at(a.d.x, y),
    q = at(b.d.x, y)
  return pass(g, a.out, p) && pass(g, p, q) && pass(g, q, b.out)
}

// 14・16。実際の戸から求めた一段目だけ配分を変え、乱数の生値から全棟を照合する。
export function checkCorners(g: Land, seed: number, raids: House[]) {
  const entries = frontages(g)
  const centers = new Map(raids.map((h) => [h.id[0]!, entries.find((v) => v.h === h)!]))
  const neighbors = new Set<House>()
  assert.equal(centers.size, 6)
  for (const entry of entries) {
    const { h, d } = entry
    const area = h.id[0]!
    const center = centers.get(area)!
    const fixed = h.id === 'D-h0' || h.name === '教会' || h.name === '施療棟'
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
