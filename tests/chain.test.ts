import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { mass } from '../src/game/catalog'
import { transfer } from '../src/game/items'
import { distance, pos, type Game, type Pos } from '../src/game/model'
import { start, step, swung } from './journey'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { inside } from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

function walk(g: Game) {
  const p = g.player
  const prop = (id: string) => g.props.find((b) => b.id === id)!
  function tick(aim: Pos = p, attack = false) {
    step(g, { x: 0, y: 0, run: false, guard: false, push: false, aim, attack })
  }
  function wait(n: number) {
    for (let i = 0; i < n; i++) tick()
  }
  function go(x: number, y: number, reserve = 0) {
    const aim = at(x, y)
    const timeout = g.tick + Math.ceil(distance(p, aim) * 20) + 55
    let bridge = 0
    while (distance(p, aim) > 0.115 && p.hp > 0 && g.tick < timeout) {
      step(g, {
        x: x - p.x,
        y: y - p.y,
        run: p.stamina > reserve,
        guard: false,
        push: false,
        attack: false,
        aim,
      })
      if (water(p.x, p.y, g.template) === 'bridge') bridge++
    }
    if (p.hp > 0 && distance(p, aim) > 0.115)
      throw Error(g.tick + '　' + x + ',' + y + 'に届かない ' + JSON.stringify(pos(p)))
    return bridge
  }
  function use(id: string, name: string) {
    const b = prop(id)
    expect(reach(g)).toContain(b)
    let opened = false
    const action = choices(g, b, (box) => {
      opened = box === b
    }).find((a) => a.name === name)
    if (!action) throw Error(b.name + 'で' + name + 'を選べない')
    action.start()
    swung(g)
    if (name === '中身を見る') expect(opened).toBe(true)
    return b
  }
  return { tick, wait, go, use, prop }
}

// 石橋の東の詰所に武器を探しに行く。木盾の保証先は西詰所だけ。
function crossBridge(g: Game) {
  const { go, wait, use } = walk(g)
  const p = g.player
  go(507.5, 1509, 28)
  use(reach(g).find((b) => b.name === '井戸')!.id, '革袋に水をくむ')
  go(511, 1506.6, 28)
  use('D-h0-0', '戸を開ける')
  go(511, 1504, 28)
  go(510.4, 1503.7, 28)
  const box = use('D-h0-36', '中身を見る')
  transfer(g, 'start-flint', box)
  for (const item of ['wood', 'pot', 'straw', 'grain']) {
    transfer(g, box.items.find((s) => s.item === item)!.id, box)
    wait(9)
  }
  expect(mass(p.items)).toBe(8980)
  go(511, 1504, 28)
  go(511, 1506.6, 28)
  use('D-h0-0', '戸を閉める')
  go(510, 1510, 28)
  wait(110)
  go(526, 1508, 28)
  go(535, 1508, 28)
  go(541, 1512, 28)
  go(548, 1512, 28)
  go(555, 1511, 28)
  expect(go(566, 1511, 28)).toBeGreaterThan(0)
  go(575, 1510, 100)
  go(575, 1506.5, 100)
}

function breach(g: Game) {
  const { prop, tick, wait } = walk(g)
  const gate = prop('D-h8-0')
  const listeners = ['D-dead1']
  const foes = (world: Game) => listeners.map((id) => world.actors.find((a) => a.id === id)!)
  expect(gate.hp).toBe(40)
  for (const hp of [25, 10]) {
    tick(gate, true)
    wait(27)
    expect(gate.hp).toBe(hp)
  }
  // 不用意に視線に入っただけでないことを、三振り目をやめた場合と比べる。
  const quiet = structuredClone(g)
  walk(quiet).wait(28)
  expect(foes(quiet).map((a) => [a.target, a.combat?.quarry, distance(a, a.home) < 1])).toEqual(
    foes(quiet).map(() => [undefined, undefined, true]),
  )
  tick(gate, true)
  wait(10)
  expect(gate.hp).toBe(0)
  expect(g.player.items.find((s) => s.item === 'axe')?.wear).toBe(47)
  expect(g.noises.filter((n) => n.name === '板が割れる')).toEqual([
    expect.objectContaining({ ...pos(gate), tick: g.tick, radius: 22 }),
  ])
  tick()
  for (const a of foes(g)) {
    expect(a.target).toEqual(pos(gate))
    expect(a.search).toBe(180)
    expect(a.combat?.quarry).toBeUndefined()
  }
  wait(16)
  expect(foes(g).every((a) => distance(a, gate) < distance(a.home, gate))).toBe(true)
  expect(g.actors.filter((a) => a.combat?.quarry === g.player.id).map((a) => a.id)).toEqual(
    expect.arrayContaining(['D-dead1', 'D-dead21']),
  )
}

