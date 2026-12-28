import { describe, expect, it } from 'vitest'
import { along, due, whole } from '../src/sim/foes/pilgrim.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import type { Game } from '../src/sim/game.ts'
import { dist } from '../src/core/math.ts'
import { nightOf, rate } from '../src/sim/state.ts'
import { arena, floor, mid, put, run, village, type Arena } from './sim-arena.ts'

// 屋根の上を歩く巨体。倒せないので、隠れてやり過ごせることを確かめる。
const night = 24 + 22
const near = (o: Arena = {}, x = 7) => {
  const g = arena({ time: night, ...o })
  const f = put(g, 'pilgrim', x, 0, { aloft: 10, mind: 'wander' })
  Object.assign(f.form, { awake: 1, far: 0.01 })
  return { g, f, h: g.state.hero }
}
// 道の上にいることにして、離れすぎによる中断を起こさせない。
const stay = (g: Game) => {
  const p = along(0.01)
  Object.assign(g.state.hero, { x: p.x - 7, y: p.y })
  Object.assign(
    g.active.find((f) => f.kind === 'pilgrim')!,
    { x: p.x, y: p.y, facing: Math.PI },
  )
}
describe('巡礼者', () => {
  it('夜のうちに道を一周し、昼は村の外で畳んでいる', () => {
    const g = arena({ time: 36 })
    expect(due(g)).toBe(0)
    g.state.time = 24 + 19.3
    expect(due(g)).toBeGreaterThan(0)
    expect(due(g)).toBeLessThan(40)
    g.state.time = 48 + 5
    expect(due(g)).toBe(whole)
  })
  it('灯りを持って立っていると、立ち止まってから手を下ろす。走れば外へ出られる', () => {
    for (const flee of [false, true]) {
      const { g, f, h } = near()
      stay(g)
      h.left = { id: 'torch', n: 1, wear: 1 }
      const heard: string[] = []
      run(
        g,
        12 * rate,
        () => {
          heard.push(...g.cues.filter((c) => c.who === 'pilgrim').map((c) => c.name))
          return {}
        },
        () => f.mind === 'chase' && f.act?.name === 'press' && f.act.t > f.act.beat[0] * 0.62,
      )
      expect(heard).toContain('hush')
      expect(f.act?.name).toBe('press')
      expect(h.hp).toBe(100)
      run(g, 26, flee ? { mx: -1, run: true } : {})
      if (flee) expect(h.hp).toBe(100)
      else {
        expect(h.hp).toBeLessThan(80)
        // 一度では倒れない。
        expect(h.hp).toBeGreaterThan(30)
      }
    }
  })
  it('暗い所でしゃがんで動かなければ、気づかずに通り過ぎる', () => {
    const { g, f, h } = near()
    stay(g)
    h.crouch = true
    run(g, 20 * rate, { crouch: true })
    expect(f.mind).toBe('wander')
    expect(h.hp).toBe(100)
  })
  it('柔らかい土には、大きな足跡を残す', () => {
    const { g, h } = near({ soil: 'mud' })
    stay(g)
    run(g, 8 * rate, { crouch: true })
    expect(h.hp).toBe(100)
    expect(g.state.prints.filter((p) => p.foot === 'giant').length).toBeGreaterThan(1)
  })
  it('屋根の下へ入ると手は届かず、見失えば列へ戻る', () => {
    const { g, f, h } = near()
    const p = along(0.01)
    stay(g)
    h.left = { id: 'torch', n: 1, wear: 1 }
    run(g, 12 * rate, {}, () => f.mind === 'chase')
    g.space.set('test', {
      boxes: [],
      decks: [floor(p.x - 7 - mid.x, p.y - mid.y, 3, 4)],
    })
    g.space.version++
    run(g, 14 * rate)
    expect(h.hp).toBe(100)
    expect(f.mind).toBe('wander')
  })
  it('刃でも火でも倒れない', () => {
    const { g, f } = near()
    for (let i = 0; i < 40; i++)
      hurtFoe(g, f, { harm: 400, how: 'slash', weight: 90, from: 0, by: 'hero' })
    f.burning = 900
    run(g, 60)
    expect(f.dead).toBeUndefined()
    expect(f.stagger).toBe(0)
  })
  it('都では屋根を踏み、昼は道の脇で動かない', () => {
    const g = village(),
      pilgrim = () => g.state.foes.find((f) => f.kind === 'pilgrim')!
    const at = (time: number, x: number, y: number) => {
      g.state.time = time
      g.state.night.day = nightOf(g.state)
      Object.assign(g.state.hero, { layer: 0, x, y, z: g.space.stand(0, x, y, 40), hp: 100 })
      Object.assign(g.state.hero, { crouch: true })
      run(g, 5 * rate, { crouch: true })
      return pilgrim()
    }
    const day = at(36, 606, 222)
    expect(day.form['awake']).toBe(0)
    expect(day.aloft).toBe(0)
    const away = { x: day.x, y: day.y }
    run(g, 60)
    expect({ x: day.x, y: day.y }).toEqual(away)
    const city = at(24 + 22.7, 940, 372)
    expect(dist(city, { x: 948, y: 343 })).toBeLessThan(14)
    const tops = [0, 1, 2].map(
      (i) => city.form[`z${i}`]! - g.space.ground(0, city.form[`x${i}`]!, city.form[`y${i}`]!),
    )
    expect(tops.filter((z) => z > 2.5).length).toBeGreaterThanOrEqual(2)
    expect(g.state.foes.filter((f) => f.kind === 'pilgrim')).toHaveLength(1)
  })
})
