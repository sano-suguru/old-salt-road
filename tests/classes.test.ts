import { describe, expect, it } from 'vitest'
import { stackOf } from '../src/sim/bag.ts'
import { doorState } from '../src/sim/doors.ts'
import { harmHero } from '../src/sim/hurt.ts'
import { offers } from '../src/sim/offers.ts'
import { classes, type ClassId } from '../src/sim/state.ts'
import { search } from '../src/sim/stores.ts'
import type { Site } from '../src/world/site.ts'
import { arena, dummy, hunting, mid, order, put, run, wall } from './sim-arena.ts'

// 同じ場面を4クラスで試し、得意なクラスだけに差が出ることを確かめる。
const each = <T>(f: (cls: ClassId) => T): Record<ClassId, T> => ({
  knight: f('knight'),
  headsman: f('headsman'),
  hunter: f('hunter'),
  robber: f('robber'),
})
const steps = (cls: ClassId) => {
  const g = arena({ cls })
  g.state.hero.wear = {}
  const { cues } = run(g, 90, { mx: 1 })
  return Math.max(...cues.filter((c) => c.name === 'step').map((c) => c.loud))
}
const creep = (cls: ClassId) => {
  const g = arena({ cls })
  run(g, 90, { mx: 1, crouch: true })
  return g.state.hero.x - mid.x
}
const pry = (cls: ClassId) => {
  const g = arena({
    cls,
    lay: (s) => {
      s.door('a', mid.x + 0.9, mid.y, 0, { lock: 'nokey' })
    },
  })
  g.state.hero.bag = [stackOf('hatchet', 1)]
  run(g, 1)
  const o = offers(g).find((v) => v.act === 'pry')!
  const from = g.tick
  order(g, { do: 'use', act: o.act, target: o.target })
  const { cues } = run(g, 400, {}, () => !g.state.hero.task)
  expect(doorState(g, g.site.doors[0]!).locked).toBe(false)
  return { time: g.tick - from, loud: cues.find((c) => c.name === 'splinter')!.loud }
}
const loot = (cls: ClassId) => {
  let n = 0
  for (let i = 0; i < 60; i++) {
    const g = arena({ cls })
    g.state.seed = i
    const f = put(g, 'walker', 2, 0, { dead: 1, hp: 0, seat: `foe/${i}` })
    n += search(g, f).reduce((a, s) => a + s.n, 0)
  }
  return n
}
const blocked = (cls: ClassId) => {
  const g = arena({ cls }),
    { hero } = g.state
  hero.right = { id: 'mace', n: 1, wear: 1 }
  hero.left = { id: 'shield', n: 1, wear: 1 }
  hero.guard = true
  hero.facing = 0
  harmHero(g, { harm: 20, how: 'blunt', by: 'walker', from: Math.PI })
  return 100 - hero.breath
}
const chop = (cls: ClassId) => {
  const g = arena({ cls }),
    { hero } = g.state
  hero.right = { id: 'greataxe', n: 1, wear: 1 }
  delete hero.left
  hero.facing = 0
  const f = put(g, 'troll', 1.7, 0, { ...dummy(), hp: 1e6, aware: 0.9 })
  run(g, 1, { heavy: true, aimed: true })
  const least = hero.breath
  run(g, 60, { aimed: true })
  return { harm: 1e6 - f.hp, spent: 100 - least }
}
const pull = (kind: string) => {
  const g = arena({ cls: 'robber' })
  g.state.hero.facing = 0
  const f = put(g, kind, 5, 0, dummy()),
    from = f.x
  order(g, { do: 'cast' }, 20)
  return from - f.x
}
const others = (cls: ClassId) => classes.filter((c) => c !== cls)

