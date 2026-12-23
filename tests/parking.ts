import { construct } from '../src/game/build'
import { stack, transfer } from '../src/game/items'
import { pos, type Game } from '../src/game/model'
import { step } from '../src/game/simulation'
import { transport } from '../src/game/transport'
import { addProp } from '../src/world/space'

// 種518・ローデンの町。初期位置から東へ3 tick押して手を放し、すぐ脇に床を一枚敷く。
export function parkCart(g: Game) {
  const cart = g.props.find((b) => b.kind === 'cart' && b.x > 1000)!
  const { x, y } = cart
  Object.assign(cart, { stage: 1, hp: 60 })
  Object.assign(g.player, { x: x - 1.25, y })
  transfer(g, 'start-axe', null)
  transport(g, cart)
    .find((o) => o.name.includes('握る'))!
    .start()
  const input = { x: 1, y: 0, run: false, push: false, attack: false, guard: false, aim: g.spawn }
  for (let n = 0; n < 3; n++) step(g, input)
  transport(g, cart)
    .find((o) => o.name.includes('放す'))!
    .start()
  Object.assign(g.player, { x: x + 2.4, y })
  g.player.items = [{ ...stack('tool', 'mallet'), slot: 'hand' }]
  const materials = {
    ...pos(g.player),
    kind: 'bag' as const,
    w: 0.35,
    h: 0.35,
    hp: 1,
    items: [stack('boards', 'plank', 2), stack('boards2', 'plank', 2), stack('nails', 'nail', 2)],
    id: 'pool',
    name: '置いた荷',
  }
  addProp(g, materials)
  const at = { x: x + 1.5, y, floor: 0 }
  construct(g, 'floor', at, 0)
  input.x = 0
  for (let n = 0; n < 120; n++) step(g, input)
  return { g, cart, materials, at }
}
