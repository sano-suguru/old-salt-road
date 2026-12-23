import { expect, test } from 'vitest'
import type { Actor, Game } from '../src/game/model'
import { start } from '../src/game/simulation'
import { wound } from '../src/game/strikes'
import { parse } from '../src/save/check'
import { limpArm, wristband } from '../src/view/arsenal'
import { figure } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { origin, parts } from './parts'
import { valley518 } from './valleyFixture'

const paint = new Paint()
function picture(g: Game, a: Actor, t = 0) {
  paint.start({ x: a.x, y: a.y, angle: 30, k: 24, low: false, alpha: 0 }, t, g)
  figure(paint, g, a, true)
  const list = parts(paint.volumes)
  const where = (model: ReturnType<typeof wristband>) =>
    list
      .filter((part) => part.model === model)
      .map((part) => {
        const [x, y, z] = origin(part)
        const c = Math.cos(a.angle),
          s = Math.sin(a.angle)
        return { v: (y - a.y) * c - (x - a.x) * s, h: z }
      })
  return { bands: where(wristband()), arms: where(limpArm()) }
}

test('納骨堂の四人は歩行、振りかぶり、死後の再訪でも右手首に番号の布を残す', () => {
  const g = start(valley518(), 518, '弓兵')
  const ids = ['D-dead23', 'D-dead24', 'D-dead25', 'D-dead26']
  for (const id of ids) {
    const a = g.actors.find((b) => b.id === id)!
    for (const t of [0, 0.2, 0.6, 1.1]) {
      const { bands } = picture(g, { ...a, moving: true, windup: t === 0 ? 9 : 0 }, t)
      expect(bands).toHaveLength(1)
      expect(bands[0]!.v).toBeGreaterThan(-0.1)
      expect(bands[0]!.h).toBeGreaterThan(0.4)
    }
    wound(g, a, a.hp)
  }
  const saved = parse(JSON.stringify(g))
  saved.time += 60
  for (const id of ids) {
    const a = saved.actors.find((b) => b.id === id)!
    const { bands } = picture(saved, a)
    expect(bands).toHaveLength(1)
    // 倒れてからは手首も床へ落ちている。
    expect(bands[0]!.h).toBeLessThan(0.5)
    expect(picture(saved, { ...a, id: 'D-dead27' }).bands).toHaveLength(0)
  }
  saved.time += 48 * 3600
  expect(
    picture(
      saved,
      saved.actors.find((a) => a.id === ids[0])!,
    ).bands,
  ).toHaveLength(0)
})
test('巨人が籠を背負う間も倒れた後も、番号布の付いた腕が籠から垂れる', () => {
  const g = start(valley518(), 518, '従士')
  const giant = g.actors.find((a) => a.id === 'm3')!
  const alive = picture(g, giant)
  expect(alive.arms).toHaveLength(3)
  expect(alive.bands).toHaveLength(2)
  expect(Math.min(...alive.arms.map((arm) => arm.h))).toBeGreaterThan(1)
  // 歩かなくても腕は揺れる。
  expect(picture(g, giant, 0.5).bands).not.toEqual(alive.bands)
  wound(g, giant, giant.hp)
  g.time += 60
  const dead = picture(g, giant, 0.5)
  expect(dead.arms).toHaveLength(3)
  expect(dead.bands).toHaveLength(2)
})
