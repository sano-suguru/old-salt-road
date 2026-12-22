import { expect, test } from 'vitest'
import { preview } from '../src/game/build'
import { kit, swap } from '../src/game/items'
import { court, part } from './aerie'
import { distance, pos, type Game } from '../src/game/model'
import { door, stairs, step } from '../src/game/simulation'
import { load, nodeLimit } from '../src/game/limits'
import { blocked } from '../src/world/space'
import { parse } from '../src/save/check'

function tick(g: Game, n = 1) {
  for (let i = 0; i < n; i++) {
    step(g, { x: 0, y: 0, aim: g.spawn, attack: false, push: false, guard: false, run: false })
    expect(load(g).nodes).toBeLessThanOrEqual(nodeLimit)
  }
}

test('21C　飛ぶ翼の真下は戸を閉められ、降りてきた胴は戸口を塞ぐ', () => {
  for (const [z, open] of [
    [6, false],
    [3.5, false],
    [2.61, false],
    [2.6, true],
    [0, true],
  ] as const) {
    const { g, a } = court(true)
    g.player.x = 511
    const b = part(g, 'door', 'door', 510, 1510, 0.16, 1.2)
    b.open = true
    a.z = z
    door(g, b)
    expect(b.open, String(z)).toBe(open)
  }
})

test('21C　地上へ戻る階段は、胴が人の高さまで下りたときだけ踊り場の脇へ出る', () => {
  for (const z of [6, 1.81, 1.8, 0]) {
    const { g, a } = court(true)
    const b = part(g, 'up', 'stairs', 510, 1510)
    g.player.floor = b.floor = -1
    b.to = pos(a)
    part(g, 'down', 'stairs', 510, 1510).to = pos(b)
    Object.assign(g.player, pos(b))
    a.z = z
    stairs(g, b)
    expect(g.player.floor).toBe(0)
    if (z > 1.8) expect(pos(g.player)).toEqual(b.to)
    else expect(distance(g.player, b.to)).toBeGreaterThanOrEqual(0.6)
  }
})

test('21C　降下の影が出てから庇で進路を塞ぐ。標的が屋外に走り出ても曲がらない', () => {
  const { g, a } = court(true)
  for (let i = 0; i < 12 && !a.windup; i++) tick(g)
  expect(a.windup).toBe(48)
  const aim = pos(a.target!)
  part(g, 'roof', 'roof', aim.x, aim.y, 2, 2)
  g.player.y += 6
  tick(g, 3)
  expect(a.target).toEqual(aim)
  const saved = parse(JSON.stringify(g))
  for (const game of [g, saved]) {
    const w = game.actors[0]!
    tick(game, 45)
    expect(w.combat?.flight?.phase).toBe('dive')
    expect(w.target).toEqual(aim)
    let escaped = false
    for (let i = 0; i < 60 && w.z; i++) {
      tick(game)
      if (w.combat?.flight?.phase === 'glide') escaped = true
    }
    expect(escaped).toBe(true)
    expect(w.z).toBe(0)
    expect(w.combat?.flight?.hits).toEqual([])
    expect(game.player.hp).toBe(100)
  }
  expect(saved).toEqual(g)
})

test('08E　壁越しの近い柱を避け、歩いて届く別の軒柱を登る。途中の読込も同じ', () => {
  const { g, a } = court()
  part(g, 'wall', 'wall', 509.5, 1510, 0.2, 24)
  part(g, 'west', 'post', 508, 1510)
  part(g, 'south', 'post', 510, 1513)
  tick(g, 24)
  expect(a.combat?.mount).toBe('south')
  const saved = parse(JSON.stringify(g))
  for (const game of [g, saved]) {
    const stone = game.actors[0]!
    for (let i = 0; i < 180 && stone.combat?.flight?.phase !== 'climb'; i++) tick(game)
    expect(stone.windup).toBe(60)
    expect(stone.combat?.mount).toBe('south')
    tick(game, 60)
    expect(stone.z).toBe(3.5)
    expect(game.player.hp).toBe(100)
  }
  expect(saved).toEqual(g)
})

test('08E　登れる柱があっても壁の向こうだけなら地上で爪を振るい、壊せば登りに戻る', () => {
  const { g, a } = court()
  const wall = part(g, 'wall', 'wall', 509.5, 1510, 0.2, 24)
  part(g, 'west', 'post', 508, 1510)
  tick(g, 120)
  expect(a.z).toBe(0)
  expect(g.player.hp).toBeLessThan(100)
  expect(a.combat?.mount).toBeUndefined()
  wall.hp = 0
  for (let i = 0; i < 160 && a.combat?.flight?.phase !== 'climb'; i++) tick(g)
  expect(a.combat?.flight?.phase).toBe('climb')
  expect(a.combat?.mount).toBe('west')
})

test('08E　短い壁は縁を回り、軒に通じる柱まで地上を歩く', () => {
  const { g, a } = court()
  part(g, 'wall', 'wall', 509.5, 1510, 0.2, 2)
  part(g, 'west', 'post', 508, 1510)
  let around = false
  for (let i = 0; i < 240 && a.combat?.flight?.phase !== 'climb'; i++) {
    tick(g)
    if (Math.abs(a.y - 1510) > 1.28) around = true
    expect(blocked(g, a)).toBe(false)
  }
  expect(around).toBe(true)
  expect(a.combat?.flight?.phase).toBe('climb')
  expect(a.combat?.mount).toBe('west')
})

test('21C　飛ぶ翼の下だけで建てられ、低い滑空中に壁を重ねて置けない', () => {
  const { g, a } = court(true)
  g.player.x = 511
  g.player.items = kit('工兵')
  g.player.job = '工兵'
  swap(g)
  part(g, 'base', 'floor', 510.5, 1510.5, 1, 1)
  for (const [z, error] of [
    [6, ''],
    [2.6, '足元が塞がる'],
    [0, '足元が塞がる'],
  ] as const) {
    a.z = z
    expect(preview(g, 'wall', pos(a), 3).error).toBe(error)
  }
  a.name = '鬼火'
  expect(preview(g, 'wall', pos(a), 3).error).toBe('')
})

test('08E　着地点が半端なときも壁の端で立ち止まらない。歩行中の支点の喪失に気づく', () => {
  for (const x of [510.01, 510.2, 510.45]) {
    for (const y of [1509.9, 1510.12, 1510.32]) {
      const { g, a } = court()
      a.x = x
      a.y = y
      part(g, 'wall', 'wall', 509.5, 1510, 0.2, 3.3)
      const west = part(g, 'west', 'post', 508, 1510)
      tick(g, 12)
      expect(a.combat?.mount).toBe('west')
      const copy = parse(JSON.stringify(g))
      west.hp = 0
      part(g, 'east', 'post', 513, a.y)
      tick(g, 6)
      expect(a.combat?.mount).toBe('east')
      const traveler = copy.actors[0]!
      for (let i = 0; i < 210 && traveler.combat?.flight?.phase !== 'climb'; i++) tick(copy)
      expect(traveler.combat?.flight?.phase, x + ',' + y).toBe('climb')
    }
  }
})