const locked = (s: Site) => s.door('a', mid.x + 0.9, mid.y, 0, { lock: 'nokey' })
const breakLock = (id: string, act: string) => {
  const g = arena({ cls: 'knight', lay: locked })
  g.state.hero.bag = [stackOf(id, 1)]
  const list = offers(g).filter((o) => o.target === g.site.doors[0]!.id)
  expect(
    list.map((o) => o.act).filter((a) => a === 'pry' || a === 'bash'),
    id,
  ).toEqual([act])
  const from = g.tick
  order(g, { do: 'use', act, target: g.site.doors[0]!.id })
  const { cues } = run(g, 400, {}, () => !g.state.hero.task)
  expect(doorState(g, g.site.doors[0]!).locked).toBe(false)
  expect(g.state.hero.bag[0]!.wear).toBeLessThan(1)
  return { time: g.tick - from, loud: Math.max(...cues.map((c) => c.loud)) }
}
const fallen = (cls: ClassId, shield: boolean) => {
  const g = arena({ cls }),
    { hero } = g.state
  if (shield) hero.left = stackOf('shield')
  else delete hero.left
  hero.facing = 0
  const foes = [-0.5, 0, 0.5].map((y) => put(g, 'walker', 1, y, dummy()))
  run(g, 12, (t) => ({ shove: t === 0, aimed: true, aim: 0 }))
  const n = foes.filter((f) => f.form['fallen']).length
  // 起き上がるまで、2秒ほど動けない。
  if (n) {
    expect(Math.max(...foes.map((f) => f.stagger))).toBeGreaterThan(45)
    run(g, 60)
    expect(foes.some((f) => f.form['fallen'])).toBe(false)
  }
  return { n, spent: 100 - hero.breath }
}

const rush = (cls: ClassId, kind = 'runner', shield = true, breath = 100) => {
  const g = arena({ cls, lay: (s) => [-1.3, 1.3].forEach((y) => s.wall(wall(6, y, 10, 0.3))) }),
    { hero } = g.state
  if (shield) hero.left = stackOf('shield')
  else delete hero.left
  hero.breath = breath
  const foes = [-0.7, 0, 0.7].map((y) => put(g, kind, 5, y, hunting(g)))
  const { hp } = hero
  let down = 0,
    held = false
  run(g, 100, { mx: 1, run: true }, () => {
    held ||= !!hero.held
    down = Math.max(down, foes.filter((f) => f.form['fallen']).length)
    return hero.x > mid.x + 9
  })
  const through = hero.x > mid.x + 9 && !held
  return { through, down, breath: hero.breath, lost: hp - hero.hp }
}

