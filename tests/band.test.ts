import { describe, expect, it } from 'vitest'
import { dist } from '../src/core/math.ts'
import { bandArms } from '../src/sim/data/foes.ts'
import { risers } from '../src/sim/foes/index.ts'
import type { Game } from '../src/sim/game.ts'
import { fell } from '../src/sim/strike.ts'
import { topicsFor, words } from '../src/sim/story.ts'
import { calm, carry, order, put, run, village } from './sim-arena.ts'

// 城塞の見張りを捨てた4人。交渉でき、弱みを見せると態度が変わる。
const men = (g: Game) => g.state.foes.filter((f) => f.kind === 'deserter')
const living = (g: Game) => men(g).filter((f) => f.dead === undefined)
// 野営地の外、道の上に立つ。
function camp(time = 15) {
  const g = village(),
    seat = g.site.seats.find((s) => s.look === 'sergeant')!,
    fire = { x: seat.x, y: seat.y }
  g.state.time = time
  calm(g)
  const at = (d: number) => {
    const x = fire.x + Math.cos(seat.turn) * d,
      y = fire.y + Math.sin(seat.turn) * d
    Object.assign(g.state.hero, {
      layer: 0,
      x,
      y,
      z: g.site.ground(x, y),
      facing: seat.turn + Math.PI,
    })
  }
  at(9)
  return { g, at }
}
const lead = (g: Game) => men(g).find((f) => f.who === 'sergeant')!
const meet = (g: Game) => {
  const f = lead(g)
  Object.assign(g.state.hero, {
    x: f.x + Math.cos(f.facing) * 1.6,
    y: f.y + Math.sin(f.facing) * 1.6,
  })
  run(g, 20)
  order(g, { do: 'talk', who: 'sergeant', topic: 'first' })
}
const asks = (g: Game) => topicsFor(g, 'sergeant').map((t) => t.id.split('/')[1])
const ask = (g: Game, id: string) =>
  order(g, { do: 'talk', who: 'sergeant', topic: `sergeant/${id}` }, 3)

