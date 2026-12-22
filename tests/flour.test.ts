import { test, expect } from 'vitest'
import { valley518 } from './valleyFixture'
import { start } from '../src/game/simulation'
import type { Game, Prop } from '../src/game/model'
import { parse } from '../src/save/check'
import { Paint } from '../src/view/paint'
import { machine } from '../src/view/mill'
import { grind } from './flour'

test('01C・03　水車の投入から挽き上がりを見分け、取り出すと袋が消える', () => {
  const g = start(valley518(), 518, '工兵')
  const p = new Paint()
  const pose = (world: Game, wheel: Prop) => {
    p.start({ x: wheel.x, y: wheel.y, angle: 30, k: 24, alpha: 0, low: false }, world.tick / 30)
    machine(p, world, wheel)
    return Buffer.from(p.data.slice(0, p.count * 28).buffer)
  }
  const seen = new Map<string, Buffer>()
  let ready = 0
  grind(g, (label, b) => {
    const data = pose(g, b)
    seen.set(label, data)
    if (label === 'half' || label === 'done') {
      const old = parse(JSON.stringify(g))
      expect(
        pose(
          old,
          old.props.find((o) => o.id === b.id)!,
        ).equals(data),
      ).toBe(true)
      ready = b.ready!
    }
  })
  function same(a: string, b: string) {
    return seen.get(a)!.equals(seen.get(b)!)
  }
  expect(same('idle', 'done')).toBe(false)
  expect(same('idle', 'feed')).toBe(false)
  expect(same('feed', 'half')).toBe(false)
  expect(same('last', 'done')).toBe(false)
  expect(same('idle', 'ground')).toBe(true)
  expect(same('idle', 'taken')).toBe(true)
  expect(g.player.items.find((s) => s.item === 'flour')).toMatchObject({
    count: 2,
    expires: [ready + 72 * 3600, ready + 72 * 3600],
  })
})
