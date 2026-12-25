import type { Region } from '../../region.ts'
import { belfry, crushed, inner } from './belfry.ts'
import { land } from './ground.ts'
import { halls, towers } from './halls.ts'
import { homes } from './homes.ts'
import { sewer, sewers } from './sewer.ts'
import { square } from './square.ts'
import { walls } from './walls.ts'
import { later } from './later.ts'

// ローデンの都。白い柱の下に、石と木の高い家が重なる。
export const city: Region = {
  id: 'city',
  name: 'ローデンの都',
  reach: 118,
  ground: () => land,
  caves: () => [sewer, inner],
  lay(s) {
    towers(s, walls(s))
    homes(s)
    halls(s)
    square(s)
    sewers(s)
    belfry(s)
    crushed(s)
    later(s)
  },
}
