import type { Stack } from '../game/model'
import { burning } from '../game/catalog'
import { glow } from '../game/wording'

// 新品にだけ期限がない。雨で消えたものも、使い切ったものも再点火できない。
export function torchState(s: Stack, time: number) {
  const left = (s.litUntil ?? 0) - time
  const lit = () => glow(left, burning[s.item]!)
  if (s.item === 'candle' || s.item === 'tallow') return left > 0 ? lit() : undefined
  if (s.item !== 'torch') return undefined
  return s.litUntil === undefined ? '乾いている' : left > 0 ? lit() : '燃えさし'
}
