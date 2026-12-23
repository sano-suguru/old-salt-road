import * as catalog from '../src/game/catalog'
import { advanceHinges } from '../src/game/hinges'
import type { Game, Job, Land, Prop } from '../src/game/model'
import * as simulation from '../src/game/simulation'
import { kit } from './outfit'

export * from '../src/game/simulation'
export { kit }

// 旅を続けて装備を整えた昼の世界。
export function start(land: Land, seed: number, job: Job): Game {
  const g = simulation.start(land, seed, job)
  g.time = 14 * 3600
  g.player.items = kit(job)
  return g
}
// 戸が開き切った後を調べる試験で使う。開く途中の動きは nightfall で調べる。
export function door(g: Game, b: Prop) {
  simulation.door(g, b)
  swung(g)
}
export function swung(g: Game) {
  for (const h of g.hinges ?? []) h.until = g.tick
  advanceHinges(g)
}
// 死者が持ち場を離れ、見つけた者を追う時間。灯りを持つ者は12 m先から見える。
export function night(g: Game, lit = false) {
  g.time = 22 * 3600
  if (lit) {
    g.player.items = g.player.items.filter((s) => s.slot !== 'off')
    g.player.items.push({
      ...catalog.stack('lit', 'torch'),
      slot: 'off',
      litUntil: g.time + 3600,
    })
  }
  return g
}
