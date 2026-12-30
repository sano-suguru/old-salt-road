import { ground } from '../land.ts'
import { bodies, print, worse } from '../lay/change.ts'
import { furnish } from '../lay/inside.ts'
import { fence, grove, things } from '../lay/outside.ts'
import type { Region } from '../region.ts'

// 前の主人公が訪れた土地には、乗ってきた舟で回れる。舟は戻らないので、帰りは歩く。
// 岸から遠い土地では、街道を歩いた先（inland）に着く。同じ野を何度も走らせない。
type Landing = {
  id: string
  name: string
  x: number
  y: number
  turn: number
  sign: string
  inland?: { x: number; y: number; turn: number }
}
const landings: Landing[] = [
  {
    id: 'city',
    name: '都の西の門の手前',
    x: 957,
    y: 57,
    turn: Math.PI / 2,
    sign: '南　都の西の門',
    inland: { x: 906, y: 291, turn: 1.1 },
  },
  {
    id: 'fortress',
    name: '城塞の下の岩場',
    x: 1173,
    y: 91.4,
    turn: Math.PI / 2,
    sign: '南　見張りの城塞。崖の灯りの所に、城の下へ入る割れ目',
  },
  { id: 'forest', name: '森の東の入江', x: 1412.6, y: 265.4, turn: 2.4, sign: '西　呼び声の森' },
  {
    id: 'mine',
    name: '鉱山の東の街道',
    x: 1100.4,
    y: 914.6,
    turn: -Math.PI / 2,
    sign: '北　花の丘。その先、街道を北へ行けば、血の鉱山',
    inland: { x: 1159, y: 513, turn: -2.6 },
  },
  {
    id: 'flower',
    name: '花の丘の下の浜',
    x: 1130.4,
    y: 915,
    turn: -Math.PI / 2,
    sign: '北　花の丘',
  },
  {
    id: 'marsh',
    name: '沼の西の街道',
    x: 764,
    y: 962.6,
    turn: -Math.PI / 2,
    sign: '北　街道。街道の北に、沈み村の沼',
    inland: { x: 706, y: 588, turn: -0.5 },
  },
  {
    id: 'field',
    name: '赤旗の丘の麓',
    x: 505,
    y: 964,
    turn: -Math.PI / 2,
    sign: '北　赤旗の丘。その先、街道を北へ行けば、赤旗の古戦場',
    inland: { x: 538, y: 884, turn: -1.1 },
  },
]
// 渡し場。最初の主人公は、夕方にここへ着く。
export const ferry: Region = {
  id: 'ferry',
  name: '渡し場',
  look: 'plain',
  reach: 48,
  ground: () => [
    ground.shelf(126, 316, 34, 15, 1.4, 12),
    ground.patch(131, 317, 5, 'cobble', 0.8, 3),
    ground.strip(
      [
        { x: 108, y: 318.4 },
        { x: 120, y: 319 },
        { x: 134, y: 318 },
      ],
      2.8,
      'cobble',
      0.8,
    ),
    ground.patch(140, 312.6, 2.6, 'mud', 1.2, 2),
  ],
  lay(s) {
    const hut = s.house('ferryHouse', '番小屋', 135.5, 309.5, { turn: 0.06 })
    furnish(s, 'hut', hut, {
      番小屋: [
        'hearth',
        ['table', { middle: true, called: '', note: 'ferry', top: ['candle'] }],
        ['chest', { fixed: ['bread', 'waterskin', 'bandage', 'candle'] }],
        'cot',
      ],
    })
    // 桟橋の先は海。舟は、綱を切られて岸から離れている。
    things(s, [
      ['jettyA', 105.5, 318.4, 0, { z: 0.35 }],
      ['jettyB', 99.5, 318.4, 0, { z: 0.35 }],
      ['jettyEnd', 94.9, 318.4, Math.PI, { z: 0.35 }],
      ['ferryBoat', 95.6, 322.8, 0.12, { z: -0.1 }],
      ['chainPost', 108.8, 316.6, 0],
      ['ropeCoil', 106.6, 317.8, 0],
      ['brazier', 110.6, 315.8, 0.3, { lit: true }],
      ['signpost', 141.6, 314.4, 0.2],
      ['crate', 129.4, 312.6, 0.3],
      ['crate', 130.4, 313.4, 0.9],
      ['barrel', 131.2, 312.4, 0],
      ['bier', 134.6, 319.8, 0.4],
      ['cart', 144, 319.6, 0.5],
      ['wellhead', 125.2, 313.2, 0.1],
      ['chopBlock', 139.6, 313.8, 0.5],
      ['woodpile', 141.4, 311.6, 0.06],
      ['boatWreck', 103.6, 331, 0.8],
      ['netRack', 112.2, 326, 0.2],
    ])
    fence(
      s,
      'yard',
      ['fenceRail', 'fenceBroken'],
      2.8,
      [
        { x: 129, y: 304.6 },
        { x: 142, y: 305 },
        { x: 146, y: 309.6 },
      ],
      { loss: 0.2 },
    )
    grove(s, 'shore', 112, 306, 11, ['reeds', 'reedsB', 'rockA', 'rockC', 'tallGrass'], {
      n: 22,
      gap: 0.6,
      clump: 0.6,
    })
    grove(
      s,
      'south',
      134,
      334,
      12,
      ['willow', 'bush', 'reeds', 'tallGrassB', 'rockB', 'logFallen'],
      { n: 24, gap: 0.8, clump: 0.6 },
    )
    grove(s, 'north', 140, 296, 12, ['oakB', 'pine', 'thornTree', 'fern', 'bush', 'rockBig'], {
      n: 24,
      gap: 1,
      clump: 0.6,
    })
    // 桟橋の端に投げられた武器を拾う手と、舟に乗る手が重ならないように、離れた砂浜へ引き上げておく。
    const boat = { x: 102.4, y: 312.4 }
    s.put('boat', boat.x, boat.y, { turn: 0.35, z: 0.12 })
    // 斜め上から見ると、手前の浜は実際より舟に近く見える。すぐ横に見える所から手が届くようにする。
    const reach = 3.8
    // 行き先のない初日に、壊れた舟だと思わせない。
    s.post('boat', 'sign', '小舟', s.at(boat.x + 0.6, boat.y), {
      text: '櫂も底板も傷んでいない。沖は流れが速く、岸伝いにしか進めない。一度歩いて着いた土地なら、舟を着ける岸が分かる。',
      reach,
    })
    for (const { id, name, x, y, turn, sign, inland } of landings) {
      s.pass(
        `shore/${id}`,
        `舟で、${name}へ回る`,
        s.at(boat.x + 0.6, boat.y),
        inland ? { ...s.at(inland.x, inland.y), turn: inland.turn } : { ...s.at(x, y), turn },
        { when: `been/${id}`, oneWay: true, hours: 1, walks: !!inland, reach },
      )
      const side = turn + Math.PI / 2,
        by = (a: number, b: number) =>
          [
            x + Math.cos(turn) * a + Math.cos(side) * b,
            y + Math.sin(turn) * a + Math.sin(side) * b,
          ] as const
      s.put('brazier', ...by(3.4, 2.6), { turn: turn + 0.3, lit: true })
      s.put('ropeCoil', ...by(0.4, 1.8))
      s.put('chainPost', ...by(-1, 2.2))
      s.put('boots', ...by(1.6, -1.6), { turn })
      const mark = by(6.4, -2.2)
      s.put('signpost', ...mark, { turn })
      s.post(`shore/${id}/sign`, 'sign', '道しるべ', s.at(...mark), { text: sign })
    }
    s.post('start', 'start', '', { ...s.at(94.9, 318.4), z: 0.85 }, { turn: 0 })
    // 沖。タイトルとクラス選択の、護送の舟を描く所。
    s.post('parade', 'parade', '', s.at(34, 330))
    s.post('sign', 'sign', '道しるべ', s.at(141.6, 314.4), { text: '東　五つ岩の村' })
    bodies(
      s,
      'shore',
      [
        [136.8, 319.6, 0.5],
        [138.8, 320.2, 0.3],
        [140.8, 319.8, 0.7],
      ],
      [1, 3],
      [
        '布は8枚ある。その下にあるのは、7つだけだ。',
        '布は8枚とも残っている。1枚は畳んで、砂の上に置いてある。',
        '畳んだ布が、2枚になった。足跡は、番小屋の壁の前で終わっている。',
      ],
      { x: 138.8, y: 321.4, name: '布を掛けた遺体' },
    )
    s.shift('print', 135.5, 311, { days: 2 }, () => {
      print(s, hut.doors[0]!, 1.2, 1.3)
      print(s, hut.doors[1]!, 1.05, 1.2)
    })
    worse(
      s,
      'shore',
      1,
      { x: 124, y: 328 },
      [
        ['bloodVein', 0, 0, 0.4],
        ['stainC', 2, 1.4],
        ['bones', -2, 1, 0.6],
      ],
      [
        ['walker', 2.4, -1.4],
        ['crawler', -2.4, -1],
      ],
    )
    worse(
      s,
      'road',
      3,
      { x: 146, y: 324 },
      [
        ['bloodVein', 0, 0, -0.5],
        ['corpseHeap', 3, 2, 0.4],
        ['stainD', 1, 2.4],
      ],
      [
        ['runner', 2, -1],
        ['hound', 3.6, -0.4],
        ['hound', 0.6, 3.6],
      ],
    )
    s.store('crate', '積み荷', s.at(130, 313), { table: 'crate' })
    s.store('cart', '荷車', s.at(144, 319.6), { fixed: ['torch', 'cloth'], reach: 2 })
    s.store('chop', '薪割り台', s.at(139.6, 313.8), { fixed: ['hatchet'], reach: 1.8 })
    s.post('well', 'well', '渡し場の井戸', s.at(125.2, 313.2), { reach: 1.9 })
    s.zone('ferry', 133, 316, 14, { name: '渡し場' })
    // 最初に会う死者。足元の血で、生きた漁師ではないと分かる。
    s.put('stainD', 116.4, 326.6)
    s.seat('fisher', 'walker', { ...s.at(115.8, 327.2), turn: Math.PI }, { routine: 'well' })
    s.seat('crow', 'crow', s.at(138, 321.6))
  },
}
