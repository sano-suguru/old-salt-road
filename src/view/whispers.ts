import type { Game, Noise } from '../game/model'
import { noise } from './palette'

// 十一秒に一度だけ鳴り得る。攻撃の前触れや足音と同じ名前は使わない。
const every = 330
export const phantomSounds = ['名を呼ぶ声', '誰かの祈り', '戸が軋む', '灯が消える'] as const

// 疲れと暗闇が聞かせる音。世界の記録には残さず、敵にも聞こえない。
export function whisper(g: Game, last: number): Noise | undefined {
  const p = g.player
  const dread = p.dread ?? 0
  if (dread < 50 || p.hp <= 0 || p.rest || last >= g.tick) return undefined
  const turn = Math.floor(g.tick / every)
  if (turn === Math.floor(last / every) || noise(turn, g.seed % 997) > dread / 130) return undefined
  // 振り返りたくなるよう、視界の外から聞かせる。
  const way = p.angle + Math.PI + (noise(turn, 41) - 0.5) * 2
  const far = 2.5 + noise(turn, 43) * 5
  return {
    x: p.x + Math.cos(way) * far,
    y: p.y + Math.sin(way) * far,
    floor: p.floor,
    tick: g.tick,
    name: phantomSounds[Math.floor(noise(turn, 47) * phantomSounds.length)]!,
    radius: 9,
  }
}
