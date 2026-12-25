import type { FoeDef } from '../data/foes.ts'
import type { View } from '../foes/sense.ts'
import type { Game } from '../game.ts'
import type { Foe } from '../state.ts'
import { blackKnight } from './knight.ts'

// ボスの動き。体力を削る以外の対処法は、地域の仕掛けと flags で結ぶ。
export const bossBrains: Record<string, (g: Game, f: Foe, d: FoeDef, v: View) => void> = {
  blackKnight,
}
