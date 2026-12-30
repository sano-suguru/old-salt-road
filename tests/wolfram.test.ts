import { describe, expect, it } from 'vitest'
import { offers } from '../src/sim/offers.ts'
import { classes, rate, type Foe } from '../src/sim/state.ts'
import { arena, at, hunting, put, order, reload, run, village, wall } from './sim-arena.ts'
import type { Game } from '../src/sim/game.ts'
import { gates } from '../src/world/regions/city/walls.ts'
import { die } from '../src/sim/hurt.ts'
import { succeed } from '../src/sim/story.ts'
import { dist } from '../src/core/math.ts'
import { foeOf } from '../src/sim/data/foes.ts'

const hale = (g: Game) => {
  Object.assign(g.state.hero, { hp: 100, wounds: [], breath: 100 })
  delete g.state.hero.held
  delete g.state.hero.dead
}
const guest = (g: Game, x: number, o: Partial<Foe> = {}) =>
  put(g, 'wolfram', x, 0, { ...o, form: { phase: 1, drain: 0, ...o.form } })

const count = (hp: number) => {
  const g = arena(),
    f = guest(g, 3, hunting(g))
  let guard = 0,
    blows = 0,
    old = ''
  run(g, 30 * rate, () => {
    hale(g)
    Object.assign(g.state.hero, { x: 200, y: 900 })
    f.hp = hp
    if (f.guard) guard++
    const now = f.act?.name ?? ''
    if (now && now !== old) blows++
    old = now
    return {}
  })
  return { guard, blows, phase: f.form['phase'] }
}

