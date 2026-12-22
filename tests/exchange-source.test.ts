import { expect, test } from 'vitest'
import { savedVillage } from './saveFixture'
import { actions } from '../src/game/life'
import { stack, transfer, work, recipes } from '../src/game/items'
import { parse } from '../src/save/check'
import type { Prop } from '../src/game/model'

function setup(name: string) {
  const g = savedVillage()
  const a = g.actors[0]!
  Object.assign(a, { name, hp: 60, x: g.spawn.x + 1 })
  g.props = []
  g.player.items = g.player.items.filter((s) => s.slot === 'bag')
  const offer = () => actions(g, a)[1]!
  const drop = (id: string, item: string, count = 1) => {
    g.player.items.push(stack(id, item, count, g.time))
    transfer(g, id, null)
    return g.props.at(-1)!
  }
  return { g, a, offer, drop }
}

test('11A　同じ重量の足元のパンを別の袋で渡さない。選び直せば成立し、保存しても一度だけ', () => {
  const { g, a, offer, drop } = setup('渡守')
  const first = drop('left', 'bread')
  const shown = offer()
  // 足元の同じ一食を拾って置き直す。袋のIDだけが変わる。
  transfer(g, 'left', first)
  transfer(g, 'left', null)
  const second = g.props.at(-1)!
  expect(first.id).not.toBe(second.id)
  expect(shown.name).toBe(offer().name)
  shown.start()
  expect(g.notice).toContain('選び直')
  expect(a.traded).toBeUndefined()
  expect(second.items[0]?.id).toBe('left')
  const retry = offer()
  retry.start()
  retry.start()
  const after = parse(JSON.stringify(g))
  expect(after.actors[0]?.traded).toBe(0)
  expect(after.props).toHaveLength(0)
  expect(after.player.items.find((s) => s.item === 'rope')?.count).toBe(2)
})

test('11A　同じ袋と同じ期限でも、別の束を渡さない', () => {
  const { g, a, offer, drop } = setup('渡守')
  const bag = drop('first', 'bread')
  const shown = offer()
  bag.items = [stack('second', 'bread', 1, g.time)]
  expect(shown.name).toBe(offer().name)
  shown.start()
  expect(a.traded).toBeUndefined()
  expect(bag.items[0]?.id).toBe('second')
})

test('11A　板の受け渡しで同じ三枚でも各束の枚数が変わったら車輪を受け取らない', () => {
  const { g, a, offer, drop } = setup('車大工')
  const left = drop('left', 'plank', 2).items[0]!
  const right = drop('right', 'plank').items[0]!
  const shown = offer()
  left.count = 1
  right.count = 2
  expect(shown.name).toBe(offer().name)
  shown.start()
  expect(a.traded).toBeUndefined()
  expect(g.props).toHaveLength(2)
  expect(g.player.items.some((s) => s.item === 'wheel')).toBe(false)
  offer().start()
  expect(a.traded).toBe(0)
})

test('11A　焼き魚の同じ束で一尾が期限を迎えても、新しい一尾を勝手に渡さない', () => {
  const { g, a, offer } = setup('炭焼き')
  const fish = { ...stack('fish', 'cooked', 2), expires: [g.time + 1, g.time + 30] }
  g.player.items.push(fish)
  const shown = offer()
  g.time++
  expect(shown.name).toBe(offer().name)
  shown.start()
  expect(a.traded).toBeUndefined()
  expect(g.player.items).toContainEqual(fish)
  offer().start()
  expect(a.traded).toBe(0)
  expect(g.player.items.find((s) => s.item === 'cooked')?.expires).toEqual([g.time])
})

test('11A　使わない予備が傷んでも渡すパンが変わらなければ交換できる', () => {
  const { g, a, offer } = setup('渡守')
  const bread = stack('bread', 'bread')
  const roast = { ...stack('roast', 'roast'), expires: [g.time + 1] }
  g.player.items.push(bread, roast)
  const shown = offer()
  g.time++
  shown.start()
  expect(a.traded).toBe(0)
  expect(g.player.items).toContainEqual(roast)
  expect(g.player.items.some((s) => s.item === 'bread')).toBe(false)
})

for (const [meal, item, ticks] of [
  ['肉を干す', 'raw', 7200],
  ['焼き肉', 'raw', 180],
  ['焼き魚', 'fish', 180],
  ['パン', 'flour', 240],
] as const)
  test('09A　「' + meal + '」を選ぶ間に足元の食材が傷んだら選び直す', () => {
    const { g, drop } = setup('渡守')
    const h: Prop = {
      ...g.spawn,
      id: 'oven',
      kind: 'hearth',
      name: '炉',
      hp: 60,
      w: 1,
      h: 1,
      items: [],
      fuel: g.time + 7200,
    }
    g.props.push(h, { ...h, id: 'roof', kind: 'roof', name: '屋根', items: [] })
    const bag = drop('ingredient', item, 2)
    bag.items[0]!.expires = [g.time + 1, g.time + 7200]
    g.player.items.push(stack('fuel', 'wood'), { ...stack('water', 'flask'), water: 1 })
    const task = () => recipes(g, h).find((o) => o.name.startsWith(meal))!
    const shown = task()
    g.time++
    expect(shown.name).toBe(task().name)
    shown.start()
    expect(work(g)).toBeUndefined()
    expect(h.stage).toBeUndefined()
    expect(bag.items[0]?.count).toBe(2)
    expect(g.notice).toContain('選び直')
    task().start()
    expect(work(g)?.total ?? h.stage).toBe(ticks)
  })
