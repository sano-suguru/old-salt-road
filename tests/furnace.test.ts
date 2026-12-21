import { expect, test, vi } from 'vitest'
import { Paint } from '../src/view/paint'
import { exposeVent } from '../src/view/furnace'
import { machine } from '../src/view/mill'
import { advanceItems, stack } from '../src/game/items'
import { fight } from '../src/game/combat'
import { blowing, inSteam, warm } from '../src/game/heat'
import { advanceLife, actions } from '../src/game/life'
import { distance, pos, type Game } from '../src/game/model'
import { start } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { checkFurnace, furnace } from '../src/world/furnace'
import { generate } from '../src/world/land'
import { addProp, barrier, blocked, move } from '../src/world/space'
import { at } from '../src/world/terrain'

const valley = generate(518)
function village() {
  const g = start(structuredClone(valley), 518, '工兵')
  const snake = g.actors.find((a) => a.name === 'バジリスク')!
  const intake = g.props.find((b) => b.name === '取水板')!
  const b = g.props.find((o) => o.name === 'ふいご')!
  return { g, snake, intake, b }
}
function advance(g: Game, ticks: number) {
  for (let i = 0; i < ticks; i++) {
    g.tick++
    fight(g, { aim: g.player, guard: false, attack: false, push: false })
  }
}

test('16B 両方の寝床で視線を遮り、炉の脇を抜けて斜坑へ戻れる', () => {
  const { g, b, snake } = village()
  checkFurnace(g)
  const stair = g.props.find((p) => p.name === '坑道・斜坑')!
  const portal = barrier(g, snake, stair, 'sight')!
  expect(portal.name).toBe('坑道の遮蔽板')
  expect(g.actors.find((a) => a.id === 'C-dead22')).toMatchObject({ name: '這う死者', floor: -1 })
  expect(g.props.filter((p) => p.name === portal.name && p.floor === -1)).toHaveLength(2)
  const walker = at(2509.5, 530)
  for (const point of [at(2509.5, 517.65), at(2504, 517.65), pos(stair)]) {
    move(g, walker, point.x - walker.x, point.y - walker.y)
    expect(distance(walker, point)).toBeLessThan(1e-6)
    expect(inSteam(walker, b)).toBe(false)
  }
  portal.hp = 0
  expect(barrier(g, snake, stair, 'sight')).toBeUndefined()
  expect(() => checkFurnace(g)).toThrow('遮蔽')
  portal.hp = 60
  addProp(g, { ...portal, id: 'wall', ...at(2509.5, 524) })
  expect(() => checkFurnace(g)).toThrow('外階段')
})

test('寝床をふさいでも銅山の組だけを選び直す。再生成した石床と遮蔽板も対応する', () => {
  const { g, snake } = village()
  const old = pos(snake)
  const other = g.actors.find((a) => a.id === 'C-dead0')!
  const copy = structuredClone(other)
  g.props = g.props.filter((b) => !b.id.startsWith('C-screen-'))
  g.repairs = []
  addProp(g, {
    ...old,
    kind: 'stone',
    id: 'debris',
    w: 0.11,
    h: 0.11,
    hp: 1,
    items: [],
    name: '岩',
  })
  furnace(g, 518)
  checkFurnace(g)
  expect(g.repairs[0]).toContain('銅山')
  expect(blocked(g, snake.home)).toBe(false)
  expect(distance(old, snake.home)).toBeGreaterThan(0.4)
  expect(other).toEqual(copy)
})

