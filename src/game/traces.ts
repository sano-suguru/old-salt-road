import type { Game, Pos, Prop } from './model'

export const traceLimit = 96
export type Material = 'blood' | 'metal' | 'wood' | 'stone'
export type Contact = Pos & {
  material: Material | 'smoke'
  tick: number
  z: number
  angle: number
  // 飛沫が最初にぶつかる面までの水平距離。
  travel: number
  roof?: Prop
}

// 命中エフェクトはセーブ対象の足跡やアイテム、音の伝播から独立して扱う。
export const history = new WeakMap<Game, Contact[]>()
const empty: readonly Contact[] = []
export function contacts(g: Game): readonly Contact[] {
  return history.get(g) ?? empty
}
