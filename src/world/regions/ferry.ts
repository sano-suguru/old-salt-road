import { ground } from '../land.ts'
import { bodies, print, worse } from '../lay/change.ts'
import { furnish } from '../lay/inside.ts'
import { fence, grove, things } from '../lay/outside.ts'
import type { Region } from '../region.ts'

// 前の主人公が訪れた土地には、乗ってきた舟で近くの岸まで回れる。舟は戻らないので、帰りは歩く。
const landings = [
  ['city', '都の北の浜', 957, 57, Math.PI / 2],
  ['fortress', '城塞の下の岩場', 1173, 91.4, Math.PI / 2],
  ['forest', '森の東の入江', 1412.6, 265.4, 2.4],
  ['mine', '鉱山へ続く南の浜', 1100.4, 914.6, -Math.PI / 2],
  ['flower', '花の丘の下の浜', 1130.4, 915, -Math.PI / 2],
  ['marsh', '沼へ続く南の岸', 764, 962.6, -Math.PI / 2],
  ['field', '古戦場の南の岸', 505, 964, -Math.PI / 2],
] as const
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
    ground.patch(140, 315, 4, 'mud', 1.2, 3),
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
      ['lamppost', 110.6, 315.8, 0.3, { lit: true }],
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
    s.put('boat', 96.4, 315.6, { turn: 0.1, z: -0.1 })
    for (const [id, name, x, y, turn] of landings) {
      s.pass(
        `shore/${id}`,
        `舟で、${name}へ回る`,
        { ...s.at(95.3, 317.6), z: 0.85 },
        { ...s.at(x, y), turn },
        { when: `been/${id}`, oneWay: true, hours: 1 },
      )
      const side = turn + Math.PI / 2,
        by = (a: number, b: number) =>
          [
            x + Math.cos(turn) * a + Math.cos(side) * b,
            y + Math.sin(turn) * a + Math.sin(side) * b,
          ] as const
      s.put('lamppost', ...by(3.4, 2.6), { turn: turn + 0.3, lit: true })
      s.put('ropeCoil', ...by(0.4, 1.8))
      s.put('chainPost', ...by(-1, 2.2))
      s.put('boots', ...by(1.6, -1.6), { turn })
    }
    s.post('start', 'start', '', { ...s.at(94.9, 318.4), z: 0.85 }, { turn: 0 })
    s.post('parade', 'parade', '', s.at(110, 320.6))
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
    s.seat('fisher', 'walker', { ...s.at(115.8, 327.2), turn: Math.PI }, { routine: 'well' })
    s.seat('crow', 'crow', s.at(138, 321.6))
  },
}
