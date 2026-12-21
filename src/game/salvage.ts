import { label, stack } from './catalog'
import { pos, uid, type Game, type Prop } from './model'
import { addProp } from '../world/space'

export function salvage(g: Game, b: Prop, item: string) {
  if (b.salvaged) return
  b.salvaged = true
  const material = stack(uid(g), item, 1, g.time)
  if (item === 'panel') material.frame = b.id
  addProp(g, {
    ...pos(b),
    id: uid(g),
    name: label(item),
    hp: 1,
    w: 0.4,
    h: 0.4,
    kind: 'bag',
    items: [material],
  })
}
