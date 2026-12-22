import { type House, type Land, type Pos, distance } from '../game/model'
import { at, centre, water } from './terrain'
import { barrier, blocked, nearby } from './space'
import { worldRoll } from './random'
import { damageVersion } from './version'

// 12〜14。通常の家では戸は中央の通り向き。裏口の先にある別の通りには広げない。
export type Site = [name: string, x: number, y: number]
const street = (y: number) => y - Math.sign(y) * 8

function sharesStreet([, x, y]: Site, [, px, py]: Site) {
  return street(y) === street(py) && (y === py ? Math.abs(px - x) < 16 : x === px)
}

export function neighborhood(seed: number, area: string, sites: Site[], first: number, map?: Land) {
  const candidates: number[] = []
  const canSpread = (i: number) => {
    const [name] = sites[i]!
    return (
      !(area === 'D' && i === 0) &&
      !(area === 'A' && i === 2) &&
      name !== '教会' &&
      name !== '施療棟'
    )
  }
  for (let i = 1; i < sites.length; i++) if (canSpread(i)) candidates.push(i)
  const choose = (index: number) => {
    const neighbors = new Set<number>()
    for (const [i, site] of sites.entries()) {
      if (i === index || !canSpread(i) || !sharesStreet(sites[index]!, site)) continue
      if (map) {
        const a = map.houses.find((h) => h.id === area + '-h' + index)!
        const b = map.houses.find((h) => h.id === area + '-h' + i)!
        if (!connected(map, a, b)) continue
      }
      neighbors.add(i)
    }
    return { index, neighbors }
  }
  // 町中は人が通る家並み、街道の外れでは一軒だけの被害も残す。
  const primary = choose(candidates[Math.floor(first * candidates.length)]!)
  if (primary.neighbors.size) return primary
  const [, x, y] = sites[primary.index]!
  const chance = Math.max(Math.abs(x), Math.abs(y)) > 70 ? 0.5 : 0.75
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
    if (water(p.x, p.y, g.template, g.generatorVersion) || blocked(g, p)) return false
  }
  return true
}

// 戸のすぐ外から道へ、道からもう一軒の戸まで。橋や浅瀬を渡る場合も対岸へは続けない。
export function connected(g: Land, a: House, b: House) {
  const area = a.id[0]!
  const town = centre(area)
  const plot = (h: House): Site => [h.name, h.x - town.x, h.y - town.y]
  if (a === b || area !== b.id[0] || !sharesStreet(plot(a), plot(b))) return false
  const streetY = town.y + street(a.y - town.y)
  const left = at(a.x, streetY),
    right = at(b.x, streetY)
  if (
    !g.roads.some(({ points }) => {
      if (points.length !== 2) return false
      const p = points[0]!,
        q = points[1]!
      return (
        p.y === streetY &&
        q.y === streetY &&
        Math.min(p.x, q.x) <= Math.min(a.x, b.x) &&
        Math.max(p.x, q.x) >= Math.max(a.x, b.x)
      )
    })
  )
    return false
  function sill(h: House) {
    const face = Math.sign(streetY - h.y)
    const front = at(h.x, h.y + (face * h.h) / 2)
    const door = nearby(g, front, 0).find((p) => p.house === h.id && p.kind === 'door' && !p.barred)
    return door && at(door.x, door.y + face * 0.7)
  }
  const from = sill(a),
    to = sill(b)
  // 道が通れても二つの玄関の間に塀が切り込んでいたら隣に数えない。
  return (
    !!from &&
    !!to &&
    !barrier(g, from, to, 'sight') &&
    clear(g, from, left) &&
    clear(g, left, right) &&
    clear(g, right, to)
  )
}
