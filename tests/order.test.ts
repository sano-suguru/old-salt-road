import { describe, expect, it } from 'vitest'
import { Lead, Order } from '../src/app/order.ts'
import type { Offer } from '../src/sim/offers.ts'

const offer = (act: string): Offer => ({
  act,
  target: act,
  text: act,
  p: { layer: 0, x: 0, y: 0, z: 0 },
})
const scored = (act: string, score: number) => ({ ...offer(act), score })
const at = { layer: 0, x: 5, y: 5, facing: 0 }
const acts = (l: Offer[]) => l.map((o) => o.act)
describe('行動の並び順', () => {
  it('最後の釘を使った直後だけ成功を残し、選び直しや移動で不足の表示に戻す', () => {
    const order = new Order()
    const board = offer('board')
    const more = { ...board, why: '釘が足りない' }
    const other = { ...more, target: '別の戸' }
    order.arrange([board], at)
    order.boarded(board.target)
    expect(order.arrange([more, other], at)).toEqual([more, other])
    expect(order.complete(more)).toBe(true)
    expect(order.complete(board)).toBe(false)
    expect(order.complete(other)).toBe(false)
    order.boarded()
    expect(order.complete(more)).toBe(false)
    order.boarded(board.target)
    order.arrange([more], { ...at, x: at.x + 1 })
    expect(order.complete(more)).toBe(false)
    order.boarded(board.target)
    order.arrange([board], at)
    expect(order.complete(more)).toBe(false)
  })
  it('立ち止まっている間は、相手が動いても先頭が入れ替わらず、増えた候補は後ろに付く', () => {
    const order = new Order()
    order.arrange([offer('talk'), offer('sleep')], at)
    expect(acts(order.arrange([offer('store'), offer('sleep'), offer('talk')], at))).toEqual([
      'talk',
      'sleep',
      'store',
    ])
    expect(acts(order.arrange([offer('sleep'), offer('store')], at))).toEqual(['sleep', 'store'])
  })
  it('一時的に消えた候補は、戻った時に元の順へ入る', () => {
    const order = new Order()
    order.arrange([offer('body'), offer('door'), offer('talk')], at)
    expect(acts(order.arrange([offer('talk'), offer('door')], at))).toEqual(['door', 'talk'])
    expect(acts(order.arrange([offer('talk'), offer('door'), offer('body')], at))).toEqual([
      'body',
      'door',
      'talk',
    ])
  })
  it('歩くか向きを変えると、並べ直す', () => {
    for (const to of [
      { ...at, x: 5.5 },
      { ...at, facing: 1 },
    ]) {
      const order = new Order()
      order.arrange([scored('talk', 2), scored('sleep', 1)], at)
      const next = order.arrange([scored('sleep', 2), scored('talk', 1)], to)
      expect(acts(next)).toEqual(['sleep', 'talk'])
    }
  })
  it('少し動いて並べ直しても、僅かな差なら先頭を保ち、はっきり近い物があれば替わる', () => {
    const order = new Order(),
      moved = { ...at, x: 5.5 }
    order.arrange([scored('store', 1), scored('douse', 0.9)], at)
    const near = order.arrange([scored('douse', 1.2), scored('store', 1)], moved)
    expect(acts(near)).toEqual(['store', 'douse'])
    const far = order.arrange([scored('douse', 1.8), scored('store', 1)], { ...at, x: 6 })
    expect(acts(far)).toEqual(['douse', 'store'])
  })
  it('半歩ずつ動いても、二番目より下の行も入れ替わらない', () => {
    const order = new Order()
    const at2 = (x: number, a: number, b: number) =>
      acts(order.arrange([scored('body', 2), scored('sleep', a), scored('camp', b)], { ...at, x }))
    expect(at2(5, 1, 0.9)).toEqual(['body', 'sleep', 'camp'])
    expect(at2(5.5, 0.9, 1.1)).toEqual(['body', 'sleep', 'camp'])
    expect(at2(6, 1.1, 0.9)).toEqual(['body', 'sleep', 'camp'])
    expect(at2(6.5, 0.2, 1.2)).toEqual(['body', 'camp', 'sleep'])
  })
  it('敵が迫っている間は、戸や逃げ道だけを残す', () => {
    const list = [offer('body'), offer('door'), { ...offer('pass'), why: '鍵がない' }]
    expect(acts(new Order().arrange(list, at, true))).toEqual(['door'])
    expect(new Order().arrange(list, at)).toHaveLength(3)
  })
})
describe('押した行動', () => {
  it('先頭が入れ替わった直後に押すと、それまで見えていた方を選ぶ', () => {
    const lead = new Lead(),
      list = [offer('door'), offer('body')]
    lead.show(offer('body'), 1)
    expect(lead.meant(list, 1.1)).toBeUndefined()
    // 敵が近づき、遺体を探る行動が下げられた。
    lead.show(offer('door'), 2)
    expect(lead.meant(list, 2.2)?.act).toBe('body')
    expect(lead.meant(list, 2.5)).toBeUndefined()
  })
  it('もうできない行動と、自分で選び直した後には働かない', () => {
    const lead = new Lead()
    lead.show(offer('body'), 1)
    lead.show(offer('door'), 2)
    expect(lead.meant([offer('door')], 2.1)).toBeUndefined()
    expect(lead.meant([offer('door'), { ...offer('body'), why: '空' }], 2.1)).toBeUndefined()
    lead.show(offer('talk'), 3, true)
    expect(lead.meant([offer('door'), offer('talk')], 3.1)).toBeUndefined()
  })
})
