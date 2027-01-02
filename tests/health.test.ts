import { describe, expect, it } from 'vitest'
import { load } from '../src/sim/bag.ts'
import { most, tend } from '../src/sim/body.ts'
import { bleeding, wound } from '../src/sim/hurt.ts'
import type { Game } from '../src/sim/game.ts'
import type { Hero, Wound } from '../src/sim/state.ts'
import { arena, bagAt, calm, carry, go, mid, order, run, type Arena } from './sim-arena.ts'

// 体の具合。悪くなること、動きに出ること、治せることを組で確かめる。
const later = (g: Game, hours: number) => {
  // 他の具合を良いまま保ち、調べる物だけを進める。
  const { hero } = g.state
  for (let t = 0; t < hours * 100; t++) {
    const kept = { wet: hero.wet }
    calm(g)
    Object.assign(hero, kept)
    tend(g, 0.01)
    g.state.time += 0.01
  }
}
const hurt = (kind: Wound['kind'], part: Wound['part'], grade = 0.8) => {
  const g = arena()
  calm(g)
  wound(g, kind, part, grade)
  return { g, hero: g.state.hero }
}
// 薬を1つ使い、終わるまで待つ。
const cure = (g: Game, id: string) => {
  carry(g, id)
  order(g, { do: 'consume', index: 0 })
  run(g, 400, {}, () => !g.state.hero.task && !g.state.hero.act)
  expect(bagAt(g, id), `${id}を使った`).toBe(-1)
}
// 底が坂の水の中を、1.5秒泳いで進む距離。
const swum = (slope: number) => {
  const g = arena({ height: (x) => -4 + (x - mid.x) * slope, water: () => 0 }),
    { hero } = g.state
  hero.z = -1.3
  run(g, 45, go(0))
  return hero.x - mid.x
}
const pace = (set: (h: Hero) => void, o: Arena = {}) => {
  const g = arena(o),
    { hero } = g.state
  calm(g)
  set(hero)
  run(g, 60, go(0, { run: true }))
  return hero.x - mid.x
}

// 折れていなければ走れる、いちばん重い荷を持つ。
const heavy = (h: Hero) => {
  h.bag = [{ id: 'stone', n: 0 }]
  while (load(h) < 0.95) h.bag[0]!.n++
}

const rotOf = (kind: 'bite' | 'cut', dressed: boolean) => {
  const { g, hero } = hurt(kind, 'leg', 0.3)
  if (dressed) cure(g, 'bandage')
  later(g, 10)
  return Math.max(0, ...hero.wounds.map((w) => w.rot))
}

