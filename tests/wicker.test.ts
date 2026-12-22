import { expect, test } from 'vitest'
import { stack } from '../src/game/catalog'
import { actions } from '../src/game/life'
import type { Game, Prop } from '../src/game/model'
import { start } from '../src/game/simulation'
import { drive, transport } from '../src/game/transport'
import { reach } from '../src/ui/interact'
import { Paint } from '../src/view/paint'
import { prop } from '../src/view/props'
import { water } from '../src/world/terrain'
import { valley518 } from './valleyFixture'

// 目は一尾に一枚、朱は浮きの天面に一枚。水面下や岸の面は数えない。
function catchAt(p: Paint, g: Game, b: Prop, k = 16, angle = 30) {
  p.start({ ...b, angle, k, low: true, alpha: 0 }, g.tick / 30)
  prop(p, g, b, undefined, false)
  let eyes = 0,
    red = 0
  for (let j = 0; j < p.count * 28; j += 28) {
    const c = p.data[j + 4]!
    if (c !== 0x141e28 && c !== 0xff4a1e) continue
    for (let i = j; i < j + 28; i += 7) {
      if (
        p.data[i + 2]! <= 0 ||
        water(p.data[i]!, p.data[i + 1]!, g.template, g.generatorVersion) !== 'canal'
      )
        throw Error('岸か水面下に出た ' + b.id)
    }
    if (c === 0x141e28) eyes++
    else red++
  }
  return [eyes, red]
}

test('09A　町と葦原の杭から仕掛け、4時間の境で朱の浮きが小魚二尾に替わる', () => {
  const g = start(valley518(), 518, '工兵')
  const p = new Paint()
  const traps = g.props.filter((b) => b.kind === 'fish')
  expect(traps).toHaveLength(6)
  const bag = g.player.items.find((i) => i.slot === 'bag')!
  for (const b of traps) {
    g.player.items = [bag, stack('bait', 'grain', 1, g.time)]
    Object.assign(g.player, { x: b.x, y: b.y - 1.29 })
    expect(reach(g)).toContain(b)
    expect(catchAt(p, g, b)).toEqual([0, 0])
    actions(g, b)[0]!.start()
    expect(b.ready).toBe(g.time + 14400)
    g.time = b.ready! - 0.8
    for (const angle of [30, 120, 210, 300])
      for (const k of [12, 16, 24]) {
        expect(catchAt(p, g, b, k, angle)).toEqual([0, 1])
        g.time = b.ready!
        expect(catchAt(p, g, b, k, angle)).toEqual([2, 0])
        g.time -= 0.8
      }
    g.time = b.ready!
    // 袋を置いたままでは受け取れず、次の調査まで魚も残る。
    g.player.items = []
    actions(g, b)[0]!.start()
    expect(catchAt(p, g, b)).toEqual([2, 0])
    g.player.items = [bag]
    actions(g, b)[0]!.start()
    expect(g.player.items.find((s) => s.item === 'fish')?.count, g.notice).toBe(2)
    expect(catchAt(p, g, b)).toEqual([0, 0])
    expect(b.ready).toBeUndefined()
  }
})

test.each([false, true])('09A　舟が通り過ぎると再び二尾見える（杭の前で沖へ転舵 %s）', (turn) => {
  const g = start(valley518(), 518, '工兵')
  const p = new Paint()
  const b = g.props.find((t) => t.kind === 'fish' && t.x === 1559)!
  const boat = g.props.find((t) => t.kind === 'boat' && t.x === 1554)!
  b.ready = g.time
  Object.assign(boat, { hp: 60, stage: 1 })
  Object.assign(g.player, { x: boat.x, y: boat.y - 1 })
  transport(g, boat)
    .find((a) => a.name === '舟に乗る')!
    .start()
  for (let t = 0; t <= 100; t++) {
    if (t === 0 || t === 100) expect(catchAt(p, g, b)).toEqual([2, 0])
    // 南へ向けた船尾は杭から4.5 m離れても、まだ籠のすぐ上にある。
    if (t === 50 || (turn && (t === 79 || t === 80))) expect(catchAt(p, g, b)).toEqual([0, 0])
    g.tick++
    if (turn && t >= 50) drive(g, 0, 1, false)
    else drive(g, 1, 0, false)
  }
  expect(boat.hp).toBe(60)
  expect(b.ready).toBe(g.time)
})
