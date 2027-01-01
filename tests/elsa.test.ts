import { describe, expect, it } from 'vitest'
import { candle, most, presence, trail } from '../src/sim/elsa.ts'
import { Game } from '../src/sim/game.ts'
import { lightAt } from '../src/sim/lamps.ts'
import { offers } from '../src/sim/offers.ts'
import { newState } from '../src/sim/state.ts'
import { begin } from '../src/sim/step.ts'
import { build } from '../src/world/build.ts'
import { textOf, type Post, type Site } from '../src/world/site.ts'
import { calm, go, reload, run, village } from './sim-arena.ts'
import { villageSite } from './village.ts'

// 夜の道で見かけるエルゼ。灯りだけが見え、近づくと灯りを消して去る。
const spotsOf = (s: Site) => s.posts.filter((p) => p.use === 'elsa')
const spots = spotsOf(villageSite())
const named = (id: string) => spots.find((p) => textOf(p, 'at') === id)!
const idOf = (p: Post) => textOf(p, 'at')!
const night = 24 + 21
// 休む所から、道に沿って far だけ離れた所に立つ。
function before(p: Post, far = 36, g: Game = village()) {
  const { state } = g,
    way = (p.turn ?? 0) + Math.PI / 2,
    x = p.x + Math.cos(way) * far,
    y = p.y + Math.sin(way) * far
  state.time = night
  state.night.waves = []
  state.night.day = 1
  state.beat.next = 1e6
  state.weather = { kind: 'clear', until: 1e6, last: 'clear', since: 0, wind: 0.2 }
  for (const f of state.foes) f.hidden = true
  g.active = []
  // 席から現れる敵は、ここでは確かめない。
  for (const s of g.site.seats) state.spent[s.id] = 1
  calm(g)
  move(g, x, y)
  state.region = 'road'
  return g
}
function move(g: Game, x: number, y: number) {
  Object.assign(g.state.hero, { layer: 0, x, y, z: g.space.ground(0, x, y), hp: 100 })
}
const step = (g: Game, p: Post, far: number) => {
  const way = (p.turn ?? 0) + Math.PI / 2
  move(g, p.x + Math.cos(way) * far, p.y + Math.sin(way) * far)
}
const lit = (g: Game, id: string) =>
  (g.state.fires[candle(g, id)!.id] ?? 0) > g.state.time && g.space.alive(candleGlow(g, id))
const candleGlow = (g: Game, id: string) => g.site.glows.find((v) => v.item === candle(g, id)!.id)!
const first = named('field-flower')
const meet = (g: Game, p: Post) => {
  run(g, 31)
  step(g, p, 9.5)
  run(g, 2)
}

