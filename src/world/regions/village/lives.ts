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
  work(
    'jost',
    'bench',
    2,
    [473, 233.7, -quarter, 'tend'],
    [
      ['workbench', 473, 232.5, 0],
      ['woodpile', 473.4, 230.4, 0.1],
    ],
    'ヨーストの作業台',
    '曲がった釘が、一本ずつ叩いて伸ばしてある。長さの順に並び、7本ごとに隙間がある。',
    [472, 233.2],
  )
  work(
    'jost',
    'spikes',
    5,
    [473.8, 238.6, 0],
    [
      ['spearRow', 479, 231.4, quarter],
      ['spearRow', 479, 239, quarter],
    ],
    '門の外の杭',
    '尖らせた杭が、外へ向けて並べてある。どの杭にも、抜けないか確かめた手の跡がある。',
    [478, 232.4],
  )
  work(
    'berta',
    'armor',
    2,
    [438, 232.4, -quarter, 'tend'],
    [
      ['armorStand', 438.6, 231, 0.3],
      ['weaponRack', 440.8, 231.6, 0.1],
    ],
    '直した鎧',
    '持ち主のいない鎧が、凹みを打ち直して掛けてある。首の留め金だけ、内側から外せるように付け替えてある。',
    [439.4, 231.8],
  )
  work(
    'berta',
    'bell',
    5,
    [437.4, 233.6, 0],
    [['bellSmall', 438.8, 233.6, 0]],
    '鋳たばかりの鐘',
    '手のひらに載る鐘が一つ、布を巻いて置いてある。割った鐘のかけらが、三つ分、籠に残っている。',
    [438.8, 233.6],
  )
  work(
    'mathis',
    'net',
    2,
    [406.4, 298, -quarter, 'weave'],
    [
      ['netRack', 406.4, 296.6, 0],
      ['basket', 407.8, 297.6, 0.4],
    ],
    '干した網',
    '網の目を、内側から広げて繕ってある。大きな魚のためではない。人が抜けられる目だ。',
    [407.2, 297.2],
  )
  work(
    'mathis',
    'tally',
    5,
    [402.6, 300.8, quarter],
    [
      ['stakeLoose', 401.6, 301.8, 0.2, { size: 0.35 }],
      ['stool', 403.6, 300.2, 0.4],
    ],
    '刻みのある杭',
    '杭に、夜ごとの刻みが並ぶ。村にいる人の数より、いつも一つ多い。',
    [402, 301.4],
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
