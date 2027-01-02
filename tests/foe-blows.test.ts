import { describe, expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { foeOf, foes, type FoeKind } from '../src/sim/data/foes.ts'
import { bossBrains } from '../src/sim/bosses/index.ts'
import { start } from '../src/sim/foes/blow.ts'
import { hang } from '../src/sim/foes/ceiling.ts'
import { clinging } from '../src/sim/foes/small.ts'
import type { Game } from '../src/sim/game.ts'
import type { Input } from '../src/sim/input.ts'
import { rate, type Foe } from '../src/sim/state.ts'
import { fell } from '../src/sim/strike.ts'
import type { Site } from '../src/world/site.ts'
import type { Cue } from '../src/sound/cue.ts'
import {
  arena,
  dummy,
  floor,
  go,
  hunting,
  mid,
  put,
  raise,
  run,
  wall,
  type Arena,
} from './sim-arena.ts'

// 敵の攻撃が、いつ、誰に当たるか。動きのないボスは、地域ができた時に自動で加わる。
const kinds = keysOf(foes).filter((k) => foeOf(k).brain !== 'boss' || k in bossBrains)
const fighters = kinds.filter((k) => foeOf(k).blows.length > 0)
const never = 1e9
// 攻撃の間隔を空けきって、体だけを重ねる。
const resting = (kind: string) =>
  Object.fromEntries(
    [...foeOf(kind).blows.map((b) => b.name), 'charge', 'swoop', 'fall', 'toss'].map((n) => [
      n,
      never,
    ]),
  )
// 石像鬼の落下は、軒の上から始める別の試験で確かめる。
const blowsOf = (kind: string) =>
  foeOf(kind).blows.filter((b) => b.harm > 0 && !b.grip && b.reach > 0 && b.name !== 'drop')
const wounded = (g: Game) => g.state.hero.hurt === g.tick
// 決まった攻撃を一つだけ始め、主人公が傷ついた tick を集める。
function strike(g: Game, f: Foe, name: string) {
  const b = foeOf(f.kind).blows.find((o) => o.name === name)!,
    hits: number[] = [],
    from = g.tick
  start(g, f, b)
  run(g, b.beat[0] + b.beat[1] + b.beat[2] - 1, {}, () => {
    if (wounded(g)) hits.push(g.tick - from)
    g.state.hero.hp = 100
    f.cool = resting(f.kind)
    return !f.act
  })
  return { hits, wind: b.beat[0], end: b.beat[0] + b.beat[1] }
}

const blow = (guard: boolean, facing = 0) => {
  const g = arena(),
    { hero } = g.state,
    f = put(g, 'wolfram', 1.4, 0, hunting(g))
  hero.left = { id: 'shield', n: 1, wear: 1 }
  const { breath } = hero,
    b = foeOf('wolfram').blows.find((o) => o.name === 'slash')!
  start(g, f, b)
  run(g, b.beat[0] + b.beat[1], { guard, aimed: true, aim: facing })
  return { harm: 100 - hero.hp, breath: breath - hero.breath, wear: 1 - hero.left.wear! }
}

const hit = (dodge: boolean) => {
  const g = arena({ cls: 'hunter' }),
    f = put(g, 'armored', 1.6, 0, hunting(g)),
    b = foeOf('armored').blows[0]!
  start(g, f, b)
  const { hp } = g.state.hero
  run(g, b.beat[0] + b.beat[1] + 2, (t) =>
    dodge && t === b.beat[0] - 4 ? { mx: 0, my: 1, dodge: true } : {},
  )
  return g.state.hero.hp < hp
}

describe('敵の攻撃', () => {
  it.each(kinds)('%sと体が重なっているだけでは傷つかず、掴まれもしない', (kind) => {
    const g = arena({ time: 45 })
    const { hero } = g.state,
      f = put(g, kind, 0.4, 0, { ...hunting(g), cool: resting(kind), form: { lure: 1, deep: 0 } })
    run(g, 45, {}, () => {
      Object.assign(f, { x: hero.x + 0.3, y: hero.y })
      return false
    })
    expect(hero.hp).toBe(100)
    expect(hero.held).toBeUndefined()
    expect(hero.wounds).toEqual([])
  })
  it.each(fighters.filter((k) => blowsOf(k).length))(
    '%sの攻撃は、予備動作の後に一度だけ当たる',
    (kind) => {
      const d = foeOf(kind)
      for (const b of blowsOf(kind)) {
        const g = arena(),
          near = Math.min(b.reach * 0.7 + 0.2, b.from ?? 9),
          f = put(g, kind, Math.max(d.r + 0.2, near), 0, hunting(g))
        const { hits, wind, end } = strike(g, f, b.name)
        if (d.size === 'air') continue
        expect(hits, b.name).toHaveLength(1)
        expect(hits[0], b.name).toBeGreaterThanOrEqual(wind)
        expect(hits[0], b.name).toBeLessThan(end)
      }
    },
  )
  // 鬼火は、音を立てずに立つ者を焼かない。foes-wisp.test.ts で確かめる。
  it.each(fighters.filter((k) => k !== 'wisp'))(
    '立ち尽くしていれば、%sの攻撃はいつか届く',
    (kind) => {
      // 近づき方の違いに合わせて、最初の距離だけを変える。
      const from: Partial<Record<FoeKind, number>> = {
        kelpie: 1.2,
        gargoyle: -2,
        hand: 4,
        leech: 3,
      }
      // 沼の会衆は、水の中でしか立っていられない。
      const g = arena({
          time: 47,
          ...(kind === 'congregation'
            ? {
                water: (x: number) => (x > mid.x + 2 ? 2.6 : undefined),
                height: (x: number) => (x > mid.x + 2 ? -0.6 : 0),
              }
            : {}),
          // 間借り人は、天井のある部屋でしか襲わない。
          ...(kind === 'lodger'
            ? { lay: (s: Site) => void s.house('cityB', '家', mid.x, mid.y, {}) }
            : {}),
        }),
        { hero } = g.state,
        air: Partial<Record<FoeKind, number>> = { harpy: 4, wyvern: 14 }
      if (kind === 'rat') hero.hp = 30
      const { hp } = hero
      const f = put(g, kind, from[kind] ?? 8, 0, {
        ...(from[kind] ? {} : hunting(g)),
        ...(air[kind] ? { aloft: air[kind] } : {}),
        // 点灯夫は、管でつながった灯りから届く所だけを守る。
        ...(kind === 'lamplighter' ? { form: { ax: mid.x + 5, ay: mid.y, az: 2.6 } } : {}),
      })
      if (kind === 'lodger') {
        const { cx: x, cy: y, z } = g.site.houses[0]!.rooms.find((o) => o.name === '下宿人の部屋')!
        Object.assign(hero, { x, y, z })
        Object.assign(f, { x: x - 1.5, y, z, form: { up: 1 } })
        hang(g, f)
      }
      run(g, 2700, {}, () => hero.hp < hp || !!hero.held || hero.stone > 0)
      expect(hero.hp < hp || !!hero.held || hero.stone > 0).toBe(true)
    },
  )
  it('壁と閉じた戸の向こうからは当たらない', () => {
    const lays: NonNullable<Arena['lay']>[] = [
      (s) => s.wall(wall(1, 0, 0.05, 3)),
      (s) => {
        s.door('a', mid.x + 1, mid.y, 0)
      },
    ]
    for (const lay of lays) {
      const g = arena({ lay }),
        f = put(g, 'troll', 2.1, 0, hunting(g))
      expect(strike(g, f, 'sweep').hits).toEqual([])
    }
  })
  it('上の階から振り回しても、下の階の主人公には当たらない', () => {
    const g = arena()
    raise(g, floor(1.4, 0, 3, 1))
    const f = put(g, 'armored', 1.4, 0, { ...hunting(g), z: 3 })
    expect(f.z).toBe(3)
    expect(strike(g, f, foeOf('armored').blows[0]!.name).hits).toEqual([])
  })
  it('猟犬の噛み傷ができた時だけ知らせる。身構えを見て離れるか、盾で受ければ傷は残らない', () => {
    for (const [input, bitten] of [
      [go(Math.PI, { run: true }), false],
      [{ guard: true, aimed: true, aim: 0 }, false],
      [{}, true],
    ] as const) {
      const g = arena(),
        { hero } = g.state,
        f = put(g, 'hound', 0.8, 0, hunting(g)),
        bite = foeOf('hound').blows.find((b) => b.name === 'bite')!
      hero.left = { id: 'shield', n: 1, wear: 1 }
      start(g, f, bite)
      const [wind, active] = bite.beat
      expect(run(g, wind - 1, input).said).not.toContain('噛まれた')
      const log = run(g, active + 1, input)
      expect(hero.wounds.some((w) => w.kind === 'bite')).toBe(bitten)
      expect(log.said.includes('噛まれた')).toBe(bitten)
      if (bitten) {
        run(g, bite.beat[2])
        start(g, f, bite)
        const again = run(g, wind + active)
        expect(f.act?.struck).toContain('hero')
        expect(again.said).not.toContain('噛まれた')
      }
    }
  })
  it('予備動作の終わりに横へ避けると、突きは外れる', () => {
    expect(hit(false)).toBe(true)
    expect(hit(true)).toBe(false)
  })
  it('盾を向けて構えると傷が浅くなり、息と盾が減る。背中からは防げない', () => {
    const open = blow(false),
      shut = blow(true)
    expect(open.harm).toBeGreaterThan(5)
    expect(shut.harm).toBeLessThan(open.harm * 0.3)
    expect(shut.breath).toBeGreaterThan(5)
    expect(shut.wear).toBeGreaterThan(0)
    expect(blow(true, Math.PI).harm).toBeGreaterThan(open.harm * 0.8)
  })
  it('盾を向けていれば掴まれず、死者の方がよろめく', () => {
    const g = arena()
    g.state.hero.left = { id: 'shield', n: 1, wear: 1 }
    const f = put(g, 'walker', 0.8, 0, hunting(g))
    start(g, f, foeOf('walker').blows[0]!)
    run(g, 24, { guard: true, aimed: true, aim: 0 }, () => f.stagger > 0)
    expect(g.state.hero.held).toBeUndefined()
    expect(f.stagger).toBeGreaterThan(0)
  })
  it('掴まれても、押し続ければ死ぬ前に振りほどける', () => {
    for (const cls of ['knight', 'headsman', 'hunter', 'robber'] as const) {
      const g = arena({ cls }),
        { hero } = g.state
      put(g, 'walker', 0.8, 0, hunting(g))
      run(g, 200, {}, () => !!hero.held)
      expect(hero.held, cls).toBeDefined()
      run(
        g,
        150,
        (t) => ({ shove: t % 6 === 0 }),
        () => !hero.held,
      )
      expect(hero.held, cls).toBeUndefined()
      expect(hero.dead, cls).toBeUndefined()
    }
  })
  it('息が尽きていても、もがき続ければ振りほどける', () => {
    const g = arena({ cls: 'hunter' }),
      { hero } = g.state
    put(g, 'walker', 0.8, 0, hunting(g))
    run(g, 200, {}, () => !!hero.held)
    hero.breath = 0
    run(
      g,
      260,
      (t) => {
        hero.hp = 100
        return { shove: t % 6 === 0 }
      },
      () => !hero.held,
    )
    expect(hero.held).toBeUndefined()
  })
  it('4体に囲まれて掴まれても、振りほどいてから5秒は続けて掴まれず、囲みの外へ走り出せる', () => {
    const g = arena(),
      { hero } = g.state
    for (const [x, y] of [
      [0.8, 0],
      [0.9, 1],
      [1, -1],
      [1.9, 0.3],
    ] as const)
      put(g, 'walker', x, y, hunting(g))
    run(g, 200, {}, () => !!hero.held)
    expect(hero.held).toBeDefined()
    run(
      g,
      150,
      (t) => ({ shove: t % 6 === 0 }),
      () => !hero.held,
    )
    const from = hero.x
    let caught = 0
    run(g, 148, { ...go(Math.PI), run: true }, () => {
      if (hero.held) caught++
      return false
    })
    expect(caught).toBe(0)
    expect(from - hero.x).toBeGreaterThan(4)
    expect(hero.dead).toBeUndefined()
  })
  it('掴んだ死者が倒れるかよろめけば、すぐに歩き出せる', () => {
    for (const end of ['倒れる', 'よろめく']) {
      const g = arena(),
        { hero } = g.state
      const f = put(g, 'walker', 0.8, 0, hunting(g))
      run(g, 200, {}, () => !!hero.held)
      run(g, 3)
      expect(hero.act?.name, end).toBe('caught')
      if (end === '倒れる') fell(g, f, 0, 'fire')
      else f.stagger = 60
      const from = hero.x
      run(g, 30, go(Math.PI))
      expect(from - hero.x, end).toBeGreaterThan(0.8)
    }
  })
  it('押し返すと、死者は離れてよろめき、掴みかける動きが止まる', () => {
    const g = arena(),
      f = put(g, 'walker', 0.9, 0, { ...hunting(g), form: { fixed: 1 } })
    f.poise = foeOf('walker').poise * 0.5
    f.act = { name: 'grab', t: 0, beat: [60, 4, 20], struck: [], aim: Math.PI }
    run(g, 12, (t) => ({ shove: t === 0, aimed: true, aim: 0 }))
    expect(f.act).toBeUndefined()
    expect(f.stagger).toBeGreaterThan(0)
    expect(f.x - g.state.hero.x).toBeGreaterThan(1.1)
  })
  it('刃が届く時に敵の攻撃も当たっていれば、倒した敵の攻撃は消えず、相打ちになる', () => {
    const b = foeOf('armored').blows[0]!
    const duel = (hp: number, lead: number) => {
      const g = arena()
      g.state.hero.right = { id: 'sword', n: 1, wear: 1 }
      const f = put(g, 'armored', 1.4, 0, { ...hunting(g), hp })
      start(g, f, b)
      f.act!.t = b.beat[0] - lead
      run(g, lead, (t) => ({ heavy: t === 0, aimed: true, aim: 0 }))
      return { hurt: wounded(g), dead: f.dead === g.tick }
    }
    // 倒れない相手で、刃と敵の攻撃が同じ tick に当たるように合わせておく。
    const lead = [...Array(30).keys()].find((n) => n > 5 && duel(1, n).dead)!
    expect(duel(1e5, lead).hurt).toBe(true)
    expect(duel(1, lead).hurt).toBe(true)
  })
  it.each(['armored', 'ghoul'])(
    '鉤で引き寄せてよろめかせた%sは、予備動作をやり直すまで当ててこない',
    (kind) => {
      const g = arena({ cls: 'robber' }),
        b = foeOf(kind).blows.at(-1)!,
        f = put(g, kind, 2, 0, hunting(g))
      start(g, f, b)
      f.act!.t = b.beat[0] - 13
      run(
        g,
        60,
        (t) => (t ? {} : { commands: [{ do: 'cast' }], aimed: true, aim: 0 }),
        () => f.stagger === 1,
      )
      expect(f.stagger, '鉤でよろめいている').toBe(1)
      const from = g.tick
      run(g, 90, {}, () => wounded(g))
      expect(g.tick - from).toBeGreaterThanOrEqual(8)
    },
  )
  it('3体に囲まれた時、4体目は同時に掴みかからない', () => {
    const g = arena()
    const list = [0, 1, 2, 3, 4, 5].map((i) =>
      put(g, 'armored', 1.5 * Math.cos(i), 1.5 * Math.sin(i), hunting(g)),
    )
    let most = 0
    run(g, 300, {}, () => {
      const n = list.filter((f) => f.act && f.act.t < f.act.beat[0] + f.act.beat[1]).length
      most = Math.max(most, n)
      return false
    })
    expect(most).toBeGreaterThan(0)
    expect(most).toBeLessThanOrEqual(3)
  })
  it('トロールの一撃は、間にいる死者も巻き込む', () => {
    const g = arena(),
      f = put(g, 'troll', 2.4, 0, hunting(g)),
      o = put(g, 'walker', 1, 0.4, dummy())
    strike(g, f, 'sweep')
    expect(o.hp).toBeLessThan(foeOf('walker').hp)
  })
  it('鎧の死者が並んで塞ぐ通路は、歩いて通り抜けられない', () => {
    const g = arena({
      lay: (s) => {
        s.wall(wall(3, 1.1, 3, 0.1))
        s.wall(wall(3, -1.1, 3, 0.1))
      },
    })
    for (const y of [-0.55, 0, 0.55])
      put(g, 'armored', 3, y, { ...dummy(), band: 'line', guard: true, cool: resting('armored') })
    run(g, 120, { mx: 1, my: 0 })
    expect(g.state.hero.x).toBeLessThan(mid.x + 3)
  })
})

// 主人公から見えない後ろに置き、最初の傷より前の音を調べる。
const audible = (g: Game, c: Cue) => {
  const d = Math.hypot(c.x - g.state.hero.x, c.y - g.state.hero.y)
  return d > 0.35 && d < c.loud
}

describe('攻撃の前触れ', () => {
  it.each(fighters)('%sは、後ろから襲う前に、方向の分かる音を出す', (kind) => {
    for (const time of [36, 47]) {
      const g = arena({ time }),
        { hero } = g.state
      if (kind === 'rat') hero.hp = 30
      const { hp } = hero,
        aloft = kind === 'harpy' ? 3 : kind === 'wyvern' ? 12 : undefined
      const f = put(g, kind, -7, 0, {
        ...(kind === 'kelpie' || kind === 'gargoyle' || kind === 'hand' ? {} : hunting(g)),
        ...(aloft ? { aloft } : {}),
      })
      if (kind === 'kelpie' || kind === 'gargoyle') Object.assign(f, { x: hero.x - 1.4 })
      const log = run(g, 1500, {}, () => hero.hp < hp || !!hero.held)
      if (hero.hp === hp && !hero.held) continue
      // 傷ついたその時の音では、避けようがない。6分の1秒より前を数える。
      const warned = log.cues.filter((c) => c.t <= g.tick - 5 && c.t > g.tick - 90 && audible(g, c))
      expect(warned.length, `${time}時`).toBeGreaterThan(0)
    }
  })
  it('首を失った死者が闇雲に振る腕も、振る前に音がする', () => {
    const g = arena(),
      { hero } = g.state,
      f = put(g, 'headless', -0.9, 0, { ...hunting(g), form: { thrown: 1 } })
    const log = run(g, 900, {}, () => hero.hp < 100)
    expect(hero.hp, '腕が当たっている').toBeLessThan(100)
    const own = log.cues.filter((c) => c.who === f.kind && c.t <= g.tick - 5 && c.t > g.tick - 60)
    expect(own.map((c) => c.name)).not.toEqual([])
  })
  it('軒の上の石像鬼が落ちてくる前に、石の割れる音がする', () => {
    const g = arena()
    raise(g, floor(-1.4, 0, 3.4, 0.7))
    put(g, 'gargoyle', -1.4, 0, { z: 3.4, form: { stone: 1 } })
    const log = run(g, 200, {}, () => g.state.hero.hp < 100)
    expect(g.state.hero.hp).toBeLessThan(100)
    expect(log.cues.some((c) => c.name === 'crack' && c.t < g.tick - 8)).toBe(true)
  })
})

const latched = () => {
  const g = arena(),
    f = put(g, 'leech', 1.2, 0, hunting(g))
  run(g, 200, {}, () => !!f.form['held'])
  return { g, f }
}
describe('血吸い虫', () => {
  it('噛むと体に取り付き、歩いてもついて来て血を吸い続ける', () => {
    const { g, f } = latched()
    expect(clinging(g)).toBe(true)
    g.state.hero.hp = 100
    run(g, 150, go(0))
    expect(f.x).toBeCloseTo(g.state.hero.x, 0)
    expect(g.state.hero.hp).toBeLessThan(97)
  })
  it('松明を持つ相手には寄れず、追っている敵にも数えない。松明を捨てると追って噛みつく', () => {
    const g = arena(),
      h = g.state.hero,
      f = put(g, 'leech', 3.4, 0, hunting(g))
    h.left = { id: 'torch', n: 1, loaded: true }
    run(g, 2 * rate)
    for (let i = 0; i < 6 * rate; i++) {
      run(g, 1)
      expect(f.mind).not.toBe('chase')
      expect(f.form['held']).toBeFalsy()
    }
    delete h.left
    run(g, 200, {}, () => !!f.form['held'])
    expect(f.form['held']).toBeTruthy()
  })
  it('取り付いたまま死ぬと、もう数えない', () => {
    const { g, f } = latched()
    expect(clinging(g)).toBe(true)
    fell(g, f, 0, 'fire')
    expect(f.dead).toBeDefined()
    expect(clinging(g)).toBe(false)
  })
  it.each(['shove', 'dodge'])('%s で払い落とせる', (name) => {
    const { g, f } = latched()
    run(g, 6, (t) => ({ [name]: t === 0, mx: name === 'dodge' ? 1 : 0 }))
    expect(f.form['held']).toBe(0)
    g.state.hero.hp = 100
    run(g, 45)
    expect(g.state.hero.hp).toBe(100)
  })
  it.each(['shove', 'dodge'])('%s で二度払えば死に、もう付かない', (name) => {
    const { g, f } = latched()
    const sweep = () => run(g, 6, (t) => ({ [name]: t === 0, mx: name === 'dodge' ? 1 : 0 }))
    sweep()
    expect(f.dead).toBeUndefined()
    run(g, 20 * rate, {}, () => !!f.form['held'])
    run(g, 20)
    sweep()
    expect(f.dead).toBeDefined()
    expect(clinging(g)).toBe(false)
  })
})
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
// 0.4秒の間に、相手の見える向きが半周近く変わった回数。
const passes = (kind: string, seed: number, fight: (t: number, way: number) => Partial<Input>) => {
  const g = arena(),
    h = g.state.hero
  h.x += seed * 0.37
  const f = put(g, kind, 1.6, 0.05 * seed, { ...hunting(g) }),
    seen: number[] = []
  let n = 0
  run(g, 300, (t) => {
    Object.assign(h, { hp: 100, wounds: [], breath: 100 })
    f.hp = 999
    const way = Math.atan2(f.y - h.y, f.x - h.x)
    if (seen.length > 11 && Math.abs(wrap(way - seen.at(-12)!)) > 1.9) {
      n++
      seen.length = 0
    }
    seen.push(way)
    return { aim: way, ...fight(t, way) }
  })
  return n
}
describe('踏み込みと体', () => {
  it.each(['ghoul', 'runner', 'wolf'])('%sは、向き合う主人公をすり抜けて裏へ回らない', (kind) => {
    for (let seed = 0; seed < 4; seed++) {
      expect(passes(kind, seed, () => ({}))).toBe(0)
      expect(passes(kind, seed, (t) => ({ attack: t % 45 === 20, shove: t % 45 === 1 }))).toBe(0)
    }
  })
})

it.each([false, true])(
  'ヴォルフラムは楔を振る音の後で一度だけ当て、最後に地面を打つ（防御 %s）',
  (guard) => {
    const g = arena()
    const f = put(g, 'wolfram', 1.6, 0, hunting(g))
    const b = foeOf(f.kind).blows.find((o) => o.name === 'heavy')!
    const [wind, duration] = b.beat
    g.state.hero.left = { id: 'shield', n: 1, wear: 1 }
    const from = g.tick
    start(g, f, b)
    const { cues } = run(g, wind + duration + 1, { guard, aimed: true, aim: 0 })
    const times = (name: string) => cues.filter((c) => c.name === name).map((c) => c.t - from)
    expect(times('heave')).toEqual([wind - duration])
    expect(times('hurt')).toEqual([wind])
    expect(times('block')).toEqual(guard ? [wind] : [])
    expect(times('crash')).toContain(wind + duration)
  },
)