describe('クラスの特性', () => {
  it('狩人は足音が小さく、しゃがんでも速い。騎士の足音は大きい', () => {
    const loud = each(steps),
      far = each(creep)
    for (const c of others('hunter')) {
      expect(loud.hunter, c).toBeLessThan(loud[c] * 0.8)
      expect(far.hunter, c).toBeGreaterThan(far[c] * 1.1)
    }
    for (const c of others('knight')) expect(loud.knight, c).toBeGreaterThan(loud[c])
  })
  it('墓荒らしは、早く静かに錠をこじ開け、死体から多く見つける', () => {
    const lock = each(pry),
      got = each(loot)
    for (const c of others('robber')) {
      expect(lock.robber.time, c).toBeLessThan(lock[c].time * 0.6)
      expect(lock.robber.loud, c).toBeLessThan(lock[c].loud)
      expect(got.robber, c).toBeGreaterThan(got[c] * 1.2)
    }
  })
  it('鎚矛は錠を早く叩き壊すが、こじ開けるより遠くまで響く', () => {
    const mace = breakLock('mace', 'bash')
    for (const id of ['hatchet', 'pickaxe', 'greataxe']) {
      const o = breakLock(id, 'pry')
      expect(mace.time, id).toBeLessThan(o.time * 0.4)
      expect(mace.loud, id).toBeGreaterThan(o.loud * 1.5)
    }
  })
  it('騎士は盾で死者の群れを押し倒し、盾がなければ一体だけ倒す。ほかの者は倒せない', () => {
    expect(fallen('knight', true).n).toBe(3)
    expect(fallen('knight', false).n).toBe(1)
    for (const c of others('knight')) expect(fallen(c, true).n, c).toBe(0)
    // 鎧の死者は、続けて押しても倒れない。
    const g = arena({ cls: 'knight' }),
      f = put(g, 'armored', 1, 0, dummy())
    for (let i = 0; i < 4; i++) {
      Object.assign(f, { x: g.state.hero.x + 1, y: g.state.hero.y })
      run(g, 20, (t) => ({ shove: t === 0, aimed: true, aim: 0 }))
      expect(f.form['fallen']).toBeUndefined()
    }
  })
  it('盾を持った騎士は、走ってくる死者の群れへ走り込むと、押し倒して抜ける。息が尽きれば倒せない', () => {
    const knight = rush('knight')
    expect(knight.through).toBe(true)
    expect(knight.down).toBeGreaterThan(1)
    expect(knight.breath).toBeLessThan(75)
    expect(rush('knight', 'runner', false).down).toBe(0)
    expect(rush('knight', 'runner', true, 15).down).toBeLessThan(2)
    for (const c of others('knight')) {
      const other = rush(c)
      expect(other.down, c).toBe(0)
      expect(knight.lost, c).toBeLessThan(other.lost * 0.3)
    }
  })
  it('騎士が歩く死者の横を走り抜けても、盾がない時より息を多く失わない', () => {
    const knight = rush('knight', 'walker')
    expect(knight.through).toBe(true)
    expect(knight.down).toBe(0)
    expect(knight.breath).toBeGreaterThan(rush('knight', 'walker', false).breath - 5)
  })
  it('騎士が走り込むと、掴む手が届く寸前の歩く死者は倒れる', () => {
    const g = arena({ cls: 'knight' }),
      { hero } = g.state
    hero.left = stackOf('shield')
    const f = put(g, 'walker', 5, 0, { ...hunting(g), facing: Math.PI })
    let down = false
    run(g, 60, { mx: 1, run: true }, () => {
      const d = f.x - hero.x
      if (d < 1.6 && !f.act && !down)
        f.act = { name: 'grab', t: 13, beat: [17, 4, 20], struck: [], aim: Math.PI }
      return (down ||= !!f.form['fallen'])
    })
    expect(down).toBe(true)
    expect(hero.held).toBeUndefined()
  })
  it('騎士は、塀の向こうの死者を、押しても走り込んでも倒さない', () => {
    for (const input of [
      { mx: 1, run: true },
      { aim: 0, aimed: true, shove: true },
    ]) {
      const g = arena({ cls: 'knight', lay: (s) => s.wall(wall(1.2, 0, 0.1, 4)) })
      g.state.hero.left = stackOf('shield')
      const f = put(g, 'walker', 1.75, 0, { ...hunting(g), facing: Math.PI })
      let down = false
      run(g, 40, input, () => {
        // 掴む手が届く寸前の姿勢で、塀のすぐ向こうに立たせ続ける。
        if (!f.form['fallen'])
          f.act = { name: 'grab', t: 15, beat: [17, 4, 20], struck: [], aim: Math.PI }
        return (down ||= !!f.form['fallen'])
      })
      expect(down).toBe(false)
    }
  })
  it('騎士は、盾で受けた時に息を失いにくい', () => {
    const cost = each(blocked)
    for (const c of others('knight')) expect(cost.knight, c).toBeLessThan(cost[c])
  })
  it('処刑人は、両手の武器で深く斬り、息を使わない', () => {
    const cut = each(chop)
    for (const c of others('headsman')) {
      expect(cut.headsman.harm, c).toBeGreaterThan(cut[c].harm)
      expect(cut.headsman.spent, c).toBeLessThan(cut[c].spent)
    }
  })
  it('墓荒らしの鉤は、離れた死者と落ちた物を引き寄せ、大きな敵は動かせない', () => {
    expect(pull('walker')).toBeGreaterThan(1.2)
    expect(pull('troll')).toBeLessThan(0.2)
    const g = arena({ cls: 'robber' }),
      { hero } = g.state
    order(g, { do: 'drop', index: 0, n: 1 }, 5)
    Object.assign(g.state.drops[0]!, { x: hero.x + 5, y: hero.y })
    hero.facing = 0
    order(g, { do: 'cast' }, 40)
    expect(g.state.drops[0]!.x - hero.x).toBeLessThan(1)
  })
})
