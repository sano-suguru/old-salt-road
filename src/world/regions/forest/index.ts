import type { Region } from '../../region.ts'

export const forest: Region = {
  id: 'forest',
  name: '呼び声の森',
  look: 'forest',
  reach: 105,
  ground: () => [],
  lay: () => {},
}
