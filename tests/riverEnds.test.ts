import { test, expect } from 'vitest'
import { valley518 } from './valleyFixture'
import { start } from '../src/game/simulation'
import { use } from '../src/game/items'
import { waterOption } from '../src/ui/interact'
import { blocked, move } from '../src/world/space'
import { at, water } from '../src/world/terrain'
import { generatorVersion } from '../src/world/version'
import { Paint } from '../src/view/paint'
import { mat } from '../src/view/palette'
import { riverEnds } from '../src/view/riverEnds'

const mouths = [
  [561, 1280, 1],
  [561, 1792, -1],
  [439, 385, 1],
  [439, 552, -1],
] as const
test('村と林の川の端は草地を歩いて回り込める。岸の中央で汚水を汲める', () => {
  const g = start(valley518(), 518, '従士')
  for (const [x, y, d] of mouths) {
    const a = at(x - 8, y - d * 0.5)
    move(g, a, 16, 0)
    expect(a.x).toBeCloseTo(x + 8)
    Object.assign(g.player, at(x, y + d * 0.5))
    expect(blocked(g, g.player)).toBe(true)
    Object.assign(g.player, at(x, y - d * 0.5))
    expect(waterOption(g)?.name).toBe('川の水をくむ')
    Object.assign(g.player, at(x, y - d * 1.5))
    expect(waterOption(g)).toBeNull()
  }
  const flask = g.player.items.find((s) => s.item === 'flask')!
  use(g, flask.id)
  move(g, g.player, 0, -1)
  waterOption(g)?.start()
  expect(flask).toMatchObject({ water: 2, dirty: true })
})

test('三案の湧き口と伏流の背の高い岩は通行不可の水面からはみ出さない', () => {
  const p = new Paint()
  for (const [x, y] of mouths)
    for (const template of [0, 1, 2])
      for (const low of [false, true]) {
        const c = { x, y, k: 24, low, alpha: 0, angle: 30 }
        p.start(c, 0)
        riverEnds(p, { template, generatorVersion: 2 }, x, y, 39, low)
        const old = p.data.slice(0, p.count * 28)
        p.start(c, 0)
        riverEnds(p, { template, generatorVersion }, x, y, 39, low)
        expect(old.length).toBe(p.count * 28)
        expect(old.every((v, i) => p.data[i] === v)).toBe(true)
        let tall = 0
        const leaks = []
        for (let i = 0; i < p.count * 28; i += 7) {
          if (p.data[i + 3] !== mat.outcrop || p.data[i + 2]! <= 0.12) continue
          tall++
          const u = p.data[i]!,
            v = p.data[i + 1]!
          if (water(u, v, template, generatorVersion) !== 'river') leaks.push([u, v])
        }
        expect(tall).toBeGreaterThan(0)
        expect(leaks).toEqual([])
      }
})
