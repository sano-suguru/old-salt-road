import { gap } from '../world/space'
import type { Actor, Game, Prop } from './model'
import { postHeight, standing, wallTop } from './roofline'

// 飛行中の敵の足元を高さの基準とし、ドアの上を通る翼やエフェクトは開閉判定から除外する。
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
