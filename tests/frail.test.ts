import { expect, test } from 'vitest'
import { build } from '../src/world/build.ts'
import { arena, hunting, mid, put, run } from './sim-arena.ts'
import type { Site } from '../src/world/site.ts'

// 2階の床に、傷んだ所が1か所ある家。
const upstairs = (s: Site) => {
  s.house('cityJ', '家', mid.x, mid.y)
}
const span = (s: Site) => s.span('test', mid.x, mid.y, { z: 2 })

test('傷んだ床は、歩くと軋み、ひびが入り、抜けて一度だけ落ちる', () => {
  const g = arena({ lay: upstairs }),
    h = g.state.hero,
    f = g.site.frail[0]!
  expect(g.site.frail).toHaveLength(1)
  Object.assign(h, { x: f.x - 0.4, y: f.y, z: f.z })
  const heard: string[] = [],
    said: string[] = []
  let t = 0
  for (; t < 400 && !g.space.gone.has(f.split!.id); t++) {
    // 床の上を行き来する。
    const log = run(g, 1, { mx: Math.floor(t / 8) % 2 ? -1 : 1 })
    heard.push(...log.cues.map((c) => c.name))
    said.push(...log.said)
  }
  const order = ['creak', 'crack', 'collapse'].map((c) => heard.indexOf(c))
  expect(order[0]).toBeGreaterThanOrEqual(0)
  expect(order[1]).toBeGreaterThan(order[0]!)
  expect(order[2]).toBeGreaterThan(order[1]!)
  expect(said).toEqual(['床板が沈む。重みを掛け続けると抜ける', '床板にひびが走った', '床が抜けた'])
  run(g, 40)
  expect(h.z).toBeLessThan(f.z - 1.5)
  const hp = h.hp
  expect(hp).toBeLessThan(100)
  run(g, 60)
  expect(h.hp).toBeGreaterThanOrEqual(hp)
  expect(g.state.gone).toEqual([f.whole.id, f.split!.id])
})
test('しゃがむか止まっていれば、傷んだ床は持つ', () => {
  const g = arena({ lay: upstairs }),
    h = g.state.hero,
    f = g.site.frail[0]!
  Object.assign(h, { x: f.x - 0.4, y: f.y, z: f.z })
  for (let t = 0; t < 300; t++) run(g, 1, { mx: Math.floor(t / 20) % 2 ? -1 : 1, crouch: true })
  run(g, 60)
  expect(g.state.gone).toEqual([])
})
test('細い橋は人では落ちず、トロールが渡ると落ちる', () => {
  const g = arena({ lay: span }),
    h = g.state.hero,
    f = g.site.frail[0]!
  Object.assign(h, { x: f.x, y: f.y, z: f.z })
  for (let t = 0; t < 300; t++) run(g, 1, { mx: Math.floor(t / 20) % 2 ? -1 : 1, run: true })
  expect(g.flag(f.id)).toBe(0)
  Object.assign(h, { x: f.x + 9, y: f.y, z: 0 })
  const troll = put(g, 'troll', -10, 0, hunting(g))
  troll.z = f.z
  for (let t = 0; t < 400 && !g.flag(f.id); t++) run(g, 1)
  expect(g.flag(f.id)).toBe(1)
  run(g, 30)
  expect(troll.z).toBeLessThan(1)
})
test('世界の傷んだ床と橋は、どちらも足場の上にある', () => {
  const s = build(1)
  expect(s.frail.filter((f) => f.split).length).toBeGreaterThanOrEqual(5)
  expect(s.frail.filter((f) => !f.split)).toHaveLength(3)
})
