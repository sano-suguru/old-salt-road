import { describe, expect, it } from 'vitest'
import { spoiled, tillMorning } from '../src/sim/body.ts'
import { itemOf } from '../src/sim/data/items.ts'
import type { Game } from '../src/sim/game.ts'
import { offers, unrest } from '../src/sim/offers.ts'
import { wound } from '../src/sim/hurt.ts'
import { hourOf } from '../src/sim/state.ts'
import { heroSubject } from '../src/view/poses.ts'
import type { Site } from '../src/world/site.ts'
import {
  arena,
  bagAt,
  calm,
  carry,
  hunting,
  mid,
  order,
  put,
  reload,
  run,
  use,
  village,
  type Arena,
} from './sim-arena.ts'

// 眠り、食べ物の傷み、作物。どれも同じ時計で進む。
const asleep = (g: Game) => g.state.hero.asleep !== undefined
const nap = (g: Game, hours: number) => {
  order(g, { do: 'sleep', hours })
  return run(g, 3000, {}, () => !asleep(g))
}

// 同じ時間に、夕方の鼓動が1回だけ鳴る。
const count = (sleep: boolean) => {
  const g = arena({ time: 42.5, sky: true })
  calm(g)
  g.state.hero.tired = 99
  if (sleep) order(g, { do: 'sleep', hours: 2 })
  let n = 0
  while (g.state.time < 44)
    n += run(g, 1).cues.filter((c) => c.name === 'heartbeat' && c.stuff === 'first').length
  return n
}

