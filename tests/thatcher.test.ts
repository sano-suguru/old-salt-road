import { describe, expect, it } from 'vitest'
import { along, due, whole } from '../src/sim/foes/thatcher.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import type { Game } from '../src/sim/game.ts'
import { dist } from '../src/core/math.ts'
import { nightOf, rate } from '../src/sim/state.ts'
import { arena, floor, mid, put, run, village, type Arena } from './sim-arena.ts'

// 夜に屋根を渡る巨体。倒せないので、隠れてやり過ごせることを確かめる。
const night = 24 + 22
const near = (o: Arena = {}, x = 7) => {
  const g = arena({ time: night, ...o })
  const f = put(g, 'thatcher', x, 0, { aloft: 10, mind: 'wander' })
  Object.assign(f.form, { awake: 1, far: 0.01 })
  return { g, f, h: g.state.hero }
}
// 道の上にいることにして、離れすぎによる中断を起こさせない。
const stay = (g: Game) => {
  const p = along(0.01)
  Object.assign(g.state.hero, { x: p.x - 7, y: p.y })
  Object.assign(
    g.active.find((f) => f.kind === 'thatcher')!,
    { x: p.x, y: p.y, facing: Math.PI },
  )
}
describe('屋根葺き', () => {
  it('夜のうちに道を一周し、昼は村の外でうずくまっている', () => {
    const g = arena({ time: 36 })
    expect(due(g)).toBe(0)
    g.state.time = 24 + 19.3
    expect(due(g)).toBeGreaterThan(0)
    expect(due(g)).toBeLessThan(40)
    g.state.time = 48 + 5
    expect(due(g)).toBe(whole)
  })
  it('地面に突いた脚を斬ると、刃は通らず、硬い音だけが返る', () => {
    const { g, f, h } = near({}, 30)
    Object.assign(f.form, { x0: h.x + 1.2, y0: h.y, z0: h.z })
    const was = f.hp,
      log = run(g, 40, (t) => ({ aim: 0, aimed: true, attack: t === 0 }))
    expect(log.cues.some((c) => c.name === 'hit' && c.stuff === 'bone')).toBe(true)
    expect(f.hp).toBe(was)
  })
  it('灯りを持って立っていると、立ち止まってから針を突き下ろす。走れば外へ出られる', () => {
    for (const flee of [false, true]) {
      const { g, f, h } = near()
      stay(g)
      h.left = { id: 'torch', n: 1, wear: 1 }
      const heard: string[] = []
      run(
        g,
        12 * rate,
        () => {
          heard.push(...g.cues.filter((c) => c.who === 'thatcher').map((c) => c.name))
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
  it('屋根の下でも、見失った所を一度だけ突く。埃が落ちた所から離れれば当たらない', () => {
    for (const leave of [false, true]) {
      const { g, f, h } = near()
      const p = along(0.01)
      stay(g)
      h.left = { id: 'torch', n: 1, wear: 1 }
      run(g, 12 * rate, {}, () => f.mind === 'chase')
      g.space.set('test', {
        boxes: [],
        decks: [floor(p.x - 7 - mid.x, p.y - mid.y, 5, 4)],
      })
      g.space.version++
      delete h.left
      let warned = false
      const heard = () => {
        warned ||= g.cues.some((c) => c.who === 'thatcher' && c.name === 'creak')
        return {}
      }
      run(g, 12 * rate, heard, () => warned)
      expect(warned).toBe(true)
      expect(h.hp).toBe(100)
      const from = { x: h.x, y: h.y }
      run(g, 3 * rate, () => (leave && dist(h, from) < 2.4 ? { my: 1, crouch: true } : {}))
      if (leave) expect(h.hp).toBe(100)
      else expect(h.hp).toBeLessThan(80)
      expect(h.hp).toBeGreaterThan(30)
      const hp = h.hp
      run(g, 14 * rate, { crouch: true })
      expect(f.mind).toBe('wander')
      expect(h.hp).toBeGreaterThan(hp - 15)
    }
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
      thatcher = () => g.state.foes.find((f) => f.kind === 'thatcher')!
    const at = (time: number, x: number, y: number) => {
      g.state.time = time
      g.state.night.day = nightOf(g.state)
      Object.assign(g.state.hero, { layer: 0, x, y, z: g.space.stand(0, x, y, 40), hp: 100 })
      Object.assign(g.state.hero, { crouch: true })
      run(g, 5 * rate, { crouch: true })
      return thatcher()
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
    expect(g.state.foes.filter((f) => f.kind === 'thatcher')).toHaveLength(1)
  })
})
