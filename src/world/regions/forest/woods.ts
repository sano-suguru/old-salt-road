import { rng } from '../../../core/rng.ts'
import { TAU } from '../../../core/math.ts'
import { grove, vacant } from '../../lay/outside.ts'
import type { Item, Site } from '../../site.ts'
import { den, hollow, perches } from './land.ts'

// 森の木。中心へ近いほど、木に見える髪の幹が増え、外側では普通の針葉樹に混じる。
const trunks = ['hairTrunk', 'hairTrunkB', 'hairTrunkC', 'hairTrunkB'] as const
const deep = ['crownA', 'crownB', 'crownA', 'crownB', 'crownRed'] as const
export function woods(s: Site) {
  const r = rng(s.seed, 'forest/crown')
  const cap = (list: readonly Item[], kinds: readonly string[] = deep) => {
    for (const it of list)
      s.put(r.pick(kinds), it.x, it.y, {
        up: 11.2 * it.size,
        turn: r() * TAU,
        size: 0.95 + 0.25 * r(),
      })
  }
  // 窪地の、紛れるための幹。ここには紅葉を混ぜない。
  cap(
    perches.map((q, i) =>
      s.put(trunks[i % 3]!, q.x, q.y, { turn: i * 1.7, size: 0.95 + 0.04 * i, look: 'forest' }),
    ),
    ['crownA', 'crownB'],
  )
  // 名の付いた場所の周りへ、間隔を変えて立てる。
  const stand = (
    id: string,
    x: number,
    y: number,
    radius: number,
    n: number,
    o: { gap?: number; inner?: number; clump?: number } = {},
  ) =>
    cap(
      grove(s, id, x, y, radius, trunks, {
        n,
        gap: 3.4,
        road: 2,
        clump: 0.3,
        size: [0.86, 1.16],
        ...o,
      }),
    )
  stand('centre', 1306, 370, 40, 26, { gap: 4 })
  stand('mouth', 1284, 474, 22, 12)
  stand('south', 1318, 424, 26, 13)
  stand('lodge', 1256, 442, 20, 11)
  stand('hollow', hollow.x, hollow.y, 36, 22, { inner: 18 })
  stand('den', den.x - 4, den.y, 32, 16, { inner: 13 })
  stand('north', 1290, 312, 28, 16)
  stand('east', 1352, 330, 20, 9)
  // 外側の林。
  const outer = ['pine', 'pineB', 'pine', 'pineDead', 'oakB'] as const
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU + 0.3 * r(),
      l = 74 + 14 * r()
    const x = 1306 + Math.cos(a) * l,
      y = 372 + Math.sin(a) * l
    grove(s, `outer${i}`, x, y, 21, outer, {
      n: 17,
      gap: 1.5,
      road: 2.4,
      clump: 0.5,
      size: [0.8, 1.12],
    })
    if (i % 3 === 0) stand(`mix${i}`, x, y, 18, 4)
  }
  for (const [i, [x, y, n]] of (
    [
      [1306, 372, 26],
      [1330, 428, 14],
      [1262, 414, 16],
      [1344, 320, 12],
      [1262, 336, 14],
      [1290, 452, 12],
      [1352, 396, 12],
      [1300, 300, 12],
    ] as const
  ).entries())
    grove(s, `young${i}`, x, y, i ? 22 : 40, ['maple', 'sapling', 'birchB', 'thornTree', 'pineB'], {
      n,
      gap: 1.6,
      road: 1.6,
      clump: 0.6,
      size: [0.75, 1.05],
    })
  // 足元の下草。幹の根元と縁へ寄せて、道と広場の中央は空ける。
  grove(
    s,
    'low',
    1306,
    374,
    92,
    ['bush', 'bramble', 'bushRed', 'stump', 'logFallen', 'rockA', 'rockC'],
    {
      n: 210,
      gap: 0.5,
      road: 0.8,
      clump: 0.7,
    },
  )
  grove(
    s,
    'near',
    1306,
    374,
    96,
    ['fern', 'ferns', 'ferns', 'leafPile', 'mushroomRing', 'mossMound', 'tallGrass', 'nettle'],
    {
      n: 520,
      gap: 0.1,
      road: 0.1,
      clump: 0.8,
      size: [0.75, 1.15],
    },
  )
  // 垂れた髪の房。幹のそばの、頭より少し高い所から下りる。
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU,
      l = Math.sqrt(r()) * 60,
      x = 1306 + Math.cos(a) * l,
      y = 372 + Math.sin(a) * l
    if (vacant(s, x, y, 0.6, 1)) s.put(i % 4 ? 'hairStrand' : 'hairFall', x, y, { turn: a * 3 })
  }
}
