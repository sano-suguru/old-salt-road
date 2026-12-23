import { expect, test } from 'vitest'
import { distance, pos } from '../src/game/model'
import { start, step, night } from './journey'
import { parse } from '../src/save/check'
import { choices, reach } from '../src/ui/interact'
import { yards } from '../src/world/market'
import { generate, generateWithSurvey } from '../src/world/land'
import { blocked, inside } from '../src/world/space'
import { at } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

test('集落の群れと別に、砦の稽古場、選鉱場、脱穀場、市、網干し場に屋外の死者を置く', () => {
  const { land, groups, facilities } = generateWithSurvey(0)
  const totals = (district: string) => {
    const people = (sites: typeof groups) =>
      sites.flatMap((q) => q.members).filter((a) => a.id.startsWith(district + '-dead'))
    return [people(groups).length, people(facilities).length]
  }
  expect(totals('A')).toEqual([10, 0])
  expect(totals('B')).toEqual([15, 12])
  expect(totals('C')).toEqual([15, 5])
  expect(totals('D')).toEqual([15, 5])
  expect(totals('E')).toEqual([20, 24])
  expect(totals('F')).toEqual([10, 4])
  const traces = land.props.filter((b) => b.id.startsWith('yard-'))
  expect(traces).toHaveLength(facilities.length)
  expect(traces.map((b) => b.name)).toEqual(
    expect.arrayContaining([
      '稽古場の的板',
      '選鉱場の浅箱',
      '脱穀場の莚',
      '市の染物',
      '網干し場の網',
    ]),
  )
  for (const { members, center } of facilities) {
    const trace = traces.find((b) => distance(b, center) < 7)!
    if (trace.name === '稽古場の的板') expect(members.some((a) => a.name === '元衛兵')).toBe(true)
    expect(members.every((a) => !a.combat?.prone)).toBe(true)
  }
})

test('教会の壁のすぐ内側に迷入した走る死者を、納屋の仕事場へ移す', () => {
  const g = generate(10)
  expect(inside(g, at(587.34387, 1494.52456))?.id).toBe('D-h3')
  const runner = g.actors.find((a) => a.id === 'D-dead19')!
  expect(runner.name).toBe('走る死者')
  expect(blocked(g, runner, 0.48)).toBe(false)
  expect(inside(g, runner)).toBeUndefined()
  const straw = g.props.find((b) => b.name === '脱穀場の莚')!
  expect(distance(straw, runner)).toBeLessThanOrEqual(9)
})

test('群れに入れない最後の一体も、教会内や北壁の中に残さない', () => {
  for (const y of [1494, 1494.52456]) {
    const g = valley518()
    const original = at(587.34387, y)
    const a = g.actors.find((b) => b.id === 'D-dead19')!
    Object.assign(a, original, { home: pos(original) })
    expect(!!inside(g, a) || blocked(g, a)).toBe(true)
    const before = [...g.repairs!]
    expect(yards(g, 518, [a], [])).toHaveLength(0)
    const row = `道端を補正 D-dead19 (587.34,${y.toFixed(2)},0)→(${a.x.toFixed(2)},${a.y.toFixed(2)},0)`
    expect(g.repairs).toEqual([...before, row])
    yards(g, 518, [a], [])
    expect(g.repairs).toEqual([...before, row])
    expect(distance(a, original)).toBeLessThan(11)
    expect(inside(g, a)).toBeUndefined()
    expect(blocked(g, a, 0.4)).toBe(false)
    expect(distance(a, a.home)).toBe(0)
  }
})

test('染物を調べると、店ごとに残った品と持ち出しの跡を読み分けられる', () => {
  const g = start(valley518(), 518, '従士')
  const inspect = (x: number, y: number) => {
    Object.assign(g.player, at(x, y))
    expect(blocked(g, g.player)).toBe(false)
    const sign = reach(g)[0]!
    expect(sign.name).toBe('市の染物')
    const choice = choices(g, sign, () => {})[0]!
    expect(choice.name).toBe('調べる')
    choice.start()
    return g.notice
  }
  expect(inspect(1522, 1554)).toContain('金糸')
  expect(inspect(1606, 1506)).toContain('引きずった跡')
})

test('夜の市で灯りを持つと露店の死者が追い、盾を構えて退ける。昼に屈んで通れば追わない', () => {
  const y = 1513
  for (const late of [true, false]) {
    const g = start(valley518(), 518, '従士')
    if (late) night(g, true)
    Object.assign(g.player, at(1617, y), { crouch: true })
    const input = {
      x: -1,
      y: 0,
      aim: at(1606, y),
      run: false,
      push: false,
      guard: false,
      attack: false,
    }
    const chase = new Set<string>()
    for (let i = 0; i < 107; i++) {
      step(g, input)
      for (const a of g.actors) if (a.combat?.quarry === 'player') chase.add(a.id)
    }
    expect(g.player.x).toBeLessThan(1613)
    if (!late) {
      expect(chase.size).toBe(0)
      continue
    }
    expect([...chase]).toEqual(expect.arrayContaining(['E-dead31', 'E-dead37']))
    const after = parse(JSON.stringify(g))
    for (const current of [g, after]) {
      current.player.crouch = false
      for (let i = 0; i < 200 && current.player.x < 1616.86; i++)
        step(current, { ...input, x: 1, guard: true })
    }
    expect(after.player.x).toBeGreaterThanOrEqual(1616.86)
    expect(after.player.guard).toBe(true)
    expect(after.player.hp).toBe(100)
    expect(after.player).toEqual(g.player)
    for (const id of chase)
      expect(after.actors.find((a) => a.id === id)).toEqual(g.actors.find((a) => a.id === id))
  }
})

test('版14で市外れを這っていた死者は、読み直しても露店へ移らない', () => {
  const g = start(valley518(), 518, '従士')
  const crawler = g.actors.find((a) => a.id === 'E-dead30')!
  const old = at(1456.4689602851868, 1511.6995402919129)
  expect(distance(crawler, old)).toBeGreaterThan(70)
  g.generatorVersion = 14
  g.props = g.props.filter((b) => !b.id.startsWith('yard-'))
  Object.assign(crawler, old, { home: pos(old), angle: 4.381876855102313 })
  const after = parse(JSON.stringify(g))
  expect(after.generatorVersion).toBe(14)
  expect(after.props.some((b) => b.id.startsWith('yard-'))).toBe(false)
  expect(after.actors.find((a) => a.id === crawler.id)).toEqual(crawler)
})
