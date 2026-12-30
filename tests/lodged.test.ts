import { expect, test } from 'vitest'
import { Game } from '../src/sim/game.ts'
import { slide } from '../src/sim/hero.ts'
import { newState } from '../src/sim/state.ts'
import { begin } from '../src/sim/step.ts'
import { dry } from '../src/world/land.ts'
import { fixedSite } from './world-walk.ts'

const turn = (n: number, of: number) => {
  const a = (n * Math.PI * 2) / of
  return [Math.cos(a), Math.sin(a)] as const
}
// 坂では歩くだけで体の高さが変わり、岩や壁の中へ入ることがある。入っても、歩いて出られる。
test('坂にある岩や壁の脇を歩いても、体がはまって動けなくならない', () => {
  const site = fixedSite(),
    state = newState(1, 'hunter', { layer: 0, x: 1186, y: 127, z: 99, turn: 0 })
  for (const s of site.seats) state.spent[s.id] = 1
  const g = new Game(state, site)
  begin(g, true)
  g.state.foes = []
  g.active = []
  const { space } = g,
    { hero } = g.state,
    ways = Array.from({ length: 8 }, (_, k) => turn(k, 8)),
    seen = new Set<string>(),
    stuck: string[] = []
  let starts = 0
  const walk = (
    at: { layer: number; x: number; y: number; z: number },
    way: readonly [number, number],
    ticks: number,
  ) => {
    Object.assign(hero, at, { vx: 0, vy: 0, vz: 0, running: false, hp: 100, stagger: 0 })
    for (let t = 0; t < ticks; t++) {
      hero.vx = way[0] * 2.6
      hero.vy = way[1] * 2.6
      slide(g, hero)
    }
  }
  const step = 0.7
  for (let layer = 0; layer <= site.survey.caves.length; layer++) {
    const [x0, y0, x1, y1] = layer ? site.cave(layer)!.box : [2, 2, 1500, 1000]
    for (let x = x0; x < x1; x += step)
      for (let y = y0; y < y1; y += step) {
        if (layer && site.cave(layer)!.open(x, y) > -0.5) continue
        const p = { layer, x, y, z: space.ground(layer, x, y) }
        if (!layer && p.z < 0.3) continue
        if (Math.hypot(space.pitch(p, 0), space.pitch(p, Math.PI / 2)) < 0.5) continue
        const open = (dx: number, dy: number) => space.free(layer, x + dx, y + dy, p.z, 0.3)
        if (!open(0, 0) || ways.every(([c, s]) => open(c * 0.8, s * 0.8))) continue
        const water = space.water(layer, x, y)
        if (water !== dry && water - p.z > 0.4) continue
        starts++
        for (const way of ways) {
          walk(p, way, 40)
          if (hero.vz || space.free(layer, hero.x, hero.y, hero.z, 0.3, 1.1)) continue
          const at = { layer, x: hero.x, y: hero.y, z: hero.z },
            key = `${layer}/${at.x.toFixed(1)},${at.y.toFixed(1)}`
          if (seen.has(key)) continue
          seen.add(key)
          let out = 0
          for (let k = 0; k < 16 && out < 3; k++) {
            walk(at, turn(k, 16), 20)
            if (Math.hypot(hero.x - at.x, hero.y - at.y) > 0.3) out++
          }
          if (out < 3) stuck.push(key)
        }
      }
  }
  expect(starts).toBeGreaterThan(3000)
  expect(stuck).toEqual([])
}, 120000)
