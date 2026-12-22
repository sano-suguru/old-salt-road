import { pile, subject } from '../src/ui/interact'
import { expect, it } from 'vitest'
import { description, stack } from '../src/game/catalog'
import { transfer } from '../src/game/inventory'
import { type Prop } from '../src/game/model'
import { figure } from '../src/view/figures'
import { goods, Loads } from '../src/view/goods'
import { recovered } from '../src/view/missiles'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import { samples } from './goodsFixture'
import { savedVillage } from './saveFixture'

function bundle(...items: string[]): Prop {
  return {
    id: '荷',
    kind: 'bag',
    name: '置いた荷',
    x: 0,
    y: 0,
    floor: 0,
    w: 0.35,
    h: 0.35,
    hp: 1,
    items: items.map((id, i) => stack('荷' + i, id)),
  }
}

const camera = { x: 0, y: 0, k: 16, angle: 30, alpha: 0, low: true }
function frame(angle = 30) {
  const p = new Paint()
  p.start({ ...camera, angle }, 0)
  return p
}
const image = (p: Paint) => p.data.slice(0, p.count * 28)

it('24 全品の床置きはどの方角も有限で、同じ袋の形を使い回さない', () => {
  const g = savedVillage()
  const p = frame()
  expect(new Set(samples).size).toBe(63)
  for (const angle of [30, 120, 210, 300]) {
    const seen = new Set()
    for (const id of samples) {
      p.start({ ...camera, angle }, 0)
      const b = bundle(id)
      const before = JSON.stringify(b)
      prop(p, g, b, undefined, false)
      expect(JSON.stringify(b)).toBe(before)
      expect(p.count, id).toBeGreaterThan(0)
      const data = image(p)
      expect(data.every(Number.isFinite), id).toBe(true)
      expect(seen.has(data.join(',')), id).toBe(false)
      seen.add(data.join(','))
    }
  }
})

const floorImage = (b: Prop) => {
  const p = frame()
  expect(goods(p, b)).toBe(true)
  return image(p)
}

it('24 解体品と採集品を品目で描き、同種の束は合計で板を重ねる', () => {
  const one = bundle('plank')
  const two = bundle('plank', 'plank')
  expect(floorImage({ ...one, name: '板' })).toEqual(floorImage(one))
  expect(floorImage({ ...one, name: '板' })).not.toEqual(floorImage(two))
  one.items[0]!.count = 2
  expect(floorImage(one)).toEqual(floorImage(two))
  expect(floorImage({ ...bundle('grain'), name: '穀物' })).toEqual(floorImage(bundle('grain')))
})

it('24 死亡袋・遺品・古い包みと混在する荷は袋のまま。空になると消える', () => {
  const g = savedVillage()
  const show = (b: Prop) => {
    const p = frame()
    prop(p, g, b, undefined, false)
    return image(p)
  }
  const mixed = show(bundle('apple', 'bread'))
  expect(mixed.length).toBeGreaterThan(0)
  expect(show(bundle())).toHaveLength(0)
  for (const name of ['死亡袋', '古い包み', '遺品'])
    expect(show({ ...bundle('wheel'), name })).toEqual(mixed)
  expect(show(bundle('wheel'))).not.toEqual(mixed)
})

it('20C 刺さった弾は向きと高さを保ち、武器の床絵を重ねない', () => {
  const g = savedVillage()
  for (const item of ['arrow', 'bolt', 'javelin']) {
    const b = { ...bundle(item), angle: 1.3, shaft: 1.52 }
    const ref = frame(),
      p = frame()
    expect(recovered(ref, g, b)).toBe(true)
    prop(p, g, b, undefined, false)
    expect(image(p)).toEqual(image(ref))
    expect(goods(frame(), b)).toBe(false)
  }
})

it('24 板、戸板、丸太、車輪は拾うと両手へ戻り、手持ちの絵は金槌二種を含め別々', () => {
  const g = savedVillage()
  const hero = g.player
  const seen = new Set<string>()
  for (const id of ['log', 'panel', 'plank', 'wheel', 'mallet', 'crudeMallet']) {
    hero.items = [{ ...stack('him', id), slot: 'hand' }]
    const hand = (crouch: boolean) => {
      hero.crouch = crouch
      const p = frame()
      figure(p, g, hero, false)
      return image(p).join(',')
    }
    const holding = hand(false)
    expect(seen.has(holding), id).toBe(false)
    seen.add(holding)
    expect(hand(true)).not.toEqual(holding)
    transfer(g, 'him', null)
    const b = g.props.at(-1)!
    expect(b.items[0]?.item).toBe(id)
    expect(hand(false)).not.toEqual(holding)
    if (!description(id).bulky) continue
    transfer(g, 'him', b)
    expect(hero.items[0]).toMatchObject({ slot: 'hand', item: id })
    expect(hand(false)).toEqual(holding)
  }
})

it('06 同じ場所の荷を並べても、各束の位置と所有先は変えず一つずつ選べる', () => {
  const wood = bundle('panel'),
    apple = bundle('apple'),
    bread = bundle('bread', 'bread')
  const boxes = [
    wood,
    apple,
    bread,
    { ...bundle('fish'), floor: -1 },
    { ...bundle('rope'), x: 0.1 },
  ]
  const copy = structuredClone(boxes)
  expect(pile(boxes)).toEqual([wood, apple, bread])
  expect(subject(bread)).toBe('パン×2')
  expect(subject(bundle('fish', 'bread'))).toBe('魚×1 ほか')
  expect(subject({ ...wood, name: '死亡袋' })).toBe('死亡袋')
  const loads = new Loads()
  const capture = (order: Prop[]) => {
    const p = frame()
    for (const b of order) loads.add(b)
    loads.draw(p)
    return image(p)
  }
  expect(capture([wood, apple, bread])).toEqual(capture([bread, apple, wood]))
  expect(capture([])).toHaveLength(0)
  expect(capture([bread])).toEqual(floorImage(bread))
  expect(capture([bread, apple, wood, bundle('pot')])).not.toEqual(capture([wood]))
  expect(boxes).toEqual(copy)
})
