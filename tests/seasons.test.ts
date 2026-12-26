import { describe, expect, it } from 'vitest'
import { check } from '../src/save/check.ts'
import { count } from '../src/sim/bag.ts'
import { spoiled } from '../src/sim/body.ts'
import { itemOf } from '../src/sim/data/items.ts'
import { Game } from '../src/sim/game.ts'
import { harmHero } from '../src/sim/hurt.ts'
import { offers } from '../src/sim/offers.ts'
import { open } from '../src/sim/stores.ts'
import { folkIds } from '../src/sim/state.ts'
import { stock, succeed } from '../src/sim/story.ts'
import { begin } from '../src/sim/step.ts'
import { landing, type Pos } from '../src/world/site.ts'
import { order, run, use, village } from './sim-arena.ts'

// 作中の30日を、井戸と畑と家に残る物だけで暮らす。夜の敵はほかの試験で確かめるので、ここでは出さない。
const day = 24
function near(g: Game, p: Pos, reach = 1.4) {
  const { hero } = g.state
  for (let r = 0.3; r <= reach; r += 0.15)
    for (let k = 0; k < 16; k++) {
      const x = p.x + Math.cos((k * Math.PI) / 8) * r,
        y = p.y + Math.sin((k * Math.PI) / 8) * r,
        z = g.space.stand(p.layer, x, y, p.z + 0.4)
      if (Math.abs(z - p.z) > 1.2 || !g.space.free(p.layer, x, y, z, 0.3)) continue
      if (!g.space.touch({ layer: p.layer, x, y, z }, p)) continue
      Object.assign(hero, { layer: p.layer, x, y, z, facing: Math.atan2(p.y - y, p.x - x) })
      peace(g)
      run(g, 2)
      return true
    }
  return false
}
// 歩く途中の危険は数えない。
function peace(g: Game) {
  g.state.night.waves = []
  g.state.foes = g.state.foes.filter((f) => f.dead !== undefined)
  g.active.length = 0
}
const posts = (g: Game, use_: string) =>
  g.site.posts.filter((p) => p.use === use_ && p.id.includes('/village/') && !p.layer)
const total = (g: Game, id: string) =>
  count(g.state.hero.bag, id) +
  Object.values(g.state.stores).reduce((n, list) => n + count(list, id), 0) +
  g.state.drops.reduce((n, d) => n + count([d.stack], id), 0)

