import type { FoeDef } from '../data/foes.ts'
import type { View } from '../foes/sense.ts'
import type { Game } from '../game.ts'
import type { Foe } from '../state.ts'

export type BossBrain = (g: Game, f: Foe, d: FoeDef, v: View) => void
