import { expect, test, vi } from 'vitest'
import { generate } from '../src/world/land'
import * as interiors from '../src/world/interiors'
import { start } from '../src/game/simulation'
import { land } from '../src/view/ground'
import { Paint } from '../src/view/paint'
import * as woodland from '../src/view/woodland'
import { valley518 } from './valleyFixture'

test('G01　全地域の収納候補を逆転し草を減らしても家、鍵、個体、物資のIDと位置が同じ', () => {
  const furnish = interiors.furnish
  const reversed = vi.spyOn(interiors, 'furnish').mockImplementation((...args) => {
    const room = furnish(...args)
    room.containers.reverse()
    return room
  })
  const tufts = vi.spyOn(woodland, 'undergrowth')
  try {
    const first = start(valley518(), 518, '従士')
    const second = start(generate(518), 518, '従士')
    expect(reversed.mock.calls.length).toBeGreaterThanOrEqual(144)
    function draw(g: typeof first, low: boolean) {
      const c = { x: g.player.x, y: g.player.y, k: 16, angle: 30, alpha: 0, low }
      const ground = new Paint(),
        waves = new Paint()
      ground.start(c, 0)
      waves.start(c, 0)
      tufts.mockClear()
      land(ground, g, c, g.houses, waves)
      return tufts.mock.calls.length
    }
    const regular = draw(first, false),
      light = draw(second, true)
    expect(light).toBeGreaterThan(0)
    expect(light).toBeLessThan(regular)
    expect(second).toEqual(first)
  } finally {
    tufts.mockRestore()
    reversed.mockRestore()
  }
})
