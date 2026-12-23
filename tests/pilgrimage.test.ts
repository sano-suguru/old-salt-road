import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { valley518 } from './valleyFixture'
import { construct, preview } from '../src/game/build'
import { transfer, use, work } from '../src/game/items'
import { listen } from '../src/view/audio'
import { start, step, door, stairs } from '../src/game/simulation'
import { distance, pos, type Job, type Prop } from '../src/game/model'
import { at } from '../src/world/terrain'
import { choices, reach } from '../src/ui/interact'
import { parse } from '../src/save/check'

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

// OSR_TOUR=1。全職で同じ橋を渡り、修道騎士は移設後の保存から鐘を聞いて起きるまで進める。
for (const job of ['従士', '弓兵', '修道騎士', '工兵'] as const)
  it.runIf(process.env.OSR_TOUR === '1')(
    '04・09・11A　' + job + 'が教会で食べて布を洗い、寝台を安全な所へ移して休む',
    () => {
      const { g, p, go } = enterChurch(job)
      const part = (id: string) => g.props.find((b) => b.id === id)!
      const bed = part('D-bed')
      const shelf = g.props.find((b) => b.house === bed.house && b.name === '薬棚')!
      const act = (b: Prop, match: string) => {
        expect(reach(g)).toContain(b)
        const action = choices(g, b, () => {}).find((a) => a.name.includes(match))
        expect(action, b.name + 'から' + match).toBeDefined()
        action!.start()
      }
      const idle = {
        x: 0,
        y: 0,
        aim: g.spawn,
        run: false,
        push: false,
        guard: false,
        attack: false,
      }
      const finish = (ticks: number) => {
        expect(work(g)?.left, g.notice).toBe(ticks)
        for (let i = 0; i < ticks; i++) step(g, idle)
      }
      go(588, 1503)
      go(589.8, 1503)
      const table = part('D-table')
      expect(reach(g)).toContain(table)
      transfer(g, table.items.find((s) => s.item === 'bread')!.id, table)
      expect(table.items).toHaveLength(0)
      const before = p.food
      use(g, p.items.find((s) => s.item === 'bread')!.id)
      expect(p.food).toBe(before + 25)
      go(589.8, 1500)
      go(602, 1500)
      go(601.24, 1497.5)
      expect(reach(g)).toContain(shelf)
      for (const item of ['pot', 'cloth'])
        transfer(g, shelf.items.find((s) => s.item === item)!.id, shelf)
      go(602, 1498)
      go(603, 1500)
      go(604, 1503.5)
      act(part('D-jug'), '革袋に水をくむ')
      act(part('D-jug'), '飲む')
      go(603, 1500)
      go(603.5, 1497.5)
      act(part('D-basin'), '清潔な布')
      finish(240)
      expect(p.items.find((s) => s.item === 'clean')?.count).toBe(2)
      expect(p.items.find((s) => s.item === 'flask')?.water).toBe(3)
      go(603, 1499.5)
      // 元衛兵から起きる場所まで12.26 m、寝台までは11 m。北へ移すと両方が12 mを超える。
      act(bed, '6時間')
      expect(p.rest).toBe(0)
      expect(g.notice).toBe('近くに敵がいる')
      act(bed, '帰還先')
      const target = at(602.5, 1498.5)
      expect(preview(g, 'bed', target, 1, bed).error).toBe('')
      construct(g, 'bed', target, 1, bed)
      finish(180)
      expect(bed).toMatchObject({ ...target, w: 1.8, h: 1.1 })
      act(bed, '6時間')
      expect(p).toMatchObject({ hp: 100, bed: bed.id, restBed: bed.id, rest: 27000 })
      if (job !== '修道騎士') return
      const loaded = parse(JSON.stringify(g))
      const hearAt = (tick: number) => {
        while (loaded.tick < tick && loaded.player.rest) step(loaded, idle)
        expect(loaded.tick, loaded.notice).toBe(tick)
        return listen(loaded, 30, 0, 0)
      }
      expect(hearAt(21375)).toBe('')
      expect(hearAt(22500)).toContain('左奥・前庭の鐘')
      expect(hearAt(22740)).toContain('左奥・格子下の小鐘')
      hearAt(g.tick + 27000)
      expect(loaded.player).toMatchObject({ hp: 100, bed: bed.id, rest: 0 })
      expect(loaded.player.restBed).toBeUndefined()
      expect(pos(loaded.player)).toEqual(pos(p))
      expect(loaded.player.water).toBeCloseTo(p.water - 24)
      expect(loaded.player.food).toBeCloseTo(p.food - 15)
    },
    180000,
  )
