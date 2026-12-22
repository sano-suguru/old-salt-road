import { distance, type Actor, type Player } from '../src/game/model'
import type { Controls } from '../src/game/simulation'

// 砦内の遠征と空の兜の撮影で同じ攻撃・退避を使う。
export function challenge(p: Player, knight: Actor): Controls {
  const d = distance(p, knight)
  const a = Math.atan2(knight.y - p.y, knight.x - p.x)
  const evade = !!knight.windup
  const dir = a - (evade ? Math.PI / 2 - 0.115 : 0)
  const speed = evade || d > 1.3 ? 1 : 0
  return {
    x: speed * Math.cos(dir),
    y: speed * Math.sin(dir),
    attack: !evade && d < 1.53 && p.stamina >= 16,
    guard: false,
    push: false,
    run: evade && p.stamina >= 28,
    aim: knight,
  }
}
