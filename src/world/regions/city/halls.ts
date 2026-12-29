import { furnish } from '../../lay/inside.ts'
import type { Site } from '../../site.ts'
import { quarter } from './ground.ts'
import { dwell, inside, lot, roomOf } from './homes.ts'
import type { walls } from './walls.ts'

export const nave = { x: 992.2, y: 339 }
// 人の集まった大きな建物。
export function halls(s: Site) {
  tavern(s)
  guild(s)
  jail(s)
  foundry(s)
  cathedral(s)
}
function tavern(s: Site) {
  const h = lot(s, 'tavern', '酒場「白柱亭」', 951, 361, 90, { lit: true, look: 'red' })
  dwell(s, 'tavern', h, {
    広間: [
      [
        'tableLong',
        { at: [-3.6, 0.6], turn: quarter, called: '', top: ['bottles', 'candle'], lit: true },
      ],
      ['bench', { at: [-4.7, 0.6], turn: quarter }],
      ['tableRound', { at: [-0.4, 1.2], called: '', top: ['bottles'] }],
      ['hearth', { lit: true }],
      ['barrel', { called: '酒樽' }],
      ['shelf', { called: '酒の棚', fixed: ['bread', 'cheese'] }],
      'stool',
      'stool',
      ['chairBroken', { called: '' }],
      ['barrel', { called: '' }],
      'painting',
      ['potShards', { called: '' }],
      ['candelabra', { lit: true }],
    ],
    厨房: [
      'stove',
      ['cupboard', { table: 'larder' }],
      ['butcherBlock', { called: '' }],
      ['barrel', { fixed: ['waterskin'] }],
    ],
    客室: ['bed', ['chest', { fixed: ['cloth*2'] }]],
    '客室#2': ['bed', ['wardrobe', {}]],
    '客室#3': ['cot', ['sack', { called: '旅人の荷', fixed: ['coin*7', 'candle', 'needle'] }]],
  })
  s.put('tuns', 955.4, 361, {})
  s.put('tavernSign', 951.8, 363.4, { turn: 0.12, lit: true })
  s.put('barrel', 957.9, 361.4, {})
  s.put('tableLong', 946.4, 361.9, { turn: 0.06 })
  s.put('bench', 946.4, 363, { turn: -0.05 })
  s.put('bench', 946.2, 360.8, { turn: 0.1 })
  const hall = h.rooms[0]!
  s.during('!closing', () => {
    s.seat('tavern/sit1', 'walker', { ...inside(hall, -1.2, 1.2), turn: 2.6 }, { routine: 'sit' })
    s.seat('tavern/sit2', 'walker', { ...inside(hall, 2.6, 0.4), turn: 3 }, { routine: 'sit' })
    s.seat(
      'tavern/run',
      'runner',
      { ...inside(roomOf(h, '厨房'), 0.4, 0.4), turn: 2 },
      { mood: 'asleep' },
    )
  })
  // 村を失った後、生き延びた人はここに集まる。
  const folk = (who: string, dx: number, dy: number, turn: number, routine?: string) =>
    s.post(`${who}/refuge`, 'place', '', inside(hall, dx, dy), {
      turn,
      data: { who, in: 'refuge', ...(routine ? { routine } : {}) },
    })
  folk('liese', 2.4, 0.9, quarter)
  folk('till', 3.4, -0.4, 2.6)
}
// 神の血を採って売る組合。帳面と命令書が残る。
function guild(s: Site) {
  const h = lot(s, 'guildhall', '採取組合の館', 968, 360, 88)
  dwell(s, 'guild', h, {
    広間: [
      ['tableLong', { middle: true, called: '', top: ['candles', 'book'] }],
      'bench',
      'bench',
      ['candelabra', { lit: true }],
      'painting',
      ['cupboard', { called: '見本の棚', fixed: ['bloodVial*2'] }],
      ['rug', { middle: true }],
      ['desk', { called: '受付の机', top: ['book', 'candle'] }],
      'painting',
      ['bookPile', { called: '' }],
      ['crate', { called: '瓶の箱', fixed: ['bloodVial'] }],
    ],
    書庫: ['shelfBooks', 'shelfBooks', ['bookPile', { called: '' }]],
    書記の部屋: [
      ['desk', { called: '書記の机', note: 'order', top: ['candle'], fixed: ['coin*8'] }],
      'chair',
      ['shelf', {}],
    ],
    会合の間: [
      [
        'tableLong',
        { middle: true, called: '会合の卓', fixed: ['coin*15'], top: ['bottleBlood', 'candle'] },
      ],
      'chair',
      'chair',
      'chairBroken',
      'mirror',
    ],
    親方の部屋: [
      'bedRich',
      [
        'chest',
        {
          called: '組合の金庫',
          table: 'treasure',
          lock: 'guild',
          fixed: ['bloodVial*2', 'coin*30'],
        },
      ],
      ['desk', { called: '' }],
      'rug',
    ],
  })
  // 頼まれて運んだ首は、この机の上に置く。
  const office = roomOf(h, '書記の部屋'),
    desk = s.items.find(
      (v) => v.part === 'desk' && s.room({ ...v, z: v.z + 0.2 })?.name === office.name,
    )
  if (desk)
    s.post(
      'clerk',
      'camp',
      '',
      { layer: 0, x: desk.x, y: desk.y, z: desk.z + 0.84 },
      {
        turn: desk.turn + quarter,
        reach: 1.9,
        data: { who: 'clerk', leg: 1 },
      },
    )
  s.seat(
    'guild/clerk',
    'walker',
    { ...inside(roomOf(h, '書記の部屋'), 0, 0.8), turn: -quarter },
    { routine: 'sit' },
  )
  s.seat(
    'guild/armored',
    'armored',
    { ...inside(roomOf(h, '広間'), 2.2, 1.4), turn: quarter },
    { routine: 'stand' },
  )
  s.seat(
    'guild/run',
    'runner',
    { ...inside(roomOf(h, '会合の間'), 1, 1.6), turn: 3 },
    { mood: 'asleep' },
  )
  s.seat(
    'guild/run2',
    'runner',
    { ...inside(roomOf(h, '会合の間'), -1.6, 1.4), turn: 0 },
    { mood: 'asleep' },
  )
}
// 牢。いちばん奥の房の床に、地下水路へ下りる穴がある。
function jail(s: Site) {
  const h = lot(s, 'jail', '牢', 986, 388.6, 90, {
    doors: { 3: { lock: 'cell' }, 4: { open: true } },
    leaf: 'doorIron',
  })
  dwell(s, 'jail', h, {
    看守の部屋: [
      ['desk', { called: '牢番の机', note: 'hangman', top: ['candle'], fixed: ['hatchet'] }],
      'stool',
      ['weaponRack', { table: 'soldier' }],
    ],
    牢: ['straw'],
    '牢#2': ['bucket', ['sack', { called: '囚人の持ち物', fixed: ['coin*5', 'cloth'] }]],
    '牢#3': [['bones', { called: '' }]],
  })
  s.seat('jail/cell', 'crawler', { ...inside(h.rooms[1]!, 0, 0.5), turn: 1 }, { mood: 'ceiling' })
  s.seat('jail/hand', 'hand', inside(h.rooms[3]!, 0, 0.4))
  s.seat(
    'jail/keeper',
    'headless',
    { ...inside(h.rooms[0]!, 0.4, 0.8), turn: 0 },
    { routine: 'stand' },
  )
  return h
}
// ベルタの鋳造場。奥の部屋の戸だけが、外から鎖で留めてある。
function foundry(s: Site) {
  const h = lot(s, 'foundry', '鋳造場', 942, 410, 90, { lit: true, doors: { 6: { bar: -1 } } })
  dwell(s, 'foundry', h, {
    鋳造場: [
      ['workbench', { called: '鋳型の作業台', fixed: ['scrap*4', 'hammer'] }],
      ['bellows', { called: '' }],
      ['shelf', { table: 'tools' }],
    ],
    戸口の間: ['bench', ['candles', { lit: true }]],
    寝室: ['bed', ['wardrobe', { called: '' }], ['basket', { called: '' }]],
    図面の部屋: [
      ['desk', { called: '図面の机', note: 'belfry', top: ['candle', 'book'] }],
      'stool',
    ],
    奥の部屋: [
      ['bed', { called: '' }],
      ['stool', {}],
      ['candles', { lit: true }],
    ],
  })
  const back = roomOf(h, '奥の部屋'),
    works = roomOf(h, '鋳造場'),
    door = roomOf(h, '戸口の間'),
    room = roomOf(h, '寝室')
  const berta = (id: string, r: typeof back, dx: number, dy: number, turn: number, data = {}) =>
    s.post(`berta/${id}`, 'place', '', inside(r, dx, dy), {
      turn,
      data: { who: 'berta', in: 'city', ...data },
    })
  berta('works', works, 0.6, 2.4, -2, { routine: 'tend' })
  berta('door', door, 0.8, 0, Math.PI)
  berta('hearth', works, -2.4, 2, 0)
  berta('night', room, 0.9, 0.6, 2, { night: true })
  // 寝台につながれた夫。歩いて来ようとしても、鎖の長さで止まる。
  s.during('!husbandRest', () => {
    s.seat('husband', 'walker', { ...inside(back, -0.3, 0.9), turn: 0.6 }, { mood: 'fixed' })
    s.post('husband', 'act', 'つながれた男', inside(back, 0.7, 0.9), {
      reach: 1.7,
      data: {
        verb: '髭を剃られた男を、鎖を外して眠らせる',
        time: 130,
        if: 'bertaKey',
        deny: '鎖に錠が下りている。鍵は、この家の人が持っている',
        sets: { husbandRest: 1 },
        sound: 'cloth',
        say: '男は、鎖が外れても立ち上がらなかった。剃ったばかりの頬が、灯りに光っている',
      },
    })
  })
  s.during('husbandRest', () => {
    const p = inside(back, -0.3, 1.1)
    s.put('corpseCloth', p.x, p.y, { z: p.z, turn: 0.3 })
  })
  s.post('jug', 'sign', '水差し', inside(back, 1.2, -0.6), {
    text: '水は新しい。隣に剃刀が、刃を閉じて置いてある。',
    reach: 1.4,
  })
}
// 三つの部品を前後につないだ大聖堂。
function cathedral(s: Site) {
  const front = s.house('cathedralHallA', '大聖堂', nave.x, nave.y + 7.3, {
    lit: true,
    doors: { 0: { open: true } },
  })
  const middle = s.house('cathedralHallB', '大聖堂', nave.x, nave.y, { lit: true })
  const choir = s.house('cathedralHallC', '大聖堂', nave.x, nave.y - 7.3, { lit: true })
  const joined = [front, middle, choir]
  for (const h of joined) h.joined = joined
  for (const dx of [-4.3, 4.3]) s.put('lampNiche', nave.x + dx, nave.y + 11.1)
  furnish(s, 'nave', front, {
    身廊: [
      ['pew', { at: [-1.75, -0.4] }],
      ['pew', { at: [1.75, -0.4] }],
      ['pew', { at: [-1.75, -2.4] }],
      ['pew', { at: [1.75, -2.4], turn: 0.24 }],
    ],
    側廊: [['candelabra', { lit: true }], 'bench'],
    '側廊#2': [
      ['shelfBooks', {}],
      ['chest', { called: '献金箱', fixed: ['coin*13'] }],
    ],
  })
  furnish(s, 'crossing', middle, {
    身廊: [
      ['pew', { at: [-1.95, 2.6] }],
      ['pew', { at: [1.95, 2.6], turn: -0.3 }],
      ['pew', { at: [-2, -2.4], turn: 0.5 }],
    ],
    側廊: [
      ['coffin', { called: '' }],
      ['candles', { lit: true }],
    ],
    '側廊#2': [
      ['coffinOpen', { called: '蓋の開いた棺', table: 'dead' }],
      ['candelabra', { lit: true }],
    ],
  })
  furnish(s, 'choir', choir, {
    祭壇の間: [
      ['altar', { at: [0, -1.8], called: '祭壇', table: 'altar' }],
      ['candelabra', { at: [-2.1, -1.5], lit: true }],
      ['candelabra', { at: [2.1, -1.5], lit: true }],
      ['lectern', { at: [-1.7, 1.6], called: '', note: 'refuge' }],
    ],
    側廊: [['organ', { called: '' }]],
  })
  for (const [i, dx, dy] of [
    [0, -1.7, 0.6],
    [1, 1.5, 0.5],
    [2, -1.4, -1.4],
    [3, 1.8, -1.5],
  ] as const)
    s.seat(
      `nave/pray${i}`,
      'walker',
      { ...inside(front.rooms[0]!, dx, dy), turn: -quarter },
      { routine: 'pray', ...(i < 2 && { when: '!heartOpen' }) },
    )
  s.seat(
    'choir/headless',
    'headless',
    { ...inside(choir.rooms[0]!, 0, 1), turn: -quarter },
    { routine: 'pray' },
  )
  return choir
}
// 城壁の塔と門。
export function towers(s: Site, t: ReturnType<typeof walls>) {
  const stock = ['soldier', 'tools', 'armoury'] as const
  t.towers.forEach((h, i) =>
    dwell(s, `tower${i}`, h, {
      // 階段の上り口と下り口を空けておく。
      武具の部屋: [
        ['weaponRack', { at: [-1.3 - (i % 3) * 0.3, 2.4], table: stock[i % 3]! }],
        [i % 2 ? 'barrel' : 'crate', { at: [-2.4, 0.9 + (i % 2) * 0.4] }],
      ],
      寝床: [
        ['cot', { at: [2.1, 1.6 + (i % 2) * 0.2] }],
        i % 3 ? ['cot', { at: [0.5, 1.7] }] : ['chest', { at: [0.3, 2.4] }],
        ['stool', { at: [-1.2 - (i % 2) * 0.8, 2.4] }],
      ],
      見張りの部屋: [
        i % 2
          ? ['brazier', { at: [0.4, 0.8], called: '', lit: i < 3 }]
          : ['bench', { at: [0, 2.4] }],
        [
          'crate',
          { at: [2.3, 1.9 - (i % 2) * 0.4], table: 'soldier', top: ['candle'], lit: i === 0 },
        ],
      ],
    }),
  )
  s.seat(
    'tower/armored',
    'armored',
    { ...inside(t.towers[0]!.rooms[1]!, 0.6, 0.4), turn: 1 },
    { routine: 'stand' },
  )
  s.seat(
    'tower/run',
    'runner',
    { ...inside(t.towers[1]!.rooms[0]!, 0.6, 0.4), turn: 1 },
    { mood: 'asleep' },
  )
  s.seat(
    'tower/ghoul',
    'ghoul',
    { ...inside(t.towers[5]!.rooms[0]!, 0.5, 0), turn: 1 },
    { routine: 'eat' },
  )
  s.seat(
    'tower/ghoul2',
    'ghoul',
    { ...inside(t.towers[7]!.rooms[1]!, 0.5, 0), turn: 1 },
    { mood: 'hidden' },
  )
  for (const [id, h] of [
    ['west', t.west],
    ['east', t.east],
  ] as const)
    dwell(s, `gate/${id}`, h, {
      番所: ['stool', ['crate', { table: 'soldier', top: ['candle'], lit: id === 'west' }]],
      巻き上げの部屋: ['winch', ['weaponRack', {}], ['chest', {}]],
      詰所: [
        'cot',
        'cot',
        ['tableRound', { middle: true, called: '', top: ['pots', 'candle'], lit: id === 'west' }],
        ['crate', { table: 'larder' }],
      ],
    })
  s.seat(
    'gate/west',
    'armored',
    { ...inside(roomOf(t.west, '番所'), 0, 0.4), turn: 1 },
    { routine: 'stand', when: '!heartOpen' },
  )
  s.seat(
    'gate/east',
    'walker',
    { ...inside(roomOf(t.east, '詰所'), 0.6, 0.8), turn: 1 },
    { routine: 'sit' },
  )
}
