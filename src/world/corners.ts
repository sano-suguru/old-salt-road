import { dwelling } from '../game/folk'
import { type House, type Land, type Pos, distance } from '../game/model'
import { line } from './line'
import { at, water } from './terrain'
import { barrier, blocked, nearby } from './space'
import { worldRoll } from './random'
import { damageVersion } from './version'
import { depthOf, lotPoint, streetPoint } from './frontage'

// 同じ通りに戸口を開く、並びか向かいの家。裏口の先にある別の通りには広げない。
const reach = 18
const kin = (a: House, b: House) => a !== b && distance(streetPoint(a), streetPoint(b)) < reach

export function neighborhood(
  seed: number,
  area: string,
  houses: House[],
  first: number,
  map?: Land,
) {
  const candidates: number[] = []
  const canSpread = (i: number) => {
    const { id, name } = houses[i]!
    return (
      !dwelling(id) &&
      !(area === 'D' && i === 0) &&
      !(area === 'A' && i === 2) &&
      name !== '教会' &&
      name !== '施療棟'
    )
  }
  for (let i = 1; i < houses.length; i++) if (canSpread(i)) candidates.push(i)
  const choose = (index: number) => {
    const neighbors = new Set<number>()
    for (const [i, house] of houses.entries()) {
      if (i === index || !canSpread(i) || !kin(houses[index]!, house)) continue
      if (map) {
        const a = map.houses.find((h) => h.id === houses[index]!.id)!
        const b = map.houses.find((h) => h.id === house.id)!
        if (!connected(map, a, b)) continue
      }
      neighbors.add(i)
    }
    return { index, neighbors }
  }
  // 町中は人が通る家並み、街道の外れでは一軒だけの被害も残す。
  const primary = choose(candidates[Math.floor(first * candidates.length)]!)
  if (primary.neighbors.size) return primary
  const chance = 0.75
  const roll = worldRoll(seed, {
    version: damageVersion,
    regionId: area,
    placeId: 'houses',
    purpose: 'raid',
    index: 1,
  })
  if (roll >= chance) return primary
  const linked = candidates.map(choose).filter((v) => v.neighbors.size)
  return linked[Math.floor((roll / chance) * linked.length)] ?? primary
}

function clear(g: Land, a: Pos, b: Pos) {
  if (barrier(g, a, b)) return false
  const steps = Math.max(1, Math.ceil(distance(a, b) * 2))
  for (let i = 0; i <= steps; i++) {
    const p = at(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)
    if (water(p.x, p.y, g.template) || blocked(g, p)) return false
  }
  return true
}

// 戸のすぐ外から道へ、道からもう一軒の戸まで。通りが曲がる所では道の中心をたどる。
export function connected(g: Land, a: House, b: House) {
  if (a.id[0] !== b.id[0] || !kin(a, b)) return false
  const left = streetPoint(a),
    right = streetPoint(b)
  const road = g.roads.find(({ points }) => {
    const way = line(points)
    return way.near(left, 1) && way.near(right, 1)
  })
  if (!road) return false
  function sill(h: House) {
    const front = lotPoint(h, 0, depthOf(h) / 2)
    const door = nearby(g, front, 0).find((p) => p.house === h.id && p.kind === 'door' && !p.barred)
    return door && lotPoint(h, 0, depthOf(h) / 2 + 0.7)
  }
  const from = sill(a),
    to = sill(b)
  if (!from || !to || !clear(g, from, left) || !clear(g, right, to)) return false
  const way = line(road.points)
  const n = Math.ceil(way.length),
    span = way.length - 1e-6
  let start = 0,
    end = 0
  for (let i = 0; i <= n; i++) {
    const p = way.station((span * i) / n).side()
    if (distance(p, left) < distance(way.station((span * start) / n).side(), left)) start = i
    if (distance(p, right) < distance(way.station((span * end) / n).side(), right)) end = i
  }
  let last = left
  const step = start < end ? 1 : -1
  for (let i = start; i !== end + step; i += step) {
    const p = way.station((span * i) / n).side()
    if (!clear(g, last, p)) return false
    last = p
  }
  return clear(g, last, right)
}
