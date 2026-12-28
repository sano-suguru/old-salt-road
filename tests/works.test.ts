import { describe, expect, it } from 'vitest'
import { places } from '../src/world/chart.ts'
import { stalk } from '../src/sim/bosses/wolfram.ts'
import { spawn } from '../src/sim/foes/spawn.ts'
import { offers } from '../src/sim/offers.ts'
import { harmBuilt, plans } from '../src/sim/works.ts'
import { arena, bagAt, carry, go, mid, order, run, village } from './sim-arena.ts'

describe('建築', () => {
  const site = { do: 'build', kind: 'post', x: mid.x + 1.4, y: mid.y, turn: 0 } as const
  it('組み終わるまで建たず、途中でやめれば材料は減らない', () => {
    const g = arena()
    carry(g, 'wood*4')
    order(g, site, plans.post.time - 10)
    expect(g.state.built).toEqual([])
    order(g, { do: 'stop' }, 60)
    expect(g.state.built).toEqual([])
    expect(g.state.hero.bag[bagAt(g, 'wood')]!.n).toBe(4)
    order(g, site, plans.post.time + 5)
    expect(g.state.built.map((b) => b.kind)).toEqual(['post'])
    expect(g.state.hero.bag[bagAt(g, 'wood')]!.n).toBe(2)
  })
  it.each(['roof', 'floor'] as const)(
    '%sは支えがなければ建たず、柱を失うと、きしんでから落ちて下の者を傷つける',
    (kind) => {
      const g = arena()
      carry(g, 'wood*9', 'plank*9', 'nails*20', 'hammer')
      const above = { do: 'build', kind, x: mid.x + 1.4, y: mid.y, turn: 0 } as const
      order(g, above, plans[kind].time + 5)
      expect(g.state.built).toEqual([])
      order(g, site, plans.post.time + 5)
      order(g, above, plans[kind].time + 5)
      expect(g.state.built.map((b) => b.kind)).toEqual(['post', kind])
      Object.assign(g.state.hero, { x: mid.x + 1, y: mid.y + 0.4 })
      run(g, 200)
      expect(g.state.built).toHaveLength(2)
      expect(g.state.hero.hp).toBe(100)
      harmBuilt(g, g.state.built[0]!, 999)
      const log = run(g, 90)
      expect(log.cues.some((c) => c.name === 'creak')).toBe(true)
      expect(g.state.built).toEqual([])
      expect(g.state.hero.hp).toBeLessThan(90)
    },
  )
})

describe('騎士団長ヴォルフラム', () => {
  it('遠くにいる間も、主人公のいる地域へ向かって道を進む', () => {
    const g = arena(),
      { hero } = g.state
    Object.assign(hero, { x: places.village.x, y: places.village.y })
    const f = spawn(g, 'wolfram', { layer: 0, ...places.forest, z: 0 }, { form: { phase: 1 } }),
      far = () => Math.hypot(f.x - hero.x, f.y - hero.y),
      from = far()
    // 遊んでいる時の1 tick と同じ細かさで進める。
    for (let i = 0; i < 2400; i++) stalk(g, 1 / 2400)
    expect(from - far()).toBeGreaterThan(200)
    for (let i = 0; i < 24000; i++) stalk(g, 1 / 2400)
    expect(far()).toBeLessThan(65)
    expect(far()).toBeGreaterThan(45)
  })
})
describe('舟', () => {
  it('板や岸に斜めに当たっても、縁に沿って進む', () => {
    for (const turn of [-Math.PI / 6, (7 * Math.PI) / 6]) {
      const g = village()
      for (const s of g.site.seats) g.state.spent[s.id] = 1
      run(g, 2)
      const boat = g.state.vehicles.find((v) => v.kind === 'boat')!,
        { x, y } = boat
      g.state.hero.boat = boat.id
      run(g, 240, go(turn))
      expect(Math.hypot(boat.x - x, boat.y - y), `${turn}`).toBeGreaterThan(2.5)
    }
  })
  it('どちらへ漕いでも、桟橋の板の下へ入らない', () => {
    for (let k = 0; k < 12; k++) {
      const g = village(),
        h = g.state.hero
      for (const s of g.site.seats) g.state.spent[s.id] = 1
      run(g, 2)
      const boat = g.state.vehicles.find((v) => v.kind === 'boat')!
      h.boat = boat.id
      let under = 0
      run(g, 300, () => {
        if (g.space.stand(0, boat.x, boat.y, boat.z + 1.5) > boat.z + 0.1) under++
        return go((k * Math.PI) / 6)
      })
      expect(under, `${k}`).toBe(0)
      // 板に寄せて止まった後も、離れられる。
      const { x, y } = boat
      run(g, 300, go(Math.PI))
      if (k === 0) expect(Math.hypot(boat.x - x, boat.y - y)).toBeGreaterThan(3)
    }
  })
})
it('屋外の井戸と湧き水は、どの側に立っても使える', () => {
  const g = village(),
    { hero } = g.state
  for (const p of g.site.posts.filter((v) => v.layer === 0 && /井戸|湧き水/.test(v.name))) {
    let sides = 0,
      reached = 0
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8
      // 外から近づき、初めて体がつかえる手前に立つ。
      for (let r = 3.4; r > 0.6; r -= 0.1) {
        const x = p.x + Math.cos(a) * r,
          y = p.y + Math.sin(a) * r,
          z = g.space.stand(0, x, y, p.z + 0.6)
        if (g.space.free(0, x, y, z, 0.3, 1.6) && Math.abs(z - p.z) < 0.9) {
          Object.assign(hero, { layer: 0, x, y, z })
          continue
        }
        // 泉の縁ではなく、離れた柵や木に当たった側は数えない。
        if (r > 2.3) break
        sides++
        if (offers(g).some((o) => o.target === p.id)) reached++
        break
      }
    }
    expect(sides, p.name).toBeGreaterThan(5)
    expect(reached, p.name).toBe(sides)
  }
})
