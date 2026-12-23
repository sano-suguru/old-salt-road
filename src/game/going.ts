import { biome } from '../world/biome'
import { inside, roads } from '../world/district'
import { noise } from '../world/noise'
import { sound, type Game, type Pos } from './model'

// 地形ごとの進み方。道の上では、どの地形でも普段どおりに歩ける。
function onPath(g: Game, p: Pos, margin: number) {
  return roads(g, p.x, p.y, margin + 2).some(({ points, i, cart }) => {
    const a = points[i - 1]!,
      b = points[i]!,
      dx = b.x - a.x,
      dy = b.y - a.y,
      length = dx * dx + dy * dy
    if (a.floor !== p.floor || !length) return false
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length))
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) < (cart ? 1.4 : 0.8) + margin
  })
}
const standing = new WeakMap<Game, { x: number; y: number; tick: number; ground: string }>()
// 主人公の足元。描画と判定が同じ tick に何度も調べるため、動くまで持ち越す。
export function footing(g: Game) {
  const p = g.player
  const known = standing.get(g)
  if (known && known.x === p.x && known.y === p.y) return known.ground
  let ground: string = p.floor ? 'street' : biome(p.x, p.y)
  if (['bog', 'wheat', 'deadwood', 'stumps'].includes(ground) && (onPath(g, p, 0) || inside(g, p)))
    ground = 'path'
  standing.set(g, { x: p.x, y: p.y, tick: g.tick, ground })
  return ground
}
// 泥炭は足を取り、伸びた麦は腿に絡む。
export function drag(g: Game) {
  const ground = footing(g)
  return ground === 'bog' ? 0.66 : ground === 'wheat' ? 0.85 : 1
}
// 主人公が敵から見つかる距離の倍率。崖と丘では遠くから、麦の中では間近でしか見えない。
export function exposure(g: Game) {
  const p = g.player
  if (p.floor) return 1
  switch (footing(g)) {
    case 'crag':
      return 1.5
    case 'candles':
      return 1.4
    case 'wheat':
      return p.crouch ? 0.28 : 0.5
    default:
      return 1
  }
}
// 主人公から見通せる距離の倍率。
export const outlook = (g: Game) => (footing(g) === 'wheat' ? 0.55 : 1)

// 枯れ枝の落ちている升。見えている枝だけが鳴る。
export function twig(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y)
  return noise(i * 1.7 + 5, j * 2.3 + 9) > 0.93
}
export function tread(g: Game) {
  const p = g.player
  const ground = footing(g)
  if (ground !== 'deadwood' && ground !== 'stumps') return
  if (!twig(p.x, p.y)) return
  sound(g, p, '枝が折れる', p.crouch ? 5 : p.running ? 18 : 13)
}
// 燭の丘へは、死者が足を踏み入れない。
export const hallowed = (p: Pos) => p.floor === 0 && biome(p.x, p.y) === 'candles'
// 伸びた麦に伏せた相手。立ち止まって耳を澄ませば、床を引っ掻く音は聞こえる。
export const concealed = (g: Game, p: Pos) =>
  !p.floor && Math.hypot(p.x - g.player.x, p.y - g.player.y) > 3.2 && biome(p.x, p.y) === 'wheat'