function escape(stored: string, load: 'leave' | 'take' | 'lighter', path: 'road' | 'shed') {
  const g = parse(stored)
  const { go, use } = walk(g)
  const p = g.player
  const rack = use('D-h5-32', '中身を見る')
  const shield = rack.items.find((s) => s.item === 'shield')!
  if (load !== 'leave') {
    transfer(g, shield.id, rack)
    expect(p.items.find((s) => s.id === shield.id)?.slot).toBe('off')
    expect(rack.items.some((s) => s.id === shield.id)).toBe(false)
  }
  if (load === 'lighter') transfer(g, p.items.find((s) => s.item === 'grain')!.id, rack, 1)
  const grams = mass(p.items)
  const stamina = p.stamina,
    tick = g.tick
  go(546, 1504)
  expect((stamina - p.stamina) / (g.tick - tick)).toBeCloseTo((grams > 12000 ? 15 : 10) / 30)
  go(546, 1506.4)
  go(541, 1513)
  // 橋番の石垣の南西角から街道に戻るか、納屋の軒沿いを保つか。
  const corner = g.tick
  if (path === 'shed' && process.env.OSR_CHAIN === '1') {
    mkdirSync('coverage/chain', { recursive: true })
    writeFileSync('coverage/chain/corner.json', JSON.stringify(g))
  }
  go(524, path === 'shed' ? 1513 : 1510)
  return { g, grams, corner, shield, arrival: g.tick }
}

test('石橋を渡って斧で戸を破り、音に寄る群れを抜けて盾と物資を持ち帰る', () => {
  const g = start(valley518(), 518, '工兵')
  crossBridge(g)
  breach(g)
  const { go, wait, use } = walk(g)
  go(575.4, 1510.2)
  go(568, 1511)
  expect(go(557, 1511, 100)).toBeGreaterThan(0)
  go(555, 1512.95)
  go(550, 1512.95)
  go(549.25, 1510)
  go(546, 1506.54)
  use('D-h5-0', '戸を開ける')
  go(546, 1504)
  go(545, 1501)
  wait(12)
  expect(g.player.hp).toBe(100)
  const stored = JSON.stringify(g)
  const light = escape(stored, 'leave', 'road')
  const caught = escape(stored, 'take', 'road')
  const less = escape(stored, 'lighter', 'road')
  const home = escape(stored, 'take', 'shed')
  expect([light.grams, caught.grams, less.grams, home.grams]).toEqual([8980, 12180, 11980, 12180])
  expect(less.corner).toBe(light.corner)
  expect(less.arrival).toBe(light.arrival)
  expect(caught.corner).toBeGreaterThan(light.corner)
  expect(home.corner).toBe(caught.corner)
  expect(light.g.player.hp).toBe(100)
  expect(less.g.player.hp).toBe(100)
  expect(caught.g.player.hp).toBe(0)
  expect(
    caught.g.actors.filter((a) => a.hp && distance(a, caught.g.player) < 2).length,
  ).toBeGreaterThanOrEqual(3)
  const back = walk(home.g)
  back.go(510, 1510)
  back.go(511, 1506.55)
  back.use('D-h0-0', '戸を開ける')
  back.go(511, 1504.3)
  back.use('D-h0-0', '戸を閉める')
  back.wait(100)
  const saved = parse(JSON.stringify(home.g))
  expect(inside(saved, saved.player)?.id).toBe('D-h0')
  expect(saved.player.hp).toBe(100)
  expect(mass(saved.player.items)).toBe(12180)
  expect(saved.player.items).toEqual([...g.player.items, { ...home.shield, slot: 'off' }])
  expect(
    saved.props.find((b) => b.id === 'D-h5-32')?.items.some((s) => s.id === home.shield.id),
  ).toBe(false)
  expect(saved.actors.filter((a) => a.id.startsWith('D-dead') && !a.hp)).toHaveLength(0)
  expect(saved.props.find((b) => b.id === 'D-h8-0')?.hp).toBe(0)
  expect(saved.props.find((b) => b.id === 'D-h0-0')?.open).toBe(false)
  if (process.env.OSR_CHAIN === '1') {
    writeFileSync('coverage/chain/rack.json', stored)
    writeFileSync('coverage/chain/home.json', JSON.stringify(saved))
    console.log(
      [light, caught, less, home].map(({ g: world, grams, corner, arrival }) => [
        grams,
        corner,
        arrival,
        world.player.hp,
      ]),
    )
  }
}, 90000)
