import { ailments, condition } from '../game/wording'
import { label } from '../game/items'
import type { Game } from '../game/model'

const hold = 150
// 体と手元の変化を、変わった時だけ短く出す。続いている不調は姿勢と画面で伝える。
export class Whisper {
  private known = new Set<string>()
  private shown = new Map<string, number>()
  reset(g: Game) {
    this.known = new Set(signs(g))
    this.shown.clear()
    // 途中から始めた時は、忘れているかもしれない不調を一度だけ知らせる。
    if (g.tick) for (const text of this.known) this.shown.set(text, g.tick + hold)
  }
  update(g: Game) {
    const now = signs(g)
    for (const text of now) if (!this.known.has(text)) this.shown.set(text, g.tick + hold)
    this.known = new Set(now)
    for (const [text, until] of this.shown)
      if (g.tick >= until || !this.known.has(text)) this.shown.delete(text)
    return [...this.shown.keys()].slice(0, 3)
  }
}
function signs(g: Game) {
  const p = g.player
  const list = ailments(p)
  for (const s of p.items) {
    if (s.slot !== 'hand' && s.slot !== 'off') continue
    const state = condition(s)
    if (state) list.push(label(s.item) + '　' + state)
  }
  return list
}
