import { test, expect } from 'vitest'
import { savedVillage } from './saveFixture'
import { stack, mealPlan, use, quickItem, useQuick } from '../src/game/items'
import { parse } from '../src/save/check'

function table() {
  const g = savedVillage()
  const t = g.time
  g.quick = ['flask', 'bread', 'clean', 'bandage']
  g.player.food = 10
  g.player.items.find((s) => s.id === 'start-bread')!.expires = [t]
  g.player.items.push(
    { ...stack('fresh', 'bread', 2), expires: [t + 20, t + 50] },
    { ...stack('mixed', 'bread', 3), expires: [t - 1, t + 10, t + 40] },
  )
  g.props[0]!.items[0]!.expires = [t + 1]
  return g
}
test('09A　選んだ束が全て傷んでいたら、携行中の次のパンも棚のパンも残る', () => {
  const g = table()
  const before = structuredClone(g)
  use(g, 'start-bread')
  expect(g.player).toEqual(before.player)
  expect(g.props).toEqual(before.props)
  expect(g.notice).toContain('畑で捨てられる')
})

test('09A　混在した束の期限内の一食だけを使い、登録欄でも期限順に取り出す', () => {
  const g = table()
  const t = g.time
  const dates = (id: string) => g.player.items.find((s) => s.id === id)?.expires
  expect(quickItem(g, 1)?.id).toBe('mixed')
  use(g, 'fresh')
  expect(dates('mixed')).toEqual([t - 1, t + 40])
  expect(dates('fresh')).toEqual([t + 20, t + 50])
  expect(quickItem(g, 1)?.id).toBe('fresh')
  useQuick(g, 1)
  expect(dates('fresh')).toEqual([t + 50])
  g.time += 40
  expect(quickItem(g, 1)?.id).toBe('fresh')
  const after = parse(JSON.stringify(g))
  useQuick(after, 1)
  expect(after.player.items.some((s) => s.id === 'fresh')).toBe(false)
  expect(after.player.food).toBe(85)
  useQuick(after, 1)
  expect(after.player.food).toBe(85)
  expect(after.player.items.find((s) => s.id === 'mixed')?.expires).toEqual([t - 1, t + 40])
})

test('09A　期限が同じなら選んだ方を使う。所持順では取り違えない', () => {
  const g = table()
  const t = g.time
  g.player.items.find((s) => s.id === 'fresh')!.expires = [t + 10, t + 50]
  use(g, 'mixed')
  expect(g.player.items.find((s) => s.id === 'fresh')!.count).toBe(2)
  expect(g.player.items.find((s) => s.id === 'mixed')!.count).toBe(2)
})

test('09A　表示後に一食が傷んでも、同じ束や別の束の次の一食には進めない', () => {
  for (const next of [15, 40]) {
    const g = table()
    const chosen = g.player.items.find((s) => s.id === 'fresh')!
    g.player.items.find((s) => s.id === 'mixed')!.expires![2] = g.time + next
    const meal = mealPlan(g, chosen)!
    expect(meal.source.id).toBe('mixed')
    g.time += 10
    const before = structuredClone(g.player)
    use(g, chosen.id, meal)
    expect(g.player).toEqual(before)
    expect(g.notice).toContain('選び直そう')
  }
})
