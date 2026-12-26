import { expect, it } from 'vitest'
import { build } from '../src/world/build.ts'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { partOf } from '../src/world/site.ts'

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
it.each([1, 7])('種 %i で、道のどこに立っても、木か岩か人の跡が見える', (seed) => {
  const s = build(seed),
    bare: string[] = []
  s.on = (w) => w.startsWith('!')
  const things = s.items.filter((v) => !v.layer && s.shown(v) && partOf(v.part).hi[2] > 0.4)
  for (const road of roads)
    for (const p of curved(road.path, 5))
      if (!things.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < 11))
        bare.push(`${road.id} (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`)
  expect(bare).toEqual([])
})
