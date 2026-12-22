import type { Game, Land, Pos } from './model'
import { blocked, inside, nearby } from '../world/space'

// 再出発時の粗衣と肩袋だけで抜けられるか、帰還候補から歩行格子で確かめる。
// 開けられる戸は検査用の地図だけで除外する。屋外へ退避できる広さを8m、
// 地下では最大32m先の階段まで調べる。閉じた戸の状態や音は変えない。
export function canLeave(g: Game, from: Pos) {
  const underground = from.floor < 0
  const distance = underground ? 32 : 8
  const props = nearby(g, from, distance * Math.SQRT2 + 1).filter(
    (b) => b.kind !== 'door' || b.barred || b.keyId,
  )
  const land: Land = { ...g, props }
  const exits = underground
    ? props.filter((b) => b.kind === 'stairs' && b.hp > 0 && b.to && !b.barred)
    : []
  const radius = distance * 2,
    side = 2 * radius + 1
  const visited = new Uint8Array(side * side)
  const start = radius * side + radius
  visited[start] = 1
  const queue = [start]
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i]!
    const x = (id % side) - radius,
      y = Math.floor(id / side) - radius
    const p = { x: from.x + x / 2, y: from.y + y / 2, floor: from.floor }
    if (
      underground
        ? exits.some((b) => Math.hypot(p.x - b.x, p.y - b.y) < 0.6)
        : x * x + y * y >= radius * radius && !inside(g, p)
    )
      return true
    for (const [dx, dy] of directions) {
      if (Math.abs(x + dx) > radius || Math.abs(y + dy) > radius) continue
      const next = id + dx + dy * side
      if (visited[next]) continue
      const q = { ...p, x: p.x + dx / 2, y: p.y + dy / 2 }
      if (blocked(land, q)) {
        visited[next] = 1
        continue
      }
      if (blocked(land, { ...p, x: p.x + dx / 4, y: p.y + dy / 4 })) continue
      visited[next] = 1
      queue.push(next)
    }
  }
  return false
}
const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const
