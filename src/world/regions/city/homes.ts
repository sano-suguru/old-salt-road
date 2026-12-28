import { furnish, type Fits, type Rooms } from '../../lay/inside.ts'
import { partOf, type Chamber, type House, type Lay, type Site } from '../../site.ts'
import { quarter } from './ground.ts'

// 通りに面した家。x, y は正面の中央、face は正面の向く方位（度。0が東、90が手前）。
export type Lot = Lay & Parameters<Site['house']>[4]
export function lot(
  s: Site,
  part: string,
  name: string,
  x: number,
  y: number,
  face: number,
  o: Lot = {},
): House {
  const a = (face * Math.PI) / 180,
    deep = partOf(part).hi[1]
  return s.house(part, name, x - Math.cos(a) * deep, y - Math.sin(a) * deep, {
    turn: a - quarter,
    ...o,
  })
}
// 部屋の中の一点。dx, dy は世界の向きで測る。
export const inside = (r: Chamber, dx = 0, dy = 0) => ({
  layer: 0,
  x: r.cx + dx,
  y: r.cy + dy,
  z: r.z,
})
export const roomOf = (h: House, name: string) => {
  const r = h.rooms.find((v) => v.name === name)
  if (!r) throw Error(`部屋がありません: ${h.name} ${name}`)
  return r
}
// 都の家に多い部屋の備え。家ごとの違いは、呼ぶ側で部屋を指定して置き換える。
const usual: Readonly<Record<string, readonly Fits[]>> = {
  台所: [
    ['hearth', ['table', { middle: true, called: '', top: ['pots'] }], 'cupboard'],
    ['stove', 'cupboardOpen', ['barrel', {}]],
  ],
  寝室: [
    ['bed', 'wardrobe', 'rug'],
    ['bed', ['chest', {}], ['cradle', { called: '' }]],
  ],
  居間: [
    [
      ['tableRound', { middle: true, called: '', top: ['candle'] }],
      'chair',
      'shelfBooks',
      'painting',
    ],
    [['table', { middle: true, called: '' }], 'chairBroken', ['shelf', {}], 'curtain'],
  ],
  土間: [
    [['tableLong', { middle: true, called: '', top: ['pots'] }], ['crate', {}], 'bench'],
    ['crate', ['barrel', {}], 'stool'],
  ],
  物置: [
    [['crate', {}], ['barrel', {}], 'broom'],
    [
      ['sacks', {}],
      ['crateOpen', {}],
    ],
  ],
}
// 指定のない部屋を、置き場の少ない部屋から順に、上の備えで埋める。
export function dwell(s: Site, id: string, house: House, rooms: Rooms) {
  const r = s.random(`usual/${id}`),
    all: Record<string, Fits> = {}
  for (const v of house.rooms) {
    const own = rooms[v.name] ?? undefined
    if (own) continue
    const list = usual[v.name]
    if (list) all[v.name] = r.pick(list).filter((f) => f !== 'broom')
  }
  return furnish(s, id, house, { ...all, ...rooms })
}
export function homes(s: Site) {
  main(s)
  north(s)
  west(s)
  south(s)
}
// 西の門から市場への大通り。
function main(s: Site) {
  const toll = lot(s, 'cityH', '通行札の家', 918.9, 323.8, -21)
  dwell(s, 'toll', toll, {
    広い土間: [
      [
        'desk',
        { called: '通行札の机', top: ['candle', 'book'], fixed: ['coin*14'], note: 'curfew' },
      ],
      'bench',
      'bench',
      ['weaponRack', {}],
    ],
    書斎: [['shelfBooks', {}], ['desk', { called: '' }], 'chair'],
    衣装部屋: [['wardrobe', { fixed: ['cloak'] }]],
    主人の寝室: ['bed', ['chest', { table: 'treasure' }], 'rug'],
  })
  s.seat(
    'toll/stand',
    'walker',
    { ...inside(toll.rooms[0]!, 1, 0.4), turn: 0 },
    { routine: 'stand' },
  )
  // 蝋燭屋。売れ残りの蝋が、棚から床まで流れている。
  const chandler = lot(s, 'cityC', '蝋燭屋', 922.2, 334, -21, { look: 'red' })
  dwell(s, 'chandler', chandler, {
    店: [
      ['tableLong', { middle: true, called: '', top: ['candles', 'candle'] }],
      ['shelf', { called: '蝋燭の棚', fixed: ['candle*5', 'tallow*3'] }],
      ['candelabra', {}],
    ],
    作業場: [
      ['cauldron', { called: '' }],
      ['workbench', { fixed: ['tallow*2', 'cloth'] }],
      'bucket',
    ],
    屋根裏: [['straw', {}], ['chest', {}], ['crate', {}], 'clothLine'],
  })
  s.seat('chandler/rat', 'rat', inside(roomOf(chandler, '作業場')))
  s.seat('chandler/rat2', 'rat', inside(roomOf(chandler, '作業場'), 0.4, 0.5))
  // 仕立屋。昼は裁ち台のそばに立ち、夜になると遺体を拾いに外へ出る。
  const tailor = lot(s, 'cityB', '仕立屋', 930.1, 349.8, -33, { look: 'teal' })
  dwell(s, 'tailor', tailor, {
    土間: [
      [
        'tableLong',
        { middle: true, called: '裁ち台', fixed: ['cloth*4', 'needle'], top: ['candle'] },
      ],
      'mirror',
      ['wardrobeOpen', {}],
    ],
    台所: ['hearth', 'stool'],
    下宿人の部屋: ['cot', ['chest', { table: 'chest' }], 'chair'],
  })
  s.seat('tailor/fit', 'tailor', { ...inside(roomOf(tailor, '土間'), 1.2, 2.2), turn: 2.4 })
  // 前の夜に縫い上げて、店の前へ置いた体。
  s.seat('tailor/sewn', 'sewn', { ...s.at(937, 351.6), turn: 0.7 }, { mood: 'corpse' })
  s.seat(
    'tailor/run',
    'runner',
    { ...inside(roomOf(tailor, '下宿人の部屋')), turn: 1 },
    { mood: 'asleep' },
  )
  // 傾いた宿屋。旅人の荷だけが、寝台の脇に残る。
  const inn = lot(s, 'cityE', '傾いた宿屋', 924, 323, 159, { look: 'red' })
  dwell(s, 'leaning', inn, {
    台所: [
      'hearth',
      ['table', { middle: true, called: '', top: ['stew', 'breadMoldy'] }],
      ['cupboard', { table: 'larder' }],
    ],
    土間: ['bench', ['barrel', { called: '酒樽' }], 'tableRound'],
    廊下: ['painting'],
    寝室: [
      'cot',
      'cot',
      'bed',
      ['sack', { called: '旅人の荷', fixed: ['bandage', 'coin*6', 'whetstone'] }],
    ],
  })
  s.seat(
    'leaning/pair',
    'paired',
    { ...inside(roomOf(inn, '寝室'), 0.6, 0), turn: 2 },
    { mood: 'asleep' },
  )
  const dyer = lot(s, 'cityJ', '染物屋', 928, 334.5, 156)
  dwell(s, 'dyer', dyer, {
    土間: [
      ['washtub', { called: '' }],
      ['shelf', { fixed: ['cloth*3'] }],
    ],
    薪置き場: ['woodpile'],
    寝床: ['cot', ['basket', {}]],
    織り子の部屋: ['loom', ['chest', {}], 'stool'],
  })
  s.seat(
    'dyer/weave',
    'walker',
    { ...inside(roomOf(dyer, '織り子の部屋')), turn: 0 },
    { routine: 'weave' },
  )
}
// 組合の館の裏と、北の屋敷町。
function north(s: Site) {
  // 屋根の道。三つの家の屋上を、綱と板の橋でつなぐ。
  const drug = lot(s, 'cityF', '薬種問屋', 946.6, 348.4, 90, { look: 'red' })
  dwell(s, 'drug', drug, {
    厨房: ['stove', ['herbShelf', { called: '薬棚', fixed: ['bandage', 'salve'] }]],
    客間: [
      ['tableLong', { middle: true, called: '', top: ['bottleBlood', 'herb'] }],
      ['herbShelf', {}],
      ['shelf', {}],
    ],
    織物の部屋: [
      ['dryingRack', {}],
      ['crate', {}],
    ],
  })
  const draper = lot(s, 'cityK', '織物問屋', 961, 347.6, 90, { look: 'fortress' })
  dwell(s, 'draper', draper, {
    厨房: ['hearth', ['cupboard', {}]],
    客間: [
      ['tableRound', { middle: true, called: '', top: ['candle'] }],
      'chair',
      'chair',
      'painting',
    ],
    織物の部屋: ['loom', ['shelf', { fixed: ['cloth*3', 'needle'] }]],
  })
  const priest = lot(s, 'cityL', '司祭の家', 975.4, 346.8, 90, { look: 'plain' })
  dwell(s, 'priest', priest, {
    厨房: ['stove', ['cupboard', { fixed: ['bread', 'cheese', 'waterskin'] }]],
    客間: [
      ['lectern', { called: '' }],
      'shelfBooks',
      ['tableRound', { middle: true, called: '', note: 'priest' }],
      'chair',
    ],
    寝室: ['bed', ['wardrobe', { fixed: ['cloak', 'candle*2'] }], ['candles', { lit: true }]],
    織物の部屋: [['chest', { table: 'altar' }], 'mirror'],
  })
  s.seat('draper/run', 'runner', { ...inside(roomOf(draper, '客間')), turn: 1 }, { mood: 'asleep' })
  s.seat(
    'drug/walk',
    'walker',
    { ...inside(roomOf(drug, '客間'), 0.8, 0.6), turn: 3 },
    { routine: 'tend' },
  )
  s.seat(
    'priest/pray',
    'walker',
    { ...inside(roomOf(priest, '寝室'), 1.4, 0.8), turn: 0.3 },
    { routine: 'pray' },
  )
  // 写字生の家。同じ文を、紙がなくなった後も壁に書き続けた。
  const scribe = lot(s, 'cityG', '写字生の家', 944.6, 334, 90, { look: 'teal' })
  dwell(s, 'scribe', scribe, {
    工房: [
      ['desk', { called: '写字台', top: ['candle', 'book'], note: 'scholar' }],
      'shelfBooks',
      ['bookPile', { called: '' }],
      'chair',
    ],
    戸口の間: [['basket', { called: '' }]],
    子どもの部屋: ['cot'],
    職人の寝床: ['cot', ['chest', {}]],
  })
  const clerk = lot(s, 'cityB', '役人の家', 954.8, 333.4, 90, { look: 'red' })
  dwell(s, 'clerk', clerk, {
    土間: [
      ['desk', { called: '役人の机', fixed: ['coin*11'], top: ['book'] }],
      'chair',
      ['weaponRack', {}],
      'rug',
    ],
    台所: ['hearth', ['cupboard', { table: 'larder' }]],
    下宿人の部屋: ['cot', ['crate', {}]],
  })
  s.seat(
    'clerk/sit',
    'walker',
    { ...inside(roomOf(clerk, '居間'), 0.6, 0.4), turn: 2 },
    { routine: 'sit' },
  )
  s.seat(
    'clerk/lodger',
    'lodger',
    { ...inside(roomOf(clerk, '下宿人の部屋'), 0.7, 0.9), turn: 3 },
    { mood: 'ceiling' },
  )
  s.post(
    'clerk/lodger',
    'sign',
    '下宿人の寝床',
    inside(roomOf(clerk, '下宿人の部屋'), -0.3, -0.6),
    {
      text: '家賃は先の月まで払ってある。寝床は冷たく、天井の漆喰に手と足の跡が並んでいる。',
      reach: 1.7,
    },
  )
  // 閉ざされた屋敷。戸は内側から閂が下り、裏窓だけが割れている。
  const manor = lot(s, 'cityC', '閉ざされた屋敷', 966.4, 333.6, 92, {
    doors: { 0: { bar: -1 } },
  })
  dwell(s, 'manor', manor, {
    店: [
      ['tableLong', { middle: true, called: '', top: ['pots', 'bread', 'candle'] }],
      'chair',
      'chair',
      ['cupboard', { table: 'larder' }],
    ],
    作業場: [
      ['organ', { called: '' }],
      ['stool', {}],
    ],
    寝室: ['bedRich', ['wardrobe', { table: 'treasure' }]],
    居間: [
      ['chest', { table: 'treasure', lock: 'manor' }],
      'painting',
      'mirror',
      ['tableRound', { middle: true, called: '鍵の載った卓', fixed: ['ring'] }],
    ],
    屋根裏: ['straw', ['crate', { fixed: ['bow', 'arrow*8'] }], ['chest', {}]],
  })
  for (const [i, dx, dy] of [
    [0, -1.6, 0.9],
    [1, 0.2, 1.1],
    [2, 1.4, -0.8],
  ] as const)
    s.seat(
      `manor/table${i}`,
      'walker',
      { ...inside(roomOf(manor, '店'), dx, dy), turn: -dy * 1.5 },
      { routine: 'sit' },
    )
}
// 西の城壁の内側。日の当たらない貧しい町。
function west(s: Site) {
  const cooper = lot(s, 'cityI', '桶屋の長屋', 911.8, 351, 4, { look: 'red' })
  dwell(s, 'cooper', cooper, {
    桶職人の土間: [
      ['crate', { called: '桶職人の道具箱', fixed: ['hammer', 'nails*9'] }],
      ['barrel', {}],
    ],
    物置: [['crate', { table: 'tools' }]],
    洗い場: ['washtub', 'bucket'],
    寝室: ['cot', 'stool'],
    針子の部屋: [
      ['tableRound', { called: '' }],
      ['basket', { fixed: ['needle', 'cloth*2'] }],
      'cot',
    ],
    台所: ['stove', ['cupboard', {}]],
    寝床: ['cot', 'cot'],
  })
  s.seat(
    'cooper/crawl',
    'crawler',
    { ...inside(roomOf(cooper, '洗い場')), turn: 1 },
    { mood: 'hidden' },
  )
  const weaver = lot(s, 'cityJ', '織り子の家', 912, 365, -8, { look: 'teal' })
  dwell(s, 'weaver', weaver, {
    土間: ['hearth', ['table', { at: [-0.75, -0.05], called: '' }], ['basket', {}]],
    薪置き場: [['crate', {}]],
    寝床: ['cot'],
    織り子の部屋: ['loom', 'spinningWheel', ['chest', { fixed: ['cloth*4'] }]],
  })
  s.seat('weaver/run', 'runner', { ...inside(roomOf(weaver, '居間')), turn: 2 }, { mood: 'asleep' })
  const burnt = lot(s, 'cityH', '焼け残りの家', 919, 360.5, 178, { look: 'mine' })
  dwell(s, 'burnt', burnt, {
    広い土間: [
      'chairBroken',
      ['bones', { called: '' }],
      ['crateOpen', { table: 'dead' }],
      'stainB',
    ],
    書斎: [
      ['bookPile', { called: '' }],
      ['desk', { called: '焦げた机', fixed: ['firepot*2'] }],
    ],
    衣装部屋: [['chest', {}]],
    主人の寝室: [
      ['bed', {}],
      ['chest', {}],
    ],
  })
  s.seat(
    'burnt/ghoul',
    'ghoul',
    { ...inside(burnt.rooms[0]!, 0.4, 0), turn: 1 },
    { routine: 'eat' },
  )
  const tiler = lot(s, 'cityC', '瓦職人の家', 912.4, 379.6, 2, { look: 'red' })
  dwell(s, 'tiler', tiler, {
    店: [
      ['tableLong', { middle: true, called: '' }],
      ['crate', { table: 'tools' }],
      ['ladder', { called: '' }],
    ],
    作業場: [
      ['workbench', { fixed: ['rope', 'hook'] }],
      ['potShards', { called: '' }],
    ],
    屋根裏: ['straw', ['chest', { fixed: ['boots'] }]],
  })
  // 運河の北岸。
  const boatman = lot(s, 'cityA', '船頭の家', 919, 389, 90, { look: 'red' })
  dwell(s, 'boatman', boatman, {
    店: [
      ['oar', { called: '' }],
      ['barrel', { fixed: ['fishingRod', 'lure*2'] }],
      ['ropeCoil', {}],
    ],
    台所: ['hearth', ['basket', { fixed: ['fish'] }]],
    居間: [['tableRound', { middle: true, called: '' }], 'stool'],
    徒弟の寝室: ['cot', ['basket', {}]],
  })
  const miller = lot(s, 'cityE', '粉屋', 928, 389.4, 92, { look: 'teal' })
  dwell(s, 'miller', miller, {
    台所: [
      'hearth',
      ['sacks', { called: '小麦粉の袋', fixed: ['grain*4'] }],
      ['table', { middle: true, called: '', top: ['bread'] }],
    ],
    土間: [
      ['sacks', {}],
      ['sack', {}],
      ['crate', {}],
    ],
    廊下: ['painting'],
    寝室: ['bed', 'cot', ['wardrobe', {}], 'rug'],
  })
  for (let i = 0; i < 3; i++)
    s.seat(`miller/rat${i}`, 'rat', inside(roomOf(miller, '土間'), 0.3 * i, 0.3))
  // 鐘楼が踏み抜く家。
  s.during('!crush1', () => {
    const changer = lot(s, 'cityD', '両替屋', 943, 389, 88, { look: 'red' })
    dwell(s, 'changer', changer, {
      帳場: [
        ['desk', { called: '両替の台', fixed: ['coin*22'], top: ['candle'] }],
        ['chest', { lock: 'changer', table: 'treasure' }],
        'chair',
      ],
      台所: ['stove', ['cupboard', {}]],
      書き物部屋: [['desk', { called: '' }], 'shelfBooks'],
    })
    s.seat(
      'changer/count',
      'walker',
      { ...inside(changer.rooms[0]!, 1, 0), turn: 2 },
      { routine: 'sit' },
    )
  })
}
// 運河の南と、東の広場。
function south(s: Site) {
  const laundry = lot(s, 'cityI', '染み抜きの長屋', 919, 409, 80, { look: 'mine' })
  dwell(s, 'laundry', laundry, {
    桶職人の土間: ['washtub', ['barrel', {}]],
    物置: [['sacks', {}]],
    洗い場: ['washtub', ['basket', { fixed: ['cloth*3'] }]],
    寝室: ['cot', ['chest', {}]],
    針子の部屋: ['spinningWheel', 'cot', 'stool'],
    台所: ['stove', ['cupboard', { table: 'larder' }]],
    寝床: ['cot', ['basket', {}]],
  })
  s.seat(
    'laundry/wash',
    'walker',
    { ...inside(roomOf(laundry, '洗い場'), 0.5, 0.6), turn: 2 },
    { routine: 'tend' },
  )
  s.seat('laundry/hand', 'hand', inside(roomOf(laundry, '寝床')))
  // 鐘撞きの家。耳を潰した跡と、数えた印。
  const ringer = lot(s, 'cityA', '鐘撞きの家', 962, 410, 90, { look: 'red' })
  dwell(s, 'ringer', ringer, {
    店: [
      ['ropeCoil', { called: '' }],
      ['bellHammer', { called: '' }],
      ['shelf', { fixed: ['rope*2'] }],
    ],
    台所: ['hearth', ['basket', {}]],
    居間: [['tableRound', { middle: true, called: '' }], 'stool', 'painting'],
    寝室: ['bed', ['chest', { fixed: ['tallow*2', 'cloth*2'] }]],
  })
  s.post(
    'ringer',
    'sign',
    '壁の刻み',
    { ...inside(roomOf(ringer, '寝室'), 0, 0.9) },
    {
      text: '夜ごとに鐘の鳴った数を刻んである。最後の夜だけ、数ではなく「歩いた」と彫ってある。',
    },
  )
  const store = lot(s, 'warehouse', '運河の倉庫', 974, 409.4, 90)
  dwell(s, 'store', store, {
    帳場: [
      ['desk', { called: '荷の帳面', fixed: ['coin*9'], top: ['book'] }],
      'stool',
      ['shelf', {}],
    ],
    荷揚げ場: [
      ['crate', {}],
      ['crate', {}],
      ['barrel', {}],
      ['barrel', {}],
      ['sacks', {}],
    ],
    荷の棚: [['crate', { table: 'soldier' }], ['crate', {}], ['sacks', {}], 'ropeCoil'],
  })
  s.seat(
    'store/bloated',
    'bloated',
    { ...inside(roomOf(store, '荷揚げ場'), 1, 0), turn: 1 },
    { routine: 'carry' },
  )
  s.seat(
    'store/run',
    'runner',
    { ...inside(roomOf(store, '荷の棚'), 2, 0.5), turn: 3 },
    { mood: 'asleep' },
  )
  const salter = lot(s, 'cityJ', '塩屋', 988, 409, 94, { look: 'teal' })
  dwell(s, 'salter', salter, {
    土間: [
      ['barrel', { called: '塩漬けの樽', fixed: ['meatDried*3'] }],
      ['barrel', {}],
      ['table', { middle: true, called: '' }],
    ],
    薪置き場: ['woodpile'],
    寝床: ['cot'],
    織り子の部屋: ['straw', ['wardrobe', {}]],
  })
  const fisher = lot(s, 'cityH', '網元の家', 1009, 405.6, 96, { look: 'red' })
  dwell(s, 'fisher', fisher, {
    広い土間: [['barrel', { table: 'fisher' }], 'bench'],
    書斎: [
      ['desk', { called: '' }],
      ['chest', {}],
    ],
    衣装部屋: [['wardrobe', {}]],
    主人の寝室: ['bed', 'rug'],
  })
  s.seat('fisher/pair', 'paired', { ...inside(fisher.rooms[0]!, 0, 0.6), turn: 1 }, {})
  const tanner = lot(s, 'cityJ', '皮なめしの家', 1019.6, 406.4, 100, { look: 'plain' })
  dwell(s, 'tanner', tanner, {
    土間: [
      ['dryingRack', {}],
      ['barrel', { fixed: ['leather*3'] }],
    ],
    薪置き場: [['crate', {}]],
    寝床: ['cot'],
    織り子の部屋: ['straw', ['chest', { fixed: ['gambeson'] }]],
  })
  s.seat('tanner/ghoul', 'ghoul', { ...inside(tanner.rooms[0]!), turn: 2 }, { mood: 'hidden' })
  const mason = lot(s, 'cityA', '石工の家', 1013.4, 344.6, 108, { look: 'teal' })
  dwell(s, 'mason', mason, {
    店: [
      ['workbench', { fixed: ['pickaxe'] }],
      ['crate', { table: 'tools' }],
    ],
    台所: ['hearth', ['basket', {}]],
    居間: [['table', { called: '' }], 'stool'],
    徒弟の寝室: ['cot', 'cot'],
  })
  s.during('!crush2', () => {
    const player = lot(s, 'cityB', '楽師の家', 1012, 388.4, 90, { look: 'red' })
    dwell(s, 'player', player, {
      土間: [
        ['bench', {}],
        ['tableRound', { middle: true, called: '', top: ['bottles'] }],
        ['chest', { fixed: ['coin*8', 'candle*2'] }],
      ],
      台所: [['cupboard', {}]],
      下宿人の部屋: ['cot', ['basket', {}]],
    })
    s.seat(
      'player/lodger',
      'lodger',
      { ...inside(roomOf(player, '下宿人の部屋'), 0.4, -0.8), turn: 1 },
      { mood: 'ceiling' },
    )
  })
  s.during('!crush3', () => {
    const hostel = lot(s, 'cityE', '巡礼の宿', 1022.6, 371, 180, { look: 'fortress' })
    dwell(s, 'hostel', hostel, {
      台所: ['hearth', ['cauldron', { called: '' }], ['cupboard', { table: 'larder' }]],
      土間: ['bench', ['barrel', {}]],
      廊下: ['painting'],
      寝室: [
        'cot',
        'cot',
        ['chest', { at: [3.6, 0.95], turn: Math.PI / 2, fixed: ['bandage*2', 'whiteStone'] }],
      ],
    })
    s.seat(
      'hostel/pray',
      'walker',
      { ...inside(roomOf(hostel, '寝室')), turn: 3.1 },
      { routine: 'pray' },
    )
    s.seat(
      'hostel/pray2',
      'walker',
      { ...inside(roomOf(hostel, '寝室'), 0.5, 1.2), turn: 3.1 },
      { routine: 'pray' },
    )
  })
}
