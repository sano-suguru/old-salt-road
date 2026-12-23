// 通常の攻撃は止めず、巻き込む前に住人の名前を出す。
import design from '../../data/design.json' with { type: 'json' }
import { distance, type Actor, type Game, type Pos } from '../game/model'
import { living, angle, within } from '../game/strikes'
import { raycast } from '../game/airspace'
import { barrier } from '../world/space'

const people = new WeakMap<Game, { count: number; list: Actor[] }>()
export function atRisk(g: Game, aim: Pos & { z?: number }): Actor | undefined {
  const p = g.player
  if (p.ride || p.rest || p.hp <= 0) return undefined
  const held = p.items.find((s) => s.slot === 'hand' && s.wear !== 0)
  if (!held) return undefined
  const id = held.item === 'crudeKnife' ? 'knife' : held.item === 'crudeStaff' ? 'staff' : held.item
  const weapon = design.weapons.find((w) => w.id === id)
  if (!weapon || (weapon.kind === 'ranged' && !p.guard)) return undefined
  let group = people.get(g)
  if (!group || group.count !== g.actors.length) {
    group = { count: g.actors.length, list: g.actors.filter(living) }
    people.set(g, group)
  }
  const dir = p.combat?.swing || p.guard ? p.angle : angle(p, aim)
  for (const a of group.list) {
    if (a.hp <= 0 || p.floor !== a.floor) continue
    const d = distance(a, p)
    if (d > weapon.rangeM + 0.35) continue
    if (weapon.kind === 'melee') {
      if (d <= weapon.rangeM && within(p, a, dir, weapon.arcDeg!) && !barrier(g, p, a)) return a
    } else {
      const dx = Math.cos(dir),
        dy = Math.sin(dir)
      const along = dx * (a.x - p.x) + dy * (a.y - p.y)
      if (along <= 0) continue
      const rise = (along * ((aim.z ?? 1) - 1)) / Math.max(0.01, distance(p, aim))
      if (d * d - along * along + rise * rise > 0.35 * 0.35) continue
      const point = { x: p.x + along * dx, y: p.y + along * dy, floor: p.floor }
      if (raycast(g, p, point, 1, 1 + rise) > 1) return a
    }
  }
  return undefined
}
