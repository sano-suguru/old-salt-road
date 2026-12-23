import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { valley518 } from './sharedValley'
import { construct, preview } from '../src/game/build'
import { use } from '../src/game/items'
import { restNames } from '../src/game/life'
import { start, step, door, stairs } from './journey'
import { distance, pos, type Job } from '../src/game/model'
import { at } from '../src/world/terrain'
import { reach } from '../src/ui/interact'
import { parse } from '../src/save/check'
import { traveller } from './traveller'

function enterChurch(job: Job, record = false) {
  const g = start(valley518(), 518, job)
  const p = g.player
  function capture(name: string) {
    if (!record || process.env.OSR_TOUR !== '1') return
    mkdirSync('test-results/road', { recursive: true })
    writeFileSync('test-results/road/' + name + '.json', JSON.stringify(g))
  }
  function go(x: number, y: number) {
    const dest = at(x, y, p.floor)
    const timeout = g.tick + Math.ceil(distance(p, dest) * 20) + 40
    while (distance(p, dest) > 0.115 && g.tick < timeout && p.hp > 0) {
      step(g, {
        x: x - p.x,
        y: y - p.y,
        aim: dest,
        push: false,
        run: p.stamina > 28,
        guard: false,
        attack: false,
      })
    }
    if (distance(p, dest) > 0.115)
      throw new Error(
        JSON.stringify({
          dest,
          player: pos(p),
          hp: p.hp,
          tick: g.tick,
          near: g.actors.filter((a) => distance(p, a) < 3).map((a) => [a.name, a.x, a.y]),
          things: reach(g).map((a) => a.name),
        }),
      )
  }
  go(526, 1509)
  go(535, 1509)
  go(541, 1512)
  go(548, 1512)
  go(555, 1511)
  capture('bridge')
  go(566, 1511)
  go(582, 1510)
  capture('chapel')
  go(588, 1507)
  const gate = g.props.find((b) => b.name === '教会の正門')!
  expect(reach(g)).toContain(gate)
  door(g, gate)
  go(588, 1505)
  door(g, gate)
  expect(gate.open).toBe(false)
  return { g, p, go, capture }
}

it('従士が石橋を渡り、教会の正門を内側から閉めて鐘楼から納骨堂へ下りる', () => {
  const { g, p, go, capture } = enterChurch('従士', true)
  go(588, 1498)
  capture('nave')
  go(585, 1497)
  const stair = g.props.find((b) => b.id === 'D-tower')!
  expect(reach(g)).toContain(stair)
  stairs(g, stair)
  expect(p.floor).toBe(-1)
  capture('crypt')
  expect(parse(JSON.stringify(g)).player.floor).toBe(-1)
}, 30000)

// OSR_TOUR=1。全職で同じ部屋に入り、食べ、布を洗い、敵から離した寝台で眠る。
for (const job of ['従士', '弓兵', '修道騎士', '工兵'] as const)
  it.runIf(process.env.OSR_TOUR === '1')(
    job + 'が教会で食べて布を洗い、寝台を安全な所へ移して休む',
    () => {
      const g = start(valley518(), 518, job)
      const p = g.player
      const t = traveller(g)
      const act = (id: string, verb: string) => t.visit(t.prop(id), verb)
      const table = t.prop('D-table')
      p.food = 60
      t.take(table, 'bread')
      expect(table.items).toHaveLength(0)
      use(g, t.carried('bread')!.id)
      t.finish()
      expect(p.food).toBeGreaterThan(80)
      const bed = t.prop('D-bed')
      const shelf = g.props.find((b) => b.house === bed.house && b.name === '薬棚')!
      for (const item of ['pot', 'cloth']) t.take(shelf, item)
      p.water = 60
      act('D-jug', '革袋に水をくむ')
      act('D-jug', '飲む')
      expect(p.water).toBeGreaterThan(80)
      const clean = () => p.items.reduce((n, s) => n + (s.item === 'clean' ? s.count : 0), 0)
      const had = clean()
      act('D-basin', '清潔な布')
      expect(clean()).toBe(had + 1)
      expect(t.carried('flask')?.water).toBe(3)
      // 南の寝台は元衛兵から12 m以内にある。北へ移すと休める。
      act(bed.id, restNames[6]!)
      expect(p.rest).toBe(0)
      expect(g.notice).toBe('近くに敵がいる')
      t.act(bed, '帰還先')
      t.walk(at(603, 1499.7), 0.15)
      const target = at(602.5, 1498.5)
      expect(preview(g, 'bed', target, 1, bed).error).toBe('')
      construct(g, 'bed', target, 1, bed)
      t.finish()
      expect(bed).toMatchObject({ ...target, w: 1.8, h: 1.1 })
      const [water, food] = [p.water, p.food]
      act(bed.id, restNames[6]!)
      expect(p.rest, g.notice).toBeGreaterThan(26000)
      expect(p).toMatchObject({ bed: bed.id, restBed: bed.id })
      // 眠っている間の保存から続けても、同じ朝を迎える。
      const saved = parse(JSON.stringify(g))
      const idle = { x: 0, y: 0, run: false, push: false, guard: false, attack: false }
      for (const world of [g, saved])
        while (world.player.rest && world.player.hp) step(world, { ...idle, aim: bed })
      expect(saved).toEqual(g)
      expect(p.restBed).toBeUndefined()
      expect(p.hp).toBe(100)
      expect(p.water).toBeLessThan(water)
      expect(p.food).toBeLessThan(food)
    },
    180000,
  )
