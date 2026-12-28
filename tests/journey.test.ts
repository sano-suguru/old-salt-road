import { describe, expect, it } from 'vitest'
import { arrivals, journeys, travellers, type Traveller } from '../src/sim/data/people.ts'
import { topics } from '../src/sim/data/talk.ts'
import type { Game } from '../src/sim/game.ts'
import { dist } from '../src/core/math.ts'
import { stock, tell, topicsFor, trade, words } from '../src/sim/story.ts'
import { calm, carry, reload, run, village } from './sim-arena.ts'

// 旅をする人が、主人公の見ていない間に次の野営地へ移り、跡を残すこと。
const pass = (g: Game, ...stakes: Game['state']['stakes']) => {
  calm(g)
  g.state.stakes = stakes
  run(g, 100)
}
const far = (g: Game) =>
  Object.assign(g.state.hero, g.site.at(1306, 372), { layer: 0, x: 1306, y: 372 })
const visit = (g: Game, id: Traveller) => {
  const f = g.state.folk[id]
  Object.assign(g.state.hero, { layer: f.layer, x: f.x + 1, y: f.y, z: f.z })
  return f
}
describe('旅をする人', () => {
  it('どの場所でも、ひと言と、まだ聞いていない話がある', () => {
    for (const id of travellers)
      for (const leg of journeys[id].keys()) {
        expect(arrivals[id][leg]?.at(-1)?.[1], `${id} ${leg}`).toBeUndefined()
        expect(
          topics.some((t) => t.who === id && !t.first && t.legs?.includes(leg)),
          `${id} ${leg}`,
        ).toBe(true)
      }
  })
  it('荒れた道の敵や積まれた遺体が、野営地に重ならない', () => {
    const { posts, seats } = village().site,
      camps = posts.filter((p) => p.id.startsWith('camp/road/')),
      foes = seats.filter(
        (f) => f.id.startsWith('foe/road/stakes/') || (f.kind === 'sewn' && f.layer === 0),
      )
    expect(foes.length).toBeGreaterThan(50)
    for (const c of camps)
      for (const f of foes) expect(dist(c, f), `${c.id} ${f.id}`).toBeGreaterThan(8)
  })
  it('楔を打つと、離れている間に次の野営地へ移り、前の所には消えた焚き火が残る', () => {
    const g = village(),
      f = g.state.folk.surveyor
    expect([f.place, f.leg]).toEqual(['road', 0])
    const old = f.spot!,
      fires = () =>
        g.site.items.filter(
          (v) => v.when?.includes(old) && v.part.startsWith('campfire') && g.site.shown(v),
        )
    expect(fires().map((v) => v.part)).toEqual(['campfire'])
    far(g)
    pass(g, 'field')
    expect(f.leg).toBe(1)
    expect(f.spot).not.toBe(old)
    expect(dist(f, g.state.hero)).toBeGreaterThan(48)
    expect(fires().map((v) => v.part)).toEqual(['campfireCold'])
  })
  it('主人公が近くにいる間は、目の前から消えない', () => {
    const g = village(),
      f = visit(g, 'surveyor')
    pass(g, 'field')
    expect(f.leg).toBe(0)
  })
  it('足を手当てした測量士は旅を続け、放っておくと3本目の後に命を落とす', () => {
    for (const helped of [true, false]) {
      const g = village()
      far(g)
      pass(g, 'field')
      if (helped) g.set('surveyorLeg')
      pass(g, 'field', 'marsh')
      pass(g, 'field', 'marsh', 'mine')
      expect(g.state.folk.surveyor.alive).toBe(helped)
    }
  })
  it('買い付け人は、血を売るほど早く変わり、薬を飲ませると元の体で待つ', () => {
    const g = village(),
      f = g.state.folk.buyer
    far(g)
    pass(g, 'field')
    expect(f.leg).toBe(1)
    stock(g, 'buyer')
    visit(g, 'buyer')
    carry(g, 'bloodVial*3')
    expect(trade(g, 'buyer', [[0, 3]], [['coin', 1]])).toBe(true)
    far(g)
    pass(g, 'field')
    expect(f.leg).toBe(2)
    g.set('buyerCured')
    pass(g, 'field', 'marsh', 'mine')
    expect(f.leg).toBe(3)
    expect(f.spot).toContain('buyer3c')
  })
  it('役人の首は、頼まれて運ぶと、その場から書記の机へ移る', () => {
    const g = village(),
      f = visit(g, 'clerk')
    calm(g)
    tell(g, 'clerk', 'first')
    for (const id of ['clerk/body', 'clerk/carry']) {
      expect(topicsFor(g, 'clerk').map((t) => t.id)).toContain(id)
      tell(g, 'clerk', id)
    }
    run(g, 50)
    expect(f.leg).toBe(1)
    expect(g.site.room({ ...f, z: f.z - 0.4 })?.name).toBe('書記の部屋')
    expect(words(g, 'clerk', 'greet').join('')).not.toBe('')
  })
  it('旅の途中で保存しても、同じ所にいる', () => {
    let g = village()
    far(g)
    pass(g, 'field')
    const { spot, leg, x, y } = g.state.folk.monk
    g = reload(g)
    run(g, 60)
    expect(g.state.folk.monk).toMatchObject({ spot, leg, x, y })
  })
})
describe('居場所を離れない人', () => {
  it('坑夫は、鉱山の楔が打たれて二日たつと、血を分けられていなければ死者になる', () => {
    for (const fed of [true, false]) {
      const g = village()
      far(g)
      g.set('stake/mine')
      if (fed) g.set('jostFed')
      pass(g, 'mine')
      expect(g.state.folk.jost.alive).toBe(true)
      g.state.time += 49
      g.state.night.waves = []
      pass(g, 'mine')
      expect(g.state.folk.jost.alive).toBe(fed)
      expect(g.state.foes.some((f) => f.who === 'jost')).toBe(!fed)
    }
  })
  it('鐘を作る人は、夫を眠らせないまま3本目が打たれると命を落とす', () => {
    for (const rest of [true, false]) {
      const g = village()
      far(g)
      if (rest) g.set('husbandRest')
      pass(g, 'field', 'marsh', 'mine')
      expect(g.state.folk.berta.alive).toBe(rest)
    }
  })
})