describe('騎士団長ヴォルフラム', () => {
  it('始めは楔で受けながら回り込み、傷つくと受けずに走って打ち続ける', () => {
    const { hp } = foeOf('wolfram')
    const first = count(hp),
      last = count(hp * 0.4)
    expect([first.phase, last.phase]).toEqual([1, 2])
    expect(first.guard).toBeGreaterThan(rate)
    expect(last.guard).toBe(0)
    expect(last.blows).toBeGreaterThan(first.blows)
  })
  it('初めて会う時は、見通せる所に出て立ち止まり、それから追い始める', () => {
    const g = arena({ lay: (s) => s.wall(wall(6, 0, 0.2, 5)) }),
      f = guest(g, 10, { mind: 'wary', seen: { ...at(g), t: 0 } })
    let stood = 0,
      far = 0,
      near = 0
    run(
      g,
      40 * rate,
      () => {
        hale(g)
        if (f.act?.name === 'point') {
          if (!stood) far = dist(f, g.state.hero)
          stood++
          near = dist(f, g.state.hero)
          const eye = { x: f.x, y: f.y, z: f.z + 2.4 },
            h = g.state.hero
          expect(g.space.ray(0, eye, { ...h, z: h.z + 1.4 })).toBeGreaterThan(0.97)
        }
        return {}
      },
      () => f.mind === 'chase',
    )
    expect(f.mind).toBe('chase')
    // 画面に入り、すぐには斬られない距離で、滑らずに立つ。
    expect(far).toBeGreaterThan(7)
    expect(far).toBeLessThan(11)
    expect(far - near).toBeLessThan(0.6)
    expect(stood).toBeGreaterThan(3 * rate - 5)
  })
  it('壁の裏に隠れて動かなければ見失い、追うのをやめる', () => {
    const g = arena({ lay: (s) => s.wall(wall(4, 0, 0.2, 6)) })
    const f = guest(g, 14, hunting(g))
    // 音も匂いもない間に、最後に見た所を探し終える。
    Object.assign(f.seen!, { x: f.x + 6, y: f.y + 14 })
    run(
      g,
      40 * rate,
      () => ({ crouch: true }),
      () => f.mind !== 'chase',
    )
    expect(f.mind).not.toBe('chase')
    expect(g.state.hero.hp).toBe(100)
  })
  it('見失った後は、しばらく離れた所を探し、隠れた主人公の所へすぐには戻らない', () => {
    const g = arena({ lay: (s) => s.wall(wall(4, 0, 0.2, 6)) })
    const f = guest(g, 14, hunting(g))
    Object.assign(f.seen!, { x: f.x + 6, y: f.y + 14 })
    const { said } = run(
      g,
      90 * rate,
      () => ({ crouch: true }),
      () => f.mind !== 'chase' && f.mind !== 'wary',
    )
    expect(said).toContain('鉄を引きずる音が遠ざかっていく')
    let near = Infinity
    run(g, 60 * rate, () => {
      near = Math.min(near, Math.hypot(f.x - at(g).x, f.y - at(g).y))
      return { crouch: true }
    })
    expect(near).toBeGreaterThan(8)
    expect(f.mind).not.toBe('chase')
  })
  it.each(classes)('%sは、しゃがんで背後から三度血を抜けば、削らずに止められる', (cls) => {
    const g = arena({ cls })
    const f = guest(g, 6)
    let taken = 0
    while ((f.form['drain'] ?? 0) < 1 && taken++ < 6) {
      // 主人公を見失い、背を向けて歩いている。
      Object.assign(f, { mind: 'idle', aware: 0, facing: 0, plan: g.tick + 900 })
      Object.assign(f, { goal: { ...at(g), x: f.x + 40, y: f.y }, x: at(g).x + 5, y: at(g).y })
      delete f.act
      delete f.target
      hale(g)
      const ready = () => offers(g).find((v) => v.act === 'drain')
      run(g, 12 * rate, { mx: 1, crouch: true }, () => !!ready())
      expect(ready(), `${taken}度目`).toBeDefined()
      expect(f.mind).toBe('idle')
      order(g, { do: 'use', act: 'drain', target: f.id })
      run(g, 100, { crouch: true }, () => !g.state.hero.task)
      expect(f.form['drain']).toBeCloseTo(Math.min(1, taken * 0.34))
    }
    expect(f.dead).toBeUndefined()
    const { x, y } = f
    run(g, 10 * rate, { mx: 1 })
    expect(Math.hypot(f.x - x, f.y - y)).toBeLessThan(0.1)
    // 読み込んでも、膝をついたまま。
    const next = reload(g),
      again = next.state.foes.find((v) => v.kind === 'wolfram')!
    run(next, 10 * rate, { mx: -1, run: true })
    expect(Math.hypot(again.x - x, again.y - y)).toBeLessThan(0.1)
    expect(again.dead).toBeUndefined()
  })
  it('戦いの途中で保存しても、傷と段階を引き継いで追い続ける', () => {
    const g = arena(),
      f = guest(g, 9, hunting(g))
    f.hp = 300
    run(g, 5)
    const next = reload(g),
      again = next.state.foes.find((v) => v.kind === 'wolfram')!
    expect(next.state.foes.filter((v) => v.kind === 'wolfram')).toHaveLength(1)
    expect(again.hp).toBe(f.hp)
    run(next, 4 * rate, () => {
      hale(next)
      return {}
    })
    expect(again.form['phase']).toBe(2)
    expect(again.mind).toBe('chase')
    expect(Math.hypot(again.x - at(next).x, again.y - at(next).y)).toBeLessThan(4)
  })
})
describe('倒した後の騎士団長', () => {
  it('次の主人公の着く所では待たず、遠い施設から探し直す', () => {
    const g = arena()
    const f = guest(g, 1.5, hunting(g))
    die(g, { by: f.id })
    const shore = { ...at(g), x: g.state.hero.x + 4, turn: 0 }
    succeed(g, 'hunter', shore)
    expect(dist(f, g.state.hero)).toBeGreaterThan(400)
    expect([f.mind, f.aware, f.target, f.act]).toEqual(['idle', 0, undefined, undefined])
    run(g, 60 * rate)
    expect(dist(f, g.state.hero)).toBeGreaterThan(200)
  })
})
describe('細い柱の間', () => {
  it('鉱山のやぐらの反対側にいる者へ、柱に引っ掛からずに回り込む', () => {
    const c = { x: 1022, y: 495.2 }
    let tried = 0
    for (let k = 0; k < 24; k++) {
      const g = village(),
        h = g.state.hero,
        a = (k * Math.PI) / 12,
        spot = (r: number) => {
          const x = c.x + Math.cos(a) * r,
            y = c.y + Math.sin(a) * r
          return { layer: 0, x, y, z: g.space.stand(0, x, y, 6) }
        },
        from = spot(-6)
      for (const s of g.site.seats) g.state.spent[s.id] = 1
      Object.assign(h, spot(5))
      if (!g.space.free(0, h.x, h.y, h.z, 0.3)) continue
      if (!g.space.free(0, from.x, from.y, from.z, 0.42)) continue
      tried++
      const f = guest(g, 0, hunting(g))
      Object.assign(f, from)
      let near = 99
      run(g, 12 * rate, () => {
        hale(g)
        near = Math.min(near, dist(f, h))
        return {}
      })
      expect(near, `${k}`).toBeLessThan(2.6)
    }
    expect(tried).toBeGreaterThan(12)
  })
})
describe('舟で回る', () => {
  it('前の主人公が倒れた土地を、行き先の先頭に出す', () => {
    for (const land of ['marsh', 'city', 'field']) {
      const g = village('knight', false)
      for (const id of ['field', 'marsh', 'mine', 'city']) g.set(`been/${id}`, 1)
      g.state.region = land
      die(g, { by: '' })
      succeed(g, 'knight', { layer: 0, x: 103, y: 314, z: 0.4, turn: Math.PI })
      Object.assign(g.state.hero, { x: 103, y: 314 })
      const list = offers(g).filter((o) => o.target.startsWith('pass/ferry/shore/'))
      expect(list.length).toBeGreaterThan(3)
      expect(list[0]!.target).toBe(`pass/ferry/shore/${land}`)
    }
  })
  it('都の舟は、西の門が見える所に着く', () => {
    const { b } = village().site.passages.find((p) => p.id === 'pass/ferry/shore/city')!
    expect(Math.hypot(b.x - gates.west.x, b.y - gates.west.y)).toBeLessThan(30)
  })
})
