import type { Region } from '../../region.ts'
import { deep, deepLay } from './deep.ts'
import { homes } from './homes.ts'
import { later } from './later.ts'
import { upper, upperLay } from './upper.ts'
import { ways } from './ways.ts'
import { land, yard } from './yard.ts'

export const mine: Region = {
  id: 'mine',
  name: '血の鉱山',
  look: 'mine',
  reach: 78,
  ground: () => land,
  caves: () => [upper, deep],
  lay(s) {
    homes(s)
    yard(s)
    upperLay(s)
    deepLay(s)
    ways(s)
    later(s)
  },
}
