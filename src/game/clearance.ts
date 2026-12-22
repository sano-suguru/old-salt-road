import { gap } from '../world/space'
import type { Actor, Game, Prop } from './model'
import { postHeight, standing, wallTop } from './roofline'

// 21C。高さは飛行体の足元から。真上の翼や光は戸を押さえない。
export function inReach(a: Actor, high: number) {
  return a.hp > 0 && a.name !== '鬼火' && (a.z ?? 0) <= high
}

export function inWay(g: Game, b: Prop, radius: number) {
  const high =
    b.kind === 'post'
      ? postHeight(b)
      : b.kind === 'wall' || b.kind === 'door' || b.kind === 'window'
        ? wallTop
        : standing
  return (
    (g.player.hp > 0 && gap(g.player, b) < radius) ||
    g.actors.some((a) => inReach(a, high) && gap(a, b) < radius)
  )
}
