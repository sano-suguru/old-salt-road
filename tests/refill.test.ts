import { expect, test } from 'vitest'
import { stack, loadError, mass } from '../src/game/catalog'
import { fill } from '../src/game/inventory'
import { begin, cancelWork } from '../src/game/items'
import { buildingPrompt, choices } from '../src/ui/interact'
import { parse } from '../src/save/check'
import { savedVillage } from './saveFixture'

const flask = (id: string, water = 0, dirty = false) => ({ ...stack(id, 'flask'), water, dirty })
function stopAtWell() {
  const g = savedVillage()
  const well = g.props[0]!
  Object.assign(well, { kind: 'well', name: '井戸', items: [], x: g.player.x - 1 })
  g.player.items = [{ ...stack('bag', 'bag'), slot: 'bag' }]
  const options = () => choices(g, well, () => {})
  const replace = () => options().filter((a) => a.name.includes('捨て'))
  return { g, well, options, replace }
}

test('10・24　空の革袋を満たせない重さでも三口の袋なら26 kgに収まる', () => {
  for (const reverse of [false, true]) {
    const { g, options } = stopAtWell()
    const empty = flask('empty'),
      three = flask('three', 3)
    const bags = [empty, three]
    g.player.items.push(...(reverse ? bags.toReversed() : bags))
    for (const i of [0, 1, 2])
      g.player.items.push(stack('mail' + i, 'mail'), stack('pot' + i, 'pot'))
    expect(loadError(g.player.items)).toBeFalsy()
    expect(mass(g.player.items)).toBe(25750)
    const action = options()[0]!
    expect(action.detail).toBe('袋' + (reverse ? 1 : 2) + '　3 → 4口　計26 kg')
    expect(action.disabled).toBe(false)
    action.start()
    expect(three.water).toBe(4)
    expect(empty.water).toBe(0)
    expect(mass(g.player.items)).toBe(26000)
    expect(parse(JSON.stringify(g)).player.items).toEqual(g.player.items)
    fill(g, false)
    expect(g.notice).toContain('26 kg')
    expect(empty.water).toBe(0)
  }
})
test('06・24　井戸は短押しで汚水を捨てない。明示した革袋だけの中身を替える', () => {
  const { g, options, replace } = stopAtWell()
  const first = flask('a', 2, true),
    second = flask('b', 2, true)
  g.player.items.push(first, stack('one', 'apple'), second)
  const before = structuredClone(g.player.items)
  options()[0]!.start()
  expect(g.notice).toContain('汚水')
  expect(g.player.items).toEqual(before)
  expect(g.noises).toHaveLength(0)
  const jobs = replace()
  expect(jobs.map((job) => job.name)).toEqual([
    expect.stringMatching(/袋1.*汚水2口.*捨て/),
    expect.stringMatching(/袋3.*汚水2口.*捨て/),
  ])
  jobs[1]!.start()
  expect(second).toEqual(flask('b', 4))
  expect(first).toEqual(flask('a', 2, true))
  expect(g.noises).toHaveLength(1)
  jobs[1]!.start()
  expect(first).toEqual(flask('a', 2, true))
  expect(g.noises).toHaveLength(1)
  expect(parse(JSON.stringify(g)).player.items).toEqual(g.player.items)
})
test('06　井戸と湧水で一覧を出した後に、荷と立ち位置や作業が変わり得る', () => {
  const { g, well, replace } = stopAtWell()
  well.name = '湧水'
  const original = flask('a', 2, true),
    other = flask('b', 2, true)
  g.player.items.push(original)
  const job = replace()[0]!
  g.player.items[1] = other
  job.start()
  expect(other).toEqual(flask('b', 2, true))
  g.player.items[1] = original
  original.dirty = false
  job.start()
  expect(original).toEqual(flask('a', 2))
  original.dirty = true
  begin(g, '作業', 3, () => {})
  job.start()
  cancelWork(g)
  g.player.x += 3
  job.start()
  expect(g.noises).toHaveLength(0)
  expect(original).toEqual(flask('a', 2, true))
})
test('10　水を替えた後に重すぎるときは汚水も減らさない。川で飲用水は捨てない', () => {
  const { g, replace } = stopAtWell()
  const dirty = flask('a', 2, true),
    fresh = flask('b', 1)
  g.player.items.push(dirty, fresh)
  for (const i of [0, 1, 2]) g.player.items.push(stack('mail' + i, 'mail'), stack('pot' + i, 'pot'))
  expect(mass(g.player.items)).toBe(25750)
  const before = structuredClone(g.player.items)
  const action = replace()[0]!
  expect(action.disabled).toBe(true)
  expect(action.detail).toContain('26 kg')
  action.start()
  expect(g.notice).toContain('26 kg')
  fill(g, true)
  expect(g.noises).toHaveLength(0)
  expect(g.player.items).toEqual(before)
})
test('24　川では空の革袋だけに煮沸一回分をくむ。井戸では空と飲用水だけを満たす', () => {
  const { g, options } = stopAtWell()
  const a = flask('a', 1),
    b = flask('b'),
    c = flask('c')
  g.player.items.push(a, b, c)
  fill(g, true)
  expect(b).toEqual(flask('b', 2, true))
  options()[0]!.start()
  options()[0]!.start()
  expect(a).toEqual(flask('a', 4))
  expect(b).toEqual(flask('b', 2, true))
  expect(c).toEqual(flask('c', 4))
})

