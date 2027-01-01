import { wrap } from '../core/math.ts'
import { barred, type Offer } from '../sim/offers.ts'

export const keyOf = (o: Offer) => `${o.act}/${o.target}/${o.data ?? ''}`
const worth = (o: Offer) => o.score ?? 0
// 欠かせない行動、できる行動、できない行動の順に並べる。
const band = (o: Offer) => (o.main && !o.why ? 0 : barred(o) ? 2 : 1)
const banded = (list: Offer[]) => list.toSorted((a, b) => band(a) - band(b))
type Place = { layer: number; x: number; y: number; facing: number }
// 敵が迫っている間は出さない、落ち着いてからする行動。
const quiet = new Set(
  'body sinew nail burnBody store cargo dip fish nap make snare douse kindle mend fix camp build dig'.split(
    ' ',
  ),
)
// 今は危なくてできない行動。敵が迫っている間は、開かない戸と通れない道も含める。選べる行動に混ぜると、後ろに回って見えない。
export const denied = (list: readonly Offer[], isDoor: (id: string) => boolean, pressed: boolean) =>
  list.find((o) => o.unsafe || (pressed && !!o.why && (o.act === 'pass' || isDoor(o.target))))
// 行動の並び順。主人公が動くか向きを変えるまで、前の順を保つ。
// 相手が動いただけで先頭が入れ替わると、押した瞬間に別の行動をしてしまう。
export class Order {
  private keys: string[] = []
  private from: Place | undefined
  // 続けて板を打てない時は、直前の成功を材料不足の表示で打ち消さない。
  private finished: string | undefined
  boarded(target?: string) {
    this.finished = target
  }
  complete(o: Offer | undefined) {
    return o?.act === 'board' && o.target === this.finished && !!o.why
  }
  arrange(list: Offer[], h: Place, pressed = false) {
    list = list.filter((o) => !o.unsafe)
    if (pressed) list = list.filter((o) => !barred(o) && !quiet.has(o.act))
    if (this.finished && !list.some((o) => this.complete(o))) this.finished = undefined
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
      list = banded(list.toSorted((a, b) => at(a) - at(b)))
      // 一時的に消えた行動も、戻った時に同じ順へ置く。
      this.keys.push(...list.map(keyOf).filter((k) => !this.keys.includes(k)))
    } else {
      this.finished = undefined
      this.from = { layer: h.layer, x: h.x, y: h.y, facing: h.facing }
      list = banded(this.settle(list))
      this.keys = list.map(keyOf)
    }
    return list
  }
  // 並べ直しても、僅かな差なら前の順を保つ。半歩動くたびに行が入れ替わると、選べない。
  private settle(list: Offer[]) {
    const old = this.keys.flatMap((k) => list.find((o) => keyOf(o) === k) ?? []),
      out: Offer[] = []
    // 前からあった物は 0.45、新しい物は少しでも上回れば前へ出る。
    for (const o of [...old, ...list.filter((v) => !old.includes(v))]) {
      const need = old.includes(o) ? 0.45 : 0
      let i = out.length
      while (i > 0 && worth(o) - worth(out[i - 1]!) > need) i--
      out.splice(i, 0, o)
    }
    return out
  }
}
