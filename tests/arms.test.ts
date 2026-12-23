import { expect, test } from 'vitest'
import design from '../data/design.json' with { type: 'json' }
import { start } from './journey'
import { stack } from '../src/game/catalog'
import { strike, ticks } from '../src/game/strikes'
import { grip, elevate } from '../src/view/arms'
import { arrow, weapon } from '../src/view/arsenal'
import { figure } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { origin, parts } from './parts'

function archer() {
  const spawn = { x: 510, y: 1510, floor: 0 }
  return start({ spawn, houses: [], props: [], actors: [], roads: [] }, 3, '弓兵')
}

test('十六武器の形が異なり、どの構えでも両手が身体から届く範囲にある', () => {
  const p = archer().player
  const shapes = new Set<ReturnType<typeof weapon>>()
  for (const { id, hands } of design.weapons) {
    for (const guard of [true, false]) {
      p.guard = guard
      const pose = grip(p, id)
      expect(!!pose.left).toBe(hands === 2)
      for (const [x, y, z] of [
        [pose.x, pose.y, pose.z] as const,
        ...(pose.left ? [pose.left] : []),
      ])
        expect(Math.hypot(x, y, z - 1.21)).toBeLessThan(0.81)
      shapes.add(weapon(id))
    }
  }
  expect(shapes.size).toBe(16)
  expect(grip(p, 'crudeKnife')).toEqual(grip(p, 'knife'))
  expect(grip(p, 'crudeStaff')).toEqual(grip(p, 'staff'))
})

test('命中tickの刃先が、当たり判定の中間角と指定の間合いまで届く', () => {
  for (const w of design.weapons) {
    if (!w.phasesS) continue
    const g = archer(),
      p = g.player
    p.items = [{ ...stack('fresh', w.id), slot: 'hand' }]
    const input = { aim: { x: p.x + 8, y: p.y, floor: 0 }, guard: false, attack: true, push: false }
    strike(g, input)
    input.attack = false
    expect(p.windup).toBe(ticks(w.phasesS[0]!))
    let active = 0
    while (p.cooldown) {
      const before = p.combat?.swing?.elapsed ?? 0
      strike(g, input)
      const s = p.combat?.swing
      if (!s || s.elapsed === before) continue
      const { x, y, dx, dy } = grip(p, w.id)
      const expected = (((before + 0.5) / s.duration - 0.5) * w.arcDeg * Math.PI) / 180
      expect(Math.atan2(dy, dx)).toBeCloseTo(expected, 6)
      expect(Math.abs(Math.hypot(x + dx, y + dy) - w.rangeM)).toBeLessThan(0.15)
      active++
    }
    expect(active).toBe(ticks(w.phasesS[1]!))
  }
})

test('上を向いた弓は右手を動かさず添え手と矢を同じ角度で持ち上げる', () => {
  const p = archer().player
  p.guard = true
  p.combat = { aim: 17 }
  const pose = grip(p, 'bow')
  const pitch = Math.PI / 4
  const tilt = elevate(pose, pitch)
  expect(tilt.at(pose.x, pose.z)).toEqual([pose.x, pose.z])
  const [x, , z] = pose.left!
  const [gx, gz] = tilt.at(x, z)
  expect(gz - pose.z).toBeCloseTo(gx - pose.x)
  // 描いた矢の軸も、右手と添え手を結ぶ向きにそろう。
  const game = archer()
  const hero = game.player
  Object.assign(hero, { guard: true, combat: { aim: 17 }, angle: 0 })
  const p2 = new Paint()
  const axis = (rise: number) => {
    p2.start({ x: 510, y: 1510, k: 24, angle: 30, alpha: 0, low: false }, 0, game)
    figure(p2, game, hero, false, hero, rise)
    const shaft = parts(p2.volumes).find((part) => part.model === arrow())!
    const a = origin(shaft),
      [px, py, pz] = shaft.model.pivot,
      b = shaft.at(px + 10, py, pz)
    return Math.atan2(b[2] - a[2], Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  expect(Math.abs(axis(0))).toBeLessThan(0.09)
  expect(axis(pitch)).toBeGreaterThan(0.6)
})

test('弓の引きと大槌の振り上げを15コマに揃え、弓の安定時刻は維持', () => {
  const p = archer().player
  p.guard = true
  p.combat = { aim: 0 }
  const draw = (n: number) => {
    p.combat!.aim = n
    return grip(p, 'bow')
  }
  expect(draw(2)).toEqual(draw(3))
  expect(draw(3)).not.toEqual(draw(4))
  expect(draw(17)).toEqual(draw(19))
  expect(draw(16)).not.toEqual(draw(17))
  p.windup = 15
  const up = grip(p, 'sledge')
  p.windup--
  expect(grip(p, 'sledge')).toEqual(up)
  p.windup--
  expect(grip(p, 'sledge')).not.toEqual(up)
})
