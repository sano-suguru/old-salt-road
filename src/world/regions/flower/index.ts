import type { Region } from '../../region.ts'
import { below, cleft } from './below.ts'
import { hill } from './hill.ts'
import { land } from './land.ts'
import { later } from './later.ts'

export const flower: Region = {
  id: 'flower',
  name: '花の丘',
  look: 'flower',
  reach: 46,
  ground: () => land,
  caves: () => [cleft],
  lay(s) {
    hill(s)
    below(s)
    later(s)
  },
}
