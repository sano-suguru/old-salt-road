import type { Land } from '../game/model'
import { InvalidLayout } from './alternative'
import { path } from './approach'
import { at } from './terrain'

// 葦原の西の水門に交代の渡守と曳き舟の小屋。東の修繕小屋と住民の家はそのまま。
export const watchHut = 'F-h3'
export const towShed = 'F-h4'
export const slipway = 'F-h2'

// 土間と堤は歩いて往復する。荷車の轍は街道まで。
export function trails() {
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
