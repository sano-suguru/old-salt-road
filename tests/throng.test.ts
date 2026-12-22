import { expect, test } from 'vitest'
import { distance, pos } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { barrier, inside, move } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

test('14　工房と坑夫宅の割れ戸。室内の三体の向かいに一体だけ見え、角の四体も通りへ出られる', () => {
  const g = valley518()
  const workshop = at(2518, 538)
  const door = at(2518, 526.2)
  const home = inside(g, at(2518, 522))!
  expect(home.history).toBe('raid')
  expect(inside(g, workshop)?.history).toBe('raid')
  const dead = g.actors.filter((a) => a.id.startsWith('C-dead'))
  expect(dead.filter((a) => inside(g, a) === home)).toHaveLength(3)
  const outside = dead.filter((a) => distance(a, workshop) <= 9 && !inside(g, a))
  expect(outside).toHaveLength(5)
  expect(outside.filter((a) => !barrier(g, door, a, 'sight'))).toHaveLength(1)
  for (const a of outside) {
    const p = pos(a)
    move(g, p, 0, 530 - p.y)
    expect(p.y).toBeCloseTo(530)
  }
})

test('14　砦の脇道だけに二人を分け、衛兵の矢と室内の一体を残す', () => {
  const g = valley518()
  const group = (id: string) => {
    const h = g.houses.find((v) => v.id === id)!
    return g.actors.filter((a) => a.id.startsWith('B-dead') && distance(h, a) <= 9 && !inside(g, a))
  }
  const shop = g.houses.find((v) => v.id === 'B-h17')!
  expect(shop.history).toBe('moved')
  expect(g.actors.filter((a) => inside(g, a) === shop).map((a) => a.name)).toEqual(['元衛兵'])
  expect(group('B-h17').map((a) => a.name)).toEqual(['這う死者', '元衛兵'])
  expect(group('B-h17').find((a) => a.name === '元衛兵')!.items[0]).toMatchObject({
    item: 'bolt',
    count: 2,
  })
  expect(group('B-h18')).toHaveLength(4)
  expect(group('B-h6')).toHaveLength(4)
})

function pass(run: boolean) {
  const g = start(valley518(), 518, '従士')
  // 西の道へ着くまでを省き、同じ所から同じ距離を進む。
  Object.assign(g.player, at(567, 490))
  const group = g.actors.filter((a) => a.id.startsWith('A-dead') && distance(a, at(578, 498)) <= 9)
  const fallen = group.find((a) => a.combat?.prone)!
  expect(distance(fallen, at(578, 494.5))).toBeLessThan(3)
  const chase = new Set<string>()
  const advance = (back: boolean) => {
    step(g, {
      x: back ? -1 : 1,
      y: 0,
      aim: at(578, 490),
      attack: false,
      guard: back,
      push: false,
      run: !back && run,
    })
    for (const a of group) if (a.combat?.quarry === 'player') chase.add(a.id)
  }
  for (let i = 0; i < 120 && g.player.x < 574.5; i++) advance(false)
  expect(g.player.x).toBeGreaterThanOrEqual(574.5)
  const first = [...chase]
  for (let i = 0; i < 120 && g.player.x > 567.14; i++) advance(true)
  expect(g.player.x).toBeLessThanOrEqual(567.14)
  expect(g.player.hp).toBe(100)
  expect(fallen.combat?.prone).toBe(true)
  return { first, all: [...chase] }
}

test('08　炭焼き林の小屋を西から通る。歩けば気付かれず、走ると壁の裏に続いて室内からも追われる', () => {
  expect(pass(false)).toEqual({ first: [], all: [] })
  const sprint = pass(true)
  expect(sprint.first.toSorted()).toEqual(['A-dead6', 'A-dead8'])
  expect(sprint.all.toSorted()).toEqual(['A-dead20', 'A-dead23', 'A-dead6', 'A-dead8'])
})

test('23　版13で元の大通りにいた死者は、読み直しても脇道に移されない', () => {
  const game = start(valley518(), 518, '従士')
  const crawl = game.actors.find((a) => a.id === 'B-dead4')!
  // 版13・種518の作業場前。今の生成で選ばれる軒からは100m以上離れている。
  const old = at(1467.2084489349277, 381.53312084325125)
  expect(distance(crawl, old)).toBeGreaterThan(100)
  game.generatorVersion = 13
  Object.assign(crawl, old, { home: pos(old) })
  const again = parse(JSON.stringify(game))
  expect(again.generatorVersion).toBe(13)
  expect(again.actors.find((a) => a.id === crawl.id)).toEqual(crawl)
})

function barn(north: boolean) {
  const g = start(valley518(), 518, '従士')
  const walk = {
    x: -1,
    y: 0,
    aim: at(468, 1510),
    attack: false,
    guard: false,
    push: false,
    run: false,
  }
  // 井戸を南から回り込む。道の中央と、割れた農家の戸から離れた北寄りで比べる。
  for (let n = 0; n < 14; n++) step(g, { ...walk, x: 0, y: 1 })
  for (let n = 0; n < 100; n++) step(g, walk)
  for (let n = 0; n < (north ? 25 : 14); n++) step(g, { ...walk, x: 0, y: -1 })
  for (let n = 0; n < 400 && g.player.x > 476.5; n++) step(g, walk)
  expect(g.player.x).toBeLessThanOrEqual(476.5)
  expect(g.actors.find((a) => a.id === 'D-dead5')!.combat?.quarry).toBe('player')
  expect(g.player.hp).toBe(100)
  return { g, back: { ...walk, x: 1, guard: true } }
}

test('08　井戸から納屋へ直進すると農家からも囲まれ、盾を構えて退いても被弾する', () => {
  const { g, back } = barn(false)
  expect(g.actors.find((a) => a.id === 'D-dead7')!.windup).toBeGreaterThan(0)
  for (let n = 0; n < 60; n++) step(g, back)
  expect(g.player.guard).toBe(true)
  expect(g.player.hp).toBeLessThan(100)
  expect(g.player.x).toBeLessThan(480)
})

test('08・23　井戸から道の北へ寄って納屋へ近づき、追われた所で保存して盾を構えて引き返せる', () => {
  const { g, back } = barn(true)
  const again = parse(JSON.stringify(g))
  for (const world of [g, again]) for (let n = 0; n < 60; n++) step(world, back)
  expect(again.player.x).toBeGreaterThan(480)
  expect(again.player.guard).toBe(true)
  expect(again.player.hp).toBe(100)
  expect(again.player).toEqual(g.player)
  expect(again.actors.filter((a) => a.id.startsWith('D-dead'))).toEqual(
    g.actors.filter((a) => a.id.startsWith('D-dead')),
  )
})
