import type { Game, Pos, Prop } from './model'
import { nearby } from '../world/space'

export const postWidth = 0.18,
  wallWidth = 0.15

// 格子の壁や柱は厚みの中心を床の縁に置く。隣接する1マスの家具は
// 床と同じ範囲を予約する。戸の通り道に立ち塞がる箱と炉は例外。
function fits(tile: Prop, rim: Prop) {
  if (tile.w !== 1 || tile.h !== 1 || rim.house) return false
  if (!['floor', 'bed', 'crate', 'hearth'].includes(tile.kind)) return false
  const dx = Math.abs(rim.x - tile.x)
  const dy = Math.abs(rim.y - tile.y)
  if (rim.kind === 'post')
    return dx === 0.5 && dy === 0.5 && rim.w === postWidth && rim.h === postWidth
  if (
    rim.kind !== 'wall' &&
    !(rim.kind === 'door' && (tile.kind === 'floor' || tile.kind === 'bed'))
  )
    return false
  return (
    (dx === 0.5 && dy === 0 && rim.w === wallWidth && rim.h === 1) ||
    (dy === 0.5 && dx === 0 && rim.h === wallWidth && rim.w === 1)
  )
}

export function adjacent(a: Prop, b: Prop) {
  return fits(a, b) || fits(b, a)
}

const steps = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const

// 自作小屋に家屋IDはない。連続した床から
// 同じ部屋をたどる。壊れた枠も境界に残し、上に置いた新しい戸や壁を優先する。
export function hut(g: Game, at: Pos) {
  const start = nearby(g, at, 0).find((b) => b.kind === 'floor' && b.hp > 0)
  if (!start) return undefined
  const tiles = new Set([start])
  const edges = new Set<Prop>()
  const roofs: Prop[] = []
  let enclosed = true
  for (const tile of tiles) {
    const near = nearby(g, tile, 0.5)
    for (const b of near)
      if (b.kind === 'roof' && b.x === tile.x && b.y === tile.y && b.hp > 0) roofs.push(b)
    for (const [dx, dy] of steps) {
      const x = tile.x + dx / 2,
        y = tile.y + dy / 2
      let edge: Prop | undefined
      for (const b of near) {
        if (b.x !== x || b.y !== y || (b.kind !== 'wall' && b.kind !== 'door')) continue
        edge = b
        if (b.hp > 0) break
      }
      if (edge) edges.add(edge)
      else {
        const next = near.find(
          (b) => b.kind === 'floor' && b.hp > 0 && b.x === tile.x + dx && b.y === tile.y + dy,
        )
        if (next) tiles.add(next)
        else enclosed = false
      }
    }
  }
  return { edges, enclosed, roofs, tiles }
}

// 戸を挟んだ床が両側にあっても、閉じた部屋に付け足した縁側は屋外。
export function innerSide(g: Game, door: Prop) {
  const vertical = door.w < door.h
  const sign = Math.sign(vertical ? g.player.x - door.x : g.player.y - door.y)
  if (!sign) return false
  const side = (d: number) =>
    hut(g, { floor: door.floor, x: door.x + (vertical ? d : 0), y: door.y + (vertical ? 0 : d) })
  const here = side(sign / 2)
  return (
    !!here &&
    here.edges.has(door) &&
    nearby(g, g.player, 0).some((b) => here.tiles.has(b)) &&
    (here.enclosed || !side(-sign / 2)?.enclosed)
  )
}
