import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { generate } from '../src/world/land'
import { start, step, door, stairs } from '../src/game/simulation'
import { distance, pos } from '../src/game/model'
import { at } from '../src/world/terrain'
import { reach } from '../src/ui/interact'
import { parse } from '../src/save/check'

it('従士が石橋を渡り、教会の正門を内側から閉めて鐘楼から納骨堂へ下りる', () => {
  const g = start(generate(518), 518, '従士')
  const p = g.player
  function capture(name: string) {
    if (process.env.OSR_TOUR !== '1') return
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
