import type { Region } from '../../region.ts'
import { bank } from './bank.ts'
import { below, belowLay } from './below.ts'
import { keep } from './keep.ts'
import { land } from './land.ts'
import { hall } from './socket.ts'
import { walls } from './walls.ts'
import { ward } from './ward.ts'
import { later } from './later.ts'

export const fortress: Region = {
  id: 'fortress',
  name: '見張りの城塞',
  look: 'fortress',
  reach: 84,
  ground: () => land,
  caves: () => [below],
  lay(s) {
    const towers = walls(s)
    hall(s)
    keep(s)
    ward(s, towers)
    bank(s)
    belowLay(s)
    later(s)
  },
}
