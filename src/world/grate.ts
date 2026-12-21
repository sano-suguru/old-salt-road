import type { Game, Noise, Prop } from '../game/model'
import { audibility } from './acoustics'

// 格子は地上と地下を結ぶ唯一の音の通り道。生成版1では鐘の直下にあった。
const openings = new WeakMap<Game, { count: number; entry: Prop | undefined }>()
function opening(g: Game) {
  const existing = openings.get(g)
  if (existing?.count === g.props.length) return existing.entry
  const entry =
    g.props.find((p) => p.kind === 'facility' && p.name === '鐘楼の格子') ??
    (g.generatorVersion === 1 ? g.props.find((p) => p.kind === 'bell' && p.floor === 0) : undefined)
  openings.set(g, { count: g.props.length, entry })
  return entry
}

export function throughGrate(g: Game, n: Noise): Noise | undefined {
  // 階高3 mは経路に一度だけ加える。元の音源から格子までにも戸と壁の減衰を適用する。
  if (n.radius <= 3) return undefined
  const top = opening(g)
  const bottom = top?.to
  if (!top || !bottom || bottom.floor === top.floor || (top.kind === 'facility' && top.hp <= 0))
    return undefined
  const above = n.floor === top.floor
  const entry = above ? top : bottom,
    exit = above ? bottom : top
  if (
    entry.floor !== n.floor ||
    Math.abs(n.x - entry.x) >= n.radius ||
    Math.abs(n.y - entry.y) >= n.radius
  )
    return undefined
  const radius = audibility(g, entry, n) - 3
  if (!(radius > 0)) return undefined
  const name = n.name.includes('鐘') ? (above ? '頭上の鐘' : '格子下の小鐘') : n.name
  return { x: exit.x, y: exit.y, floor: exit.floor, name, tick: n.tick, radius }
}
