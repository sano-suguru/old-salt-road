import { furnish } from '../../lay/inside.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { quarter } from './land.ts'
import { inside } from './ward.ts'

// 本丸。大広間を中央に、東へ厨房と武器庫、西へ会計の部屋と地下倉の口が続く。
export function keep(s: Site) {
  const y = 158
  const a = s.house('keepA', '本丸の大広間', 1175, y, { lit: true }),
    b = s.house('keepB', '本丸の東棟', 1185, y, { lit: true, doors: { 0: { bar: -1 } } }),
    c = s.house('keepC', '本丸の西棟', 1165, y, { doors: { 1: { bar: -1 } } })
  furnish(s, 'keepA', a, {
    大広間: [
      [
        'tableLong',
        { at: [-1.5, 0.6], turn: quarter, called: '', top: ['candles', 'pots'], lit: true },
      ],
      [
        'tableLong',
        { at: [1.5, 0.6], turn: quarter, called: '', top: ['stew', 'candles'], lit: true },
      ],
      ['hearth', { lit: true }],
      ['bannerRed', { at: [-2.6, -4.2] }],
      ['bannerRed', { at: [2.6, -4.2] }],
      ['cupboard', { called: '大広間の食器棚', fixed: ['cheese*2', 'waterskin'] }],
      ['armorStand', { called: '' }],
      ['armorStand', { called: '' }],
      ['candelabra', { lit: true }],
    ],
    '2階の回廊': [
      ['painting', {}],
      ['painting', {}],
      // 狭い回廊なので、家具は行き止まりの南の端へ寄せる。
      ['bench', { at: [-3.7, 4.5], turn: Math.PI }],
      ['shelfBooks', { at: [-4.1, 2.4], turn: -quarter, called: '' }],
      ['candelabra', { at: [-2.4, -4.6], lit: true }],
      [
        'chest',
        { at: [3.7, 4.5], turn: Math.PI, called: '騎士の衣装箱', fixed: ['mail', 'coin*10'] },
      ],
    ],
  })
  furnish(s, 'keepB', b, {
    渡り廊下: [
      ['sconce', { lit: true }],
      ['bench', {}],
    ],
    厨房: [
      ['stove', { lit: true }],
      ['butcherBlock', { called: '' }],
      ['cupboard', { called: '厨房の戸棚', table: 'larder' }],
      ['barrel', { called: '水樽', fixed: ['waterskin*2'] }],
      ['cauldron', { called: '' }],
    ],
    武器庫: [
      ['weaponRack', { called: '武器庫の槍掛け', fixed: ['spear', 'mace'] }],
      ['weaponRack', { called: '武器庫の弓掛け', fixed: ['arrow*14', 'bolt*10'] }],
      ['armorStand', { called: '' }],
      ['chest', { called: '武器庫の箱', fixed: ['shield', 'helm'], lock: '-' }],
      ['workbench', { called: '武器庫の作業台', fixed: ['whetstone', 'scrap*2'] }],
      ['sconce', { lit: true }],
    ],
    控えの間: [
      // 西の壁は、大広間の回廊から来る戸口を空けておく。
      ['bench', { at: [-3.3, 3.5], turn: Math.PI }],
      ['wardrobe', { at: [-4.5, 1.3], turn: -quarter, called: '従者の衣装棚' }],
      ['candelabra', { at: [-2.3, -3.4], lit: true }],
      ['mirror', { at: [-2.2, 2.2], turn: quarter }],
    ],
    城主の部屋: [
      ['bedRich', {}],
      ['desk', { called: '城主の机', note: 'castellan', top: ['candle', 'book'], lit: true }],
      ['wardrobe', { called: '城主の衣装棚', fixed: ['cloak', 'gambeson'] }],
      ['chest', { called: '城主の衣装箱', fixed: ['coin*22', 'ring', 'tonic'], lock: '-' }],
      'rug',
    ],
  })
  furnish(s, 'keepC', c, {
    地下倉の入口: [
      ['sacks', { called: '麦の袋', table: 'larder' }],
      ['barrel', { called: '' }],
      ['sconce', { lit: true }],
    ],
    会計の部屋: [
      ['desk', { called: '会計の机', fixed: ['coin*16'], top: ['candle', 'coins'], lit: true }],
      ['chest', { called: '給金の箱', fixed: ['coin*24'], lock: '-' }],
      ['shelf', { called: '帳簿の棚' }],
      'stool',
    ],
    書庫: [
      ['shelfBooks', { called: '' }],
      ['shelfBooks', { called: '' }],
      ['shelfBooks', { called: '' }],
      ['lectern', { middle: true, called: '', note: 'captain', top: ['candle'], lit: true }],
      ['bookPile', { called: '' }],
    ],
  })
  // 騎士団は、最後の会議の席に着いたまま眠っている。上座だけが空いている。
  const [hall, gallery] = a.rooms
  for (const [i, dx, dy, turn] of [
    [0, -2.6, -0.6, 0],
    [1, -2.6, 1.2, 0],
    [2, -0.4, 0.2, Math.PI],
    [3, 0.4, 1.4, 0],
    [4, 2.6, -0.4, Math.PI],
    [5, 2.6, 1.4, Math.PI],
  ] as const)
    s.seat(
      `council${i}`,
      'armored',
      { ...inside(hall!, dx, dy), turn },
      { mood: 'asleep', routine: 'sit', band: 'council' },
    )
  s.post('council', 'sign', '上座の椅子', inside(hall!, 0, -3), {
    text: '椅子は扉の方へ倒れたままだ。卓の全員の杯に、葡萄酒が満ちている。誰も口を付けず、九日分の埃が積もっている。',
    reach: 2,
  })
  s.put('chair', 1175, y - 3.4, { turn: 0.5, up: 0.06 })
  s.seat('gallery', 'armored', { ...inside(gallery!, -2, -2), turn: quarter }, { routine: 'stand' })
  const [, kitchen, armoury, , lord] = b.rooms
  s.seat('cook', 'walker', { ...inside(kitchen!, 0.6, 0.4), turn: -quarter }, { routine: 'tend' })
  s.seat('cookRat', 'rat', { ...inside(kitchen!, -2, 0.6), turn: 0 })
  s.seat(
    'armourer',
    'armored',
    { ...inside(armoury!, 0.4, 0.4), turn: quarter },
    { routine: 'stand' },
  )
  s.seat(
    'castellan',
    'headless',
    { ...inside(lord!, 0.4, 1), turn: 0 },
    { routine: 'stand', drops: ['ring'] },
  )
  const [, books, library] = c.rooms
  s.seat('teller', 'walker', { ...inside(books!, 0.2, 0.6), turn: quarter }, { routine: 'sit' })
  s.seat('reader', 'walker', { ...inside(library!, 2, 0.8), turn: -quarter }, { routine: 'stand' })
  things(s, [
    ['woodpile', 1182.6, 163.9, 0.05],
    ['washtub', 1192, 160, 0.4],
    ['tallGrass', 1158.6, 151.8, 0],
    ['ivyMat', 1191.6, 152.4, 0.3],
  ])
  s.zone('council', 1175, y, 6, { name: '本丸の大広間' })
}
