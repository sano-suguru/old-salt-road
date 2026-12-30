import { describe, expect, it } from 'vitest'
import { isAnimal, isDead } from '../src/sim/data/foes.ts'
import type { Game } from '../src/sim/game.ts'
import { folkIds, stageOf } from '../src/sim/state.ts'
import { afterwards } from '../src/sim/data/people.ts'
import { topics } from '../src/sim/data/talk.ts'
import { endingText, greeting, stakeOrder, topicsFor, type Ending } from '../src/sim/story.ts'
import { arena, calm, dummy, order, put, reload, run, village } from './sim-arena.ts'

// 三つの結末と、その後の世界。番人を倒した所から始める。
const endings = ['stop', 'wake', 'guard'] as const
const ready = (g: Game) => {
  g.state.stakes = [...stakeOrder]
  g.set('heartOpen', 1)
  g.set('sextonDown', 1)
  return g
}
const choose = (g: Game, id: Ending) => {
  order(g, { do: 'choose', id })
  return g
}
const night = 46

describe('結末', () => {
  it('結末の後は、誰もが結末に合う言葉で迎え、結末前の用件を持ち出さない', () => {
    for (const met of [false, true]) {
      const g = village()
      choose(ready(g), 'stop')
      for (const who of folkIds) {
        const f = g.state.folk[who]
        f.met = met
        f.trust = 9
        const said = greeting(g, who)
        expect(said.at(-1), who).toBe(afterwards[who].stop)
        expect(said[0], who).toBe(met ? afterwards[who].stop : afterwards[who].name)
        for (const t of topicsFor(g, who)) expect(t.late, `${who} ${t.id}`).toBe(true)
      }
      expect(topics.some((t) => t.late)).toBe(true)
    }
  })
  it('番人を倒す前は選べず、選んだ後は変えられない', () => {
    const g = arena()
    choose(g, 'stop')
    expect(g.state.ending).toBeUndefined()
    ready(g)
    choose(g, 'guard')
    choose(g, 'wake')
    expect(g.state.ending).toBe('guard')
  })
  it('選ぶ前に書き留めた記録から、別の結末を選び直せる', () => {
    const g = ready(arena({ time: night }))
    const mark = reload(g)
    choose(g, 'wake')
    expect(mark.state.ending).toBeUndefined()
    choose(mark, 'stop')
    expect(mark.state.ending).toBe('stop')
  })
  it('結末の文章は、助けた人、失った人、神の血の使い方で変わる', () => {
    for (const e of endings) {
      const text = (set: (g: Game) => void) => {
        const g = ready(arena())
        for (const id of folkIds) g.state.folk[id].met = true
        set(g)
        return endingText(choose(g, e)).join('\n')
      }
      const all = text(() => {}),
        lost = text((g) => {
          g.state.folk.berta.alive = false
          g.set('lost/berta', 1)
        }),
        blood = text((g) => {
          g.state.used.blood = 9
        }),
        none = text((g) => {
          for (const id of folkIds) {
            g.state.folk[id].alive = false
            g.set(`lost/${id}`, 1)
          }
        })
      expect(new Set([all, lost, blood, none]).size, e).toBe(4)
      expect(lost, e).toContain('ベルタ')
      for (const s of [all, lost, blood, none]) expect(s).not.toMatch(/undefined|NaN/)
    }
  })
})