describe('夜の道のエルゼ', () => {
  it('夜に道の先で灯りを点けて休み、近づくまで動かない', () => {
    const g = before(first)
    run(g, 31)
    expect(g.state.elsa?.id).toBe('field-flower')
    expect(lit(g, 'field-flower')).toBe(true)
    const { x, y } = g.state.elsa!
    step(g, first, 14)
    run(g, 60)
    expect(g.state.elsa).toMatchObject({ x, y, gone: 0 })
    expect(g.lamps.some((l) => l.by === 'elsa')).toBe(true)
    expect(lightAt(g, g.state.elsa!)).toBeGreaterThan(0.5)
  })
  it('近づくと灯りを消して去り、消したばかりの蝋燭が残る', () => {
    const g = before(first)
    meet(g, first)
    expect(g.state.elsa?.left).toBeDefined()
    run(g, 40)
    expect(g.lamps.some((l) => l.by === 'elsa')).toBe(false)
    expect(lit(g, 'field-flower')).toBe(false)
    step(g, first, 1)
    run(g, 20)
    const sign = () => offers(g).find((o) => o.act === 'look' && o.text === '蝋燭を見る')
    expect(sign()?.target).toMatch(/warm$/)
    run(g, 400, {}, () => !g.state.elsa)
    expect(g.state.elsa).toBeUndefined()
    g.state.time += 1
    run(g, 2)
    expect(sign()?.target).toMatch(/cold$/)
  })
  it('走って追っても、闇に紛れるまで追いつけない', () => {
    for (const p of spots) {
      const g = before(p)
      meet(g, p)
      let least = 99
      run(
        g,
        600,
        () => {
          const e = g.state.elsa,
            h = g.state.hero
          h.breath = 100
          return e ? go(Math.atan2(e.y - h.y, e.x - h.x), { run: true }) : {}
        },
        () => {
          const e = g.state.elsa
          if (e && presence(e) > 0.05)
            least = Math.min(least, Math.hypot(e.x - g.state.hero.x, e.y - g.state.hero.y))
          return !e
        },
      )
      expect(g.state.elsa, idOf(p)).toBeUndefined()
      expect(least, idOf(p)).toBeGreaterThan(2)
    }
  })
  it('昼、雨の夜、心臓が止まった後には現れない', () => {
    for (const change of [
      (g: Game) => (g.state.time = 24 + 12),
      (g: Game) => (g.state.weather.kind = 'rain'),
      (g: Game) => (g.state.ending = 'stop'),
    ]) {
      const g = before(first)
      change(g)
      run(g, 61)
      expect(g.state.elsa).toBeUndefined()
    }
  })
  it('会わずに離れると跡を残さず、別の夜にまた現れる', () => {
    const g = before(first)
    run(g, 31)
    step(g, first, 90)
    run(g, 2)
    expect(g.state.elsa).toBeUndefined()
    expect(g.flag('elsa/field-flower')).toBe(0)
    expect(g.flag('elsaSeen')).toBe(0)
    step(g, first, 36)
    run(g, 31)
    expect(g.state.elsa?.id).toBe('field-flower')
  })
  it('同じ夜に二度は会わず、三度目は蝋燭を消さずに残し、その後は現れない', () => {
    const g = before(first)
    const ids = ['field-flower', 'mine-flower', 'mine-forest', 'field-marsh']
    ids.forEach((id, i) => {
      const p = named(id)
      if (i) {
        before(p, 36, g)
        g.state.time = night + (i - 1) * 24 + 1
        run(g, 31)
        expect(g.state.elsa, id).toBeUndefined()
        g.state.time = night + i * 24
      }
      before(p, 36, g)
      g.state.time = night + i * 24
      run(g, 31)
      if (i === most) {
        expect(g.state.elsa).toBeUndefined()
        return
      }
      step(g, p, 9.5)
      run(g, 600, {}, () => !g.state.elsa)
      expect(g.flag('elsaSeen')).toBe(i + 1)
      expect(lit(g, id), id).toBe(i === most - 1)
    })
  })
  it('去る途中で保存しても、続きから去る', () => {
    const g = before(first)
    meet(g, first)
    run(g, 50)
    const next = reload(g)
    expect(next.state.elsa).toEqual(g.state.elsa)
    run(next, 600, {}, () => !next.state.elsa)
    expect(next.state.elsa).toBeUndefined()
    expect(next.flag('elsaHere')).toBe(0)
  })
  it.each([1, 7])('種 %i で、休む所は道から見え、去る先を塞ぐ物がない', (seed) => {
    const site = seed === 1 ? villageSite() : build(seed),
      g = new Game(newState(seed, 'knight', { layer: 0, x: 0, y: 0, z: 0, turn: 0 }), site),
      bad: string[] = []
    begin(g, false)
    for (const p of spotsOf(site)) {
      const way = p.turn ?? 0
      let open = 0
      for (const far of [-16, -13, -10, 10, 13, 16]) {
        const x = p.x + Math.cos(way) * -3.6 + Math.cos(way + Math.PI / 2) * far,
          y = p.y + Math.sin(way) * -3.6 + Math.sin(way + Math.PI / 2) * far
        const from = { layer: 0, x, y, z: g.space.ground(0, x, y) + 1.5 }
        if (g.space.ray(0, from, { ...p, z: p.z + 1.2 }) >= 1) open++
      }
      if (open < 5) bad.push(`${idOf(p)} は道から見えない`)
      let off = 0
      const e = { layer: 0, x: p.x, y: p.y, z: p.z }
      for (let i = 0; i < trail; i += 0.1) {
        e.x += Math.cos(way) * 0.1
        e.y += Math.sin(way) * 0.1
        e.z = g.space.ground(0, e.x, e.y)
        if (g.space.depth(e) > 0.05) bad.push(`${idOf(p)} の去る先が水に入る`)
        g.space.push(e, 0.26, 1.7)
      }
      off = Math.hypot(e.x - p.x - Math.cos(way) * trail, e.y - p.y - Math.sin(way) * trail)
      if (off > 4) bad.push(`${idOf(p)} の去る先が塞がっている`)
    }
    expect(bad).toEqual([])
  })
})