describe('傷と手当て', () => {
  it('切り傷を放っておくと血が流れて弱り、包帯で止まって、また回復する', () => {
    const { g, hero } = hurt('cut', 'arm')
    later(g, 0.3)
    expect(hero.hp).toBeLessThan(97)
    cure(g, 'bandage')
    expect(bleeding(hero)).toBe(0)
    const { hp } = hero
    later(g, 1)
    expect(hero.hp).toBeGreaterThan(hp)
    later(g, 40)
    expect(hero.wounds).toEqual([])
  })
  it('噛み傷を放っておくと膿んで弱り、軟膏で引く', () => {
    const { g, hero } = hurt('bite', 'leg', 0.3)
    later(g, 16)
    const { rot } = hero.wounds[0]!
    expect(rot).toBeGreaterThan(0.5)
    hero.hp = 100
    later(g, 2)
    expect(hero.hp).toBeLessThan(100)
    expect(most(hero)).toBeLessThan(80)
    cure(g, 'salve')
    expect(hero.wounds[0]!.rot).toBeLessThan(0.45)
    cure(g, 'salve')
    cure(g, 'bandage')
    later(g, 40)
    expect(hero.wounds).toEqual([])
    expect(most(hero)).toBe(100)
  })
  it('噛み傷は切り傷より早く膿み、早めに包帯を巻けば膿まない', () => {
    expect(rotOf('bite', false)).toBeGreaterThan(rotOf('cut', false))
    expect(rotOf('bite', true)).toBeLessThan(0.15)
  })
  it('足の骨折で歩みが遅くなり、添え木で楽になって、日がたてば治る', () => {
    const legs = (dressed: boolean) =>
      pace((h) =>
        h.wounds.push({
          kind: 'break',
          part: 'leg',
          grade: 1,
          since: 0,
          rot: 0,
          ...(dressed ? { dressed } : {}),
        }),
      )
    const fine = pace(() => {})
    expect(legs(false)).toBeLessThan(legs(true) - 0.3)
    expect(legs(true)).toBeLessThan(fine - 0.3)
    const { g, hero } = hurt('break', 'leg', 1)
    later(g, 48)
    expect(hero.wounds, '添え木がないと治らない').toHaveLength(1)
    cure(g, 'splint')
    later(g, 60)
    expect(hero.wounds).toEqual([])
  })
  it('腕を折ると、それまで走れた荷でも走れなくなる', () => {
    const fine = pace(heavy),
      arm = pace((h) => {
        heavy(h)
        h.wounds.push({ kind: 'break', part: 'arm', grade: 1, since: 0, rot: 0 })
      })
    expect(arm).toBeLessThan(fine * 0.85)
  })
  it('合わない薬は使えず、減らない', () => {
    const { g } = hurt('cut', 'arm')
    carry(g, 'splint')
    const log = order(g, { do: 'consume', index: 0 }, 200)
    expect(log.said.length).toBeGreaterThan(0)
    expect(bagAt(g, 'splint')).toBe(0)
    g.state.hero.wounds = []
    carry(g, 'bandage')
    order(g, { do: 'consume', index: 0 }, 200)
    expect(bagAt(g, 'bandage')).toBe(0)
  })
  it('手当ての途中で大きな傷を受けると手当ては中断し、包帯は減らない', () => {
    const { g } = hurt('cut', 'arm')
    carry(g, 'bandage')
    order(g, { do: 'consume', index: 0 }, 20)
    g.state.hero.stagger = 10
    run(g, 200)
    expect(bagAt(g, 'bandage')).toBe(0)
    expect(bleeding(g.state.hero)).toBeGreaterThan(0)
  })
  it('傷を選んで、軽い傷から先に手当てすることもできる', () => {
    const { g, hero } = hurt('cut', 'arm', 0.9)
    wound(g, 'cut', 'leg', 0.2)
    carry(g, 'bandage')
    order(g, { do: 'treat', index: 0, wound: 1 }, 100)
    expect(hero.wounds.map((w) => !!w.dressed)).toEqual([false, true])
  })
})

const burdened = (n: number) =>
  pace((h) => {
    h.bag = Array.from({ length: n }, () => ({ id: 'stone', n: 9 }))
  })

const wet = (on: boolean) => {
  const g = arena(),
    { hero } = g.state
  Object.assign(hero, { wet: 0, wear: on ? { cloak: { id: 'cloak', n: 1, wear: 1 } } : {} })
  g.state.weather.kind = 'rain'
  for (let i = 0; i < 50; i++) tend(g, 0.01)
  return hero.wet
}

const left = (i: ReturnType<typeof go>) => {
  const g = arena()
  run(g, 1200, i)
  return g.state.hero
}

const need = (set: Partial<Hero>, hours = 3) => {
  const g = arena(),
    { hero } = g.state
  for (let t = 0; t < hours * 100; t++) {
    calm(g)
    Object.assign(hero, set)
    tend(g, 0.01)
  }
  return hero.hp
}

