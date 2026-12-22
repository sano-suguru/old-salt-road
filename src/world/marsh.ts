import type { Land } from '../game/model'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import type { Site } from './corners'
import { worldRoll } from './random'
import { at } from './terrain'
import { marshVersion } from './version'

// 葦原の西の水門に交代の渡守と曳き舟の小屋。東の修繕小屋と住民の家はそのまま。
export const watchHut = 'F-h15'
export const towShed = 'F-h14'
export const slipway = 'F-h2'

export function boatyards(sites: Site[], seed: number) {
  function reserve(i: number, name: string, x: number, y: number) {
    const site = sites[i]!
    if (site[0] !== name) throw new InvalidLayout('葦原の小屋がない')
    const old = sites.find(([, a, b]) => a === x && b === y)
    if (old) {
      old[1] = site[1]
      old[2] = site[2]
    }
    sites[i] = [name, x, y]
  }
  reserve(15, '渡守小屋', -42, 25)
  reserve(14, '舟小屋', -28, 25)
  // 乾かす小屋は水門の西に二軒分、街道沿いに五軒分。適地に当選した棟は残す。
  const open = []
  const settled = new Set<number>()
  for (const x of [-70, -56, -42, -28, -14]) {
    for (const y of x < -42 ? [8, 25] : [8]) {
      const i = sites.findIndex(([, a, b]) => a === x && b === y)
      if (i >= 10 && i <= 13) {
        settled.add(i)
        continue
      }
      const draw = worldRoll(seed, {
        version: marshVersion,
        regionId: 'F',
        placeId: 'yard' + x + '_' + y,
        purpose: 'workshop',
        index: 0,
      })
      // 空き地と堤に近い場所を優先し、漁師宅の当たりをなるべく奪わない。
      const score = -Math.log(1 - draw) * (i === -1 ? 1 : 6) * (y === 8 ? 1.5 : 1)
      open.push({ x, y, score })
    }
  }
  open.sort((a, b) => a.score - b.score)
  for (let i = 10; i <= 13; i++) {
    if (settled.has(i)) continue
    const slot = open.shift()!
    reserve(i, '舟小屋', slot.x, slot.y)
  }
}

// 土間と堤は歩いて往復する。荷車の轍は街道まで。
function trails() {
  return [
    [at(2489, 1570), at(2491, 1576), at(2491, 1594), at(2493, 1602), at(2496, 1607)],
    [at(2498, 1599), at(2498, 1601), at(2504.5, 1607)],
    [at(2512, 1599), at(2512, 1607)],
    [at(2526, 1587), at(2526, 1591)],
    [at(2526, 1589), at(2531.6, 1590), at(2533.9, 1595), at(2533, 1605), at(2533, 1607)],
    [at(2540, 1570), at(2540, 1607)],
    [at(2554, 1599), at(2554, 1601), at(2540, 1601)],
  ]
}

export function landingPaths(g: Land) {
  for (const points of trails()) g.roads.push({ cart: false, points })
}

// 裏木戸を開けずに回り込む道と、戸を通った後の足場を別に検査する。
export function checkLandingPaths(g: Land) {
  for (const route of trails()) path(g, '舟小屋と堤の小路', route)
}
