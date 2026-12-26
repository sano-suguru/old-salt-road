import { wrap } from '../core/math.ts'
import type { Offer } from '../sim/offers.ts'

export const keyOf = (o: Offer) => `${o.act}/${o.target}/${o.data ?? ''}`
type Place = { layer: number; x: number; y: number; facing: number }
// 敵が迫っている間は出さない、落ち着いてからする行動。
const quiet = new Set(
  'body nail store dip fish nap make snare douse kindle mend fix camp build dig'.split(' '),
)
// 行動の並び順。主人公が動くか向きを変えるまで、前の順を保つ。
// 相手が動いただけで先頭が入れ替わると、押した瞬間に別の行動をしてしまう。
export class Order {
  private keys: string[] = []
  private from: Place | undefined
  arrange(list: Offer[], h: Place, pressed = false) {
    if (pressed) list = list.filter((o) => !o.why && !quiet.has(o.act))
    const { from } = this
    if (
      from &&
      from.layer === h.layer &&
      Math.hypot(from.x - h.x, from.y - h.y) < 0.4 &&
      Math.abs(wrap(from.facing - h.facing)) < 0.5
    ) {
      const at = (o: Offer) => {
        const i = this.keys.indexOf(keyOf(o))
        return i < 0 ? this.keys.length : i
      }
      list = list.toSorted((a, b) => at(a) - at(b))
      // 一時的に消えた行動も、戻った時に同じ順へ置く。
      this.keys.push(...list.map(keyOf).filter((k) => !this.keys.includes(k)))
    } else {
      this.from = { layer: h.layer, x: h.x, y: h.y, facing: h.facing }
      // 並べ直しても、僅かな差なら先頭を保つ。少し動いただけで行動が変わらないようにする。
      const [top] = list,
        old = list.find((o) => keyOf(o) === this.keys[0])
      if (top && old && old !== top && (top.score ?? Infinity) - (old.score ?? 0) < 0.45)
        list = [old, ...list.filter((o) => o !== old)]
      this.keys = list.map(keyOf)
    }
    return list
  }
}