describe('眠り', () => {
  it('寝床の形をした物は、どこに置いてあっても眠れる', () => {
    const { site } = village(),
      beds = site.posts.filter((p) => p.use === 'bed')
    const idle = site.items.filter(
      (o) =>
        ['bed', 'bedRich', 'cot', 'straw'].includes(o.part) &&
        !beds.some((p) => p.layer === o.layer && Math.hypot(p.x - o.x, p.y - o.y) < 0.1),
    )
    expect(idle.map((o) => `${o.part} ${o.layer} ${o.x} ${o.y}`)).toEqual([])
  })
  it('どの寝床でも、そばで向き合えば、窓や棚より先に「眠る」を選べる', () => {
    const g = village(),
      h = g.state.hero,
      bad: string[] = []
    let tried = 0
    for (const p of g.site.posts.filter((v) => v.use === 'bed' && (!v.when || g.site.on(v.when)))) {
      const z = p.z
      let best = ''
      for (let a = 0; a < 16 && best !== '眠る'; a++) {
        const x = p.x + Math.cos((a * Math.PI) / 8) * 1.2,
          y = p.y + Math.sin((a * Math.PI) / 8) * 1.2
        if (!g.space.free(p.layer, x, y, z, 0.3, 1.7)) continue
        Object.assign(h, { layer: p.layer, x, y, z, vx: 0, vy: 0 })
        h.facing = Math.atan2(p.y - y, p.x - x)
        calm(g)
        h.tired = 80
        g.active = []
        const first = offers(g)[0]
        if (first && first.act !== 'none') best = first.text
      }
      if (!best) continue
      tried++
      if (best !== '眠る') bad.push(`${p.id} ${best}`)
    }
    expect(tried).toBeGreaterThan(40)
    expect(bad).toEqual([])
  })
  it('疲れていなくても横になれ、夜明けまで待てる', () => {
    const g = village(),
      { hero } = g.state
    calm(g)
    Object.assign(hero, { tired: 0, hp: 100 })
    const bed = g.site.posts.find((p) => p.use === 'bed' && !p.when && !p.layer)!
    Object.assign(hero, { layer: bed.layer, x: bed.x, y: bed.y, z: bed.z })
    g.active = []
    const lie = offers(g).find((o) => o.act === 'rest')
    expect(lie).toBeDefined()
    expect(lie!.why).toBeUndefined()
  })
  it('眠ると疲れが取れて、選んだ時間で目が覚める', () => {
    const g = arena({ time: 45 }),
      { hero } = g.state
    calm(g)
    hero.tired = 80
    nap(g, 6)
    expect(g.state.time - 45).toBeGreaterThan(5.9)
    expect(g.state.time - 45).toBeLessThan(6.2)
    expect(hero.tired).toBeLessThan(30)
  })
  it('疲れていない昼でも、選んだ時刻まで横になっていられる', () => {
    const g = arena({ time: 33 })
    calm(g)
    g.state.hero.tired = 0
    nap(g, 5)
    expect(g.state.time - 33).toBeGreaterThan(4.9)
  })
  it('眠っている間も、腹は減り、傷は悪くなり、松明は燃える', () => {
    const g = arena({ time: 36 }),
      { hero } = g.state
    calm(g)
    hero.tired = 99
    hero.left = { id: 'torch', n: 1, wear: 1, loaded: true }
    wound(g, 'bite', 'arm', 0.2)
    const { rot } = hero.wounds[0]!
    nap(g, 4)
    expect(hero.food).toBeLessThan(86)
    expect(hero.drink).toBeLessThan(86)
    expect(hero.wounds[0]!.rot).toBeGreaterThan(rot + 0.1)
    expect(hero.left?.wear ?? 0).toBeLessThan(0.4)
  })
  it('眠って過ごしても、起きて過ごしても、起きる出来事の数は変わらない', () => {
    expect([count(true), count(false)]).toEqual([1, 1])
  })
  it('敵がそばにいる時は眠れず、理由が分かる', () => {
    const g = arena({ time: 45 })
    put(g, 'walker', 5, 0, hunting(g))
    const log = order(g, { do: 'sleep', hours: 5 })
    expect(asleep(g)).toBe(false)
    expect(log.said.length).toBeGreaterThan(0)
  })
  it('眠っている所へ敵が近づくと、傷つけられる前に目が覚める', () => {
    const g = arena({ time: 45 }),
      { hero } = g.state
    calm(g)
    hero.tired = 99
    order(g, { do: 'sleep', hours: 12 })
    const f = put(g, 'walker', 13, 0)
    f.seen = { layer: 0, x: hero.x, y: hero.y, z: 0, t: g.tick }
    f.mind = 'wary'
    run(g, 3000, {}, () => !asleep(g))
    expect(g.state.time).toBeLessThan(45 + 11)
    expect(hero.hp).toBe(100)
  })
  it('物音で起きると、体がその方を向いている', () => {
    const g = arena({ time: 45 }),
      { hero } = g.state
    calm(g)
    Object.assign(hero, { tired: 99, facing: Math.PI })
    order(g, { do: 'sleep', hours: 12 })
    const f = put(g, 'walker', 12, 0)
    f.seen = { layer: 0, x: hero.x, y: hero.y, z: 0, t: g.tick }
    f.mind = 'wary'
    const { said } = run(g, 3000, {}, () => !asleep(g))
    expect(said).toContain('物音で目が覚めた')
    expect(Math.cos(hero.facing)).toBeGreaterThan(0.9)
  })
  it('寝台で眠ると、体が寝台の上に載る', () => {
    const g = village(),
      h = g.state.hero,
      p = g.site.posts.find((v) => v.use === 'bed' && v.name === '寝台')!
    calm(g)
    Object.assign(h, { layer: p.layer, x: p.x + 1.1, y: p.y, z: p.z, tired: 90 })
    order(g, { do: 'sleep', hours: 4, bed: p.id })
    const s = heroSubject(g, { ...h, aloft: 0 }, 1, 0)
    expect(Math.hypot(s.x - p.x, s.y - p.y)).toBeLessThan(0.3)
    expect(s.z).toBeGreaterThan(p.z + 0.4)
    // 起きた時は、寝台の脇に立っている。
    delete h.asleep
    expect(heroSubject(g, { ...h, aloft: 0 }, 1, 0).x).toBeCloseTo(p.x + 1.1)
  })
  it('夕方から夜のいつ横になっても、朝まで一度で眠れる', () => {
    for (let hour = 16; hour < 29.6; hour += 0.2) {
      const g = arena({ time: 24 + hour })
      calm(g)
      nap(g, tillMorning(hour % 24)!)
      expect(hourOf(g.state), `${hour}`).toBeGreaterThanOrEqual(5.6)
      expect(hourOf(g.state), `${hour}`).toBeLessThan(6.7)
    }
    expect(tillMorning(12)).toBeUndefined()
  })
  it('途中で起きる事を選べる', () => {
    const g = arena({ time: 45 })
    calm(g)
    g.state.hero.tired = 99
    order(g, { do: 'sleep', hours: 8 }, 30)
    expect(asleep(g)).toBe(true)
    order(g, { do: 'stop' })
    expect(asleep(g)).toBe(false)
  })
  it('眠っている途中で保存しても、同じ時刻まで眠る', () => {
    const g = arena({ time: 45 })
    calm(g)
    g.state.hero.tired = 99
    order(g, { do: 'sleep', hours: 6 }, 60)
    const next = reload(g)
    expect(asleep(next)).toBe(true)
    run(next, 3000, {}, () => !asleep(next))
    expect(next.state.time).toBeGreaterThan(50.9)
    expect(next.state.time).toBeLessThan(51.2)
  })
})

