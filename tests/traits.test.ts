import { describe, expect, it } from 'vitest'
import { foeOf, foes } from '../src/sim/data/foes.ts'
import { keysOf } from '../src/core/keys.ts'
import { dist } from '../src/core/math.ts'
import { start } from '../src/sim/foes/blow.ts'
import type { Game } from '../src/sim/game.ts'
import { rate } from '../src/sim/state.ts'
import { fell, hurtFoe } from '../src/sim/strike.ts'
import { arena, dummy, hunting, put, run, wall } from './sim-arena.ts'

// 敵ごとに違う、体と動きの決まり。
const night = 47
const hale = (g: Game) => {
  Object.assign(g.state.hero, { hp: 100, wounds: [], breath: 100 })
  delete g.state.hero.held
}
const alive = (g: Game, kind: string) =>
  g.active.filter((f) => f.kind === kind && f.dead === undefined)

const stone = (x: number, block = false) => {
  const g = arena({
      time: night,
      lay: (s) => {
        if (block) s.wall(wall(1.2, 0, 0.2, 3))
      },
    }),
    f = put(g, 'basilisk', x, 0, { ...hunting(g), facing: Math.PI })
  start(
    g,
    f,
    foeOf('basilisk').blows.find((b) => b.name === 'breath')!,
  )
  f.act!.aim = Math.PI
  run(g, 60, { crouch: true }, () => !f.act)
  return g.state.hero.stone
}

