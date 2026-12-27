import type { FolkId } from '../../../sim/state.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

const quarter = Math.PI / 2
type Spot = readonly [x: number, y: number, turn: number, routine?: string]
// 村に暮らした日数で増える、住民の仕事の跡。死んだ後も残り、誰の物だったかが分かる。
export function lives(s: Site) {
  const work = (
    who: FolkId,
    id: string,
    days: number,
    [x, y, turn, routine]: Spot,
    puts: Parameters<typeof things>[1],
    name: string,
    text: string,
    sign: readonly [number, number],
  ) =>
    s.shift(`${who}/${id}`, x, y, { days, who, r: 30 }, () => {
      things(s, puts)
      s.post(`${who}/${id}`, 'place', '', s.at(x, y), {
        turn,
        data: { who, in: 'home', ...(routine ? { routine } : {}) },
      })
      s.post(`${who}/${id}/sign`, 'sign', name, s.at(...sign), { text, reach: 1.8 })
    })
  work(
    'liese',
    'garden',
    3,
    [425.4, 217.4, -quarter, 'tend'],
    [
      ['flowersPale', 423.6, 214.4, 0.2],
      ['flowersPale', 425.6, 214.6, 1.1],
      ['flowersPale', 427.6, 214.3, 2],
      ['dryingRack', 429.8, 215.4, 0.2],
    ],
    '薬草の畝',
    '麦をあきらめた畝に、薬草が植え替えてある。端の一株だけ、赤い水をやった跡がある。',
    [427.2, 216.4],
  )
  work(
    'liese',
    'cloth',
    6,
    [434.6, 247.2, -quarter, 'wash'],
    [
      ['clothLine', 437.4, 249, 0.4],
      ['basket', 433.4, 247.4, 0.3],
    ],
    '干した布',
    '細く裂いた布が、同じ幅に揃えて干してある。敷布、窓の覆い。一枚だけ、花の刺繍がある。',
    [437, 248],
  )
  work(
    'till',
    'stones',
    3,
    [393, 242.2, -2, 'sit'],
    [
      ['cairn', 391.8, 241.2, 0.2],
      ['cairn', 393, 240.4, 1.2],
      ['cairn', 394.3, 240, 2.2],
    ],
    '積んだ石',
    '平たい石が、朝の数だけ積んである。一段だけ、石の代わりにパンの皮が挟んである。',
    [393.4, 241.4],
  )
  work(
    'till',
    'dog',
    6,
    [408, 236, -2.4, 'sit'],
    [['basket', 408.6, 234.8, 0.4]],
    '犬の皿',
    '椀が二つ並べてある。一つは犬の。もう一つには、木の匙が添えてある。',
    [408.6, 235.2],
  )
  // 畑の二人は、耕す所を少しずつ家へ寄せる。
  const seat = (id: string) => s.seats.find((v) => v.id === `foe/village/${id}`)!.id
  s.shift('parents', 404, 255, { days: 5 }, () => {
    things(s, [
      ['bareCrop', 402.6, 252, 0.1],
      ['bareCrop', 401.4, 249.6, 0.2],
    ])
    s.seat(
      'later/father',
      'walker',
      { ...s.at(400.4, 247.8), turn: -1.8 },
      { routine: 'hoe', same: seat('father') },
    )
    s.seat(
      'later/mother',
      'walker',
      { ...s.at(403.4, 248.6), turn: -2 },
      { routine: 'hoe', same: seat('mother') },
    )
  })
}
