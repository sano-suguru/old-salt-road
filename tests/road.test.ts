import { expect, it } from 'vitest'
import { dist, type Spot } from '../src/core/math.ts'
import { build } from '../src/world/build.ts'
import { roads } from '../src/world/chart.ts'
import { curved } from '../src/world/land.ts'
import { partOf } from '../src/world/site.ts'

// 種ごとに一度だけ配置し、二つの検査には座標だけを残す。
const bySeed = new Map<number, { finds: readonly Spot[]; things: readonly Spot[] }>()
const point = ({ x, y }: Spot) => ({ x, y })
function positions(seed: number) {
  const saved = bySeed.get(seed)
  if (saved) return saved
  const s = build(seed)
  s.on = (w) => w.startsWith('!')
  const finds = [
    ...s.stores,
    ...s.posts.filter((p) => ['sign', 'note', 'view', 'gather', 'well'].includes(p.use)),
    ...s.seats,
  ]
    .filter((p) => !p.layer && s.shown(p))
    .map(point)
  const things = s.items
    .filter((v) => !v.layer && s.shown(v) && partOf(v.part).hi[2] > 0.4)
    .map(point)
  bySeed.set(seed, { finds, things })
  return { finds, things }
}
const nearby = (points: readonly Spot[], p: Spot, r: number) =>
  points.some((v) => Math.abs(v.x - p.x) < r && Math.abs(v.y - p.y) < r && dist(v, p) < r)

// 標準の歩く速さは秒速 2.35 m。30秒で歩ける距離の内に、読む物、拾う物、出会う者のどれかがある。
it.each([1, 7])('種 %i で、どの道も30秒歩くうちに何かがある', (seed) => {
  const { finds } = positions(seed),
    dull: string[] = []
  for (const road of roads) {
    let gap = 0,
      last = road.path[0]!
    for (const p of curved(road.path, 2)) {
      if (nearby(finds, p, 13)) gap = 0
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
  const { things } = positions(seed),
    bare: string[] = []
  for (const road of roads)
    for (const p of curved(road.path, 5))
      if (!nearby(things, p, 11)) bare.push(`${road.id} (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`)
  expect(bare).toEqual([])
})
