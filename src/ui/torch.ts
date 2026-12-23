import type { Stack } from '../game/model'

// 新品にだけ期限がない。雨で消えたものも、使い切ったものも再点火できない。
export function torchState(s: Stack, time: number) {
  if (s.item === 'candle' || s.item === 'tallow')
    return (s.litUntil ?? 0) > time ? '点灯中' : undefined
  if (s.item !== 'torch') return undefined
  return s.litUntil === undefined ? '新品' : s.litUntil > time ? '点灯中' : '使用済み'
}
export function torchMinutes(s: Stack, time: number) {
  return Math.max(0, Math.ceil(((s.litUntil ?? 0) - time) / 60))
}