const keep = (id: string) => itemOf(id).food?.keep ?? Infinity

const sick = (hours: number) => {
  let n = 0
  for (let i = 0; i < 40; i++) {
    const g = arena()
    g.state.seed = i
    calm(g)
    Object.assign(g.state.hero, { food: 40 })
    carry(g, 'bread')
    g.state.time += hours
    order(g, { do: 'consume', index: 0 })
    if (g.state.hero.hp < 95) n++
  }
  return n
}

describe('食べ物の傷み', () => {
  it('傷みやすい物は日がたつと腐り、干した物は長く持つ', () => {
    const g = arena()
    carry(g, 'meatRaw', 'meatDried')
    const [raw, dried] = g.state.hero.bag
    g.state.time += 60
    expect(spoiled(g, raw!)).toBeGreaterThan(1)
    expect(spoiled(g, dried!)).toBeLessThan(1)
  })
  it('腐った物を食べると腹を壊す事があり、新しい物では壊さない', () => {
    expect(sick(0)).toBe(0)
    expect(sick(24 * 20)).toBeGreaterThan(20)
  })
  it('新しい物と古い物を合わせても、古い方の傷みは消えない', () => {
    const g = arena()
    carry(g, 'bread')
    const { made } = g.state.hero.bag[0]!
    g.state.time += 3
    order(g, { do: 'drop', index: 0, n: 1 }, 5)
    carry(g, 'bread')
    use(g, 'pick', String(g.state.drops[0]!.id))
    expect(Math.min(...g.state.hero.bag.map((s) => s.made!))).toBe(made)
    expect(g.state.hero.bag.reduce((n, s) => n + s.n, 0)).toBe(2)
  })
  it('生の肉と魚は、干した肉やパンより早く傷む', () => {
    expect(keep('meatRaw')).toBeLessThan(keep('meatDried'))
    expect(keep('fish')).toBeLessThan(keep('bread'))
  })
})

const bed: Arena = {
  lay: (s: Site) => {
    s.post('p', 'plot', '畑', { layer: 0, x: mid.x + 1, y: mid.y, z: 0 }, {})
  },
}
const bedId = (g: Game) => g.site.posts.find((p) => p.use === 'plot')!.id
const grown = (water: boolean) => {
  const g = arena(bed)
  carry(g, 'seeds')
  use(g, 'sow', bedId(g))
  pass(g, 60, water)
  return plot(g).grown
}

const plot = (g: Game) => Object.values(g.state.plots)[0]!

// 畑だけを見る。時間は眠りと同じ速さで進める。
const pass = (g: Game, hours: number, water: boolean) => {
  const to = g.state.time + hours
  while (g.state.time < to) {
    calm(g)
    if (water) plot(g).water = 1
    // 夜に流れてくる敵は、ここでは調べない。
    g.state.night.waves = []
    g.state.hero.asleep = { until: 1e9 }
    Object.assign(g.state.hero, { hp: 100, tired: 99 })
    run(g, 90)
  }
  delete g.state.hero.asleep
}

