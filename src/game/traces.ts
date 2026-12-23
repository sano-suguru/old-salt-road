import type { Game, Noise, Pos, Prop } from './model'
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

export const traceLimit = 96
export type Material = 'blood' | 'metal' | 'wood' | 'stone'
type Stain = { face: Prop; u: number; v: number; side: number }
export type Contact = Pos & {
  material: Material | 'smoke'
  tick: number
  z: number
  angle: number
  // 飛沫が最初にぶつかる面までの水平距離。
  travel: number
  stain?: Stain
  roof?: Prop
}

// 22B。一度確定した命中を記録する。保存する足跡・物資や音の伝播から独立。
export const history = new WeakMap<Game, Contact[]>()
const empty: readonly Contact[] = []
export function contacts(g: Game): readonly Contact[] {
  return history.get(g) ?? empty
}
export function clearStains(g: Game, b: Prop) {
  if (b.hp) return
  const hits = history.get(g)
  if (!hits) return
  for (const hit of hits)
    if (hit.stain?.face === b) {
      delete hit.stain
      hit.travel = 0
    }
}
