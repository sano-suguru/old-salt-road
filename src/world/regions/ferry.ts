import { ground } from '../land.ts'
import { furnish } from '../lay/inside.ts'
import { fence, grove, things } from '../lay/outside.ts'
import type { Region } from '../region.ts'

// 渡し場。どの主人公も、夕方にここへ着く。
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
      ['bier', 128.4, 321.4, 0.4],
      ['corpseCloth', 131, 322, 0.5],
      ['corpseCloth', 133.2, 322.6, 0.3],
      ['corpseCloth', 135.2, 322.2, 0.7],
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
    s.post('start', 'start', '', { ...s.at(94.9, 318.4), z: 0.85 }, { turn: 0 })
    s.post('parade', 'parade', '', s.at(110, 320.6))
    s.post('sign', 'sign', '道しるべ', s.at(141.6, 314.4), { text: '東　五つ岩の村' })
    s.post('dead', 'sign', '布を掛けた遺体', s.at(133.2, 322.6), {
      text: '布は8枚ある。その下にあるのは、7つだけだ。',
      reach: 2,
    })
    s.store('crate', '積み荷', s.at(130, 313), { table: 'crate' })
    s.store('cart', '荷車', s.at(144, 319.6), { fixed: ['torch', 'cloth'], reach: 2 })
    s.store('chop', '薪割り台', s.at(139.6, 313.8), { fixed: ['hatchet'], reach: 1.8 })
    s.post('well', 'well', '渡し場の井戸', s.at(125.2, 313.2), { reach: 1.9 })
    s.zone('ferry', 133, 316, 14, { name: '渡し場' })
    s.seat('fisher', 'walker', { ...s.at(115.8, 327.2), turn: Math.PI }, { routine: 'well' })
    s.seat('crow', 'crow', s.at(134.4, 321.4))
  },
}
