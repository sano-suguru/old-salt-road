import { itemOf } from './data/items.ts'
import type { Game } from './game.ts'
import { smooth } from '../core/math.ts'
import type { Pos } from '../world/site.ts'
import { laid } from './pick.ts'
import { rate, type Stack } from './state.ts'

// 島へ降ろされた直後。武器は舟から足元へ投げられ、舟はそのまま沖へ戻る。
// 投げてから落ちるまで、舟が離れ始めるまで、見えなくなるまで（tick）。
export const cast = { throw: 0.6 * rate, land: 1.2 * rate, leave: 2.5 * rate, gone: 44 * rate }
// 離れる前の舟の中心と、舟の上で武器を放す所。
export const berth = { x: -5.35, y: 0 }
export const bow = { x: 3.1, y: -0.2 }
// 離れていく舟の中心と向き。押し出してから、ゆっくり速さが乗る。
export function skiffAt(a: Pos, off: number) {
  const far = 1.05 * (off - 2.4 * (1 - Math.exp(-off / 2.4))),
    turn = 0.16 * smooth(3, 26, off)
  return {
    x: a.x + berth.x - far * Math.cos(turn * 0.5),
    y: a.y + berth.y - far * Math.sin(turn * 0.5),
    turn,
    far,
  }
}
// 渡し守が水を押す間隔と、舟が離れてから最初に押すまで（秒）。
export const stroke = { every: 4.8, first: 1.2 }
// 降りた所から見た、武器の落ちる所と、刃先の向き。柄を手前に向ける。
const spots = [
  { x: 1.25, y: -0.35, point: -0.7 },
  { x: 0.95, y: 0.6, point: 0.9 },
]
export const landingOf = (p: Pos, i: number): Pos => ({
  ...p,
  x: p.x + spots[i]!.x,
  y: p.y + spots[i]!.y,
})
export const restOf = (s: Stack, i: number) => laid(s.id, spots[i]!.point)
// 水を押す音が届く、舟までの距離（m）。
const heard = 24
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
        turn: restOf(stack, i),
      })
    }
    const wood = itemOf(a.arms[0]!.id).weapon?.held === 'bow'
    g.sound('cast', landingOf(a, 0), 5, { stuff: wood ? 'wood' : 'metal', hush: true })
    a.arms = []
  }
  // 渡し守は何も言わない。水を押す音だけが遠ざかる。
  const off = (t - cast.leave) / rate,
    boat = skiffAt(a, off)
  if (
    off > 0 &&
    boat.far < heard &&
    (t - cast.leave) % Math.round(stroke.every * rate) === Math.round(stroke.first * rate)
  )
    g.sound('oar', { layer: a.layer, x: boat.x, y: boat.y, z: 0.2 }, 0, { far: heard + 12 })
  if (t > cast.gone) delete state.ashore
}
