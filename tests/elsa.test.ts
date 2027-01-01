import { describe, expect, it } from 'vitest'
import { candle, most, presence, trail } from '../src/sim/elsa.ts'
import { Game } from '../src/sim/game.ts'
import { lightAt } from '../src/sim/lamps.ts'
import { offers } from '../src/sim/offers.ts'
import { newState } from '../src/sim/state.ts'
import { begin } from '../src/sim/step.ts'
import { build } from '../src/world/build.ts'
import { textOf, type Post, type Site } from '../src/world/site.ts'
import { topics } from '../src/sim/data/talk.ts'
import { endingText, topicsFor, words } from '../src/sim/story.ts'
import { calm, go, order, reload, run, village } from './sim-arena.ts'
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

// 花の丘に一晩だけ立つエルゼ。
const post = villageSite().posts.find((p) => p.use === 'vigil')!
const hill = (far = 36, at = night) => {
  const g = before(first)
  g.state.time = at
  hillside(g, far)
  return g
}
const hillside = (g: Game, far: number) => {
  move(g, post.x + far, post.y)
  g.state.region = 'flower'
}
const greet = (g: Game) => {
  run(g, 31)
  hillside(g, 1.5)
  run(g, 2)
  order(g, { do: 'talk', who: 'elsa', topic: 'first' })
}
const asks = (g: Game) => topicsFor(g, 'elsa').map((t) => t.id.split('/')[1])
describe('花の丘のエルゼ', () => {
  it('夜の丘で灯りを提げて立ち、近づいても去らず、話しかけられる', () => {
    const g = hill()
    run(g, 31)
    expect(g.state.folk.elsa.place).toBe('hill')
    expect(g.lamps.some((l) => l.by === 'elsa')).toBe(true)
    hillside(g, 1.5)
    run(g, 120)
    expect(g.state.elsa).toBeUndefined()
    expect(g.state.folk.elsa).toMatchObject({ x: post.x, y: post.y })
    expect(offers(g).find((o) => o.act === 'talk')).toMatchObject({
      target: 'elsa',
      text: '話しかける',
    })
  })
  it('打った楔の数に合う返事を、いつも一つだけ選べる', () => {
    for (const [n, id] of [
      [0, 'none'],
      [1, 'one'],
      [2, 'some'],
      [3, 'some'],
      [4, 'all'],
    ] as const) {
      const g = hill()
      g.state.stakes = ['field', 'marsh', 'mine', 'fortress'].slice(0, n)
      greet(g)
      const count = asks(g).filter((v) => ['none', 'one', 'some', 'all'].includes(v!))
      expect(count, `${n}本`).toEqual([id])
      // 打たなかった訳は、本人がそう話してから尋ねる。
      expect(asks(g)).not.toContain('why')
      order(g, { do: 'talk', who: 'elsa', topic: `elsa/${id}` })
      expect(asks(g)).toContain('why')
    }
  })
  it('道で会っていれば、灯りを消した訳を尋ねられる', () => {
    const g = hill()
    greet(g)
    expect(asks(g)).not.toContain('road')
    g.set('elsaSeen', 1)
    expect(asks(g)).toContain('road')
  })
  it('話した後は朝までそばにいて、眠って起きるといない。その後は、丘にも道にも現れない', () => {
    const g = hill()
    greet(g)
    expect(g.state.folk.elsa.met).toBe(true)
    run(g, 60)
    expect(g.state.folk.elsa.place).toBe('hill')
    expect(words(g, 'elsa', 'greet').join()).toContain('朝まで')
    g.state.hero.asleep = { until: 24 + 31 }
    g.state.time = 24 + 30
    run(g, 2)
    delete g.state.hero.asleep
    expect(g.state.folk.elsa.place).toBe('away')
    expect(g.state.elsa).toBeUndefined()
    run(g, 2)
    expect(offers(g).some((o) => o.act === 'look' && o.text === '新しい蝋燭を見る')).toBe(true)
    const next = reload(g)
    next.state.time = night + 24
    hillside(next, 36)
    run(next, 61)
    expect(next.state.folk.elsa.place).toBe('away')
    before(first, 36, next)
    next.state.time = night + 48
    run(next, 61)
    expect(next.state.elsa).toBeUndefined()
  })
  it('起きて見ていると、空が白む前に灯りを消して丘を下りる', () => {
    const g = hill(36, 24 + 26)
    greet(g)
    g.state.time = 24 + 28.61
    run(g, 2)
    expect(g.state.elsa?.left).toBeDefined()
    const from = { ...g.state.elsa! }
    run(g, 600, {}, () => !g.state.elsa)
    expect(g.state.elsa).toBeUndefined()
    expect(g.flag('elsaSeen')).toBe(0)
    expect(from).toMatchObject({ x: post.x, y: post.y })
  })
  it('話さずに朝を迎えると跡を残さず、別の夜にまた立つ', () => {
    const g = hill()
    run(g, 31)
    g.state.time = 24 + 30
    run(g, 2)
    expect(g.state.folk.elsa.place).toBe('away')
    expect(g.flag('elsaWent')).toBe(0)
    g.state.time = night + 24
    run(g, 31)
    expect(g.state.folk.elsa.place).toBe('hill')
  })
  it('昼、花が枯れた丘、目の前、心臓の手前の書き置きを読んだ後には現れない', () => {
    for (const change of [
      (g: Game) => (g.state.time = 24 + 12),
      (g: Game) => g.set('flowerSpoilt'),
      (g: Game) => hillside(g, 20),
      (g: Game) => g.state.notes.push('elsa8'),
    ]) {
      const g = hill()
      change(g)
      run(g, 61)
      expect(g.state.folk.elsa.place).toBe('away')
    }
  })
  it('夜明け前に下りていく先を塞ぐ物がない', () => {
    const g = hill(),
      way = Number(post.data!['way']),
      e = { layer: 0, x: post.x, y: post.y, z: post.z }
    for (let i = 0; i < trail; i += 0.1) {
      e.x += Math.cos(way) * 0.1
      e.y += Math.sin(way) * 0.1
      e.z = g.space.ground(0, e.x, e.y)
      g.space.push(e, 0.26, 1.7)
    }
    const off = Math.hypot(
      e.x - post.x - Math.cos(way) * trail,
      e.y - post.y - Math.sin(way) * trail,
    )
    expect(off).toBeLessThan(2)
  })
  it('どうなったかは、言葉にも結末の文章にも出さない', () => {
    const g = hill()
    greet(g)
    for (const ending of ['stop', 'wake', 'guard'] as const) {
      g.state.ending = ending
      expect(endingText(g).join()).not.toContain('エルゼ')
    }
    const said = topics.filter((t) => t.who === 'elsa').flatMap((t) => t.lines)
    expect(said.join()).not.toMatch(/神|心臓|体の|拳|指/)
  })
})
