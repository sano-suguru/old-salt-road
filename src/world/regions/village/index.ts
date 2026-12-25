import type { Region } from '../../region.ts'
import { below, cellar } from './below.ts'
import { fist } from './fist.ts'
import { homes } from './homes.ts'
import { later } from './later.ts'
import { millworks } from './mill.ts'
import { land, yard } from './yard.ts'

export const village: Region = {
  id: 'village',
  name: '五つ岩の村',
  look: 'village',
  reach: 78,
  ground: () => land,
  caves: () => [cellar],
  lay(s) {
    s.during('!closed', () => {
      homes(s)
      yard(s)
      millworks(s)
      later(s)
    })
    below(s)
    fist(s)
  },
}
