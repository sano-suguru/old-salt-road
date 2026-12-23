import type { Game, Noise, Pos } from './model'
import { surfaceAt } from '../world/rain'

// 20C・22B。足が着いた刻の材質と進んだ向き。格子の反響や再読込には持ち越さない。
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
