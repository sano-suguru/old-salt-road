import { expect, it } from 'vitest'
import { carve } from '../src/view/carver'
import { harvest } from '../src/view/carvings'
import { figure } from '../src/view/figures'
import { Paint } from '../src/view/paint'
import { alone } from '../src/view/workshop'
import { start } from './journey'
import { valley518 } from './sharedValley'

it('先に彫っておけば、誰がどの姿勢で現れても描画中に断面を彫らない', () => {
  const g = start(valley518(), 518, '従士')
  const p = new Paint()
  let carved = 0
  const late = new Set<string>()
  // 同じ名前からは二人ずつ。
  const count = new Map<string, number>()
  for (const a of g.actors) {
    const n = count.get(a.name) ?? 0
    if (n > 1) continue
    count.set(a.name, n + 1)
    carved += carve(structuredClone(alone(g, a))).length
    for (const hour of [13, 23])
      for (const pose of [
        {},
        { windup: 12 },
        { cooldown: 12 },
        { hit: 4, stun: 10 },
        { hp: 0, diedAt: g.time },
      ]) {
        g.time = hour * 3600
        p.start({ x: a.x, y: a.y, k: 32, angle: 30, alpha: 0, low: false }, 0)
        for (const [key] of harvest(() => figure(p, g, { ...a, ...pose }, true)))
          late.add(a.name + ' ' + key)
      }
  }
  expect(carved).toBeGreaterThan(200)
  expect([...late]).toEqual([])
})
