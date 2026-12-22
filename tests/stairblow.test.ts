import { expect, test } from 'vitest'
import { kit, stack } from '../src/game/catalog'
import { pos, type Game, type Prop } from '../src/game/model'
import { stairs, step, type Controls } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { generatorVersion } from '../src/world/version'
import { input, spawn } from './ranks'
import { savedVillage } from './saveFixture'

const below = { ...spawn, floor: -1, x: spawn.x - 11 }
function stairwell() {
  const g = savedVillage()
  g.generatorVersion = generatorVersion
  g.player.job = '工兵'
  g.player.items = kit('工兵')
  g.actors = []
  Object.assign(g.player, below)
  const shape = { hp: 60, w: 0.33, h: 1.41 }
  g.props = [
    { ...shape, ...below, kind: 'stairs', id: 'up', name: '上り', items: [], to: spawn },
    { ...shape, ...spawn, kind: 'stairs', id: 'down', name: '下り', items: [], to: below },
    { ...shape, ...spawn, kind: 'post', id: 'post', name: '遮蔽板', items: [], x: spawn.x + 1.15 },
  ]
  return g
}
function use(g: Game) {
  const entry = g.props.find((b) => b.kind === 'stairs' && b.floor === g.player.floor)!
  stairs(g, entry)
}
function tick(g: Game, n: number, keys: Partial<Controls> = {}) {
  for (let i = 0; i < n; i++) {
    const aim = pos(g.player)
    aim.x += 4
    step(g, { ...input, aim, ...keys })
  }
}
function wall(b: Prop) {
  return { ...b, kind: 'stone' as const, name: '補修壁', hp: 4 }
}

test('21A・23　銅山の地下で上げた手斧を下ろす。読込や往復で戻り時間や消費を飛ばさない', () => {
  for (const version of [1, generatorVersion]) {
    const g = stairwell()
    g.generatorVersion = version
    tick(g, 1, { attack: true })
    const { cooldown, stamina } = g.player
    expect(g.player.windup).toBe(10)
    const copy = parse(JSON.stringify(g))
    expect(copy.player.combat?.swing).toEqual(g.player.combat?.swing)
    use(copy)
    expect(pos(copy.player)).toEqual(spawn)
    expect(copy.player).toMatchObject({ windup: 0, cooldown, stamina })
    expect(copy.player.combat?.swing).toBeUndefined()
    const saved = parse(JSON.stringify(copy))
    use(saved)
    use(saved)
    tick(saved, cooldown! - 1, { attack: true })
    expect(saved.props[2]!.hp).toBe(60)
    expect(saved.player.items.find((s) => s.item === 'axe')!.wear).toBe(50)
    expect(saved.player.cooldown).toBe(1)
    tick(saved, 1, { attack: true })
    tick(saved, 14)
    expect(saved.props[2]!.hp).toBe(50)
  }
})

test('21A　有効期間中も次の階を斬らない。踊り場が埋まっていればその場で振りきる', () => {
  for (const blocked of [false, true]) {
    const g = stairwell()
    Object.assign(g.player, spawn)
    const board = g.props[2]!
    board.y += 0.85
    const target = { ...board, ...below, x: below.x + 1.15, y: below.y + 0.85, id: 'other' }
    g.props.push(target)
    if (blocked) g.props.push({ ...target, ...below, id: 'block', kind: 'wall', w: 5, h: 5 })
    tick(g, 1, { attack: true })
    tick(g, 10)
    expect(g.player.combat?.swing?.elapsed).toBe(1)
    expect(board.hp).toBe(60)
    use(g)
    expect(g.player.floor).toBe(blocked ? 0 : -1)
    tick(g, 4)
    expect(board.hp).toBe(blocked ? 50 : 60)
    expect(target.hp).toBe(60)
  }
})

test('21A　補修壁への大槌も階を越えない', () => {
  const g = stairwell()
  g.player.items = [{ ...stack('tool', 'sledge'), slot: 'hand' }]
  const stone = wall(g.props[2]!)
  g.props[2] = stone
  g.props.push({ ...stone, ...below, x: below.x + 1.15, id: 'mine' })
  tick(g, 1, { attack: true })
  expect(g.player.windup).toBe(15)
  use(g)
  tick(g, 30)
  expect(stone.hp).toBe(4)
  expect(g.props[3]!.hp).toBe(4)
})

test('07B・21A　装填は構え直し。装填済みの太矢と、既に放った弾は一つだけ残す', () => {
  const g = stairwell()
  g.player.items = [
    { ...stack('tool', 'crossbow'), slot: 'hand' },
    { ...stack('bag', 'bag'), slot: 'bag' },
    stack('round', 'bolt'),
  ]
  tick(g, 95, { guard: true })
  expect(g.player.combat?.aim).toBe(95)
  use(g)
  expect(g.player.guard).toBe(false)
  tick(g, 1, { guard: true })
  expect(g.player.combat?.aim).toBe(1)
  tick(g, 95, { guard: true })
  use(g)
  expect(g.player.items[0]?.loaded).toBe(true)
  expect(g.player.items.some((s) => s.item === 'bolt')).toBe(false)
  tick(g, 12, { guard: true })
  tick(g, 1, { guard: true, attack: true })
  expect(g.shots).toHaveLength(1)
  use(g)
  const copy = parse(JSON.stringify(g))
  expect(copy.shots[0]?.floor).toBe(-1)
  expect(copy.player.floor).toBe(0)
  tick(copy, 20)
  expect(copy.shots).toHaveLength(0)
  expect(
    copy.props.filter((b) => b.items.some((s) => s.item === 'bolt')).map((b) => b.floor),
  ).toEqual([-1])
})

test('07・21A　盾は下ろす。既に押し返した後の硬直と再拘束禁止は保つ', () => {
  const g = stairwell()
  g.player.items = kit('従士')
  tick(g, 1, { guard: true })
  expect(g.player.guard).toBe(true)
  use(g)
  expect(g.player.guard).toBe(false)
  tick(g, 1, { push: true })
  expect(g.player.cooldown).toBe(12)
  g.player.combat!.pullUntil = g.tick + 60
  use(g)
  expect(g.player.cooldown).toBe(12)
  expect(g.player.combat?.pullUntil).toBe(g.tick + 60)
})
