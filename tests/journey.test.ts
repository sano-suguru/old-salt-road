import { describe, expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { check } from '../src/save/check.ts'
import { count } from '../src/sim/bag.ts'
import { call } from '../src/sim/bosses/knight.ts'
import { foeOf, foes } from '../src/sim/data/foes.ts'
import { items, itemOf } from '../src/sim/data/items.ts'
import { recipes } from '../src/sim/data/recipes.ts'
import { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { apply, begin } from '../src/sim/step.ts'
import { open } from '../src/sim/stores.ts'
import { places, roads } from '../src/world/chart.ts'
import type { Pos } from '../src/world/site.ts'
import { order, run, use, village } from './sim-arena.ts'

// 一つの世界で全地域を巡る。戦いと歩ける事はほかの試験で確かめるので、ここでは入手、積み荷、保存だけを見る。
const arms = keysOf(items).filter((id) => itemOf(id).weapon)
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
describe('全地域への遠征', () => {
  it('一つの世界で、すべての武器を手に入れられ、すべての種類の敵に出会う', () => {
    const g = village(),
      met = new Set<string>(),
      found = new Set<string>()
    for (const s of g.site.stores) for (const v of open(g, s.id) ?? []) found.add(v.id)
    for (const p of g.site.posts)
      for (const v of [p.data?.['gives']].flat())
        if (typeof v === 'string') found.add(v.split('*')[0]!)
    for (const s of g.site.seats) met.add(s.kind)
    // 黒騎士は、楔を1本打つと現れて歩き始める。
    call(g)
    for (const f of g.state.foes) met.add(f.kind)
    for (const kind of met) {
      const { arms: held } = foeOf(kind)
      if (held) found.add(held)
    }
    for (const r of recipes) found.add(r.gives[0])
    expect(arms.filter((id) => !found.has(id))).toEqual([])
    expect(keysOf(foes).filter((k) => !met.has(k))).toEqual([])
  })
  it('荷車の荷を舟へ積み替え、帰って保存し、読み込んでも同じ数だけ残る', () => {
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
  })
  it('全地域を巡って帰った後に読み込んでも、開けた戸、調べた置き場、壊した戸、歩いた印が変わらない', () => {
    const g = village()
    const stops = [...new Set(roads.flatMap((r) => [r.from, r.to]))].map((id) => places[id])
    expect(stops.length).toBeGreaterThan(8)
    for (const p of [...stops, places.village]) {
      stand(g, { layer: 0, x: p.x, y: p.y, z: g.space.ground(0, p.x, p.y) + 0.1 })
      run(g, 45)
      const door = g.site.doors.find(
        (d) => !d.layer && !d.lock && Math.hypot(d.x - p.x, d.y - p.y) < 60,
      )
      const store = g.site.stores.find((s) => !s.layer && Math.hypot(s.x - p.x, s.y - p.y) < 60)
      if (store) open(g, store.id)
      if (door) g.state.doors[door.id] = { open: true, hp: 20, boards: 1 }
    }
    const next = reload(g)
    for (const k of ['doors', 'stores', 'built', 'flags', 'spent', 'vehicles', 'drops'] as const)
      expect(next.state[k], k).toEqual(g.state[k])
  })
})
