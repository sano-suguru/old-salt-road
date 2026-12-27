import { beforeEach, describe, expect, it } from 'vitest'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { bloodHours } from '../src/sim/scenes/village.ts'
import { recipes } from '../src/sim/data/recipes.ts'
import { objects } from '../src/view/objects.ts'
import type { Thing } from '../src/render/stage.ts'
import { unreached } from './world-walk.ts'
import { build } from '../src/world/build.ts'
import { bagAt, calm, carry, reload, run, use, village } from './sim-arena.ts'

// 水車、昇降機、汲み上げ機を、材料か神の血で動かす。
let g: Game
const stand = (id: string) => {
  const p = g.site.posts.find((o) => o.id === id)!,
    h = g.state.hero
  Object.assign(h, { layer: p.layer, x: p.x, y: p.y, z: p.z })
  delete h.act
  calm(g)
  h.hp = 100
  return p
}
const deed = (id: string) => {
  stand(id)
  use(g, 'deed', id)
}
const verbs = (id: string) => {
  const p = stand(id)
  return offers(g).filter((o) => o.target === p.id)
}
const wheels = () => {
  const out: Thing[] = []
  objects(g, out, () => true, 0)
  return out.filter((t) => t.part === 'millWheel')
}
const per = (id: string) => {
  const v = recipes.find((o) => o.id === id)!
  return v.gives[1] / v.needs[0]![1]
}
beforeEach(() => {
  g = village('knight')
  g.state.time = 10
  g.state.hero.bag = []
}, 60000)
describe('水車', () => {
  it('材料と金槌があれば直せて、回り続ける。直さない間は杵も綱も動かない', () => {
    expect(verbs('act/village/mill/grind')[0]?.why).toMatch(/水車が止まって/)
    expect(verbs('act/village/hoist/far')[0]?.why).toMatch(/水車が止まって/)
    expect(verbs('act/village/mill/fix')[0]?.why).toMatch(/金槌/)
    carry(g, 'hammer', 'plank*3', 'nails*6', 'rope')
    deed('act/village/mill/fix')
    run(g, 60)
    expect(g.flag('millOn')).toBe(1)
    expect(bagAt(g, 'plank')).toBe(-1)
    const a = wheels()[0]!.tilt
    run(g, 30)
    expect(wheels()).toHaveLength(1)
    expect(wheels()[0]!.tilt).not.toBe(a)
    g.state.time += 72
    run(g, 2)
    expect(g.flag('millOn')).toBe(1)
    expect(reload(g).flag('millOn')).toBe(1)
  })
  it('神の血でも回るが、1日で止まり、音が大きく、体の変化が進む', () => {
    carry(g, 'bloodVial')
    const vein = g.state.hero.vein,
      log = () => run(g, 60).cues.filter((c) => c.name === 'wheel')
    deed('act/village/mill/blood')
    expect(g.state.hero.vein).toBeGreaterThan(vein)
    const loud = Math.max(...log().map((c) => c.loud))
    g.state.time += bloodHours + 0.1
    run(g, 2)
    expect(g.flag('millOn')).toBe(0)
    carry(g, 'hammer', 'plank*3', 'nails*6', 'rope')
    deed('act/village/mill/fix')
    expect(loud).toBeGreaterThan(Math.max(...log().map((c) => c.loud)) * 2)
  })
  it('搗いて粉にすると、同じ麦からできるパンが増える', () => {
    expect(per('breadFlour')).toBeGreaterThan(per('bread'))
    g.set('millFixed')
    run(g, 1)
    carry(g, 'grain*3')
    deed('act/village/mill/grind')
    expect(g.state.hero.bag.map((s) => [s.id, s.n])).toEqual([['flour', 3]])
  })
  it('綱に掛けた荷車は、荷を載せたまま門の内と道の先を行き来する', () => {
    g.set('millFixed')
    run(g, 1)
    const far = stand('act/village/hoist/far'),
      near = g.site.posts.find((o) => o.id === 'act/village/hoist/near')!,
      cart = g.state.vehicles.find((v) => v.kind === 'cart')!
    Object.assign(cart, { layer: 0, x: far.x + 1, y: far.y + 1, z: far.z })
    cart.load.push({ id: 'plank', n: 5 })
    deed(far.id)
    run(g, 2)
    expect(Math.hypot(cart.x - near.x, cart.y - near.y)).toBeLessThan(6)
    expect(cart.load).toContainEqual({ id: 'plank', n: 5 })
    expect(Math.hypot(near.x - far.x, near.y - far.y)).toBeGreaterThan(80)
    deed(near.id)
    run(g, 2)
    expect(Math.hypot(cart.x - far.x, cart.y - far.y)).toBeLessThan(6)
  })
})
describe('鉱山の機械', () => {
  it.each([
    ['liftBlood', 'lift', 'mineLift'],
    ['pumpBlood', 'pump', 'minePump'],
  ])('%s は、材料なしで早く動くが、体の変化と大きな音を招く', (blood, plain, flag) => {
    const of = (id: string, k: string) =>
      Number(g.site.posts.find((p) => p.id === `act/mine/${id}`)!.data![k])
    expect(of(blood, 'time')).toBeLessThan(of(plain, 'time') / 2)
    expect(of(blood, 'loud')).toBeGreaterThan(of(plain, 'loud') * 2)
    expect(verbs(`act/mine/${blood}`)[0]?.why).toMatch(/神の血/)
    carry(g, 'bloodVial*2')
    const vein = g.state.hero.vein
    deed(`act/mine/${blood}`)
    expect(g.flag(flag)).toBe(1)
    // 坑道の底の巨人が向かってくる。まだ会っていなければ、下りた時に向かってくる。
    const giant = g.state.foes.find((f) => f.kind === 'blind')
    expect(g.flag('mineRoar') || giant?.mind).toBe(giant ? 'wary' : 1)
    expect(g.state.hero.vein).toBeGreaterThan(vein + 5)
    // 動いた後は、どちらの動かし方も出ない。
    expect([...verbs(`act/mine/${blood}`), ...verbs(`act/mine/${plain}`)]).toEqual([])
  })
})
it('機械をすべて動かした後も、置き場と使う所へ歩いて行ける', () => {
  expect(unreached(build(1), ['millOn', 'millFixed'], 'village')).toEqual([])
})
