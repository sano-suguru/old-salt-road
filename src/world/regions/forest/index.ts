import type { Region } from '../../region.ts'
import { below, roots } from './below.ts'
import { land } from './land.ts'
import { web } from './web.ts'
import { woods } from './woods.ts'
import { grounds } from './yard.ts'
import { later } from './later.ts'

export const forest: Region = {
  id: 'forest',
  name: '呼び声の森',
  look: 'forest',
  reach: 105,
  ground: () => land,
  caves: () => [roots],
  lay(s) {
    web(s)
    grounds(s)
    below(s)
    woods(s)
    later(s)
  },
}
