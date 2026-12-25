import { expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'

// 標準の歩く速さは秒速 2.35 m。30秒で歩ける距離の内に、読む物、拾う物、出会う者のどれかがある。
it.each([1, 7])('種 %i で、どの道も30秒歩くうちに何かがある', (seed) => {
  const s = build(seed),
    dull: string[] = []
  s.on = (w) => w.startsWith('!')
  const finds = [
    ...s.stores,
    ...s.posts.filter((p) => ['sign', 'note', 'view', 'gather', 'well'].includes(p.use)),
    ...s.seats,
  ].filter((p) => !p.layer && s.shown(p))
  for (const road of roads) {
    let gap = 0,
      last = road.path[0]!
    for (const p of curved(road.path, 2)) {
      if (finds.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 13)) gap = 0
      else gap += Math.hypot(p.x - last.x, p.y - last.y)
      last = p
      if (gap > 2.35 * 30) {
        dull.push(`${road.id} (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`)
        gap = 0
      }
    }
  }
  expect(dull).toEqual([])
})
