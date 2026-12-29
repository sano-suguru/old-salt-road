import { itemOf } from './data/items.ts'
import type { Game } from './game.ts'
import type { Pos } from '../world/site.ts'
import { rate } from './state.ts'

// 島へ降ろされた直後。武器は舟から足元へ投げられ、舟はそのまま沖へ戻る。
// 投げてから落ちるまで、舟が離れ始めるまで、見えなくなるまで（tick）。
export const cast = { throw: 0.6 * rate, land: 1.2 * rate, leave: 2.5 * rate, gone: 44 * rate }
// 離れる前の舟の中心と、舟の上で武器を放す所。
export const berth = { x: -5.35, y: 0 }
export const bow = { x: 3.1, y: -0.2 }
// 降りた所から見た、武器の落ちる所。
const spots = [
  { x: 1.25, y: -0.35 },
  { x: 0.95, y: 0.6 },
]
export const landingOf = (p: Pos, i: number): Pos => ({
  ...p,
  x: p.x + spots[i]!.x,
  y: p.y + spots[i]!.y,
})
export function maroon(g: Game) {
  const h = g.state.hero,
    arms = h.right ? [h.right] : []
  delete h.right
  if (h.left && itemOf(h.left.id).shield) {
    arms.push(h.left)
    delete h.left
  }
  const { layer, x, y, z } = h
  g.state.ashore = { since: g.tick, arms, layer, x, y, z }
}
export function ashore(g: Game) {
  const { state } = g,
    a = state.ashore
  if (!a) return
  const t = g.tick - a.since
  if (t === cast.throw && a.arms.length)
    g.sound(
      'chain',
      { layer: a.layer, x: a.x + berth.x + bow.x, y: a.y + berth.y + bow.y, z: 1.25 },
      0,
    )
  if (t >= cast.land && a.arms.length) {
    for (const [i, stack] of a.arms.entries()) {
      const p = landingOf(a, i)
      state.drops.push({
        id: g.nextId(),
        layer: p.layer,
        x: p.x,
        y: p.y,
        z: g.space.stand(p.layer, p.x, p.y, p.z),
        stack,
        since: state.time,
      })
    }
    const wood = itemOf(a.arms[0]!.id).weapon?.held === 'bow'
    g.sound('cast', landingOf(a, 0), 5, { stuff: wood ? 'wood' : 'metal', hush: true })
    a.arms = []
  }
  if (t > cast.gone) delete state.ashore
}