describe('追ってくる敵', () => {
  // 飛ぶ者、地面を潜る者、決まった筋で走る者は、別の動きで向き直る。
  const kinds = keysOf(foes).filter(
    (k) =>
      ['human', 'large', 'beast'].includes(foeOf(k).size) &&
      foeOf(k).blows.length > 0 &&
      !['charger', 'bowel', 'stag'].includes(foeOf(k).brain),
  )
  it.each(kinds)('%sは、すぐ背後で立ち止まっても振り向いて襲う', (kind) => {
    const g = arena({ time: night }),
      { hero } = g.state,
      { x, y } = hero,
      f = put(g, kind, Math.max(0.9, foeOf(kind).r + 0.4), 0, { ...hunting(g), facing: 0 })
    let blows = 0
    run(g, 15 * rate, () => {
      hale(g)
      Object.assign(hero, { x, y })
      if (f.act?.t === 1) blows++
      return {}
    })
    expect(blows).toBeGreaterThan(1)
  })
})
describe('敵の特性', () => {
  it('膨れた死者は、倒れると破裂して周りの死者を傷つけ、浴びた者は匂いを追われる', () => {
    const g = arena({ time: night }),
      f = put(g, 'bloated', 1.6, 0, dummy()),
      near = put(g, 'walker', 3.4, 0, dummy()),
      far = put(g, 'walker', 9, 0, dummy())
    const old = [near.hp, far.hp]
    run(g, 5)
    fell(g, f, 0, '')
    run(g, 40)
    expect(near.hp).toBeLessThan(old[0]!)
    expect(far.hp).toBe(old[1])
    expect(g.state.hero.soaked).toBeGreaterThan(g.state.time)
    expect(g.state.hero.hp).toBeGreaterThan(90)
  })
  it('道連れは、弱ると二つに裂け、別々に追ってくる', () => {
    const g = arena({ time: night }),
      f = put(g, 'paired', 4, 0, hunting(g))
    expect(alive(g, 'walker')).toHaveLength(0)
    f.hp = foeOf('paired').hp * 0.3
    run(g, 30, () => {
      hale(g)
      return {}
    })
    expect(alive(g, 'paired')).toHaveLength(0)
    const two = alive(g, 'walker')
    expect(two).toHaveLength(2)
    expect(new Set(two.map((o) => o.lost[0]))).toEqual(new Set(['armL', 'armR']))
    expect(two.every((o) => o.mind === 'chase')).toBe(true)
  })
  it('屍馬は真っすぐに走り、壁に当たると長く倒れる', () => {
    const g = arena({ time: night, lay: (s) => s.wall(wall(-3, 0, 0.3, 6)) })
    const f = put(g, 'charger', 9, 0, hunting(g))
    // 走り出したら横へ避ける。
    let down = 0
    run(g, 12 * rate, () => {
      hale(g)
      if (f.form['fallen'] || f.stagger > 40) down++
      return f.form['charge'] ? { my: 1, run: true } : {}
    })
    expect(down).toBeGreaterThan(30)
  })
  it('担ぎ屋は、辺りの遺体を拾って背負う', () => {
    const g = arena({ time: night }),
      f = put(g, 'bearer', 20, 0, { form: { load: 0 } })
    const body = put(g, 'walker', 26, 0)
    run(g, 5)
    fell(g, body, 0, '')
    run(g, 100)
    run(g, 20 * rate, { crouch: true }, () => !!body.hidden)
    expect(body.still).toBe('eaten')
    expect(f.form['load']).toBeGreaterThan(0)
  })
  it('腸の蛇は、地中から足の下へ来て、床を震わせてから突き上げる', () => {
    const g = arena({ time: night }),
      f = put(g, 'bowel', 10, 0, hunting(g))
    const log = run(
      g,
      12 * rate,
      () => {
        g.sound('step', { ...g.state.hero }, 9, { by: 'hero' })
        return {}
      },
      () => (f.form['deep'] ?? 1) < 0.5,
    )
    const crack = log.cues.find((c) => c.name === 'crack')
    expect(crack).toBeDefined()
    expect(g.tick - crack!.t).toBeGreaterThan(20)
    expect(g.state.hero.hp).toBe(100)
  })
  it('腸の蛇に一度打たれても、骨は折れず、次の割れ目まで離れる間がある', () => {
    for (const cls of ['knight', 'headsman', 'hunter', 'robber'] as const)
      for (let k = 0; k < 12; k++) {
        const g = arena({ cls, time: night }),
          h = g.state.hero,
          a = (k / 12) * Math.PI * 2
        for (let i = 0; i < k; i++) g.random('wound')()
        const f = put(g, 'bowel', Math.cos(a) * 0.4, Math.sin(a) * 0.4, {
          ...hunting(g),
          form: { deep: 1, wait: 39 },
        })
        run(g, 40, {}, () => h.hp < 100)
        expect(h.hp, cls).toBeLessThan(80)
        expect(h.wounds.filter((w) => w.kind === 'break')).toEqual([])
        const was = h.hp
        // 折れた脚と同じ速さで立ち尽くしていても、4秒は次が来ない。
        run(g, 4 * rate, () => (g.sound('step', { ...h }, 9, { by: 'hero' }), {}))
        expect(h.hp, cls).toBeGreaterThan(was - 2)
        expect(dist(f, h), cls).toBeGreaterThan(1.2)
      }
  })
  it('腸の蛇は、突き上げを避けた相手の前には体を残し、逃げる時は穴と血を残す', () => {
    const g = arena({ time: night }),
      f = put(g, 'bowel', 0.2, 0, { ...hunting(g), form: { deep: 1, wait: 8 } })
    run(g, 60, { mx: 1, run: true }, () => f.act?.name === 'rear')
    expect(f.act?.name).toBe('rear')
    run(g, 45)
    expect(g.state.hero.hp).toBe(100)
    expect(f.form['out']).toBeGreaterThan(5)
    hurtFoe(g, f, { harm: 160, how: 'crush', weight: 9, from: 0, by: 'hero' })
    run(g, 3)
    expect(f.form['holeX']).toBeCloseTo(f.x, 0)
    expect(g.state.marks.length).toBeGreaterThan(4)
  })
  it('バジリスクの息は前にいる者を石にしていき、背後と壁の裏には届かない', () => {
    expect(stone(2.6)).toBeGreaterThan(0.1)
    expect(stone(2.6, true)).toBe(0)
  })
})
