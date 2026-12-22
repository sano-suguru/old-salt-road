import { stack } from '../src/game/catalog'
import { expect, test } from 'vitest'
import { valley518 } from './valleyFixture'
import { at } from '../src/world/terrain'
import { blocked, move, relocate } from '../src/world/space'
import { checkRampart } from '../src/world/rampart'
import { door, start, step } from '../src/game/simulation'
import { drive, transport } from '../src/game/transport'
import { distance } from '../src/game/model'
import { choices, reach } from '../src/ui/interact'
import { parse } from '../src/save/check'

function site() {
  const g = start(valley518(), 518, '工兵')
  const latch = g.props.find((p) => p.kind === 'facility' && p.name === '城門')!
  const gate = g.props.find((p) => p.kind === 'door' && p.name === '城門')!
  const cart = g.props.find((p) => p.kind === 'cart')!
  Object.assign(cart, { stage: 1, hp: 60, items: [stack('supply', 'plank', 2)] })
  // 戦闘と分け、門前まで運んだ荷車で衝突と操作だけを測る。
  g.actors = []
  g.player.items = []
  function board(x: number, y: number) {
    relocate(g, cart, at(x, y))
    Object.assign(g.player, at(x, y + 1.25))
    transport(g, cart)[0]!.start()
    expect(g.player.ride).toBe(cart.id)
  }
  return { g, gate, latch, cart, board }
}

test('01C 荷車は閉門中の近道を抜けられず、歩いて閂を引いた後は荷を積んだまま通れる', () => {
  const { g, gate, latch, cart, board } = site()
  const p = g.player
  const north = (steps: number) => {
    for (let i = 0; i < steps; i++) drive(g, 0, -1, false)
  }
  board(1480, 410)
  north(350)
  expect(cart.y).toBeCloseTo(401.09)
  expect(reach(g)).not.toContain(latch)
  for (let i = 0; i < 162; i++) drive(g, 0, 1, false)
  for (let i = 0; i < 200; i++) drive(g, -1, 0, false)
  expect(cart.x).toBeCloseTo(1469)
  north(400)
  expect(cart.y).toBeGreaterThan(395)
  expect(cart.y).toBeLessThan(396)
  for (let i = 0; i < 280 && cart.y < 409.99; i++) drive(g, 0, 1, false)
  for (let i = 0; i < 200; i++) drive(g, 1, 0, false)
  expect(cart.x).toBeCloseTo(1480)
  expect(cart.y).toBeCloseTo(410)
  drive(g, 0, 0, true)
  move(g, p, -7.8, 0)
  move(g, p, 0, 390 - p.y)
  expect(p.y).toBeCloseTo(390)
  move(g, p, 7.8, 0)
  move(g, p, 0, 8.1)
  expect(reach(g)).toContain(latch)
  choices(g, latch, () => {})
    .find((o) => o.name.includes('閂を引く'))!
    .start()
  const wait = () =>
    step(g, { aim: latch, x: 0, y: 0, attack: false, run: false, guard: false, push: false })
  for (let i = 0; i < 179; i++) wait()
  expect(gate.open).toBeFalsy()
  wait()
  expect(gate.open).toBe(true)
  expect(gate.barred).toBeFalsy()
  // 車輪を戸で挟んで足止めできない。外から閉め、再び開ける。
  move(g, p, 0, 411.25 - p.y)
  transport(g, cart)[0]!.start()
  north(182)
  expect(cart.y).toBeCloseTo(400, 1)
  door(g, gate)
  expect(g.notice).toContain('荷車')
  expect(gate.open).toBe(true)
  for (let i = 0; i < 30; i++) drive(g, 0, 1, false)
  drive(g, 0, 0, true)
  move(g, p, 0, -1.5)
  door(g, gate)
  expect(gate.open).toBe(false)
  door(g, gate)
  expect(gate.open).toBe(true)
  move(g, p, 0, 1.5)
  transport(g, cart)[0]!.start()
  north(395)
  expect(cart.y).toBeLessThan(380)
  const loaded = parse(JSON.stringify(g))
  expect(loaded.props.find((b) => b.id === gate.id)?.open).toBe(true)
  expect(loaded.player.ride).toBe(cart.id)
  expect(loaded.props.find((b) => b.id === cart.id)?.items).toEqual(cart.items)
})

test('16A 歩行口と城壁の欠落、門楼に伏せた元衛兵、旧版の抜け道を区別する', () => {
  const g = start(valley518(), 518, '従士')
  const guard = g.actors.find((a) => a.id === 'B-dead21')!
  expect(guard.name).toBe('元衛兵')
  expect(guard.combat?.prone).toBe(true)
  expect(distance(guard, at(1480, 400))).toBeLessThan(18)
  expect(blocked(g, guard)).toBe(false)
  for (const side of [-1, 1])
    for (const x of [7.8, 35, 77]) {
      const p = at(1480 + side * x, x === 7.8 ? 400 : 394)
      expect(blocked(g, p)).toBe(false)
      expect(blocked(g, p, 0.9)).toBe(true)
    }
  const missing = g.props.find((p) => p.id === 'B-rampart-1-1')!
  missing.hp = 0
  expect(() => checkRampart(g)).toThrow('城壁')
  g.props = g.props.filter((p) => !p.id.startsWith('B-rampart-'))
  g.generatorVersion = 8
  const old = parse(JSON.stringify(g))
  expect(old.generatorVersion).toBe(8)
  expect(blocked(old, at(1469, 394), 0.9)).toBe(false)
})

test('01C 閉じた城門は視線を遮り、開いた軍道では死者も内側まで追ってくる', () => {
  const g = start(valley518(), 518, '従士')
  const gate = g.props.find((b) => b.kind === 'door' && b.name === '城門')!
  const walker = g.actors.find((a) => a.id === 'B-dead0')!
  g.actors = [walker]
  Object.assign(walker, at(1480, 403), { home: at(1480, 403), angle: -Math.PI / 2 })
  Object.assign(g.player, at(1480, 397))
  function advance() {
    for (let i = 0; i < 210; i++)
      step(g, { aim: walker, x: 0, y: 0, attack: false, run: false, guard: false, push: false })
  }
  advance()
  expect(walker.y).toBe(403)
  const latch = g.props.find((b) => b.name === '城門' && b.kind === 'facility')!
  choices(g, latch, () => {})
    .find((o) => o.name.includes('閂を引く'))!
    .start()
  advance()
  expect(gate.open).toBe(true)
  advance()
  expect(walker.y).toBeLessThan(399)
})
