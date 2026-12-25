import { ground } from '../land.ts'
import type { Region } from '../region.ts'

export const village: Region = {
  id: 'village',
  name: '五つ岩の村',
  look: 'village',
  reach: 90,
  ground: () => [ground.level(431, 233, 30, 12, 10), ground.patch(431, 236, 9, 'cobble')],
  lay(s) {
    const h = s.house('physic', '薬屋', 431, 228, { lit: true })
    for (const [room, list] of [
      ['店', ['herbShelf', 'shelf', 'chair']],
      ['台所', ['hearth', 'cupboard', 'barrel']],
      ['寝室', ['bed', 'chest', 'sconce']],
      ['薬の部屋', ['workbench', 'shelfBooks']],
    ] as const)
      for (const name of list) {
        const n = s.nook(h, room)
        if (n) s.put(name, n.x, n.y, { z: n.z, turn: n.turn })
      }
    s.put('cathedral', 446, 226)
    s.put('oak', 422, 233)
    s.put('maple', 440, 238)
    s.put('oakB', 424, 224)
    s.put('birch', 419, 239)
    s.put('pine', 417, 230)
    s.put('willow', 443, 246)
    s.put('lamppost', 436, 232)
    s.put('brazier', 429, 237)
    s.put('barrel', 435, 233)
    s.put('crate', 427, 232.4)
    s.put('cart', 433, 240, { turn: 0.4 })
    s.put('tomb0', 438, 235)
    s.put('wallA', 427, 243)
  },
}
