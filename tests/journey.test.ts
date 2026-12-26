import { describe, expect, it } from 'vitest'
import { check } from '../src/save/check.ts'
import { count } from '../src/sim/bag.ts'
import { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { apply, begin } from '../src/sim/step.ts'
import type { Pos } from '../src/world/site.ts'
import { order, run, use, village } from './sim-arena.ts'

// 積み荷の移し替えと保存。歩ける事はほかの試験で確かめる。
const reload = (g: Game) => {
  const next = new Game(check(JSON.parse(JSON.stringify(g.state))), g.site)
  begin(next, false)
  return next
}
const stand = (g: Game, p: Pos) => {
  Object.assign(g.state.hero, { layer: p.layer, x: p.x, y: p.y, z: p.z, hp: 100, wounds: [] })
  delete g.state.hero.held
  g.state.foes = g.state.foes.filter((f) => f.seat)
  g.state.night.waves = []
}
describe('荷車と舟', () => {
  it('荷車の荷を舟へ、舟から荷車へ積み替えて村へ帰り、保存して読み込んでも同じ数だけ残る', () => {
    let g = village()
    const cart = g.state.vehicles.find((v) => v.kind === 'cart' && v.id.includes('marsh'))!,
      boat = g.state.vehicles.find((v) => v.kind === 'boat')!
    g.state.hero.bag = [
      { id: 'wood', n: 6 },
      { id: 'nails', n: 9 },
    ]
    stand(g, { ...cart, x: cart.x + 1.3, z: g.space.stand(0, cart.x + 1.3, cart.y, cart.z + 1) })
    apply(g, { do: 'use', act: 'cargo', target: cart.id })
    apply(g, { do: 'put', store: `v/${cart.id}`, index: 0, n: 6 })
    // 荷車を引いて岸の道を進み、舟のそばで降ろす。
    use(g, 'pull', cart.id)
    expect(g.state.hero.cart).toBe(cart.id)
    const from = { x: cart.x, y: cart.y }
    run(g, 60, { mx: 1, my: 0.3 })
    expect(Math.hypot(cart.x - from.x, cart.y - from.y)).toBeGreaterThan(1)
    if (g.state.hero.cart) use(g, 'leave', cart.id)
    apply(g, { do: 'use', act: 'cargo', target: cart.id })
    apply(g, { do: 'take', store: `v/${cart.id}`, index: 0, n: 6 })
    stand(g, boat)
    apply(g, { do: 'use', act: 'aboard', target: boat.id })
    expect(g.state.hero.boat).toBe(boat.id)
    apply(g, { do: 'use', act: 'cargo', target: boat.id })
    const at = g.state.hero.bag.findIndex((s) => s.id === 'wood')
    apply(g, { do: 'put', store: `v/${boat.id}`, index: at, n: 4 })
    run(g, 90, { mx: 1, my: 0 })
    // 乗っている途中で保存しても、舟の上から続けられる。
    g = reload(g)
    expect(g.state.hero.boat).toBe(boat.id)
    const kept = g.state.vehicles.find((v) => v.id === boat.id)!
    expect(count(kept.load, 'wood')).toBe(4)
    expect(count(g.state.hero.bag, 'wood')).toBe(2)
    expect(count(g.state.hero.bag, 'nails')).toBe(9)
    for (let i = 0; i < 40 && g.state.hero.boat; i++) {
      run(g, 20, { mx: -1, my: 0 })
      if (offers(g).some((o) => o.act === 'land' && !o.why))
        order(g, { do: 'use', act: 'land', target: boat.id }, 5)
    }
    expect(g.state.hero.boat).toBeUndefined()
    // 舟の荷を荷車へ戻し、引いて村へ帰る。
    const ashore = g.state.vehicles.find((v) => v.id === boat.id)!,
      back = g.state.vehicles.find((v) => v.id === cart.id)!
    apply(g, { do: 'use', act: 'cargo', target: ashore.id })
    apply(g, { do: 'take', store: `v/${ashore.id}`, index: 0, n: 4 })
    expect(count(g.state.hero.bag, 'wood')).toBe(6)
    const yard = g.state.vehicles.find((v) => v.kind === 'cart' && v.id.includes('village'))!
    Object.assign(back, { x: yard.x + 3, y: yard.y + 2, z: yard.z })
    stand(g, { ...back, x: back.x + 1.3 })
    apply(g, { do: 'use', act: 'cargo', target: back.id })
    const mine = g.state.hero.bag.findIndex((s) => s.id === 'wood')
    apply(g, { do: 'put', store: `v/${back.id}`, index: mine, n: 6 })
    use(g, 'pull', back.id)
    run(g, 60, { mx: -1 })
    g = reload(g)
    const home = g.state.vehicles.find((v) => v.id === cart.id)!
    expect(g.state.hero.cart).toBe(home.id)
    expect(count(home.load, 'wood')).toBe(6)
    expect(count(g.state.vehicles.find((v) => v.id === boat.id)!.load, 'wood')).toBe(0)
    expect(count(g.state.hero.bag, 'wood')).toBe(0)
    expect(count(g.state.hero.bag, 'nails')).toBe(9)
  })
})