describe('脱走兵の組', () => {
  it('近づくと止まれと言い、隊長だけが前へ出る。すぐには襲わない', () => {
    const { g } = camp()
    const { said } = run(g, 150)
    expect(men(g).map((f) => f.who)).toEqual(
      Object.keys(bandArms).toSorted(
        (a, b) => men(g).findIndex((f) => f.who === a) - men(g).findIndex((f) => f.who === b),
      ),
    )
    expect(living(g)).toHaveLength(4)
    expect(said.filter((t) => t.includes('止まれ'))).toHaveLength(1)
    expect(g.flag('bandFoe')).toBe(0)
    expect(dist(lead(g), lead(g).home)).toBeGreaterThan(1)
    for (const f of men(g)) if (f.who !== 'sergeant') expect(dist(f, f.home)).toBeLessThan(0.6)
  })
  it('通行料を払うと火に当たらせ、次の次の日にはまた求める', () => {
    const { g, at } = camp()
    run(g, 60)
    meet(g)
    carry(g, 'coin*6')
    expect(asks(g)).toContain('toll')
    ask(g, 'toll')
    expect(g.state.hero.bag).toEqual([])
    expect(asks(g)).not.toContain('toll')
    at(4)
    run(g, 30 * 40)
    expect(g.flag('bandFoe')).toBe(0)
    g.state.time += 48
    calm(g)
    at(9)
    const { said } = run(g, 60)
    expect(said.join()).toContain('前の分')
    expect(asks(g)).toContain('toll')
  })
  it('深手の者には値を上げ、断ると襲う', () => {
    const { g } = camp()
    run(g, 60)
    meet(g)
    expect(asks(g)).toEqual(expect.arrayContaining(['toll', 'refuse']))
    expect(asks(g)).not.toContain('dare')
    g.state.hero.hp = 30
    run(g, 20)
    expect(asks(g)).toEqual(expect.arrayContaining(['tollMore', 'dare']))
    expect(asks(g)).not.toContain('refuse')
    ask(g, 'dare')
    expect(g.flag('bandFoe')).toBe(1)
    expect(living(g).every((f) => f.mind === 'chase')).toBe(true)
  })
  it('大勢を倒してきた者が断ると、道を譲る', () => {
    const { g } = camp()
    g.state.used.kills = 30
    run(g, 60)
    meet(g)
    expect(asks(g)).toContain('awe')
    ask(g, 'awe')
    expect(words(g, 'sergeant', 'greet')).toEqual(['あんたか。……通れ。'])
    run(g, 30 * 30)
    expect(g.flag('bandFoe')).toBe(0)
  })
  it('神の血が進んだ者とは取り引きせず、居座ると襲う', () => {
    const { g, at } = camp()
    g.state.hero.vein = g.state.hero.scar = 70
    run(g, 60)
    meet(g)
    expect(asks(g)).not.toEqual(expect.arrayContaining(['toll']))
    expect(asks(g)).not.toContain('tollMore')
    at(-1)
    run(g, 30 * 16, {}, () => g.flag('bandFoe') > 0)
    expect(g.flag('bandFoe')).toBe(1)
  })
  it('箱に手を付けると襲う', () => {
    const { g } = camp()
    run(g, 60)
    g.state.stores['road/band'] = []
    run(g, 20)
    expect(g.flag('bandFoe')).toBe(1)
  })
  it('戦いでは、石弓が離れて射ち、槍と斧と剣が寄ってくる', () => {
    const { g } = camp()
    run(g, 60)
    g.set('bandDare', 1)
    const names = new Set<string>()
    const log = run(g, 30 * 25, () => {
      g.state.hero.hp = 100
      g.state.hero.wounds = []
      for (const f of living(g)) if (f.act) names.add(f.act.name)
      return {}
    })
    expect(
      [...names].toSorted(),
      JSON.stringify(living(g).map((f) => [f.who, dist(f, g.state.hero)])),
    ).toEqual(expect.arrayContaining(['bolt', 'reload', 'spear']))
    expect(names.has('axe') || names.has('reap')).toBe(true)
    expect(names.has('sword') || names.has('lunge')).toBe(true)
    expect(log.cues.some((c) => c.name === 'loose')).toBe(true)
  })
  it('二人になると武器を捨て、離れると去る。隊長が生きていれば話せる', () => {
    const { g } = camp()
    run(g, 60)
    g.set('bandDare', 1)
    run(g, 5)
    for (const who of ['axeman', 'bolter'])
      fell(
        g,
        men(g).find((f) => f.who === who)!,
        0,
        'hero',
      )
    const drops = g.state.drops.length
    run(g, 5)
    expect(g.flag('bandYield')).toBe(1)
    expect(g.state.drops).toHaveLength(drops + 2)
    expect(asks(g)).toContain('spare')
    expect(asks(g)).not.toContain('toll')
    run(g, 200)
    expect(living(g).every((f) => f.act?.name === 'cower')).toBe(true)
    Object.assign(g.state.hero, { x: 431, y: 233 })
    run(g, 20)
    expect(living(g)).toEqual([])
    expect(g.flag('bandGone')).toBe(1)
    expect(g.state.folk.sergeant.place).toBe('away')
  })
  it('殺すと、次の鼓動の夜に、本人と分かる死者になって起き上がる', () => {
    const { g } = camp()
    run(g, 60)
    const f = lead(g)
    fell(g, f, 0, 'hero')
    run(g, 5)
    expect(g.state.folk.sergeant.alive).toBe(false)
    expect(f.dead).toBeDefined()
    g.state.time = 19.5
    for (let i = 0; i < 12 && f.dead !== undefined; i++) {
      g.state.beat.n++
      risers(g)
    }
    expect(f.dead).toBeUndefined()
    expect([f.kind, f.who]).toEqual(['walker', 'sergeant'])
  })
  it('野営地へ来た死者とは、主人公に構わず戦う', () => {
    const { g } = camp()
    run(g, 60)
    const f = lead(g)
    const w = put(g, 'walker', f.x - g.state.hero.x + 3, f.y - g.state.hero.y + 1)
    run(g, 30 * 25, {}, () => w.dead !== undefined)
    expect(w.dead).toBeDefined()
    expect(g.flag('bandFoe')).toBe(0)
  })
})
