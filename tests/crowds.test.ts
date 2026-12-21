import { expect, test } from 'vitest'
import { places } from '../e2e/places'
import { crowd } from '../e2e/crowds'
import { valley518 } from './valleyFixture'
import { start, step } from '../src/game/simulation'
import { blocked, inside } from '../src/world/space'
import { parse } from '../src/save/check'
import { pos } from '../src/game/model'

for (const place of ['village', 'chapel', 'siege', 'woods', 'fort', 'town'] as const) {
  test('負荷配置の事前点検 ' + place, () => {
    const g = start(valley518(), 518, '従士')
    const scene = crowd(g, place)
    expect(scene.visitors.length).toBe(places[place][2])
    expect(blocked(g, g.player)).toBe(false)
    expect(scene.visitors.every((a) => !inside(g, a) && !blocked(g, a))).toBe(true)
    const idle = {
      x: 0,
      y: 0,
      guard: false,
      push: false,
      attack: false,
      run: false,
      aim: pos(g.player),
    }
    for (let i = 0; i < Number(process.env.OSR_FRAMES ?? 2); i++) {
      scene.advance()
      step(g, idle)
      if (g.player.hp > 100) throw Error('回復上限 ' + g.tick)
      if (!g.player.hp) throw Error('死亡 ' + g.tick)
    }
    expect(parse(JSON.stringify(g)).actors.length).toBe(g.actors.length)
  })
}