test('06・10　水を入れる袋の番号か重量が変わったときも選び直す', () => {
  const { g, replace, options } = stopAtWell()
  const first = flask('a', 2, true)
  const other = flask('b', 3)
  g.player.items.push(first, other)
  const job = replace()[0]!
  const drink = options()[0]!
  g.player.items.splice(1, 2, other, first)
  job.start()
  drink.start()
  expect(g.notice).toContain('荷が変わった')
  const add = options()[0]!
  g.player.items.push(stack('snack', 'bread'))
  add.start()
  expect(g.noises).toHaveLength(0)
  expect(first).toEqual(flask('a', 2, true))
  expect(other).toEqual(flask('b', 3))
  options()[0]!.start()
  replace()[0]!.start()
  expect(options()[0]!.detail).toContain('満杯')
  expect(options()[0]!.disabled).toBe(true)
  expect(replace()).toEqual([])
  expect(g.noises).toHaveLength(2)
})

test('06・09・11　革袋を持たずに再出発したら、清水は一口飲む操作から選べる', () => {
  for (const name of ['井戸', '湧水', '台所の水甕']) {
    const { g, well, options } = stopAtWell()
    well.name = name
    g.player.water = 65
    expect(buildingPrompt(g, well, false)).toBe(name + 'の水を飲む')
    expect(buildingPrompt(g, well, true)).toBe(name + '　一覧から飲む')
    const plan = options()
    expect(plan[0]!.name).toBe('その場で水を飲む')
    expect(plan[1]!.disabled).toBe(true)
    expect(plan[1]!.detail).toBe('空の革袋が要る')
    const gear = structuredClone(g.player.items)
    plan[0]!.start()
    expect(g.player.water).toBe(90)
    expect(g.player.items).toEqual(gear)
    expect(g.noises.map((n) => n.name)).toEqual(['水を飲む'])
    begin(g, '作業', 3, () => {})
    plan[0]!.start()
    cancelWork(g)
    g.player.x += 3
    plan[0]!.start()
    expect(g.player.water).toBe(90)
    expect(g.noises).toHaveLength(1)
  }
})

test('06・10　水の案内に、袋の有無と汚水の入れ替え、満杯、切替を反映する', () => {
  const { g, well, options } = stopAtWell()
  const bag = flask('a', 1)
  g.player.items.push(bag)
  expect(buildingPrompt(g, well, false)).toBe('井戸で水をくむ　長押しで飲む')
  expect(buildingPrompt(g, well, true)).not.toContain('長押し')
  expect(options()[0]!.name).toBe('革袋に水をくむ')
  options()[0]!.start()
  expect(bag.water).toBe(4)
  expect(buildingPrompt(g, well, false)).toBe('井戸　長押しで飲む')
  bag.water = 2
  bag.dirty = true
  expect(buildingPrompt(g, well, false)).toContain('汚水を替える')
  expect(options()[0]!.disabled).toBe(true)
  expect(options()[1]!.name).toBe('その場で水を飲む')
})
