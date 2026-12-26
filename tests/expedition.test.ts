import { expect, it } from 'vitest'
import { keysOf } from '../src/core/keys.ts'
import { call } from '../src/sim/bosses/knight.ts'
import { foes, type FoeKind } from '../src/sim/data/foes.ts'
import { items, itemOf } from '../src/sim/data/items.ts'
import { batter, doorState, middle } from '../src/sim/doors.ts'
import type { Game } from '../src/sim/game.ts'
import { offers } from '../src/sim/offers.ts'
import { open } from '../src/sim/stores.ts'
import { places, roads } from '../src/world/chart.ts'
import type { Door, Pos } from '../src/world/site.ts'
import { calm, order, reload, run, use, village } from './sim-arena.ts'

// 一つの世界で全地域を巡り、武器を取って持ち、敵に出会い、戸を開けて壊し、地域ごとに保存して読み込む。
// 歩いて行ける事はほかの試験で確かめているので、地域の間は位置を移す。
const regions = [...new Set([...roads.flatMap((r) => [r.from, r.to]), 'road', 'heart'])]
const arms = keysOf(items).filter((id) => itemOf(id).weapon)
const calmAll = (g: Game) => {
  g.state.night.waves = []
  Object.assign(g.state.hero, { hp: 100, wounds: [], breath: 100 })
  delete g.state.hero.held
  calm(g)
}
const near = (g: Game, p: Pos, from = 0.3, to = 1.5) => {
  for (let r = from; r <= to; r += 0.15)
    for (let k = 0; k < 16; k++) {
      const x = p.x + Math.cos((k * Math.PI) / 8) * r,
        y = p.y + Math.sin((k * Math.PI) / 8) * r,
        z = g.space.stand(p.layer, x, y, p.z + 0.4)
      if (Math.abs(z - p.z) > 1.2 || !g.space.free(p.layer, x, y, z, 0.3)) continue
      if (!g.space.touch({ layer: p.layer, x, y, z }, p)) continue
      Object.assign(g.state.hero, { layer: p.layer, x, y, z, vx: 0, vy: 0 })
      g.state.hero.facing = Math.atan2(p.y - y, p.x - x)
      calmAll(g)
      return true
    }
  return false
}
const free = (g: Game, d: Door) => {
  const m = middle(d)
  return g.space.free(d.layer, m.x, m.y, d.z + 0.05, 0.05)
}
// 決まって置いてある武器を、置き場から取って手に持つ。
function arm(g: Game, region: string, held: Set<string>) {
  for (const s of g.site.stores) {
    if (s.id.split('/')[1] !== region || !g.site.shown(s)) continue
    const want = (s.fixed ?? [])
      .map((f) => f.split('*')[0]!)
      .find((id) => arms.some((a) => a === id) && !held.has(id))
    if (!want || !near(g, s, 0.3, s.reach ?? 1.5)) continue
    g.active = []
    run(g, 1)
    const lock = offers(g).find((o) => o.target === s.id && o.act !== 'store' && !o.why)
    if (lock) use(g, lock.act, lock.target, lock.data)
    use(g, 'store', s.id)
    const list = open(g, s.id)!
    order(g, { do: 'take', store: s.id, index: list.findIndex((v) => v.id === want), n: 1 })
    const at = g.state.hero.bag.findIndex((v) => v.id === want)
    if (at < 0) continue
    order(g, { do: 'equip', index: at }, 30)
    if (g.state.hero.right?.id === want) held.add(want)
    // 重さで動けなくならないように、手にした物は置いていく。
    delete g.state.hero.right
    g.state.hero.bag = g.state.hero.bag.filter((v) => !itemOf(v.id).weapon)
  }
}
function meet(g: Game, region: string, met: Set<FoeKind>) {
  for (const s of g.site.seats) {
    const kind = keysOf(foes).find((k) => k === s.kind)!
    if (s.id.split('/')[1] !== region || met.has(kind) || !g.site.shown(s)) continue
    if (!near(g, s, 0.6, 6)) Object.assign(g.state.hero, { layer: s.layer, x: s.x, y: s.y, z: s.z })
    calmAll(g)
    run(g, 40, { crouch: true }, () => g.active.some((f) => f.kind === kind))
    if (g.active.some((f) => f.kind === kind)) met.add(kind)
  }
}
// 地域の戸を一つ開け、一つ壊す。
function force(g: Game, region: string) {
  const c = keysOf(places).find((k) => k === region)
  if (!c) return []
  const doors = g.site.doors.filter(
    (d) =>
      d.kind === 'door' &&
      !d.lock &&
      !d.bar &&
      !d.open &&
      g.site.shown(d) &&
      !d.layer &&
      Math.hypot(d.x - places[c].x, d.y - places[c].y) < 90,
  )
  const used: Door[] = []
  for (const d of doors) {
    if (used.length === 2) break
    if (doorState(g, d).open || !near(g, middle(d), 0.7, 1.4)) continue
    run(g, 1)
    if (used.length) while (!batter(g, d, 60, 'hero')) run(g, 1)
    else {
      const o = offers(g).find((v) => v.target === d.id && v.act === 'door')
      if (!o) continue
      use(g, o.act, o.target)
      run(g, 30)
    }
    used.push(d)
  }
  return used
}
it('一つの世界で全地域を巡り、すべての武器を手に取り、すべての敵に出会い、開けた戸と調べた置き場が残る', () => {
  let g = village()
  const held = new Set<string>(),
    met = new Set<FoeKind>(),
    doors: Door[] = [],
    lasting = ['doors', 'stores', 'built', 'flags', 'spent', 'vehicles', 'drops', 'plots'] as const
  g.state.time = 36
  g.state.night.day = 99
  g.state.weather = { kind: 'clear', until: 1e6, last: 'clear', since: 0, wind: 0.2 }
  g.state.hero.bag = [{ id: 'hatchet', n: 1, wear: 1 }]
  for (const id of regions) {
    arm(g, id, held)
    meet(g, id, met)
    doors.push(...force(g, id))
    const next = reload(g)
    for (const k of lasting) expect(next.state[k], `${id} ${k}`).toEqual(g.state[k])
    for (const d of doors) expect(free(next, d), `${id} ${d.id}`).toBe(free(g, d))
    g = next
  }
  // 楔を1本打つと、黒騎士が歩き始める。
  call(g)
  if (g.state.foes.some((f) => f.kind === 'blackKnight')) met.add('blackKnight')
  expect(doors.length).toBeGreaterThan(10)
  for (const d of doors) expect(free(g, d), d.id).toBe(true)
  expect(arms.filter((id) => !held.has(id))).toEqual([])
  expect(keysOf(foes).filter((k) => !met.has(k))).toEqual([])
}, 180_000)