test('08J 白い予告30tickの後だけ幅1.2m・長さ3mに噴出し、毎周期の損傷は一度', () => {
  const { g, b, intake } = village()
  g.player.food = 15
  g.time = 8 * 3600
  expect(blowing(intake, g.time - 1)).toBe(false)
  expect(blowing(intake, 16 * 3600)).toBe(false)
  for (const sign of [-1, 1]) {
    expect(inSteam(at(b.x + sign * 0.6, b.y + 0.5), b)).toBe(true)
    expect(inSteam(at(b.x + sign * 0.601, b.y + 2), b)).toBe(false)
  }
  expect(inSteam(at(b.x, b.y + 3.5), b)).toBe(true)
  expect(inSteam(at(b.x, b.y + 3.501), b)).toBe(false)
  expect(inSteam(at(b.x, b.y + 2, -1), b)).toBe(false)
  Object.assign(g.player, at(b.x, b.y + 2))
  const tick = (t: number) => {
    g.tick = t
    advanceLife(g, false, false)
    return b.stage
  }
  expect(tick(44)).toBe(0)
  for (let t = 180; t < 210; t++) expect(tick(t)).toBe(1)
  expect(g.player.hp).toBe(100)
  for (let t = 210; t < 240; t++) expect(tick(t)).toBe(2)
  expect(g.player.hp).toBe(88)
  expect(tick(240)).toBe(0)
  tick(360)
  tick(390)
  expect(g.player.hp).toBe(76)
  Object.assign(g.player, pos(intake))
  actions(g, intake)[0]!.start()
  expect(b.stage).toBe(0)
  expect(tick(391)).toBe(0)
})

test('08F 夜の石床へ歩いて寄り、取水停止は保存を挟んでも30分後に坑口へ戻る', () => {
  const { g, snake, intake } = village()
  g.time = 21 * 3600
  Object.assign(g.player, at(2501, 535))
  g.actors = [snake]
  advance(g, 200)
  expect(distance(snake, snake.work!)).toBeLessThan(0.13)
  Object.assign(g.player, pos(intake))
  actions(g, intake)[0]!.start()
  expect(intake.open).toBe(false)
  Object.assign(g.player, at(2501, 535))
  const copy = parse(JSON.stringify(g))
  const guard = copy.actors[0]!
  const gate = copy.props.find((b) => b.name === '取水板')!
  copy.time += 1799
  advance(copy, 30)
  expect(distance(guard, guard.work!)).toBeLessThan(0.13)
  copy.time++
  advance(copy, 200)
  expect(distance(guard, guard.home)).toBeLessThan(0.13)
  Object.assign(copy.player, pos(gate))
  actions(copy, gate)[0]!.start()
  expect(warm(gate, copy.time + 1799)).toBe(false)
  expect(warm(gate, copy.time + 1800)).toBe(true)
})

test('坑夫宅の屋根が退き、低負荷でも噴出口の両端は白い予告中も噴出中も同じ', () => {
  const { g, b } = village()
  Object.assign(g.player, at(2509.5, 517.65))
  const p = new Paint()
  p.start({ x: g.player.x, y: g.player.y, k: 24, low: true, alpha: 0, angle: 30, flash: false }, 6)
  const cut = new Set<string>()
  exposeVent(p, g.player, g.props, cut)
  expect(cut.has('C-h2')).toBe(true)
  const ground = vi.spyOn(p, 'ground')
  for (const stage of [1, 2]) {
    b.stage = stage
    ground.mockClear()
    machine(p, g, b)
    expect(ground.mock.calls.map(([x, y, , , length]) => [x, y, length])).toEqual([
      [b.x - 0.6, b.y + 2, 3],
      [b.x + 0.6, b.y + 2, 3],
    ])
  }
})

test('08J 帯の脇から釘を打てる。加工の途中で終業したら鉄片を失わない', () => {
  const { g, b } = village()
  Object.assign(g.player, at(b.x - 1.1, b.y + 0.13))
  expect(blocked(g, g.player)).toBe(false)
  expect(inSteam(g.player, b)).toBe(false)
  g.player.items.push(stack('scrap', 'iron', 2))
  g.time = 15 * 3600
  const total = (item: string) =>
    g.player.items.reduce((n, s) => (s.item === item ? n + s.count : n), 0)
  const nails = total('nail')
  function workday(end: number) {
    actions(g, b)[0]!.start()
    g.time = end
    for (let i = 0; i < 240; i++) advanceItems(g, false)
  }
  workday(16 * 3600 - 30)
  expect(total('nail')).toBe(nails + 12)
  expect(total('iron')).toBe(1)
  workday(16 * 3600)
  expect(total('iron')).toBe(1)
  expect(g.notice).toContain('止まった')
})