function drink(g: Game) {
  while (g.state.hero.drink < 80 && near(g, posts(g, 'well')[0]!, 2)) {
    const before = g.state.hero.drink
    use(g, 'draw', posts(g, 'well')[0]!.id)
    if (g.state.hero.drink <= before) break
  }
}
function eat(g: Game) {
  const { hero } = g.state
  for (let k = 0; k < 12 && hero.food < 75; k++) {
    const i = hero.bag.findIndex((s) => itemOf(s.id).food && spoiled(g, s) < 1)
    if (i < 0) return
    order(g, { do: 'consume', index: i }, 60)
    run(g, 200, {}, () => !g.state.hero.task)
  }
}
function tend(g: Game) {
  for (const p of posts(g, 'plot')) {
    if (!near(g, p)) continue
    for (const act of ['reap', 'sow', 'water'])
      if (offers(g).some((o) => o.act === act && o.target === p.id && !o.why)) use(g, act, p.id)
  }
}
// 麦を挽いてパンにし、キノコと薬草を摘む。
function cook(g: Game) {
  for (const p of g.site.posts)
    if (p.use === 'gather' && /\/(village|road)\//.test(p.id) && !p.layer)
      if ((g.state.flags[`used/${p.id}`] ?? 0) < g.state.time && near(g, p)) use(g, 'gather', p.id)
  const fire = g.site.posts.find((p) => p.use === 'hearth' && p.id.includes('/village/inn/'))!
  while (count(g.state.hero.bag, 'grain') >= 3 && near(g, fire, 1.6)) {
    const before = count(g.state.hero.bag, 'grain')
    if (!count(g.state.hero.bag, 'waterskin')) {
      const well = posts(g, 'well')[0]!
      near(g, well, 2)
      use(g, 'draw', well.id)
      near(g, fire, 1.6)
    }
    const kindle = offers(g).find((o) => o.act === 'kindle' && o.data === 'fire' && !o.why)
    if (kindle) use(g, 'kindle', kindle.target, 'fire')
    order(g, { do: 'make', recipe: 'bread' })
    run(g, 900, {}, () => !g.state.hero.task)
    if (count(g.state.hero.bag, 'grain') === before) break
  }
}
// 家に残る物から、食べ物と種と道具を取る。
function search(g: Game, want: (id: string) => boolean, most: number) {
  let got = 0
  for (const s of g.site.stores) {
    if (got >= most) return got
    if (!/\/(village|ferry|road)\//.test(s.id) || s.layer || s.lock || !g.site.shown(s)) continue
    if (!near(g, s)) continue
    use(g, 'store', s.id)
    const list = open(g, s.id)
    for (let i = (list?.length ?? 0) - 1; i >= 0; i--)
      if (list && want(list[i]!.id)) {
        const { n } = list[i]!
        order(g, { do: 'take', store: s.id, index: i, n })
        got += n
      }
  }
  return got
}
const isFood = (id: string) => !!itemOf(id).food || id === 'seeds' || id === 'wood'

// 舟を漕いでいる途中でやめて、読み込んだ所から岸へ戻る。
function aboard(g: Game) {
  const boat = g.state.vehicles.find((v) => v.kind === 'boat')!
  Object.assign(g.state.hero, { layer: 0, x: boat.x, y: boat.y, z: boat.z })
  peace(g)
  run(g, 2)
  use(g, 'aboard', boat.id)
  expect(g.state.hero.boat).toBe(boat.id)
  run(g, 60, { mx: 1 }, () => (peace(g), false))
  const next = new Game(check(JSON.parse(JSON.stringify(g.state))), g.site)
  begin(next, false)
  expect(next.state.hero.boat).toBe(boat.id)
  for (let i = 0; i < 40 && next.state.hero.boat; i++) {
    run(next, 20, { mx: -1 }, () => (peace(next), false))
    if (offers(next).some((o) => o.act === 'land' && !o.why)) use(next, 'land', boat.id)
  }
  expect(next.state.hero.boat).toBeUndefined()
  return next
}

describe('長い暮らし', () => {
  it('摘める物は、どの地域でも、摘むと持ち物に入る', () => {
    const g = village()
    for (const p of g.site.posts) {
      if (p.use !== 'gather' || !g.site.shown(p)) continue
      g.state.hero.bag = []
      expect(near(g, p, p.reach ?? 1.4), p.id).toBe(true)
      use(g, 'gather', p.id)
      expect(g.state.hero.bag.length, p.id).toBeGreaterThan(0)
    }
  })
  it('初めから植わっている畝は、触らなくても育つ', () => {
    const g = village(),
      half = Object.values(g.state.plots).filter((v) => v.grown < 1)
    expect(half.length).toBeGreaterThan(0)
    const before = half.map((v) => v.grown)
    run(g, 900)
    expect(half.every((v, i) => v.grown > before[i]!)).toBe(true)
  })
  it('30日のあいだ、井戸と畑と家に残る物で暮らし、途中で替わった主人公も暮らし直せる', () => {
    let g = village()
    const from = g.state.time
    let low = 100
    search(g, isFood, 14)
    for (let d = 0; d < 30; d++) {
      // 10日目からは、誰とも取引できない。
      if (d === 10)
        for (const id of folkIds) {
          const f = g.state.folk[id]
          Object.assign(f, { alive: false, layer: g.state.hero.layer })
          Object.assign(f, { x: g.state.hero.x + 1, y: g.state.hero.y })
          const old = JSON.stringify(g.state.hero.bag)
          for (const v of stock(g, id))
            order(g, { do: 'trade', who: id, give: [[0, 1]], get: [[v.id, 1]] })
          expect(JSON.stringify(g.state.hero.bag), id).toBe(old)
          expect(offers(g).some((o) => o.target === id && !o.why)).toBe(false)
        }
      if (d === 12) g = aboard(g)
      if (d === 20) {
        // 倒れて、何も持たない主人公に替わる。
        const kept = g.state.hero.bag.reduce((n, s) => n + s.n, 0)
        harmHero(g, { harm: 999, how: 'bite', by: 'walker' })
        run(g, 60)
        expect(g.state.hero.dead).toBeDefined()
        const before = total(g, 'seeds')
        succeed(g, 'robber', landing(g.site))
        run(g, 2)
        expect(total(g, 'seeds')).toBeLessThanOrEqual(before)
        expect(kept).toBeGreaterThan(0)
        Object.assign(g.state.hero, { bag: [], right: undefined, left: undefined, back: undefined })
        // 布と武器はその日のうちに、食べ物は畑が育つ二日後までにそろえる。
        search(g, isFood, 8)
        expect(
          search(g, (id) => id === 'cloth' || id === 'bandage', 1),
          '布',
        ).toBeGreaterThan(0)
        expect(
          search(g, (id) => !!itemOf(id).weapon, 1),
          '武器',
        ).toBeGreaterThan(0)
        expect(
          search(g, (id) => ['hammer', 'spade', 'hatchet', 'knife', 'pickaxe'].includes(id), 1),
          '工具',
        ).toBeGreaterThan(0)
        // 横になれる寝床と、閉められる戸のある家。
        const home = g.site.room(posts(g, 'bed')[0]!)!.house
        expect(near(g, posts(g, 'bed')[0]!)).toBe(true)
        expect(home.doors.some((v) => v.kind === 'door')).toBe(true)
      }
      tend(g)
      cook(g)
      drink(g)
      if (g.state.hero.bag.filter((s) => itemOf(s.id).food).length < 2) search(g, isFood, 6)
      eat(g)
      low = Math.min(low, g.state.hero.food, g.state.hero.drink)
      if (d === 22)
        expect(
          g.state.hero.bag.some((v) => itemOf(v.id).food),
          '食べ物',
        ).toBe(true)
      process.stderr.write(
        `D${d} hp${g.state.hero.hp.toFixed(0)} f${g.state.hero.food.toFixed(0)} d${g.state.hero.drink.toFixed(0)} w${g.state.hero.warm.toFixed(0)} t${(g.state.time % 24).toFixed(1)} ${JSON.stringify(g.state.hero.wounds)}\n`,
      )
      expect(g.state.hero.hp, `${d}日目の体力`).toBeGreaterThan(30)
      // 夜は家で眠り、朝まで通す。起きるたびに畑を見て、水を飲み、食べる。
      const until = from + (d + 1) * day
      while (g.state.time < until) {
        near(g, posts(g, 'bed')[0]!)
        g.state.hero.tired = Math.max(g.state.hero.tired, 60)
        order(g, { do: 'sleep', hours: Math.min(7, Math.max(1, until - g.state.time)) })
        run(g, 4000, {}, () => {
          peace(g)
          return g.state.hero.asleep === undefined
        })
        tend(g)
        drink(g)
        eat(g)
      }
      // 一日ごとに、書いて読み戻す。物の数は変わらない。
      const sum = JSON.stringify([g.state.hero.bag, g.state.stores, g.state.drops, g.state.plots])
      const next = new Game(check(JSON.parse(JSON.stringify(g.state))), g.site)
      begin(next, false)
      expect(
        JSON.stringify([
          next.state.hero.bag,
          next.state.stores,
          next.state.drops,
          next.state.plots,
        ]),
      ).toBe(sum)
      g = next
    }
    expect(g.state.hero.dead).toBeUndefined()
    expect(g.state.time - from).toBeGreaterThan(30 * day - 1)
    expect(low, '一番減った時の食べ物と水').toBeGreaterThan(10)
  })
})