describe('暮らしの具合', () => {
  it.each([
    ['飢え', { food: 0 }],
    ['渇き', { drink: 0 }],
    ['冷え', { warm: 0 }],
  ] as const)('%sが続くと体が弱り、満たされていれば弱らない', (_, set) => {
    expect(need(set)).toBeLessThan(97)
    expect(need({})).toBe(100)
  })
  it('食べ物と水は時間とともに減り、食べて飲めば戻る', () => {
    const g = arena(),
      { hero } = g.state
    calm(g)
    for (let i = 0; i < 1000; i++) tend(g, 0.01)
    expect(hero.food).toBeLessThan(80)
    expect(hero.drink).toBeLessThan(80)
    const old = { ...hero }
    cure(g, 'stew')
    cure(g, 'waterskin')
    expect(hero.food).toBeGreaterThan(old.food + 5)
    expect(hero.drink).toBeGreaterThan(old.drink + 5)
  })
  it('走り続けると、立っているより早く腹が減り、喉が渇く', () => {
    const still = left(go(0, { mx: 0 })),
      far = left(go(0, { run: true }))
    expect(far.food).toBeLessThan(still.food)
    expect(far.drink).toBeLessThan(still.drink)
  })
  it('雨の中では濡れて冷え、火のそばで乾いて温まる', () => {
    const g = arena({ time: 47 }),
      { hero } = g.state
    calm(g)
    delete hero.wear.cloak
    g.state.weather.kind = 'rain'
    for (let i = 0; i < 300; i++) tend(g, 0.01)
    expect(hero.wet).toBeGreaterThan(0.5)
    expect(hero.warm).toBeLessThan(60)
    const cold = { ...hero }
    g.state.weather.kind = 'clear'
    g.lamps = [
      { layer: 0, x: hero.x + 1, y: hero.y, z: 0.5, power: 1.6, reach: 9, kind: 'fire', flame: 1 },
    ]
    for (let i = 0; i < 100; i++) tend(g, 0.01)
    expect(hero.wet).toBeLessThan(0.1)
    expect(hero.warm).toBeGreaterThan(cold.warm + 15)
  })
  it('外套を着ていると、雨に濡れにくい', () => {
    expect(wet(true)).toBeLessThan(wet(false) * 0.8)
  })
  it('水に入ると服が濡れる', () => {
    const g = arena({ height: (x) => (x > mid.x + 2 ? -1 : 0), water: () => -0.2 })
    g.state.hero.wet = 0
    run(g, 90, go(0))
    expect(g.state.hero.wet).toBeGreaterThan(0.2)
  })
  it('泳いで息が減ると先に知らせ、尽きてから傷つく', () => {
    const g = arena({ height: () => -3, water: () => 0 }),
      { hero } = g.state
    hero.z = -1.3
    const { news } = run(g, 900, go(0), () => hero.hp < 100)
    expect(news.some((n) => n.kind === 'hint' && n.id === 'breath')).toBe(true)
    expect(hero.hp).toBeLessThan(100)
    expect(hero.breath).toBe(0)
  })
  it('水底の坂が急でも、泳ぐ速さは変わらない', () => {
    expect(swum(1.2)).toBeCloseTo(swum(0), 1)
  })
  it('荷が重いと遅くなり、減らせば元の速さで走れる', () => {
    expect(burdened(6)).toBeLessThan(burdened(0) * 0.8)
    const g = arena(),
      { hero } = g.state
    calm(g)
    hero.bag = [{ id: 'stone', n: 60 }]
    order(g, { do: 'drop', index: 0, n: 60 })
    run(g, 59, go(0, { run: true }))
    expect(hero.x - mid.x).toBeGreaterThan(burdened(0) * 0.9)
  })
  it.each([
    ['疲れ切る', { tired: 95 }],
    ['凍える', { warm: 10 }],
    ['深手を負う', { hp: 15 }],
  ] as const)('%sと、走る距離が短くなる', (_, set) => {
    expect(pace((h) => Object.assign(h, set))).toBeLessThan(pace(() => {}) - 0.1)
  })
  it('空腹、渇き、冷え、疲れが進むと、言葉で知らせる', () => {
    const g = arena(),
      { hero } = g.state
    calm(g)
    run(g, 1)
    for (const set of [{ food: 5 }, { drink: 5 }, { warm: 5 }, { tired: 99 }]) {
      calm(g)
      run(g, 1)
      Object.assign(hero, set)
      expect(run(g, 1).said.length, Object.keys(set)[0]).toBeGreaterThan(0)
      Object.assign(hero, set)
      expect(run(g, 1).said, '同じ事を繰り返さない').toEqual([])
    }
  })
  it('何もしなければ、1日で飢えや渇きの危険が来るが、すぐには死なない', () => {
    const g = arena()
    let hours = 0
    while (g.state.hero.dead === undefined && hours < 400) {
      g.state.hero.warm = 90
      tend(g, 1 / 8)
      hours += 1 / 8
    }
    expect(hours).toBeGreaterThan(24)
    expect(hours).toBeLessThan(400)
  })
})
describe('死んだ体', () => {
  it('突き飛ばされても、倒れた所のそばで止まる', () => {
    const g = arena(),
      { hero } = g.state
    Object.assign(hero, { hp: 0, dead: g.tick, vx: 6, vy: 0 })
    run(g, 90)
    expect(hero.x - mid.x).toBeLessThan(1.5)
    expect(Math.abs(hero.vx)).toBeLessThan(0.01)
  })
})

