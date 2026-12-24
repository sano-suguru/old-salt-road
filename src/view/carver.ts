import type { Game } from '../game/model'
import { parts } from './anatomy'
import { harvest, type Goods } from './carvings'
import { figure, formOf } from './figures'
import { heroine, likeness } from './likeness'
import { Paint } from './paint'

const paint = new Paint()
// 視界に入る前に、一人が使う断面をすべて彫る。握り替える手と、獣に変わった姿も含める。
// ほかに誰もいない世界を渡すと、主人公の体と装備を彫る。
export function carve(g: Game): Goods {
  const a = g.actors[0]
  const { x, y } = a ?? g.player
  return harvest(() => {
    paint.start({ x, y, k: 32, angle: 30, alpha: 0, low: false }, 0)
    if (!a) {
      figure(paint, g, g.player, false)
      Object.values(parts(heroine(g.player).build))
      return
    }
    for (const beast of a.name === '人狼' ? [false, true] : [!!a.combat?.beast]) {
      const shown = { ...a, hp: Math.max(1, a.hp), combat: { ...a.combat, beast } }
      figure(paint, g, shown, true)
      if (formOf(shown) === 'person' && a.name !== '鬼火') Object.values(parts(likeness(a).build))
    }
  })
}
