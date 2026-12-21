// ROAD_MONTH=1 pnpm test tests/life.test.ts
// 生活処理だけの耐久試験。移動は既知の操作点に立たせ、戦闘・経路・描画は対象外。
import { expect } from 'vitest'
import { generate } from '../src/world/land'
import { blocked, barrier } from '../src/world/space'
import { region, type Game, type Prop } from '../src/game/model'
import { start, step, respawn } from '../src/game/simulation'
import { actions, advanceLife } from '../src/game/life'
import { advanceItems, recipes, use, work, transfer } from '../src/game/items'
import { parse } from '../src/save/check'

function wait(g: Game, count: number) {
  for (let i = 0; i < count; i++) {
    ++g.tick
    while (g.noises[0] && g.noises[0].tick < g.tick - 30) g.noises.shift()
    advanceItems(g, false)
    g.time = (Math.round(g.time * 5) + 4) / 5
    advanceLife(g, false, false)
    if (!g.player.hp) throw new Error('予定外の死亡 tick ' + g.tick)
  }
}
function stand(g: Game, p: Prop) {
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ] as const) {
    const at = { x: p.x + dx * 1.3, y: p.y + dy * 1.3, floor: p.floor }
    if (blocked(g, at)) continue
    const obstruction = barrier(g, at, p, 'sight')
    if (obstruction && obstruction !== p) continue
    Object.assign(g.player, at)
    return
  }
  throw new Error('操作点がない ' + p.id)
}
const plots = (g: Game, k: Prop['kind']) =>
  g.props.filter((p) => p.kind === k && region(p) === 'D' && p.floor === 0)
function operate(g: Game, p: Prop) {
  stand(g, p)
  actions(g, p)[0]!.start()
}
function rebuild(g: Game) {
  for (const p of plots(g, 'branch').slice(0, 5)) operate(g, p)
  for (const p of plots(g, 'rock').slice(0, 2)) operate(g, p)
  for (const name of ['木の金槌', '粗い杖']) {
    recipes(g)
      .find((r) => r.name.includes(name))!
      .start()
    wait(g, work(g)!.left)
  }
  for (const p of plots(g, 'straw').slice(0, 2)) operate(g, p)
  const loom = plots(g, 'loom')[0]!
  operate(g, loom)
  wait(g, 750)
  operate(g, loom)
  const cloth = g.props.at(-1)!
  transfer(g, cloth.items[0]!.id, cloth)
  expect(g.player.items.map((s) => s.item)).toEqual(
    expect.arrayContaining(['cloth', 'crudeMallet', 'crudeStaff']),
  )
}

export function month() {
  const seed = 518
  let g = start(generate(seed), seed, '従士')
  const began = performance.now()
  const cpu = process.threadCpuUsage()
  const dayTicks = 108000
  const weather = new Set<string>()
  let apples = 0
  for (let day = 1; day <= 30; day++) {
    const traders = g.actors.filter((a) => ['渡守', '車大工', '炭焼き'].includes(a.name))
    if (day === 10) {
      expect(traders).toHaveLength(3)
      for (const a of traders) a.hp = 0
    }
    if (day >= 10) expect(traders.every((a) => a.hp === 0 && !actions(g, a).length)).toBe(true)
    if (day === 20) {
      // 次の出血で死亡させる。死亡袋の生成・職変更は製品の通常処理を使う。
      Object.assign(g.player, { hp: 1, bleeding: true, bleedTicks: 89 })
      step(g, { x: 0, y: 0, run: false, attack: false, push: false, guard: false, aim: g.spawn })
      expect(g.player.hp).toBe(0)
      respawn(g, '工兵')
      expect(g.player.items.map((s) => s.item)).toEqual(['rough', 'bag'])
      expect(g.props.find((p) => p.name === '死亡袋')!.items.some((s) => s.item === 'sword')).toBe(
        true,
      )
    }
    if (day !== 20) wait(g, 1)
    const well = plots(g, 'well')[0]!
    const bed = plots(g, 'bed')[0]!
    const orchard = plots(g, 'apple')
    for (let period = 0; period < 4; period++) {
      operate(g, well)
      for (const tree of orchard.slice(period * 2, Math.min(6, period * 2 + 2))) {
        operate(g, tree)
        const item = g.player.items.find((s) => s.item === 'apple')!
        use(g, item.id)
        expect(g.player.items.some((s) => s.item === 'apple')).toBe(false)
        apples++
      }
      if (day === 20 && period === 0) rebuild(g)
      stand(g, bed)
      const options = actions(g, bed)
      options.at(-1)!.start()
      expect(g.player.bed).toBe(bed.id)
      options[1]!.start()
      expect(g.player.rest).toBeGreaterThan(0)
      wait(g, dayTicks * (day - 1 + (period + 1) / 4) - g.tick)
      expect(g.player.rest).toBe(0)
      expect(g.player.food).toBeGreaterThan(20)
      expect(g.player.water).toBeGreaterThan(20)
      weather.add(g.weather)
    }
    g = parse(JSON.stringify(g))
  }
  expect(g.tick).toBe(dayTicks * 30)
  expect(g.time).toBe(50400 + 86400 * 30)
  expect(apples).toBe(180)
  expect(weather.size).toBe(3)
  const end = process.threadCpuUsage(cpu)
  console.info('30日生活', {
    seed,
    apples,
    ticks: g.tick,
    hp: g.player.hp,
    water: g.player.water,
    food: g.player.food,
    elapsedMs: Math.round(performance.now() - began),
    cpuMs: Math.round((end.system + end.user) / 1000),
  })
}