describe('心臓を止めた後', () => {
  it('死者は動かなくなり、二度と起き上がらない', () => {
    const g = ready(arena({ time: night, sky: true }))
    const list = ['walker', 'runner', 'ghoul', 'armored'].map((k, i) => put(g, k, 6 + i * 2, 3))
    choose(g, 'stop')
    g.state.time = 66.9
    for (let i = 0; i < 40; i++) {
      run(g, 30)
      g.state.time += 0.4
    }
    for (const f of list) expect(f.dead, f.kind).toBeDefined()
    expect(g.state.hero.hp).toBe(100)
  })
  it('鼓動が止み、夜になっても響かない', () => {
    const g = choose(ready(arena({ time: 42.9, sky: true })), 'stop')
    const log = run(g, 3000)
    expect(log.cues.some((c) => c.name === 'heartbeat')).toBe(false)
  })
  it('まだ近づいていなかった場所へ行っても、動く死者はいない', () => {
    const g = ready(village())
    choose(g, 'stop')
    const { hero } = g.state,
      seats = g.site.seats.filter((s) => !s.layer && !isAnimal(s.kind))
    expect(seats.length).toBeGreaterThan(3)
    for (const s of seats.filter((_, i) => i % 5 === 0)) {
      Object.assign(hero, { layer: 0, x: s.x + 3, y: s.y, z: g.space.ground(0, s.x + 3, s.y) })
      calm(g)
      hero.hp = 100
      run(g, 32)
      const up = g.active.filter((f) => f.dead === undefined && isDead(f.kind))
      expect(
        up.map((f) => f.kind),
        s.id,
      ).toEqual([])
    }
  })
  it('心臓を止めると一晩が過ぎ、次の朝から歩き始める', () => {
    for (const [time, dawn] of [
      [36, 54],
      [46, 54],
      [50, 54],
    ] as const) {
      const g = choose(ready(arena({ time })), 'stop')
      expect(g.state.time, `${time}`).toBeCloseTo(dawn, 2)
    }
  })
  it('神の血の灯りが消える', () => {
    const g = arena({ time: night })
    g.state.hero.left = { id: 'torch', n: 1, wear: 1, loaded: true, blood: true }
    ready(g)
    run(g, 5)
    expect(g.lamps.some((l) => l.kind === 'blood')).toBe(true)
    choose(g, 'stop')
    run(g, 5)
    expect(g.lamps.filter((l) => l.kind === 'blood')).toEqual([])
  })
  it('神の血の薬は効かなくなる', () => {
    const g = ready(arena())
    g.state.hero.bag = [{ id: 'bloodVial', n: 1 }]
    choose(g, 'stop')
    g.state.hero.hp = 30
    order(g, { do: 'consume', index: 0 }, 60)
    expect(g.state.hero.hp).toBeLessThan(40)
    expect(g.state.hero.vein).toBe(0)
  })
  it('体に残った神の血も薄れ、光らなくなる', () => {
    const g = ready(arena())
    Object.assign(g.state.hero, { vein: 95, scar: 85 })
    choose(g, 'stop')
    run(g, 60)
    expect(stageOf(g.state.hero.vein)).toBe(0)
  })
  it('心臓を止めた後は、神の血に触れても体が変わらない', () => {
    const g = ready(arena())
    choose(g, 'stop')
    for (let i = 0; i < 40; i++) {
      g.state.hero.vein += 2
      run(g, 2)
    }
    expect(g.state.hero.vein).toBe(0)
    expect(stageOf(g.state.hero.vein)).toBe(0)
  })
  it('歩いて、食べて、眠って、暮らし続けられる。保存もできる', () => {
    let g = choose(ready(arena({ time: 45, sky: true })), 'stop')
    calm(g)
    g.state.hero.tired = 90
    order(g, { do: 'sleep', hours: 8 })
    run(g, 2000, {}, () => !g.state.hero.asleep)
    expect(g.state.time).toBeGreaterThan(52.9)
    g = reload(g)
    run(g, 300)
    expect(g.state.after).toBe(true)
    expect(g.state.hero.dead).toBeUndefined()
  })
})

describe('倒した相手の武器', () => {
  it('手を離れて地面に残る', () => {
    const g = arena()
    // 武器を持った死者を、主人公が倒す。
    const f = put(g, 'armored', 1.4, 0, dummy({ hp: 1 }))
    run(
      g,
      60,
      (t) => ({ attack: t === 0 }),
      () => f.dead !== undefined,
    )
    expect(f.dead).toBeDefined()
    run(g, 60)
    expect(g.state.drops.length).toBeGreaterThan(0)
  })
})
