import { generatorVersion } from '../src/world/version'
import { savedVillage } from './saveFixture'
import type { Game, Prop } from '../src/game/model'
import { at } from '../src/world/terrain'
import { addProp } from '../src/world/space'
export function court(air = false) {
  const g = savedVillage()
  g.generatorVersion = generatorVersion
  const a = g.actors[0]!
  g.props = []
  g.time = (air ? 15 : 22) * 3600
  a.name = air ? 'ワイバーン' : 'ガーゴイル'
  a.hp = air ? 200 : 62
  a.z = air ? 6 : 0
  a.combat = { flight: { phase: air ? 'cruise' : 'land', route: 0, progress: 0 } }
  g.player.items = []
  g.player.x = air ? 520 : 510.7
  return { g, a }
}

export function part(
  g: Game,
  id: string,
  kind: Prop['kind'],
  x: number,
  y: number,
  w = 0.24,
  h = 0.24,
) {
  const item: Prop = {
    ...at(x, y),
    id,
    name: kind === 'post' ? '軒柱' : '石造り',
    kind,
    w,
    h,
    hp: 60,
    items: [],
  }
  addProp(g, item)
  return item
}
