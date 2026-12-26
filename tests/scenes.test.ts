import { describe, expect, it } from 'vitest'
import { scenes, type Scene } from '../src/sim/events.ts'
import type { Game } from '../src/sim/game.ts'
import { calm, reload, run, village } from './sim-arena.ts'

const stand = (g: Game, s: Scene, x: number, y: number) => {
  const z = g.space.stand(s.layer, x, y, g.space.ground(s.layer, x, y) + 1)
  Object.assign(g.state.hero, { layer: s.layer, x, y, z, vx: 0, vy: 0, hp: 100 })
  calm(g)
  g.active = []
}
const all = [...scenes.values()]
describe('一度だけの出来事', () => {
  it('屋内の出来事は、壁の外から近づいても始まらない', () => {
    const g = village(),
      rooms = all.filter((s) => s.indoors)
    expect(rooms.length).toBeGreaterThan(1)
    for (const s of rooms) {
      let tried = 0
      for (let a = 0; a < 48; a++) {
        const x = s.x + Math.cos((a * Math.PI) / 24) * (s.r - 0.1),
          y = s.y + Math.sin((a * Math.PI) / 24) * (s.r - 0.1)
        stand(g, s, x, y)
        const { hero } = g.state
        if (g.site.room(hero) || !g.space.free(0, x, y, hero.z, 0.3, 1.7)) continue
        tried++
        run(g, 1)
        expect(g.state.flags[`scene/${s.id}`], `${s.id} ${x} ${y}`).toBeUndefined()
      }
      expect(tried, s.id).toBeGreaterThan(0)
    }
  })
  it('どの出来事も、終わった後はロードしても同じ場所で繰り返さない', () => {
    expect(all.length).toBeGreaterThan(20)
    const g = village()
    for (const s of all) g.state.flags[`scene/${s.id}`] = -1
    const again = reload(g)
    for (const s of all) {
      stand(again, s, s.x, s.y)
      run(again, 1)
      expect(again.state.flags[`scene/${s.id}`], s.id).toBe(-1)
    }
  })
})
