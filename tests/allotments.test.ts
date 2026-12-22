import { expect, test } from 'vitest'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { allotments, distribute, furnish, type Interior } from '../src/world/interiors'
import { at } from '../src/world/terrain'
import { checkRations } from './rations'
import { valley518 } from './valleyFixture'

type Draw = (id: string, purpose: string) => number
function room(name: string, i: number, raided: boolean, draw: Draw, area = 'D') {
  const id = area + '-h' + (i + 5)
  let n = 0
  return furnish(
    { id, name, ...at(480 + i * 14, 1502), w: 7, h: 7 },
    1,
    i === 0,
    raided ? 'raid' : 'intact',
    (kind, label, x, y, w, h) => ({
      id: id + '-' + n++,
      kind,
      name: label,
      ...at(x, y),
      w,
      h,
      hp: 1,
      items: [],
    }),
    draw,
  )
}
const contents = (r: Interior) => r.containers.flatMap((b) => b.items)

test('14・24B　詰所の矢6と太矢4は別の品の予算を食わず、同じ品を追加で配らない', () => {
  for (const choice of ['arrow', 'bolt', 'pack']) {
    const draw: Draw = (_, key) => (key === 'stock-' + choice ? 0.01 : 0.8)
    const watch = room('詰所', 0, true, draw)
    const { budget } = allotments([watch], draw)
    expect(budget.get('arrow')).toEqual({ fixed: 6, total: 6 })
    expect(budget.get('bolt')).toEqual({ fixed: 4, total: 4 })
    const rack = structuredClone(watch.shelf.items)
    distribute([watch], draw)
    expect(watch.shelf.items.slice(0, 4)).toEqual(rack)
    const items = contents(watch)
    expect(items.filter((s) => s.item === 'pack')).toHaveLength(choice === 'pack' ? 1 : 0)
    expect(new Set(items.map((s) => s.item)).size).toBe(items.length)
  }
})

const drawStore: Draw = (id, key) => {
  if (key === 'budget-stock') return 0
  if (key === 'stock-rope' || key === 'stock-iron') return 0.1 + (Number(id.at(-1)) - 5) * 0.03
  return 0.9
}
function stores(east: boolean, reverse = false) {
  const group = [0, 1, 2, 3].map((i) => room('倉庫', i, east === i >= 2, drawStore, 'E'))
  if (reverse) for (const r of group) r.containers.reverse()
  distribute(reverse ? group.toReversed() : group, drawStore)
  if (reverse) for (const r of group) r.containers.reverse()
  return group.map(contents)
}

test('14　倉庫の被害が逆になると鉄片と縄の所在だけが変わり、品目ごとの個数は動かない', () => {
  const east = stores(true),
    west = stores(false)
  expect(stores(true, true)).toEqual(east)
  for (const item of ['rope', 'iron']) {
    const n = (items: ReturnType<typeof contents>) => items.find((s) => s.item === item)?.count ?? 0
    expect(east.map(n)).toEqual([1, 1, 0, 0])
    expect(west.map(n)).toEqual([0, 0, 1, 1])
  }
})

const drawSite: Draw = () => 0.3
test('14　道具棚のない作業場で、部屋の候補と合わない寝箱は空のまま', () => {
  const shed = room('作業場', 1, false, drawSite)
  shed.shelf.name = '寝箱'
  shed.containers = [shed.shelf]
  distribute([shed], drawSite)
  expect(contents(shed)).toEqual([])
})

test('16A　同じ用途の隣接区画でも、地域をまたいで工具や資材を融通しない', () => {
  const sites = () => ['A', 'B'].map((area) => room('作業場', 1, false, drawSite, area))
  const together = sites(),
    separate = sites()
  distribute(together, drawSite)
  for (const r of separate) distribute([r], drawSite)
  expect(together).toEqual(separate)
})

test('14・15・23　総数の合う矢と太矢の入れ替え、余分な包帯を検出。旧版の旅袋は補充しない', () => {
  const g = start(valley518(), 518, '従士')
  checkRations({ ...g, houses: g.houses.toReversed(), props: g.props.toReversed() }, 518)
  const items = (id: string) => g.props.find((b) => b.id === id)!.items
  const rack = items('D-h5-32')
  const arrows = rack.find((s) => s.item === 'arrow')!
  const bolts = rack.find((s) => s.item === 'bolt')!
  arrows.count++
  bolts.count--
  expect(() => checkRations(g, 518)).toThrow('品目別予算')
  arrows.count--
  bolts.count++
  const spare = g.props
    .flatMap((b) => b.items)
    .find((s) => s.item === 'bandage' && s.id.startsWith('D-h'))!
  spare.count++
  expect(() => checkRations(g, 518)).toThrow('予備の包帯')
  spare.count--
  const bag = items('D-h5-36')
  expect(bag.map((s) => s.item)).toEqual(['bread', 'pack'])
  bag.pop()
  expect(() => checkRations(g, 518)).toThrow('品目別予算')
  g.generatorVersion = 19
  const restored = parse(JSON.stringify(g))
  expect(restored.generatorVersion).toBe(19)
  expect(restored.props.find((b) => b.id === 'D-h5-36')?.items).toEqual(bag)
})
