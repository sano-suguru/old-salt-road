import { expect, test } from 'vitest'
import { distance, pos, type Pos } from '../src/game/model'
import { start, step, night } from './journey'
import { choices, reach } from '../src/ui/interact'
import { yards } from '../src/world/market'
import { generate, generateWithSurvey } from '../src/world/land'
import { blocked, inside } from '../src/world/space'
import { at } from '../src/world/terrain'
import { streetPoint } from '../src/world/frontage'
import { beside, plan } from './stroll'
import { valley518 } from './sharedValley'

test('集落の群れと別に、砦の稽古場、選鉱場、脱穀場、荷捌き場、市、網干し場に屋外の死者を置く', () => {
  const names = new Set<string>()
  for (const seed of [0, 518, 10, 77, 1, 2, 3]) {
    const { land, groups, facilities } = generateWithSurvey(seed)
    expect(facilities.length).toBeGreaterThanOrEqual(5)
    const crowd = new Set(groups.flatMap((q) => q.members))
    const traces = land.props.filter((b) => b.id.startsWith('yard-'))
    expect(traces).toHaveLength(facilities.length)
    for (const { members, center } of facilities) {
      expect(members.length).toBeGreaterThanOrEqual(2)
      const trace = traces.find((b) => distance(b, center) < 7)!
      names.add(trace.name)
      if (trace.name === '稽古場の的板') expect(members.some((a) => a.name === '元衛兵')).toBe(true)
      for (const a of members) {
        expect(crowd.has(a)).toBe(false)
        expect(a.combat?.prone).toBeFalsy()
        expect(distance(a, center)).toBeLessThanOrEqual(9)
        expect(inside(land, a)).toBeUndefined()
        expect(blocked(land, a, 0.4)).toBe(false)
      }
    }
  }
  expect(names).toEqual(
    new Set([
      '稽古場の的板',
      '選鉱場の浅箱',
      '脱穀場の莚',
      '荷捌き場の木枠',
      '市の染物',
      '網干し場の網',
    ]),
  )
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
    const row = `道端を補正 D-dead19 (587.34,${y.toFixed(2)},0)から(${a.x.toFixed(2)},${a.y.toFixed(2)},0)`
    expect(g.repairs).toEqual([...before, row])
    yards(g, 518, [a], [])
    expect(g.repairs).toEqual([...before, row])
    expect(distance(a, original)).toBeLessThan(11)
    expect(inside(g, a)).toBeUndefined()
    expect(blocked(g, a, 0.4)).toBe(false)
    expect(distance(a, a.home)).toBe(0)
  }
})

test('染物を調べると、残った品と持ち出しの跡を読み分けられる', () => {
  const notes = new Set<string>()
  for (const seed of [6, 13, 24]) {
    const g = start(generate(seed), seed, '従士')
    for (const sign of g.props.filter((b) => b.name === '市の染物')) {
      Object.assign(
        g.player,
        beside(g, sign, streetPoint(g.houses.find((h) => h.id === sign.house)!), 0.9),
      )
      expect(reach(g)).toContain(sign)
      const choice = choices(g, sign, () => {})[0]!
      expect(choice.name).toBe('調べる')
      choice.start()
      notes.add(g.notice)
    }
  }
  expect(notes.size).toBeGreaterThan(1)
})

test('夜の脱穀場で灯りを持つと死者が追い、盾を構えて退ける。昼に屈んで通れば追わない', () => {
  for (const late of [true, false]) {
    const g = start(valley518(), 518, '従士')
    if (late) night(g, true)
    const straw = g.props.find((b) => b.name === '脱穀場の莚')!
    const crew = g.actors.filter((a) => distance(a, straw) < 9 && !inside(g, a))
    expect(crew.length).toBeGreaterThanOrEqual(3)
    const path = plan(g, g.spawn, beside(g, straw, g.spawn, 1.2))
    // 戸口を出てから莚の手前まで、同じ道を同じ歩数で進む。
    const chase = new Set<string>()
    const p = g.player
    const go = (to: Pos) => {
      for (let i = 0; i < 400 && p.hp && distance(p, to) > 0.1; i++) {
        if (distance(p, straw) < 11) return
        step(g, {
          x: to.x - p.x,
          y: to.y - p.y,
          aim: straw,
          run: false,
          push: false,
          guard: false,
          attack: false,
        })
        for (const a of g.actors) if (a.combat?.quarry === 'player') chase.add(a.id)
      }
    }
    p.crouch = true
    for (const to of path) go(to)
    expect(distance(p, straw)).toBeLessThan(11)
    if (!late) {
      expect([...chase]).toEqual([])
      expect(p.hp).toBe(100)
      continue
    }
    // 夜は持ち場を離れて歩くので、追って来るのは莚の周りの者とは限らない。
    // 先に来た者を盾で受けながら、ほかの者が灯りに気づくまで長くて15秒待つ。
    for (let i = 0; i < 450 && chase.size < 2; i++) {
      const foe = g.actors.find((a) => chase.has(a.id))
      step(g, {
        x: 0,
        y: 0,
        aim: foe ? pos(foe) : straw,
        run: false,
        push: false,
        guard: true,
        attack: false,
      })
      for (const a of g.actors) if (a.combat?.quarry === 'player') chase.add(a.id)
    }
    expect(chase.size).toBeGreaterThanOrEqual(2)
    p.crouch = false
    const back = plan(g, p, g.spawn)
    const from = pos(p)
    // 迫った相手へ向き直って押し返しながら、来た道を戻る。
    for (let i = 0; i < 120; i++) {
      if (back.length > 1 && distance(p, back[0]!) < 0.1) back.shift()
      const foe = g.actors
        .filter((a) => a.hp > 0 && chase.has(a.id))
        .reduce((a, b) => (distance(a, p) < distance(b, p) ? a : b))
      const close = distance(foe, p) < 1.2
      step(g, {
        x: back[0]!.x - p.x,
        y: back[0]!.y - p.y,
        aim: close ? pos(foe) : straw,
        run: false,
        push: close,
        guard: true,
        attack: false,
      })
    }
    expect(distance(p, from)).toBeGreaterThan(1.5)
    expect(p.guard).toBe(true)
    expect(p.hp).toBeGreaterThan(0)
  }
})

test('昼の井戸には死者が列を作り、井戸の方を向いて待つ', () => {
  for (const seed of [518, 3, 10]) {
    const land = seed === 518 ? valley518() : generate(seed)
    const line = land.actors.filter((a) => a.habit === 'queue')
    expect(line.length).toBeGreaterThanOrEqual(3)
    for (const a of line) {
      const well = land.props.find((b) => b.kind === 'well' && distance(a, b) < 7)!
      const turn = Math.atan2(well.y - a.y, well.x - a.x) - a.angle
      expect(Math.cos(turn)).toBeGreaterThan(0.99)
      expect(blocked(land, a, 0.4)).toBe(false)
      expect(inside(land, a)).toBeUndefined()
      // 前後の者とは、体が触れ合わずに手が届く間を空ける。
      const gaps = line.filter((b) => b !== a).map((b) => distance(a, b))
      expect(Math.min(...gaps)).toBeGreaterThan(1.2)
      expect(Math.min(...gaps)).toBeLessThan(1.8)
    }
  }
})
