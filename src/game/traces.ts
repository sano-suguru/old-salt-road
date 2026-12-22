import type { Game, Pos, Prop } from './model'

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
