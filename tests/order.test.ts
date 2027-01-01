import { describe, expect, it } from 'vitest'
import { denied, Order } from '../src/app/order.ts'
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
const isDoor = (id: string) => id.startsWith('door/')
describe('今は危なくてできない行動', () => {
  const talk = { ...offer('talk'), why: '敵が迫っている', unsafe: true },
    locked = { ...offer('none'), target: 'door/1', why: '鍵が掛かっている' }
  it('選べる行動には混ぜず、分けて出す', () => {
    const list = [offer('door'), talk]
    for (const pressed of [true, false]) {
      expect(acts(new Order().arrange(list, at, pressed))).toEqual(['door'])
      expect(denied(list, isDoor, pressed)).toBe(talk)
    }
  })
  it('敵が迫っている間は、開かない戸と通れない道の理由も出す', () => {
    const shut = { ...offer('pass'), why: '鍵がない' },
      nail = { ...offer('nail'), why: '金槌がない' }
    expect(denied([nail, locked], isDoor, true)).toBe(locked)
    expect(denied([nail, shut], isDoor, true)).toBe(shut)
    expect(denied([nail, locked, shut], isDoor, false)).toBeUndefined()
  })
})
describe('欠かせない行動', () => {
  const heart = { ...offer('deed'), main: true }
  const nail = { ...offer('nail'), why: '金槌がない' }
  it('立ち止まったまま後から届いても、前からあった行動より先に出す', () => {
    const order = new Order()
    order.arrange([nail, offer('burnBody')], at)
    expect(acts(order.arrange([nail, offer('burnBody'), heart], at))).toEqual([
      'deed',
      'burnBody',
      'nail',
    ])
  })
  it('まだできない間は、できる行動の後に出す', () => {
    const far = { ...offer('land'), main: true, why: '岸が遠い' }
    expect(acts(new Order().arrange([far, offer('cargo')], at))).toEqual(['cargo', 'land'])
  })
  it('追われている間も、眠れない理由は寝床で出す', () => {
    const rest = { ...offer('rest'), why: '北に、何かいる' }
    expect(acts(new Order().arrange([rest, nail], at, true))).toEqual(['rest'])
    expect(acts(new Order().arrange([rest, offer('douse')], at))[0]).toBe('rest')
  })
})