describe('畑', () => {
  it('種をまき、水をやり、育った物を収穫すると、食べ物と次の種が手に入る', () => {
    const g = arena(bed)
    carry(g, 'seeds', 'rawWater')
    use(g, 'sow', bedId(g))
    expect(plot(g).crop).not.toBe('')
    expect(bagAt(g, 'seeds')).toBe(-1)
    plot(g).water = 0.2
    use(g, 'water', bedId(g))
    expect(bagAt(g, 'rawWater')).toBe(-1)
    expect(plot(g).water).toBeGreaterThan(0.9)
    pass(g, 70, true)
    use(g, 'reap', bedId(g))
    expect(bagAt(g, 'seeds')).toBeGreaterThanOrEqual(0)
    expect(g.state.hero.bag.length).toBeGreaterThan(1)
    expect(plot(g).crop).toBe('')
  })
  it('水をやらないと畑が乾いて、育つのが止まる', () => {
    expect(grown(true)).toBeGreaterThan(grown(false))
  })
  it('育つ前には収穫できず、二度は収穫できない', () => {
    const g = arena(bed)
    carry(g, 'seeds')
    use(g, 'sow', bedId(g))
    expect(offers(g).some((o) => o.act === 'reap')).toBe(false)
    plot(g).grown = 1
    use(g, 'reap', bedId(g))
    expect(offers(g).some((o) => o.act === 'reap')).toBe(false)
  })
})

const house = () => {
  const g = village(),
    room = g.site.houses.flatMap((h) => h.rooms).find((r) => r.w > 3 && r.d > 3 && r.z > 0)!
  calm(g)
  g.state.foes = []
  Object.assign(g.state.hero, { layer: 0, x: room.cx, y: room.cy, z: room.z, tired: 80 })
  return { g, room }
}
describe('休むのを妨げる者', () => {
  it('壁の外で気づいていない死者は、眠りを妨げない', () => {
    const { g, room } = house()
    const f = put(g, 'walker', 0, 0)
    const out = Math.max(room.house.item.size * 5, 5.5)
    Object.assign(f, { x: room.cx + out, y: room.cy, z: room.z, mind: 'idle', aware: 0 })
    expect(g.site.room({ ...f, z: f.z + 0.2 })?.house).not.toBe(room.house)
    expect(unrest(g)).toBeUndefined()
  })
  it('違う階にいる者は、階も知らせる', () => {
    const { g } = house()
    const { rooms } = g.site.houses.find(
        (h) => h.rooms.some((r) => r.z - h.rooms[0]!.z > 2) && h.rooms[0]!.w > 3,
      )!,
      low = rooms[0]!,
      high = rooms.find((r) => r.z - low.z > 2)!,
      f = put(g, 'walker', 0, 0)
    const place = (o: object, r: typeof low) => Object.assign(o, { x: r.cx, y: r.cy, z: r.z })
    place(g.state.hero, high)
    place(f, low)
    f.mind = 'idle'
    expect(unrest(g)).toMatch(/^下の階の.+側に、何かいる$/)
    place(g.state.hero, low)
    place(f, high)
    expect(unrest(g)).toMatch(/^上の階の.+側に、何かいる$/)
  })
  it('同じ家の中にいる者と、追ってくる者は、方角を添えて知らせる', () => {
    const { g, room } = house()
    const f = put(g, 'walker', 0, 0)
    Object.assign(f, { x: room.cx + 1, y: room.cy, z: room.z, mind: 'idle' })
    expect(unrest(g)).toBe('家の中の東側に、何かいる')
    Object.assign(f, { x: room.cx, y: room.cy - 20, mind: 'chase' })
    expect(unrest(g)).toMatch(/^北で、何かがこちらを探している/)
    order(g, { do: 'sleep', hours: 6 })
    run(g, 1)
    expect(asleep(g)).toBe(false)
  })
})
