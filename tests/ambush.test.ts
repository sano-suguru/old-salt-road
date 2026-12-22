import { test, expect } from 'vitest'
import { generate } from '../src/world/land'
import { start, step } from '../src/game/simulation'
import { at } from '../src/world/terrain'
import { actions, advanceLife } from '../src/game/life'
import { checkAmbush } from '../src/world/ambush'
import { outlet } from '../src/world/rain'
import { blocked } from '../src/world/space'
import { reach } from '../src/ui/interact'
import { distance } from '../src/game/model'

const valley = generate(518)
test('町の西門で雨樋を路地へ傾けると、落水音だけで軍馬が向き直る', () => {
  const g = start(structuredClone(valley), 518, '従士')
  expect(g.layoutSeed).toBeUndefined()
  const b = g.props.find((v) => v.name === '町の雨樋')!
  const horse = g.actors.find((a) => a.name === '首のない軍馬')!
  const statue = g.actors.find((a) => a.id === 'm13')!
  Object.assign(g.player, at(b.x, b.y + 0.6))
  expect(reach(g)).toContain(b)
  g.weather = '雨'
  actions(g, b)[0]!.start()
  const tip = outlet(b)
  expect(tip.x - b.x).toBe(3)
  expect(g.noises).toContainEqual(
    expect.objectContaining({ name: '落水', radius: 12, x: tip.x, y: tip.y }),
  )
  step(g, { aim: g.player, x: 0, y: 0, attack: false, push: false, guard: false, run: false })
  expect(horse.angle).toBeCloseTo(Math.atan2(tip.y - horse.y, tip.x - horse.x))
  expect(horse.combat?.special).toBe('charge')
  expect(statue.windup ?? 0).toBe(0)
  expect(statue.z).toBeCloseTo(3.5)
  g.weather = '晴れ'
  g.tick = 90
  g.noises = []
  advanceLife(g, false, false)
  expect(g.noises.some((n) => n.name === '落水')).toBe(false)
})

test('伏せた元衛兵と歩く死者を置き、這う死者にだけ高さ45 cmの隙間を用意する', () => {
  const g = structuredClone(valley)
  const sleepers = g.actors.filter((a) => a.combat?.prone)
  expect(new Set(sleepers.map((a) => a.name))).toEqual(new Set(['歩く死者', '元衛兵']))
  const beams = g.props.filter((p) => p.name === '支柱の隙間')
  expect(beams).toHaveLength(3)
  for (const beam of beams) {
    expect(beam.stage).toBe(45)
    expect(blocked(g, beam)).toBe(true)
    expect(g.actors.some((a) => a.name === '這う死者' && distance(a, beam) < 1.1)).toBe(true)
  }
  beams[0]!.stage = 44
  expect(() => checkAmbush(g)).toThrow('隙間')
})

test('三案で河岸道、南の畑道、水車小屋の行き止まりが変わる', () => {
  const bank = generate(4),
    barns = generate(0)
  expect([bank.template, barns.template, valley.template]).toEqual([0, 1, 2])
  expect([bank, barns, valley].map((g) => g.layoutSeed)).toEqual([undefined, undefined, undefined])
  expect(bank.roads.some((r) => r.points.some((p) => p.x === 555.25))).toBe(true)
  expect(barns.houses.some((h) => h.name === '納屋' && h.x === 538 && h.y === 1518)).toBe(true)
  for (const g of [bank, barns, valley]) {
    expect(blocked(g, at(568, 1520))).toBe(g.template === 2)
    expect(blocked(g, at(561, 1510))).toBe(false)
    expect(blocked(g, at(561, 1540))).toBe(false)
    expect(g.houses.length).toBe(144)
  }
})
