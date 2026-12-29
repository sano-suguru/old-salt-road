import { describe, expect, it } from 'vitest'
import { risers } from '../src/sim/foes/index.ts'
import { spawn } from '../src/sim/foes/spawn.ts'
import type { Game } from '../src/sim/game.ts'
import { begunNight, type Foe } from '../src/sim/state.ts'
import { hurtFoe } from '../src/sim/strike.ts'
import { arena, mid, run } from './sim-arena.ts'
import { villageSite } from './village.ts'

// 夜の平地。仕立屋は mid から25 m東にいて、主人公は mid に立つ。
const lay = (time = 45) => {
  const g = arena({ time }),
    { z } = g.state.hero,
    f = spawn(g, 'tailor', { layer: 0, x: mid.x + 25, y: mid.y, z, turn: 0 })
  g.active.push(f)
  return { g, f }
}
const corpse = (g: Game, x: number, y: number, more: Partial<Foe> = {}) => {
  const o = spawn(
    g,
    'walker',
    { layer: 0, x: mid.x + x, y: mid.y + y, z: g.state.hero.z },
    { dead: g.tick - 900, hp: 0, fell: 0, ...more },
  )
  o.form['nights'] = begunNight(g.state)
  g.active.push(o)
  return o
}
const works = (g: Game) => g.state.foes.filter((o) => o.kind === 'sewn')
// 次の夜の鼓動を続けて打つ。
const nextNight = (g: Game) => {
  g.state.time += 24
  for (let i = 0; i < 8; i++) {
    g.state.beat.n++
    risers(g)
  }
}
// 糸を投げられた主人公が、どれだけ引き寄せられるか。
const cast = (o: { side?: number; guard?: boolean }) => {
  const { g, f } = lay(),
    h = g.state.hero
  Object.assign(f, { x: mid.x + 5, facing: Math.PI, mind: 'chase', aware: 1, target: 'hero' })
  f.act = { name: 'cast', t: 0, beat: [38, 6, 36], struck: [], aim: Math.PI }
  h.y += o.side ?? 0
  if (o.guard) h.left = { id: 'shield', n: 1, wear: 1 }
  run(g, 60, { guard: !!o.guard, aim: 0, aimed: true })
  return h.x - mid.x
}
describe('仕立屋', () => {
  it('放置された遺体を集めて縫い、次の夜に大きな体が起きる', () => {
    const { g } = lay()
    corpse(g, 28, 2)
    corpse(g, 24, -4)
    run(g, 1500, {}, () => works(g).length > 0)
    const [o] = works(g)
    expect(o).toMatchObject({ kind: 'sewn', form: { parts: 2 } })
    expect(o!.dead).toBeDefined()
    expect(g.state.foes.filter((v) => v.kind === 'walker' && !v.hidden)).toHaveLength(0)
    // その夜のうちは起きない。
    risers(g)
    expect(o!.dead).toBeDefined()
    nextNight(g)
    expect(o!.dead).toBeUndefined()
    expect(o!.hp).toBeGreaterThan(150)
  })
  it('焼いた遺体と釘を打った遺体は使わない', () => {
    const { g, f } = lay()
    corpse(g, 27, 0, { still: 'burnt' })
    corpse(g, 24, -2, { still: 'nailed' })
    corpse(g, 23, 2)
    run(g, 900)
    expect(f.form['load']).toBe(1)
    expect(works(g)).toHaveLength(0)
  })
  it('縫い上がった体も、釘を打てば起きない', () => {
    const { g } = lay()
    corpse(g, 28, 2)
    corpse(g, 24, -4)
    run(g, 1500, {}, () => works(g).length > 0)
    const o = works(g)[0]!
    o.still = 'nailed'
    nextNight(g)
    expect(o.dead).toBeDefined()
  })
  it('主人公が離れた夜の遺体は、明け方までに縫われている', () => {
    const { g, f } = lay(24 + 29.4)
    g.active.length = 0
    Object.assign(f, { x: mid.x + 90, home: { ...f.home, x: mid.x + 90 } })
    for (const y of [-6, 0, 6]) corpse(g, 96, y)
    g.state.time += 0.3
    run(g, 40)
    expect(works(g)).toHaveLength(1)
    expect(works(g)[0]!.form['parts']).toBe(3)
  })
  it('糸は正面の相手を引き寄せ、横へ外れた相手と盾には掛からない', () => {
    expect(cast({})).toBeGreaterThan(1.5)
    expect(cast({ side: 1.6 })).toBeLessThan(0.2)
    expect(cast({ guard: true })).toBeLessThan(0.2)
  })
  it('縫い合わせた遺体は、斬り続けると束ねた腕が落ちる', () => {
    const { g } = lay()
    const o = spawn(g, 'sewn', { layer: 0, x: mid.x + 3, y: mid.y, z: g.state.hero.z, turn: 0 })
    const cut = { harm: 24, weight: 1, by: 'hero', from: Math.PI } as const
    for (let i = 0; i < 5; i++) hurtFoe(g, o, { ...cut, how: 'blunt' })
    expect(o.lost).toEqual([])
    for (let i = 0; i < 4; i++) hurtFoe(g, o, { ...cut, how: 'slash' })
    expect(o.lost).toEqual(['armR'])
    // 腕は体のそばの地面に残り、本人が動いても付いて来ない。
    expect(Math.hypot(o.form['armX']! - o.x, o.form['armY']! - o.y)).toBeLessThan(1.5)
    expect(o.stagger).toBeGreaterThan(40)
  })
  it('都と森にいて、どちらの近くにも縫い上げた体がある', () => {
    const { seats } = villageSite()
    for (const id of ['foe/city/tailor/fit', 'foe/forest/tailor']) {
      const f = seats.find((v) => v.id === id)!
      expect(f.kind).toBe('tailor')
      expect(
        seats.some((v) => v.kind === 'sewn' && Math.hypot(v.x - f.x, v.y - f.y) < 16),
        id,
      ).toBe(true)
    }
  })
})
