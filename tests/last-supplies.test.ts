import { expect, test } from 'vitest'
import { preview } from '../src/game/build'
import { mass } from '../src/game/catalog'
import { transfer } from '../src/game/inventory'
import { actions, harvestHint, harvestLoad } from '../src/game/life'
import { type Game } from '../src/game/model'
import { door, respawn, start, step } from '../src/game/simulation'
import { parse } from '../src/save/check'
import { reach } from '../src/ui/interact'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import { blocked } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

function startOver() {
  const g = start(valley518(), 518, '工兵')
  Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
  step(g, { x: 0, y: 0, aim: g.spawn, run: false, push: false, attack: false, guard: false })
  respawn(g, '工兵')
  expect(g.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
  return g
}
function source(g: Game, kind: 'scrap' | 'log') {
  const sites = g.props.filter((b) => b.kind === kind && b.name !== '流木')
  expect(sites).toHaveLength(1)
  const b = sites[0]!
  Object.assign(g.player, at(b.x - 1.2, b.y + 0.5))
  expect(blocked(g, g.player)).toBe(false)
  expect(reach(g)[0]?.id).toBe(b.id)
  return b
}

const counts = (g: Game) => g.player.items.slice(2).map((s) => [s.item, s.count])

test('再出発直後に鉄片2と丸太1。読み直して同じ場所で二日後に一回分だけ補充', () => {
  const g = startOver()
  for (const k of ['scrap', 'log'] as const) {
    const b = source(g, k)
    const once = actions(g, b)[0]!
    once.start()
    once.start()
    expect(b.ready).toBe(g.time + 48 * 3600)
  }
  expect(counts(g)).toEqual([
    ['iron', 2],
    ['log', 1],
  ])
  expect(mass(g.player.items)).toBe(6400)
  const read = parse(JSON.stringify(g))
  const b = source(read, 'scrap')
  read.time = b.ready! - 0.8
  expect(harvestHint(read, b)).toContain('3日目')
  actions(read, b)[0]!.start()
  expect(counts(read)).toEqual(counts(g))
  read.time = b.ready!
  actions(read, b)[0]!.start()
  expect(counts(read)).toEqual([
    ['iron', 4],
    ['log', 1],
  ])
  const trunk = source(read, 'log')
  actions(read, trunk)[0]!.start()
  // 先の一本を持ったままでは両手を空けられない。置いてから七日後も一回分だけ。
  expect(trunk.ready).toBe(read.time)
  const held = read.player.items.find((s) => s.item === 'log')!
  transfer(read, held.id, null)
  read.time += 7 * 86400
  actions(read, trunk)[0]!.start()
  expect(read.player.items.filter((s) => s.item === 'log')).toHaveLength(1)
  expect(trunk.ready).toBe(read.time + 48 * 3600)
  expect(harvestHint(read, trunk)).toContain('12日目')
})

test('二日間は空でも、床を敷けない倒木と廃材の位置、隣の石との差を残す', () => {
  const g = startOver()
  const p = new Paint()
  function draw(b: Game['props'][number]) {
    p.start({ ...b, k: 24, alpha: 0, low: false, angle: 30 }, 0)
    prop(p, g, b, undefined, false)
    return p.count + p.volumes.count
  }
  const driftwood = g.props.find((b) => b.name === '流木')!
  expect(harvestLoad(driftwood)).toBeUndefined()
  expect(actions(g, driftwood)).toEqual([])
  const rock = draw(g.props.find((b) => b.kind === 'rock')!)
  for (const kind of ['scrap', 'log'] as const) {
    const b = source(g, kind)
    expect(harvestLoad(b)).toBe(
      kind === 'scrap' ? '廃材　鉄片×2　0.5 kg' : '倒木　丸太×1　5 kg・両手',
    )
    const ready = draw(b)
    expect(ready).toBeGreaterThan(rock)
    actions(g, b)[0]!.start()
    expect(preview(g, 'floor', at(b.x - 0.5, b.y + 0.5), 0).error).toBe(b.name + 'に重なる')
    const empty = draw(b)
    expect(empty).toBeGreaterThan(0)
    expect(empty).toBeLessThan(ready)
    g.time = b.ready!
    expect(draw(b)).toBe(ready)
  }
})

test('林の倒木から入口へ回り、素手で製材台を直して板二束を受け取る', () => {
  const g = startOver()
  // 運搬だけを切り分けて個体を除外。戸を開ける操作と加工時間は通常どおり。
  g.actors = []
  const trunk = source(g, 'log')
  actions(g, trunk)[0]!.start()
  const p = g.player
  const idle = { x: 0, y: 0, aim: g.spawn, run: false, attack: false, push: false, guard: false }
  function walk(x: number, y: number) {
    const end = g.tick + 260
    while (Math.hypot(x - p.x, y - p.y) > 0.065) {
      if (g.tick >= end) throw Error([x, y, p.x, p.y].join())
      step(g, { ...idle, x: x - p.x, y: y - p.y })
    }
  }
  walk(445, 475.5)
  walk(445, 490)
  walk(452, 490)
  walk(452, 486.5)
  const gate = reach(g).find((b) => 'kind' in b && b.kind === 'door')!
  if (!('kind' in gate)) throw Error('戸がない')
  if (!gate.open) door(g, gate)
  walk(452, 482)
  const saw = reach(g).find((b) => b.name === '製材台')!
  function run(name: string, ticks: number) {
    const a = actions(g, saw).find((t) => t.name.startsWith(name))
    expect(a, g.notice).toBeDefined()
    a!.start()
    for (let i = 0; i < ticks; i++) step(g, idle)
  }
  run('止め木', 120)
  run('水路', 120)
  run('丸太', 750)
  run('板3', 0)
  const boards = reach(g).find((b) => b.name === '板')!
  expect(boards.items.map((s) => [s.item, s.count])).toEqual([
    ['plank', 2],
    ['plank', 1],
  ])
  expect(p.items.map((s) => s.item)).toEqual(['rough', 'bag'])
})
