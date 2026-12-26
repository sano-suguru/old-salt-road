import { describe, expect, it } from 'vitest'
import { bank } from '../src/world/space.ts'
import { run, village } from './sim-arena.ts'

// 塹壕の北側の壁。y が増える向きへ下りる。
const wall = { x: 528, top: 690.6, floor: 693.6 }
function near(y: number) {
  const g = village(),
    { hero } = g.state
  Object.assign(hero, { layer: 0, x: wall.x, y })
  hero.z = g.space.ground(0, hero.x, hero.y)
  return g
}
describe('急な斜面', () => {
  it('平らな地面では、傾きがほとんどない', () => {
    const g = near(wall.top)
    expect(Math.abs(g.space.pitch(g.state.hero, 0))).toBeLessThan(0.3)
  })
  it.each([
    ['下りる', wall.top, 1],
    ['登る', wall.floor, -1],
  ])('塹壕の壁を%s間は遅くなり、登り切れる', (_, y, way) => {
    const g = near(y),
      { hero } = g.state
    let flat = 0,
      steep = 9
    run(g, 130, () => {
      const pitch = Math.abs(g.space.pitch(hero, Math.PI / 2)),
        speed = hero.vy * way
      if (pitch < 0.2) flat = Math.max(flat, speed)
      if (pitch > bank + 0.4) steep = Math.min(steep, speed)
      return { my: hero.y * way < (way > 0 ? wall.floor : -wall.top) ? way : 0 }
    })
    expect(steep).toBeLessThan(flat * 0.9)
    expect(Math.abs(hero.y - (way > 0 ? wall.floor : wall.top))).toBeLessThan(0.6)
  })
  it('登る間は走れない', () => {
    const g = near(wall.floor),
      { hero } = g.state,
      ran: number[] = []
    run(g, 90, () => {
      if (hero.running) ran.push(g.space.pitch(hero, -Math.PI / 2))
      return { my: -1, run: true }
    })
    expect(hero.y).toBeLessThan(wall.top)
    expect(Math.max(...ran)).toBeLessThan(bank + 0.2)
  })
})
