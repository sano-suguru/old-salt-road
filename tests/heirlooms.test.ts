import { expect, test } from 'vitest'
import { stack, transfer, use } from '../src/game/items'
import { step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { deathBag, restart, stored } from './heirlooms'
import { savedVillage } from './saveFixture'

test('11・23・27　死亡の次の tick でNPCのアイテムが移動しても、死亡時に落とした食料の消費期限を保持する', () => {
  const g = savedVillage()
  g.props[0]!.x += 3
  g.time += 48 * 3600
  const expired = g.time - 2,
    soon = g.time + 1.6
  const trader = g.actors[0]!
  trader.name = '炭焼き'
  trader.x += 2
  trader.diedAt = soon - 48 * 3600
  trader.items.push(stack('stone', 'whetstone'))
  const bread = g.player.items.find((s) => s.item === 'bread')!
  bread.count = 3
  bread.expires = [expired, soon, g.time + 30]
  g.player.items.find((s) => s.item === 'sword')!.wear = 17
  g.player.items.push(stack('spare', 'nail', 13))
  const idle = { aim: g.spawn, x: 0, y: 0, run: false, attack: false, guard: false, push: false }
  const stock = stored(g)
  const dropped = restart(g, idle)
  expect(trader.items).toHaveLength(1)
  expect(stored(g)).toEqual(stock)
  const next = parse(JSON.stringify(g))
  step(next, idle)
  expect(next.time).toBe(soon)
  expect(next.actors[0]!.items).toEqual([])
  expect(stored(next)).toEqual(stock)
  expect(next.props.find((b) => b.name === '古い包み')?.items).toEqual(trader.items)
  const bag = deathBag(next)
  expect(bag).toStrictEqual(dropped)
  expect(bag.items.find((s) => s.item === 'sword')?.wear).toBe(17)
  transfer(next, bread.id, bag)
  expect(bag.items.some((s) => s.id === bread.id)).toBe(false)
  const replay = parse(JSON.stringify(next))
  const recovered = replay.player.items.find((s) => s.id === bread.id)!
  expect(recovered).toStrictEqual(bread)
  const food = replay.player.food
  use(replay, bread.id)
  use(replay, bread.id)
  expect(replay.notice).toContain('傷んでいる')
  expect(replay.player.food).toBeCloseTo(food + 25)
  expect(recovered).toStrictEqual({ ...bread, count: 2, expires: [expired, soon] })
  expect(deathBag(parse(JSON.stringify(replay))).items).toStrictEqual(
    dropped.items.filter((s) => s.id !== bread.id),
  )
})

test('23・27　別IDで複製したアイテムと保存中の耐久値の変化を検出する', () => {
  const g = savedVillage()
  const shelf = g.props[0]!
  const axe = stack('saved', 'axe')
  axe.wear = 8
  shelf.items.push(axe)
  const stock = stored(g)
  shelf.items.push({ ...axe, id: 'extra' })
  expect(stored(parse(JSON.stringify(g)))).not.toEqual(stock)
  shelf.items.pop()
  axe.wear++
  expect(stored(parse(JSON.stringify(g)))).not.toEqual(stock)
})
