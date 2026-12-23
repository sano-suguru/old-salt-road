import { expect, test } from 'vitest'
import { distance, pos, sound, type Game } from '../src/game/model'
import { start, step } from './journey'
import { stack } from '../src/game/catalog'
import { inGate } from '../src/game/flight'
import { wound } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { choices } from '../src/ui/interact'
import { addProp, blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

const land = valley518()
const stone = at(1480, 396)
const yard = {
  spawn: at(1480, 387),
  houses: land.houses,
  roads: [],
  props: land.props.filter((b) => distance(stone, b) < 12),
  actors: land.actors.filter((a) => a.id === 'm9' || a.id === 'B-dead0'),
}
function court(withDead = false) {
  const g = start(structuredClone(yard), 518, '従士')
  const k = g.actors.find((a) => a.name === '黒騎士')!
  const gate = g.props.find((b) => b.kind === 'door' && b.name === '城門')!
  const walker = g.actors.find((a) => a.id === 'B-dead0')!
  if (!withDead) g.actors = [k]
  return { g, p: g.player, k, gate, walker }
}
const hold = { aim: stone, x: 0, y: 0, attack: false, guard: false, push: false, run: false }
function advance(g: Game, n: number) {
  for (let i = 0; i < n; i++) step(g, hold)
}
function until(g: Game, check: () => boolean, limit = 120) {
  for (let i = 0; i < limit && !check(); i++) step(g, hold)
  expect(check(), JSON.stringify([g.tick, g.actors[0]])).toBe(true)
}
test('踏み石を横切って往復し、片道の途中で再開しても同じ tick に折り返す', () => {
  const { g, k } = court()
  expect(pos(k)).toEqual(stone)
  advance(g, 93)
  const saved = parse(JSON.stringify(g))
  const turns: number[] = []
  for (let i = 0; i < 360; i++) {
    const x = k.x
    step(g, hold)
    step(saved, hold)
    if (k.x !== x) expect(Math.abs(k.x - x)).toBeCloseTo(1.35 / 30, 7)
    expect(k.y).toBe(stone.y)
    if (Math.abs(k.x - stone.x) > 2.4) {
      const side = Math.sign(k.x - stone.x)
      if (side !== turns.at(-1)) turns.push(side)
    }
    expect(k.x).toBe(saved.actors[0]!.x)
  }
  expect(turns).toEqual([-1, 1, -1])
  expect(saved).toEqual(g)
})
test('巡回先に柱を立てられてもその手前で折り返し、門内に留まる', () => {
  const { g, k } = court()
  advance(g, 12)
  const post = {
    ...at(stone.x + 2.7, stone.y),
    kind: 'post' as const,
    name: '支柱',
    id: 'beam',
    hp: 60,
    w: 0.3,
    h: 0.3,
    items: [],
  }
  addProp(g, post)
  let min = k.x,
    max = k.x
  for (let i = 0; i < 320; i++) {
    step(g, hold)
    expect(inGate(k.home, k)).toBe(true)
    expect(blocked(g, k)).toBe(false)
    min = Math.min(k.x, min)
    max = Math.max(k.x, max)
  }
  expect(max - stone.x).toBeGreaterThan(1.4)
  expect(max - stone.x).toBeLessThan(2.25)
  expect(min - stone.x).toBeLessThan(-2.4)
  until(g, () => k.x - stone.x > 1.4, 240)
})
test('門外の歩く死者を無視し、開門後に入り込んだ死者へ向きを変え、離れたら巡回に戻る', () => {
  const { g, p, k, walker, gate } = court(true)
  Object.assign(p, at(1480, 387.95))
  Object.assign(walker, at(1480, 401.5), { home: at(1480, 401.5), angle: -Math.PI / 2 })
  advance(g, 120)
  expect(walker.y).toBe(401.5)
  expect(k.combat?.quarry).toBeUndefined()
  gate.open = true
  delete gate.barred
  sound(g, at(1480, 397.5), '鐘', 32)
  until(g, () => k.combat?.quarry === walker.id)
  expect(walker.y).toBeLessThan(gate.y)
  expect(k.y).toBeLessThan(gate.y)
  until(g, () => !!k.windup)
  expect(k.combat?.victim).toBe(walker.id)
  Object.assign(walker, at(1480, 401.5), { stun: 420 })
  const hp = walker.hp
  advance(g, 70)
  expect(walker.hp).toBe(hp)
  expect(k.combat?.quarry).toBeUndefined()
  until(g, () => k.x > 1482.4, 240)
  until(g, () => k.x < 1477.6, 160)
})
test('倒れた鎧が残した長柄斧を保存し、閂を抜いた城門を死者が通り抜ける', () => {
  const { g, p, k, gate, walker } = court(true)
  Object.assign(p, at(1480, 397))
  Object.assign(walker, at(1480, 403), { home: at(1480, 403), angle: -Math.PI / 2 })
  wound(g, k, k.hp)
  const latch = g.props.find((b) => b.kind === 'facility' && b.name === '城門')!
  choices(g, latch, () => {})
    .find((o) => o.name.includes('閂を引く'))!
    .start()
  advance(g, 180)
  expect(gate.open).toBe(true)
  const saved = parse(JSON.stringify(g))
  advance(g, 210)
  advance(saved, 210)
  expect(walker.y).toBeLessThan(399)
  const loot = k.items.filter((t) => t.item === 'poleaxe')
  expect(loot).toHaveLength(1)
  expect(loot[0]!.wear).toBeGreaterThan(0)
  expect(loot[0]!.wear).toBeLessThan(stack('fresh', 'poleaxe').wear)
  expect(saved).toEqual(g)
})
test('踏み石から8mと門の敷居の境界。攻撃の判定直前でも外へ出れば届かない', () => {
  for (const outer of [true, false]) {
    const { g, p, k, gate } = court()
    gate.open = true
    delete gate.barred
    Object.assign(k, outer ? at(1480, 398) : at(1486, 396))
    const beyond = outer ? at(1480, 400) : at(1488.01, 396)
    const inside = outer ? at(1480, 399.99) : at(1488, 396)
    p.items = []
    Object.assign(p, beyond)
    advance(g, 4)
    expect(k.combat?.quarry).toBeUndefined()
    Object.assign(p, inside)
    until(g, () => !!k.windup)
    expect(k.windup).toBe(30)
    advance(g, 29)
    expect(k.windup).toBe(1)
    const saved = parse(JSON.stringify(g))
    Object.assign(p, beyond)
    step(g, hold)
    step(saved, hold)
    expect(p.hp).toBe(100)
    expect(saved.player.hp).toBeCloseTo(70)
    expect(k.cooldown).toBe(33)
  }
})
test('柱に衝突すると硬直が60 tickに延び、鉤、鉄槌、押し返しでは予備動作を中断しない', () => {
  for (const weapon of ['bill', 'mace', 'push']) {
    const { g, p, k } = court()
    const post = g.props.find((b) => b.id === 'roost-B-yard--1-1')!
    Object.assign(k, at(post.x - 1.6, post.y + 0.9))
    Object.assign(p, at(k.x + 1.1, k.y))
    p.items = weapon === 'push' ? [] : [{ ...stack('weapon', weapon), slot: 'hand' }]
    until(g, () => !!k.windup)
    const here = pos(k)
    step(g, { ...hold, aim: k, attack: weapon !== 'push', push: weapon === 'push' })
    advance(g, 28)
    expect(pos(k)).toEqual(here)
    expect(k.hp).toBe(weapon === 'bill' ? 108 : weapon === 'mace' ? 75 : 115)
    expect(k.windup).toBe(1)
    step(g, hold)
    expect(p.hp).toBeCloseTo(70)
    expect(k.cooldown).toBe(60)
  }
})

test('門内8mの縁で柱に沿って横滑りしても、足が境界の外に出ない', () => {
  const { g, k } = court()
  // 予定していた斜めの一歩は内側。北側を塞ぐと、東への移動だけが残る。
  Object.assign(k, at(1487.7, 398.15), {
    target: at(1487.82, 397.62),
    search: 30,
    combat: { replan: 20 },
  })
  addProp(g, {
    ...at(1487.7, 397.68),
    id: 'edge',
    kind: 'post',
    name: '支柱',
    hp: 60,
    w: 0.3,
    h: 0.3,
    items: [],
  })
  expect(inGate(k.home, k)).toBe(true)
  expect(blocked(g, k)).toBe(false)
  step(g, hold)
  expect(distance(k, k.home)).toBeLessThanOrEqual(8)
})
