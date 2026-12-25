import type { Region } from '../../region.ts'
import { below, culvert } from './below.ts'
import { foes } from './foes.ts'
import { land } from './land.ts'
import { later } from './later.ts'
import { reeds } from './reeds.ts'
import { shore } from './shore.ts'
import { village } from './village.ts'

export const marsh: Region = {
  id: 'marsh',
  name: '沈み村の沼',
  look: 'marsh',
  reach: 92,
  ground: () => land,
  caves: () => [culvert],
  lay(s) {
    village(s)
    shore(s)
    reeds(s)
    below(s)
    foes(s)
    later(s)
  },
}
