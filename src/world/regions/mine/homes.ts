import { key } from '../../../sim/data/items.ts'
import { furnish } from '../../lay/inside.ts'
import type { Site } from '../../site.ts'

const quarter = Math.PI / 2
key('powderKey', '火薬庫の鍵', '監督の机に入っていた鍵。油と煤が、溝に詰まっている。')
// 坑夫の寝棟、監督の小屋、炊事の小屋、選鉱小屋、火薬庫。
export function homes(s: Site) {
  const barracks = s.house('barracks', '坑夫の寝棟', 976, 499, { lit: true })
  furnish(s, 'barracks', barracks, {
    見張りの部屋: [
      ['stove', { lit: true }],
      ['table', { middle: true, called: '', top: ['candle', 'bread'], lit: true }],
      ['chest', { called: 'ヨーストの長持ち', fixed: ['nails*6', 'plank*2'] }],
      'stool',
    ],
    大部屋の寝床: [
      // 二つの寝台をつないだ、特別に大きい寝床。
      ['cot', {}],
      ['cot', {}],
      ['chest', { called: '双子の長持ち', fixed: ['ring', 'cloth*2'] }],
      ['candles', {}],
    ],
    洗い場: [
      ['barrel', { called: '水樽', fixed: ['waterskin*2'] }],
      ['table', { called: '縫い物の台', fixed: ['needle', 'bandage*2'], top: ['bottleEmpty'] }],
      ['bucket', {}],
    ],
  })
  const [guard, bunks, wash] = barracks.rooms
  s.post(
    'bunk',
    'sign',
    '長い寝台',
    { layer: 0, x: bunks!.cx, y: bunks!.cy, z: bunks!.z },
    {
      text: '寝台を二つ、縦につないである。柱に、背の高さを刻んだ傷が並ぶ。いちばん上の傷だけ、天井に近い。',
      reach: 1.8,
    },
  )
  s.post(
    'thread',
    'sign',
    '太い針と縫い糸',
    { layer: 0, x: wash!.cx, y: wash!.cy, z: wash!.z },
    { text: '針には、まぶたの厚さの分だけ血が付いている。糸は、帆を縫う糸だ。', reach: 1.8 },
  )
  s.seat(
    'bunk',
    'walker',
    { layer: 0, x: bunks!.cx - 1.2, y: bunks!.cy + 0.6, z: bunks!.z, turn: 0.4 },
    { mood: 'asleep' },
  )
  s.seat('bunkRat', 'rat', { layer: 0, x: wash!.cx, y: wash!.cy + 1, z: wash!.z, turn: 0 })
  s.post(
    'jost/board',
    'place',
    '',
    { ...s.at(996.8, 510.4) },
    { turn: -2.4, data: { who: 'jost', in: 'mine', routine: 'stand' } },
  )
  s.post(
    'jost/winch',
    'place',
    '',
    { ...s.at(1020, 503.6) },
    { turn: -quarter, data: { who: 'jost', in: 'mine', routine: 'stand' } },
  )
  s.post(
    'jost/bed',
    'place',
    '',
    { layer: 0, x: guard!.cx + 0.5, y: guard!.cy + 1.1, z: guard!.z },
    { turn: -quarter, data: { who: 'jost', in: 'mine', routine: 'sit', night: true } },
  )

  // 監督の小屋。二階の窓から、坑口と櫓の両方が見える。
  const office = s.house('shedB', '監督の小屋', 1010, 493.8, {})
  furnish(s, 'office', office, {
    物置: [
      ['crate', { called: '支給品の箱', table: 'mine', fixed: ['torch*2', 'scrap*2'] }],
      ['shelf', { table: 'tools' }],
      ['barrel', { called: '' }],
      ['sacks', { called: '' }],
    ],
    寝室: [
      [
        'desk',
        { called: '監督の机', fixed: ['coin*18', 'powderKey'], note: 'overseer', top: ['candle'] },
      ],
      ['bed', {}],
      ['chest', { called: '鍵の掛かった長持ち', lock: '-', fixed: ['greatHammer', 'coin*26'] }],
      'rug',
    ],
  })
  const [, loft] = office.rooms
  s.seat(
    'overseer',
    'walker',
    { layer: 0, x: loft!.cx, y: loft!.cy, z: loft!.z, turn: quarter },
    { routine: 'stand', drops: ['ring'] },
  )

  // 炊事の小屋。
  const cook = s.house('shedA', '炊事の小屋', 981, 527, { turn: Math.PI })
  furnish(s, 'cook', cook, {
    土間: [
      ['hearth', { lit: true }],
      ['cupboard', { fixed: ['bread', 'cheese', 'meatDried'] }],
      ['table', { called: '', top: ['stew', 'pots'] }],
      ['barrel', { called: '塩漬けの樽', table: 'larder' }],
    ],
    寝床: [['basket', { called: '編みかけの籠', fixed: ['cloth*2', 'herb*2'] }]],
  })
  s.seat(
    'cookRats',
    'rat',
    { layer: 0, x: cook.rooms[0]!.cx, y: cook.rooms[0]!.cy, z: cook.rooms[0]!.z, turn: 0 },
    {},
  )

  // 選鉱小屋。二階で選り、樋で外へ落とす。
  const sort = s.house('sortHouse', '選鉱小屋', 1041, 494.4, { lit: true })
  furnish(s, 'sort', sort, {
    選り分けた石の置き場: [
      ['crate', { called: '白い石の箱', fixed: ['whiteStone*2', 'stone*3'] }],
      ['candles', { lit: true }],
      ['crate', { called: '赤い石の箱', fixed: ['bloodVial', 'stone*2'] }],
      ['sacks', { called: '' }],
    ],
    道具部屋: [['shelf', { table: 'tools', fixed: ['whetstone'] }]],
    選鉱の部屋: [
      ['tableLong', { middle: true, called: '選り分けの台', fixed: ['whiteStone', 'nails*5'] }],
      ['bench', {}],
      ['basket', { called: '' }],
      ['lanternHook', { lit: true }],
      ['crate', { called: '昼飯の箱', fixed: ['bread*2', 'apple'] }],
    ],
  })
  const [heap, , bench] = sort.rooms
  for (const [i, dx, dy] of [
    [0, -1.8, -1.3],
    [1, 0.2, -1.3],
    [2, 1.9, -1.2],
  ] as const)
    s.seat(
      `sorter${i}`,
      'walker',
      { layer: 0, x: bench!.cx + dx, y: bench!.cy + dy, z: bench!.z, turn: quarter },
      { routine: 'weave' },
    )
  s.seat('sortLeech', 'leech', {
    layer: 0,
    x: heap!.cx + 1,
    y: heap!.cy + 0.4,
    z: heap!.z,
    turn: 0,
  })

  // 火薬庫。作業場から離し、戸を北へ向ける。
  const powder = s.house('powderHouse', '火薬庫', 1006, 537, {
    turn: -quarter,
    doors: { 0: { lock: 'powderKey' } },
  })
  furnish(s, 'powder', powder, {
    火薬倉: [
      ['barrel', { called: '油の樽', fixed: ['firepot*3', 'tallow*2'] }],
      ['crate', { called: '発破の箱', fixed: ['firepot*2', 'charcoal*3', 'flint'] }],
    ],
  })
  s.post('powder', 'sign', '火薬庫の戸', s.at(1006, 534.2), {
    text: '「坑内で火を使うな。壁が縮む」と赤く書いてある。下に小さく「鍵は監督」とある。',
    reach: 1.8,
  })
}
