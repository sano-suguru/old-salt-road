import { expect, test } from 'vitest'
import { exchangePlan, reserve } from '../src/game/inventory'
import { advanceItems, recipes, stack, transfer, work } from '../src/game/items'
import { actions } from '../src/game/life'
import { pos, type Game, type Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { savedVillage } from './saveFixture'

function kitchen() {
  const g = savedVillage(),
    p = g.player
  const h: Prop = {
    ...pos(p),
    x: p.x + 1,
    id: 'fire',
    kind: 'hearth',
    name: '炉',
    hp: 24,
    w: 1,
    h: 1,
    items: [],
    fuel: g.time + 2000,
  }
  const bag: Prop = {
    ...pos(p),
    id: 'ground',
    kind: 'bag',
    name: '置いた荷',
    hp: 1,
    w: 0.35,
    h: 0.35,
    items: [],
  }
  g.props = [h, bag]
  return { g, h, bag, p }
}
const run = (g: Game, n: number) => {
  for (let i = 0; i < n; i++) {
    g.tick++
    g.time = Math.round(g.time * 5 + 4) / 5
    advanceItems(g, false)
  }
}
const cook = (g: Game, h: Prop) => recipes(g, h).find((a) => a.name.startsWith('焼き肉'))!
const meat = (id: string, ...expires: number[]) => ({
  ...stack(id, 'raw', expires.length),
  expires,
})

test('09A・10　炉の足元の生肉があと150秒。180 tickで焼き上げ、袋の新しい分は残す', () => {
  const { g, h, bag, p } = kitchen()
  const t = g.time
  p.items.push(meat('fresh', t + 3600))
  bag.items.push(meat('older', t - 120, t + 150, t + 7200))
  const before = JSON.stringify(g)
  const action = cook(g, h)
  expect(action.name).toContain('足元の生肉')
  expect(JSON.stringify(g)).toBe(before)
  action.start()
  run(g, 179)
  expect(bag.items[0]?.count).toEqual(3)
  expect(p.items.some((s) => s.item === 'roast')).toBe(false)
  const save = parse(JSON.stringify(g))
  expect(work(save)).toBeUndefined()
  expect(save.props[1]?.items[0]?.count).toBe(3)
  run(g, 9)
  expect(p.items.find((s) => s.id === 'fresh')?.expires).toEqual([t + 3600])
  expect(p.items.find((s) => s.item === 'roast')?.expires).toEqual([t + 144 + 36 * 3600])
  expect(bag.items[0]?.expires).toEqual([t - 120, t + 7200])
  expect(parse(JSON.stringify(g)).props[1]?.items).toEqual(bag.items)
})

test('09A　手元・二つの袋の混在から期限順、同じ期限は手元から。荷台や棚は開かない', () => {
  const { g, bag, p } = kitchen(),
    t = g.time
  p.items.push(meat('one', t + 50, t + 90))
  bag.items.push(meat('two', t - 1, t + 50, t + 70))
  g.props.push(
    { ...bag, id: 'other', items: [meat('three', t + 20, t + 80)] },
    { ...bag, kind: 'shelf', id: 'shelf', items: [meat('earliest', t + 10)] },
  )
  const take = { raw: 6 }
  const plan = exchangePlan(g, take, {}, true)
  expect(plan.booking?.parts.map(({ id, expires }) => [id, expires! - t])).toEqual([
    ['three', 20],
    ['one', 50],
    ['two', 50],
    ['two', 70],
    ['three', 80],
    ['one', 90],
  ])
  const pay = reserve(g, take, {})
  expect(pay?.()).toBe(true)
  expect(pay?.()).toBe(false)
  expect(bag.items[0]?.expires).toEqual([t - 1])
  expect(p.items.some((s) => s.item === 'raw')).toBe(false)
  expect(g.props.find((b) => b.id === 'shelf')?.items[0]?.expires).toEqual([t + 10])
})

test('10　古い生肉が足元にあるうちは、満杯の袋の肉を勝手に入れ替えない', () => {
  const { g, h, bag, p } = kitchen()
  p.items.push(meat('new', g.time + 3500), ...[0, 1, 2].map((i) => stack('spare' + i, 'rope')))
  bag.items.push(meat('old', g.time + 400))
  const before = structuredClone(p.items)
  cook(g, h).start()
  expect(work(g)).toBeUndefined()
  expect(p.items).toEqual(before)
  expect(bag.items[0]?.id).toBe('old')
})

test('10　夕食を選んでいる間と作業中で期限の切れる時点を分ける', () => {
  const { g, h, bag, p } = kitchen()
  p.items.push(meat('new', g.time + 500))
  bag.items.push(meat('early', g.time + 2, g.time + 5))
  const choice = cook(g, h)
  run(g, 7)
  choice.start()
  expect(work(g)).toBeUndefined()
  expect(g.notice).toContain('選び直')
  const oldest = meat('third', g.time + 144)
  bag.items.push(oldest)
  cook(g, h).start()
  expect(work(g)?.total).toBe(180)
  run(g, 180)
  expect(g.notice).toContain('傷んでいる')
  expect(p.items.some((s) => s.id === 'new')).toBe(true)
  expect(bag.items.at(-1)?.id).toBe('third')
  expect(p.items.some((s) => s.item === 'roast')).toBe(false)
})

function rabbit(wear: number) {
  const { g, p } = kitchen()
  g.props = []
  const hare = g.actors[0]!
  hare.name = '兎'
  hare.diedAt = g.time
  p.items.push({ ...stack('tool', 'knife'), wear })
  return { g, p, hare }
}
test('09A・10　肩袋の小刀でも残り5回と破損を知らせ、作業を一度だけ完了する', () => {
  for (const wear of [1, 6, 7]) {
    const { g, p, hare } = rabbit(wear)
    actions(g, hare)[0]!.start()
    run(g, 180)
    expect(p.items.find((s) => s.id === 'tool')?.wear).toBe(wear - 1)
    expect(hare.harvestedAt).toEqual(g.time)
    expect(actions(g, hare)).toHaveLength(0)
    expect(reach(g)).not.toContain(hare)
    const after = parse(JSON.stringify(g))
    expect(reach(after)).not.toContain(after.actors[0])
    expect(g.notice).toContain('生肉を二つ取った')
    if (wear === 6) expect(g.notice).toContain('小刀　残り5回')
    if (wear === 1) expect(g.notice).toContain('小刀　破損')
    if (wear === 7) expect(g.notice).not.toContain('小刀')
  }
})

test('10　壊れた刃では解体を始めず、途中で小刀を手放せば生肉は残らない', () => {
  const { g, p, hare } = rabbit(0)
  actions(g, hare)[0]!.start()
  expect(work(g)).toBeUndefined()
  expect(g.notice).toContain('小刀')
  p.items.push({ ...stack('second', 'crudeKnife'), wear: 1 })
  actions(g, hare)[0]!.start()
  run(g, 179)
  expect(work(g)?.total).toBe(180)
  transfer(g, 'second', null)
  run(g, 1)
  expect(p.items.some((s) => s.item === 'raw')).toBe(false)
  expect(hare.harvestedAt).toBeUndefined()
  expect(g.props[0]?.items[0]?.wear).toBe(1)
})

test('09A・16　解体途中で48時間になった兎は見えなくなり、肉も小刀の摩耗も残らない', () => {
  const { g, p, hare } = rabbit(1)
  g.time += 48 * 3600 - 143
  const action = actions(g, hare)[0]!
  expect(reach(g)).toContain(hare)
  action.start()
  run(g, 179)
  expect(actions(g, hare)).toEqual([])
  expect(reach(g)).not.toContain(hare)
  run(g, 1)
  expect(g.notice).toContain('もう解体できない')
  expect(hare.harvestedAt).toBeUndefined()
  expect(p.items.some((s) => s.item === 'raw')).toBe(false)
  expect(p.items.find((s) => s.id === 'tool')?.wear).toBe(1)
})
test('09A　同じ場所で薪を払って肉を干しても、手元の新しい分を後に残す', () => {
  const { g, h, bag, p } = kitchen()
  p.floor = bag.floor = h.floor = -1
  p.items.push(meat('fresh', g.time + 3600), stack('log', 'wood'))
  bag.items.push(meat('old', g.time + 380))
  const dry = recipes(g, h).find((a) => a.name.startsWith('肉を干す'))!
  expect(dry.name).toContain('足元の生肉')
  dry.start()
  expect(p.items.some((s) => s.id === 'fresh')).toBe(true)
  expect(p.items.some((s) => s.item === 'wood')).toBe(false)
  expect(bag.items).toHaveLength(0)
  expect(h.stage).toBeDefined()
})
