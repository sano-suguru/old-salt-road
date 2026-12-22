import { test, expect } from 'vitest'
import { start, step } from '../src/game/simulation'
import { pos } from '../src/game/model'
import { drive, transport } from '../src/game/transport'
import { checkRoadside } from '../src/world/itinerary'
import { at } from '../src/world/terrain'
import { blocked, nearby, relocate } from '../src/world/space'
import { valley518 } from './valleyFixture'

for (const id of ['AB', 'BC']) {
  const key = 'road-' + id + '-4-'
  // 実際に生成した切通しと道標。検査中の個体と荷車だけを移す。
  function pass() {
    const g = start(valley518(), 518, '従士')
    const trace = g.props.find((b) => b.id === key + 'trace')!
    const x = trace.x + 8,
      y = trace.y
    const cart = g.props.find((b) => b.kind === 'cart')!
    g.props = [...nearby(g, at(x, y), 18), cart]
    const walker = g.actors.find((a) => a.name === '歩く死者' && !a.combat?.prone)!
    g.actors = [walker]
    return { g, x, y, cart, walker }
  }

  test('01B ' + id + 'の両側から歩いて越え、追う死者も狭路を通れる', () => {
    for (const dir of [-1, 1]) {
      const { g, x, y, walker } = pass()
      Object.assign(g.player, at(x - 2 * dir, y))
      Object.assign(walker, at(x - 4 * dir, y), { angle: dir === 1 ? 0 : Math.PI })
      walker.home = pos(walker)
      for (let i = 0; i < 260; i++)
        step(g, {
          aim: walker,
          x: i < 90 ? dir : 0,
          y: 0,
          run: false,
          attack: false,
          push: false,
          guard: false,
        })
      expect((g.player.x - x) * dir).toBeGreaterThan(4)
      expect((walker.x - x) * dir).toBeGreaterThan(1)
    }
  })
  test('10B ' + id + 'の中央と両脇で荷車を止め、後ろへ引ける', () => {
    const { g, x, y, cart } = pass()
    g.player.items = []
    cart.hp = 60
    cart.stage = 1
    for (const dir of [-1, 1])
      for (const side of [0, -3, 3]) {
        const origin = at(x - 3.25 * dir, y + side)
        relocate(g, cart, origin)
        Object.assign(g.player, at(x - 4.5 * dir, y + side))
        expect(blocked(g, origin, 0.9)).toBe(false)
        expect(blocked(g, g.player)).toBe(false)
        transport(g, cart)[0]!.start()
        expect(g.player.ride).toBe(cart.id)
        for (let i = 0; i < 120; i++) drive(g, dir, 0, false)
        expect(g.notice).toContain('幅が足りない')
        expect((cart.x - origin.x) * dir).toBeGreaterThan(1)
        expect((cart.x - x) * dir).toBeLessThan(0)
        const stop = cart.x
        for (let i = 0; i < 20; i++) drive(g, -dir, 0, false)
        expect((stop - cart.x) * dir).toBeCloseTo(1.1)
        drive(g, 0, 0, true)
        expect(g.player.ride).toBeUndefined()
      }
  })
  test('16A ' + id + 'の道標で積荷の迂回先を示し、岩が抜け落ちたら生成を止める', () => {
    const g = valley518()
    expect(g.props.find((b) => b.id === key + 'sign')!.name).toContain(
      id === 'AB' ? '荷車は町へ' : '荷車は葦原へ',
    )
    const rock = g.props.find((b) => b.id === key + 'ridge1-0')!
    rock.hp = 0
    expect(() => checkRoadside(g)).toThrow('岩稜')
  })
}