describe('包帯がない時', () => {
  it('包帯のショートカットで傷を押さえ、流れる血を減らせる。膿むのは止まらない', () => {
    const { g, hero } = hurt('cut', 'arm', 1)
    hero.bag = []
    hero.quick = ['bandage', null, null, null]
    order(g, { do: 'quick', slot: 0 })
    expect(hero.task?.act).toBe('press')
    run(g, 200, {}, () => !hero.task)
    expect(bleeding(hero)).toBeLessThan(0.4)
    expect(bleeding(hero)).toBeGreaterThan(0)
    expect(hero.wounds[0]!.dressed).toBeFalsy()
  })
  it('押さえても、血は包帯なしでは止まり切らない', () => {
    const { g, hero } = hurt('cut', 'arm', 1)
    for (let n = 0; n < 5; n++) {
      order(g, { do: 'press' })
      run(g, 200, {}, () => !hero.task)
    }
    expect(bleeding(hero)).toBeGreaterThan(0.05)
  })
})
describe('立て直す', () => {
  it('歩いて止血を中断した時だけ、まだ血が出ていることを知らせる', () => {
    const { g, hero } = hurt('cut', 'body', 0.6)
    const lost = '手が離れた。まだ血が出ている'
    order(g, { do: 'press' })
    expect(hero.task?.name).toBe('傷を押さえている')
    expect(run(g, 4, go(0)).said).toEqual([lost])
    expect(hero.task).toBeUndefined()
    carry(g, 'bandage')
    order(g, { do: 'consume', index: 0 })
    expect(hero.task?.name).toBe('包帯を巻いている')
    expect(run(g, 4, go(0)).said).toEqual([lost])
    expect(bagAt(g, 'bandage')).toBe(0)
    expect(bleeding(hero)).toBeGreaterThan(0)
    expect(order(g, { do: 'consume', index: 0 }, 90).said).toEqual(['血が止まった'])
    expect(run(g, 4, go(0)).said).not.toContain(lost)
    expect(bagAt(g, 'bandage')).toBe(-1)
  })
  it('出血中でも、軟膏を塗るのをやめた時には止血の案内を出さない', () => {
    const { g, hero } = hurt('cut', 'arm')
    hero.wounds[0]!.rot = 0.3
    carry(g, 'salve')
    order(g, { do: 'consume', index: 0 })
    expect(hero.task?.name).toBe('軟膏を塗っている')
    expect(run(g, 1, go(0)).said).toEqual([])
  })
  it('包帯を巻くと血が止まり、体力も少し戻る', () => {
    const { g, hero } = hurt('cut', 'body', 0.4)
    hero.hp = 40
    cure(g, 'bandage')
    expect(bleeding(hero)).toBe(0)
    expect(hero.hp).toBeGreaterThan(43)
    expect(hero.hp).toBeLessThan(48)
  })
})
