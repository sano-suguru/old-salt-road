import type { Game, Noise, Pos } from './model'
import { surfaceAt } from '../world/rain'

// 接地した tick での床材と移動方向を使う。反響音の再生時とロード後には再利用しない。
const steps = new WeakMap<Pos, { ground: ReturnType<typeof surfaceAt>; angle: number }>()
export function tread(g: Game, n: Noise, from: Pos) {
  steps.set(n, { ground: surfaceAt(g, n), angle: Math.atan2(n.y - from.y, n.x - from.x) })
}
export function footMaterial(g: Game, p: Pos) {
  return steps.get(p)?.ground ?? surfaceAt(g, p)
}
export function footprint(n: Noise) {
  const step = steps.get(n)
  return step?.ground === 'mud' ? step.angle : undefined
}
