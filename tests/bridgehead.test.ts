import { test, expect } from 'vitest'
import { valley518 } from './valleyFixture'
import { distance, pos } from '../src/game/model'
import { start, step } from '../src/game/simulation'
import { breakPart, wound } from '../src/game/strikes'
import { drive, transport } from '../src/game/transport'
import { barrier, blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { checkBridgehead } from '../src/world/bridgehead'
import { parse } from '../src/save/check'

test('08B　村の46体と納骨堂の4体を保ち、橋詰の横道と墓地に別の群れを置く', () => {
  const land = valley518()
  const dead = land.actors.filter((a) => a.id.startsWith('D-dead'))
  expect(dead).toHaveLength(46)
  expect(dead.filter((a) => a.floor === -1).map((a) => a.id)).toEqual([
    'D-dead23',
    'D-dead24',
    'D-dead25',
    'D-dead26',
  ])
  expect(dead.every((a) => distance(land.spawn, a) >= 20)).toBe(true)
  const wreck = land.props.find((p) => p.name === '倒れた荷車')!
  expect(wreck.kind).toBe('stone')
  const sentries = dead.filter((a) => distance(wreck, a) <= 9)
  expect(sentries.map((a) => [a.name, a.hp])).toEqual([
    ['歩く死者', 60],
    ['歩く死者', 60],
    ['元衛兵', 80],
  ])
  const guard = sentries[2]!
  expect(guard.items[0]?.item).toBe('bolt')
  guard.name = '走る死者'
  expect(() => checkBridgehead(land)).toThrow('橋詰')
  guard.name = '元衛兵'
  land.props.push({ ...wreck, id: 'block', ...at(547, 1513) })
  expect(() => checkBridgehead(land)).toThrow('横道')
})

test('板戸を破って通れる。修理した荷車で納屋前と対岸を往復できる', () => {
  const g = start(valley518(), 518, '工兵')
  const carts = g.props.filter((p) => p.kind === 'cart')
  expect(carts).toHaveLength(2)
  const gate = g.props.find((p) => p.name === '橋番の板戸')!
  expect(blocked(g, gate)).toBe(true)
  const cart = carts[0]!
  expect(pos(cart)).toEqual(at(524, 1512.5))
  cart.stage = 1
  cart.hp = 60
  Object.assign(g.player, at(cart.x - 1.25, cart.y))
  g.player.items = g.player.items.filter((i) => i.slot !== 'hand' && i.slot !== 'off')
  transport(g, cart)
    .find((a) => a.name === '荷車を握る')!
    .start()
  const origin = pos(cart)
  const walk = (ticks: number, x: number, y: number) => {
    for (let i = 0; i < ticks; i++) {
      g.tick++
      drive(g, x, y, false)
    }
  }
  // 納屋から東への直線上には静止した死者がいる。北側を回り、橋の手前で街道へ戻る。
  walk(45, 0, -1)
  walk(150, 1, 0)
  expect(g.notice).toContain('誰か')
  const approach = Math.round((cart.x - origin.x) / 0.055)
  expect(approach).toBeLessThan(150)
  walk(20, 0, -1)
  walk(236 - approach, 1, 0)
  walk(20, 0, 1)
  // 石垣の端では元衛兵の脇を押し手だけが通れる。車輪も抜けるように南へ回る。
  const sentry = g.actors.find((a) => a.id === 'D-dead22')!
  const east = cart.x
  walk(260, 1, 0)
  expect(g.notice).toContain('誰か')
  expect(distance(sentry, cart)).toBeGreaterThanOrEqual(1)
  expect(distance(sentry, cart)).toBeLessThan(1.055)
  const before = Math.round((cart.x - east) / 0.055)
  walk(8, 0, 1)
  walk(60, 1, 0)
  walk(8, 0, -1)
  const after = 604 - before - 60
  walk(after, 1, 0)
  expect(cart.x).toBeGreaterThan(570)
  expect(cart.x - east).toBeCloseTo(604 * 0.055)
  walk(after, -1, 0)
  walk(8, 0, 1)
  walk(60, -1, 0)
  walk(8, 0, -1)
  walk(before, -1, 0)
  walk(20, 0, -1)
  walk(236, -1, 0)
  walk(65, 0, 1)
  expect(distance(cart, origin)).toBeLessThan(1e-6)
  breakPart(g, gate, 40)
  expect(blocked(g, gate)).toBe(false)
  const restored = parse(JSON.stringify(g))
  expect(restored.props.find((b) => b.id === gate.id)?.hp).toBe(0)
  expect(restored.props.find((b) => b.id === 'D-wreck')?.hp).toBe(1)
})

test('墓標の間を食屍鬼が歩き、倒した村人を調べる。地下の巨人は反応しない', () => {
  const g = start(valley518(), 518, '従士')
  const ghoul = g.actors.find((a) => a.id === 'm1')!,
    giant = g.actors.find((a) => a.id === 'm3')!
  const body = g.actors.find((a) => a.id === 'D-dead2')!
  const pit = g.props.find((p) => p.name === '開いた墓')!
  expect(g.props.filter((b) => b.kind === 'grave')).toHaveLength(12)
  expect(blocked(g, pit)).toBe(true)
  expect(barrier(g, body, ghoul, 'sight')).toBeUndefined()
  expect(distance(ghoul, body)).toBeGreaterThan(2)
  Object.assign(g.player, at(570, 1486))
  wound(g, body, body.hp)
  const idle = {
    x: 0,
    y: 0,
    aim: pos(g.player),
    run: false,
    attack: false,
    push: false,
    guard: false,
  }
  for (let tick = 0; tick < 150 && !ghoul.combat?.feast; tick++) step(g, idle)
  expect(ghoul.combat?.snack).toBe(body.id)
  expect(ghoul.combat?.feast).toBeGreaterThan(0)
  expect(distance(ghoul, body)).toBeLessThan(1)
  expect(body.items[0]?.item).toBe('cloth')
  expect(pos(giant)).toEqual(giant.home)
  expect(giant.search ?? 0).toBe(0)
  const restored = parse(JSON.stringify(g))
  expect(restored.props.find((b) => b.id === pit.id)?.open).toBe(true)
  const fresh = valley518()
  fresh.props.find((b) => b.id === pit.id)!.open = false
  expect(() => checkBridgehead(fresh)).toThrow('開いた墓')
})
