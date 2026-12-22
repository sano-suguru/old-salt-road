import type { Game, Land, Pos, Prop } from './model'
import { blocked, inside, nearby, solid } from '../world/space'
import { exitFrom } from '../world/district'

const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

// 地下の帰還先からは実際の階段と同じ順で地上の踊り場を探す。
// 単に階段の近くまで歩けても、向こう側で閉じ込められたら使えない。
function landing(g: Game, stairs: Prop, placed?: Prop, removed?: Prop) {
  if (!stairs.to || stairs.to.floor !== 0 || !stairs.hp || stairs.barred) return false
  const exit = exitFrom(g, stairs)
  if (exit ? !exit.hp : g.generatorVersion >= 2) return false
  for (let r = 0; r < 1.6; r += 0.5)
    for (let j = 0; j < (r ? 8 : 1); j++) {
      const p = {
        ...stairs.to,
        x: stairs.to.x + r * Math.cos((j * Math.PI) / 4),
        y: stairs.to.y + r * Math.sin((j * Math.PI) / 4),
      }
      if (!blocked(g, p)) return canLeave(g, p, placed, removed)
    }
  return false
}

// 再出発時の粗衣と肩袋だけで抜けられるか、帰還候補から歩行格子で確かめる。
// 開けられる戸と移動前の家具は検査用の地図だけで除外する。地上では8m先の
// 屋外へ退避できるか、地下では最大32m先の階段まで調べる。戸や音は変えない。
export function canLeave(g: Game, from: Pos, placed?: Prop, removed?: Prop): boolean {
  const underground = from.floor < 0
  const radius = underground ? 64 : 32
  const props = nearby(g, from, radius * Math.SQRT1_2 + 1).filter(
    (b) => b !== removed && (b.kind !== 'door' || b.barred || b.keyId),
  )
  if (placed && placed.floor === from.floor && placed.kind !== 'door') props.push(placed)
  const land: Land = { ...g, props }
  if (blocked(land, from)) return false
  const exits = underground
    ? props.filter((b) => b.kind === 'stairs' && landing(g, b, placed, removed))
    : []
  if (underground && !exits.length) return false
  const side = 2 * radius + 1
  const visited = new Uint8Array(side * side)
  const start = radius * side + radius
  visited[start] = 1
  // 最短経路は不要。開けた土地では外へまっすぐ進み、袋小路なら戻る。
  const stack = [start]
  while (stack.length) {
    const id = stack.pop()!
    const x = (id % side) - radius,
      y = Math.floor(id / side) - radius
    const p = { x: from.x + x / 2, y: from.y + y / 2, floor: from.floor }
    if (
      underground
        ? exits.some((b) => Math.hypot(p.x - b.x, p.y - b.y) < 0.6)
        : x * x + y * y >= 16 * 16 && !inside(g, p)
    )
      return true
    for (const [dx, dy] of directions) {
      if (Math.abs(x + dx) > radius || Math.abs(y + dy) > radius) continue
      const next = id + dx + dy * side
      if (visited[next]) continue
      const q = { ...p, x: p.x + dx / 2, y: p.y + dy / 2 }
      if (blocked(land, q, 0.3, true)) {
        visited[next] = 1
        continue
      }
      if (blocked(land, { ...p, x: p.x + dx / 4, y: p.y + dy / 4 }, 0.3, true)) continue
      visited[next] = 1
      stack.push(next)
    }
  }
  return false
}

// 今通れる最後の出口を塞ぐ設置だけを拒む。救出のために、すでに塞がっている
// 場所の家具を動かすことはできる。閉じても開く戸は通行可能。
export function blocksExit(g: Game, b: Prop, removed?: Prop) {
  if (b.kind === 'bed') return !canLeave(g, b)
  if (!solid(b, 'walk') || (b.kind === 'door' && !b.barred && !b.keyId)) return false
  if (!canLeave(g, g.player, b, removed) && canLeave(g, g.player)) return true
  const bed =
    g.player.bed && nearby(g, b, b.floor ? 46 : 24).find((p) => p.id === g.player.bed && p.hp > 0)
  return !!bed && !canLeave(g, bed, b, removed) && canLeave(g, bed)
}
