import type { Game } from '../game/model'
import { parts } from './anatomy'
import { harvest, type Goods } from './carvings'
import { figure, formOf } from './figures'
import { likeness } from './likeness'
import { Paint } from './paint'

const paint = new Paint()
// 視界に入る前に、一人が使う断面をすべて彫る。握り替える手と、獣に変わった姿も含める。
export function carve(g: Game): Goods {
  const a = g.actors[0]!
  return harvest(() => {
    paint.start({ x: a.x, y: a.y, k: 32, angle: 30, alpha: 0, low: false }, 0)
    for (const beast of a.name === '人狼' ? [false, true] : [!!a.combat?.beast]) {
      const shown = { ...a, hp: Math.max(1, a.hp), combat: { ...a.combat, beast } }
      figure(paint, g, shown, true)
      if (formOf(shown) === 'person' && a.name !== '鬼火') Object.values(parts(likeness(a).build))
    }
  })
}
