import { expect, test } from 'vitest'
import { start } from '../src/game/simulation'
import { wound } from '../src/game/strikes'
import { type Actor, type Game } from '../src/game/model'
import { parse } from '../src/save/check'
import { feet, figure } from '../src/view/figures'
import { Paint, tone } from '../src/view/paint'
import { valley518 } from './valleyFixture'

const paint = new Paint()
function picture(g: Game, a: Actor, angle = 30, k = 24, t = 0) {
  paint.start({ x: a.x, y: a.y, angle, k, low: k !== 24, alpha: 0 }, t)
  figure(paint, g, a, true)
  const base = feet(paint, a.x, a.y)
  const cx = Math.cos(a.angle),
    cy = Math.sin(a.angle)
  function tops(color: number) {
    const result = []
    for (let i = 0; i < paint.count * 28; i += 28) {
      if (paint.data[i + 4] !== tone(color, 1.13)) continue
      const x = (paint.data[i]! + paint.data[i + 21]!) / 2 - base.x
      const y = (paint.data[i + 1]! + paint.data[i + 22]!) / 2 - base.y
      result.push({ u: x * cx + y * cy, v: y * cx - x * cy, h: paint.data[i + 2]! })
    }
    return result
  }
  const stitches = tops(0x74422c)
  const hands = tops(0xa29e77)
  const center = stitches[1]
  return {
    hands,
    stitches,
    center,
    gap: center
      ? Math.min(...hands.map((s) => Math.hypot(s.u - center.u, s.v - center.v, s.h - center.h)))
      : Infinity,
  }
}

test('04　納骨堂の四人は歩行、振りかぶり、死後の再訪でも右手首に三本の縫い目を残す', () => {
  const g = start(valley518(), 518, '弓兵')
  const ids = ['D-dead23', 'D-dead24', 'D-dead25', 'D-dead26']
  for (const id of ids) {
    const a = g.actors.find((b) => b.id === id)!
    for (const t of [0, 0.2, 0.6, 1.1]) {
      const pose = picture(g, { ...a, moving: true, windup: t === 0 ? 9 : 0 }, 30, 24, t)
      expect(pose.stitches).toHaveLength(3)
      expect(pose.center!.v).toBeGreaterThan(0.29)
      expect(pose.gap).toBeLessThan(0.24)
    }
    wound(g, a, a.hp)
  }
  const saved = parse(JSON.stringify(g))
  for (const id of ids) {
    const a = saved.actors.find((b) => b.id === id)!
    for (const angle of [30, 120, 210, 300])
      for (const k of [12, 16, 24]) {
        const pose = picture(saved, a, angle, k)
        expect(pose.stitches).toHaveLength(3)
        expect(pose.center!.v).toBeGreaterThan(0.37)
        expect(pose.center!.v).toBeLessThan(0.58)
        expect(pose.gap).toBeLessThan(0.2)
        // 折り返した端は腕に対して斜め。目の細い投影でも三本を見分ける。
        const span = pose.stitches[2]!
        expect(span.u - pose.center!.u).toBeGreaterThan(0.1)
        expect(span.v - pose.center!.v).toBeGreaterThan(0.05)
        expect(pose.hands.some((h) => h.v > 0.37 && h.u < pose.center!.u - 0.26)).toBe(true)
      }
    expect(picture(saved, { ...a, id: 'D-dead27' }).stitches).toHaveLength(0)
  }
  saved.time += 48 * 3600
  expect(
    picture(
      saved,
      saved.actors.find((a) => a.id === ids[0])!,
    ).stitches,
  ).toHaveLength(0)
})
test('04・08A　巨人の籠を背負う間も倒れた後も番号布のそばに手が垂れる', () => {
  const g = start(valley518(), 518, '従士')
  const giant = g.actors.find((a) => a.id === 'm3')!
  for (const dead of [false, true]) {
    if (dead) wound(g, giant, giant.hp)
    const pose = picture(g, giant)
    expect(pose.stitches).toHaveLength(3)
    expect(pose.gap).toBeLessThan(0.3)
    if (dead) {
      expect(pose.center!.v).toBeGreaterThan(1.3)
      expect(pose.hands.some((h) => h.v > 1.6 && h.h < pose.center!.h)).toBe(true)
    }
  }
})
