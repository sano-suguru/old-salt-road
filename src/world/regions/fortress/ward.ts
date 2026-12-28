import { furnish } from '../../lay/inside.ts'
import { grove, things } from '../../lay/outside.ts'
import type { House, Pos, Site } from '../../site.ts'
import { quarter, seat } from './land.ts'
import type { Tower, Towers } from './walls.ts'

type Room = House['rooms'][number]
export const inside = (r: Room, dx = 0, dy = 0): Pos => ({
  layer: 0,
  x: r.cx + dx,
  y: r.cy + dy,
  z: r.z,
})
// 眼の光を返す鏡。伏せた向きから、眼へ向け直せる。
export const glasses = [
  { id: 1, x: 1204.6, y: 191.6 },
  { id: 2, x: 1180, y: 196.4 },
  { id: 3, x: 1193.6, y: 173.4 },
] as const
export const toEye = (p: { x: number; y: number }) => Math.atan2(seat.y - p.y, seat.x - p.x)
// 光よけの衝立。眼のある方へ板を向け、列になって門から本丸まで続く。
const screens = [
  [1186.4, 199.4],
  [1181.6, 191.4],
  [1176.6, 186.8],
  [1171.4, 180.6],
  [1166.4, 175.6],
  [1198.6, 200.4],
  [1206, 197.4],
  [1190, 176.6],
  [1187.6, 170.6],
] as const
export function ward(s: Site, towers: Towers) {
  barracks(s)
  stable(s)
  chapel(s)
  posts(s, towers)
  yard(s)
}
function yard(s: Site) {
  for (const [x, y] of screens)
    s.put('mantlet', x, y, { turn: Math.atan2(seat.y - y, seat.x - x) - quarter })
  for (const g of glasses) {
    const turn = toEye(g),
      flag = `fortressGlass${g.id}`,
      gone = `fortressCrack${g.id}`
    s.put('mirrorStand', g.x, g.y, { turn: turn + 2.2, when: `!${flag}` })
    s.put('mirrorStand', g.x, g.y, { turn, when: flag })
    s.put('potShards', g.x + Math.cos(turn) * 1.5, g.y + Math.sin(turn) * 1.5, { when: gone })
    const back = s.at(g.x - Math.cos(turn) * 1.2, g.y - Math.sin(turn) * 1.2)
    s.post(`glass${g.id}`, 'act', '光を返す鏡', back, {
      reach: 1.9,
      when: `!${flag}`,
      data: {
        verb: '鏡を眼の方へ回す',
        time: 70,
        sets: { [flag]: 1 },
        sound: 'winch',
        loud: 9,
        say: '鏡が眼を向いた。光がここへ来れば、眼へ返る',
      },
    })
    s.post(`glassed${g.id}`, 'sign', '光を返す鏡', back, {
      reach: 1.9,
      when: gone,
      text: '鏡は放射状に割れている。もう光を返さない。',
    })
  }
  // 並木のように続いていた柱。何本かは折れて、影が途切れている。
  things(s, [
    ['bonePillar', 1188.4, 193.4, 0.1],
    ['bonePillar', 1196, 191.6, 0.4],
    ['bonePillar', 1186.4, 184.6, 0.2],
    ['bonePillar', 1194.4, 182.4, 0.7],
    ['bonePillar', 1182, 178.4, 0.3],
    ['boneSpur', 1201.4, 184.6, 0.6],
    ['wallA', 1199.4, 188.4, -0.35],
    ['wallA', 1173, 190.6, 0.5],
    ['wallA', 1180.6, 171.6, 0.75],
    ['saint', 1168.4, 186.2, 0.4],
    ['scree', 1200.6, 189.8, 0.4, { size: 0.7 }],
    ['scree', 1174.4, 191.6, 1.4, { size: 0.6 }],
    ['wellFort', 1191.6, 186.6, 0],
    ['bucket', 1189.9, 187.4, 0],
    ['trough', 1193.6, 188.4, 0.2],
    ['prisonShaft', 1163.6, 183.4, 0],
    ['stocks', 1167.4, 181.6, 0.3],
    ['gibbet', 1160.2, 186.4, 0.4],
    ['hangedCage', 1160.4, 179.8, 0.9],
    ['chopBlock', 1166.8, 184.6, 0.8],
    ['stainD', 1166.6, 184.8, 0.4],
    ['handcart', 1171.4, 194, 0.3],
    ['spearRow', 1177, 201.6, 0],
    ['archeryButt', 1160, 197, quarter],
    ['archeryButt', 1160, 199.6, quarter],
    ['weaponRack', 1163, 203.4, Math.PI],
    ['brazierIron', 1189, 202.4, 0, { lit: true }],
    ['brazierIron', 1196, 202.6, 0, { lit: true }],
    ['brazierIron', 1178.6, 167.4, 0, { lit: true }],
    ['brazierIron', 1171.4, 167.4, 0, { lit: true }],
    ['brazierIron', 1168.8, 204, 0, { lit: true }],
    ['bannerTorn', 1171, 165.6, 0],
    ['bannerTorn', 1179.2, 165.6, 0],
    ['bench', 1184.4, 188.4, 0.2],
    // 骨の門への道を空けて、東棟の壁際に寄せる。
    ['barrel', 1188.3, 163.8, 0],
    ['barrel', 1189.2, 163.7, 0],
    ['crate', 1190.2, 163.9, 0.1],
    ['cartOverturned', 1197.4, 195.6, 0.5],
    ['corpseCloth', 1195.4, 197.4, 0.8],
    ['corpseHeap', 1189.4, 180, 0.5],
    ['corpseCloth', 1198, 180.4, 1.1],
    ['corpseCloth', 1184.6, 175.4, 2.1],
    ['bones', 1201.6, 179.6, 0.3],
    ['skulls', 1192.4, 176.4, 0.4],
    ['catapult', 1216.4, 176.6, 0.2],
    ['heap', 1220, 180, 0.4, { size: 0.7 }],
    ['oakDead', 1217.4, 168.4, 0.8, { size: 0.8 }],
    ['chainPost', 1189.4, 206, 0],
    ['wagonWreck', 1206.2, 203.6, 0.1],
    ['graveMark', 1207.2, 184.6, 0.2],
    ['gravestoneA', 1208, 187.4, 0.1],
    ['graveMound', 1207.6, 186.2, 0.2],
    ['candles', 1208.2, 188.6, 0, { lit: true }],
  ])
  s.post('well', 'well', '城の井戸', s.at(1191.6, 187.1), { reach: 2.6 })
  s.store('heap', '荷車から落ちた箱', s.at(1197.4, 195.6), {
    fixed: ['plank*3', 'nails*8'],
    reach: 2.4,
  })
  s.put('note', 1186.9, 200.5, {})
  s.post('screen', 'sign', '衝立の裏の貼り紙', s.at(1186, 200.6), {
    text: '「門から本丸まで、衝立は五枚。光が過ぎてから、次の衝立まで走る。立ち止まって見るな。見た者は、見られる」',
    reach: 1.9,
  })
  s.post('graves', 'sign', '新しい墓', s.at(1208, 187.9), {
    text: '墓標の名が「一の番」から「六の番」まで並ぶ。七つ目の穴は、内側から掘り返してある。',
    reach: 2,
  })
  s.post('block', 'sign', '首切り台', s.at(1166.8, 184.6), {
    text: '台の横に、磨いた兜が並ぶ。兜の数は、置かれた首より多い。「光に当たった者は、首を外して番に戻す」',
    reach: 2,
  })
  s.post('pillar', 'sign', '折れた柱', s.at(1186.4, 185.8), {
    text: '柱は、岩から削り出したのではない。岩から生えたまま、上だけを削ってある。',
    reach: 1.8,
  })
  // 中庭の死者。衝立の裏を、生前の番の順に歩く。
  const walk = (id: string, kind: string, ...rounds: readonly (readonly [number, number])[]) =>
    s.seat(
      id,
      kind,
      { ...s.at(rounds[0]![0], rounds[0]![1]), turn: 0 },
      { rounds: rounds.map(([x, y]) => ({ x, y })) },
    )
  const still = (id: string, kind: string, x: number, y: number, turn: number, routine = 'stand') =>
    s.seat(id, kind, { ...s.at(x, y), turn }, { routine })
  walk('patrol1', 'armored', [1185.4, 201], [1181, 193], [1175.6, 188.4], [1170.4, 182.4])
  walk('patrol2', 'armored', [1205.4, 199.2], [1212, 203.2], [1219.4, 199], [1220.4, 190])
  walk('water', 'walker', [1190.4, 189.4], [1184, 193], [1177.4, 193.4], [1163, 193.6])
  still('groom', 'walker', 1206.4, 201.2, 0.4, 'sweep')
  still('mourner', 'walker', 1206.6, 188.4, -quarter, 'pray')
  walk('head1', 'headless', [1165.4, 186.6], [1171.6, 183.6], [1168, 178], [1161.6, 177.6])
  walk('head2', 'headless', [1192, 180.8], [1186.8, 178], [1185.6, 171.4], [1191.6, 171.6])
  still('butt', 'walker', 1164.6, 198.4, Math.PI, 'stand')
  // 門の内側を、盾の列が塞ぐ。
  for (const [i, x] of [1190.8, 1191.9, 1193, 1194.1].entries())
    s.seat(`gate${i}`, 'armored', { ...s.at(x, 201.6), turn: quarter }, { band: 'gate' })
  const perch = (id: string, x: number, y: number, up: number, turn: number) =>
    s.seat(id, 'harpy', { ...s.at(x, y), z: s.at(x, y).z + up, turn })
  perch('harpy1', 1184.2, 209, 8.6, 1.4)
  perch('harpy2', 1222.6, 193, 7.4, 2.8)
  perch('harpy3', 1156, 168, 7.4, 0.4)
  perch('harpy4', 1196.6, 181.6, 7, 1.8)
  s.seat('wyvern', 'wyvern', { ...s.at(1186, 172), turn: 2 })
  s.seat('crow1', 'crow', { ...s.at(1190, 181.4), turn: 1 })
  s.seat('crow2', 'crow', { ...s.at(1188.6, 179), turn: 3 })
  grove(s, 'stones', 1189, 180, 32, ['boulder0', 'boulder1', 'boulder2', 'bones'], {
    n: 26,
    gap: 0.6,
    clump: 0.4,
  })
  grove(s, 'weeds', 1189, 180, 34, ['tallGrass', 'nettle', 'thistle', 'fern'], {
    n: 30,
    gap: 0.5,
    clump: 0.7,
    size: [0.7, 1],
  })
  s.zone('ward', 1190, 186, 15, { name: '城の中庭', wide: true })
}
// 兵舎。寝部屋では、非番の列が鎧のまま眠っている。
function barracks(s: Site) {
  const h = s.house('garrison', '兵舎', 1170, 198.2, { lit: true })
  furnish(s, 'garrison', h, {
    兵の食堂: [
      ['tableLong', { middle: true, called: '', top: ['stew', 'candle', 'bread'], lit: true }],
      ['hearth', { lit: true }],
      ['cupboard', { called: '兵の食器棚', fixed: ['bread*2', 'cheese'] }],
      'bench',
    ],
    兵の寝部屋: [
      'cot',
      'cot',
      'cot',
      ['chest', { called: '兵の衣装箱', fixed: ['cloth*2', 'coin*6', 'candle'] }],
      ['weaponRack', { called: '枕元の武器掛け', table: 'armoury' }],
    ],
    隊長の部屋: [
      ['desk', { called: '隊長の机', note: 'watch', top: ['candle'], lit: true }],
      ['bed', {}],
      ['chest', { called: '隊長の衣装箱', fixed: ['arrow*10', 'whetstone', 'tonic'] }],
    ],
  })
  const [mess, bunks, chief] = h.rooms
  s.seat('mess1', 'walker', { ...inside(mess!, -1, 0.9), turn: -0.6 }, { routine: 'sit' })
  s.seat('mess2', 'armored', { ...inside(mess!, 1, 1), turn: -2 }, { routine: 'sit' })
  for (let i = 0; i < 5; i++)
    s.seat(
      `bunk${i}`,
      'armored',
      { ...inside(bunks!, -2 + i, i % 2 ? 0.9 : -0.3), turn: quarter + i * 0.5 },
      { mood: 'asleep', band: 'bunk' },
    )
  s.post('bunks', 'sign', '寝台の札', inside(bunks!, -2, 1.2), {
    text: '寝台ごとに番の名が下がる。五の番の寝台には「起こすな。起こすなら、全員に謝れ」とある。',
    reach: 1.7,
  })
  s.seat(
    'chief',
    'headless',
    { ...inside(chief!, 0.4, 0.6), turn: quarter },
    { routine: 'stand', drops: ['ring'] },
  )
}
function stable(s: Site) {
  const h = s.house('stableFort', '馬屋', 1212.6, 198, {})
  furnish(s, 'stable', h, {
    馬屋: [
      ['trough', { called: '' }],
      ['hayBale', {}],
      ['hayBale', {}],
      ['bucket', {}],
    ],
    飼い葉置き場: [
      ['sacks', { called: '麦の袋', fixed: ['grain*4', 'apple*2'] }],
      ['crate', { called: '馬具の箱', fixed: ['leather*2', 'rope*2'] }],
    ],
  })
  things(s, [
    ['horseSkeleton', 1217.4, 203.2, 0.5],
    ['hayStack', 1220, 202, 0.4, { size: 0.8 }],
    ['lanternHook', 1208.4, 200.6, 0, { lit: true }],
  ])
  const [stall, store] = h.rooms
  s.seat('stable1', 'ghoul', { ...inside(stall!, 0.6, 0.4), turn: 2 }, { routine: 'eat' })
  s.seat('stable2', 'ghoul', { ...inside(stall!, -1.2, 0.8), turn: 0.6 }, { routine: 'eat' })
  s.seat('stableRat', 'rat', { ...inside(store!), turn: 0 })
}
// 骨の礼拝堂。祈る者は、襲われない限り顔を上げない。
function chapel(s: Site) {
  const h = s.house('chapelBone', '骨の礼拝堂', 1212.6, 186.2, {
    lit: true,
    doors: { 0: { open: true } },
  })
  furnish(s, 'chapel', h, {
    礼拝堂: [
      ['altar', { at: [0, -3.7], called: '祭壇', fixed: ['whiteStone*2', 'candle*3'], lit: true }],
      ['pew', { at: [-1.5, -0.4] }],
      ['pew', { at: [1.5, -0.4] }],
      ['pew', { at: [-1.5, 1.4] }],
      ['pew', { at: [1.5, 1.4] }],
      ['candelabra', { at: [-1.9, -3.4], lit: true }],
      ['candelabra', { at: [1.9, -3.4], lit: true }],
      ['candles', { at: [-2.4, 3.2], lit: true }],
      ['candles', { at: [2.4, 3.2], lit: true }],
    ],
    香部屋: [['chest', { called: '控え室の箱', fixed: ['salve', 'herb*2', 'bandage'] }]],
  })
  const [nave] = h.rooms
  for (const [i, dx, dy] of [
    [0, -1.6, 0.5],
    [1, 1.3, 0.5],
    [2, -1.2, 2.3],
  ] as const)
    s.seat(
      `prayer${i}`,
      'walker',
      { ...inside(nave!, dx, dy), turn: -quarter },
      { routine: 'pray' },
    )
  s.post('altar', 'sign', '祭壇の布', inside(nave!, 0, -2.6), {
    text: '布に縫い取りがある。「上の者の眠りを守る。眼は閉じておく。口は開けない」。眼の字だけ、糸がほどかれている。',
    reach: 1.8,
  })
  s.zone('chapel', 1212.6, 186.2, 5, { name: '骨の礼拝堂' })
}
// 門楼と塔の中。
function posts(s: Site, t: Towers) {
  furnish(s, 'gatehouse', t('gate'), {
    門番の部屋: [['chest', { called: '門番の箱', fixed: ['bolt*8', 'bandage', 'coin*5'] }]],
    松明の置き場: [
      ['crate', { called: '松明の箱', fixed: ['torch*4', 'tallow*2'] }],
      ['barrel', { called: '油の樽', fixed: ['tallow*3', 'firepot'] }],
    ],
    巻き上げ機の間: [
      ['winch', { middle: true, called: '' }],
      ['ropeCoil', {}],
      ['bench', {}],
      ['candles', { lit: true }],
      ['weaponRack', { called: '石弓の掛け台', fixed: ['bolt*10'] }],
    ],
  })
  const loft = t('gate').rooms[3]!
  s.post('winch', 'act', '跳ね橋の巻き上げ機', inside(loft, 0, 1.1), {
    reach: 2,
    data: {
      verb: '巻き上げ機を回して橋を下ろす',
      time: 110,
      sets: { fortressBridge: 1 },
      sound: 'winch',
      loud: 40,
      say: '跳ね橋が落ち、格子が上がった。荷車も通れる',
      done: '橋は下りている。',
    },
  })
  s.seat(
    'winch',
    'armored',
    { ...inside(loft, -2.6, 0.4), turn: 0 },
    { mood: 'asleep', drops: ['bandage'] },
  )
  const fit = (id: Tower, rooms: Parameters<typeof furnish>[3]) => furnish(s, id, t(id), rooms)
  fit('south1', {
    番兵の溜まり場: [['tableRound', { middle: true, called: '', top: ['candle'], lit: true }]],
    矢の置き場: [['crate', { called: '矢の箱', fixed: ['arrow*12'] }]],
    見張りの間: [['crate', { called: '見張りの箱', table: 'soldier' }]],
  })
  fit('west3', {
    番兵の溜まり場: [['barrel', { called: '塩漬けの樽', fixed: ['meatDried*2'] }]],
    矢の置き場: [['shelf', { called: '矢羽の棚', fixed: ['feather*4', 'wood*2'] }]],
    見張りの間: [['chest', { called: '見張りの衣装箱', fixed: ['cloak', 'waterskin'] }]],
  })
  fit('north3', {
    番兵の溜まり場: [['straw', { called: '' }]],
    矢の置き場: [['crate', { called: '火の壺の箱', fixed: ['firepot*2'] }]],
    見張りの間: [['desk', { called: '見張りの机', note: 'lookout', top: ['candle'], lit: true }]],
  })
  fit('east2', {
    番兵の溜まり場: [['barrel', { middle: true, called: '武具を差した樽', table: 'armoury' }]],
    矢の置き場: [['crate', { called: '太矢の箱', fixed: ['bolt*12'] }]],
    見張りの間: [['chest', { called: '見張りの荷', fixed: ['bread', 'tonic'] }]],
  })
  fit('west5', {
    武具の手入れ場: [
      ['grindstone', { called: '' }],
      ['shelf', { called: '手入れ道具の棚', fixed: ['whetstone*2', 'leather'] }],
    ],
    弓兵の寝床: ['cot', ['chest', { called: '弓兵の衣装箱', fixed: ['bow', 'arrow*8'] }]],
  })
  fit('east5', {
    武具の手入れ場: [
      ['workbench', { called: '武具の作業台', fixed: ['scrap*3', 'hammer'] }],
      ['armorStand', { called: '' }],
    ],
    弓兵の寝床: ['cot', ['crate', { called: '寝床の箱', table: 'soldier' }]],
  })
  // 戸を内側から塞いだまま、声だけが残っている塔。中へは城壁の上から下りる。
  fit('south5', {
    武具の手入れ場: [
      ['table', { called: '', top: ['candle'], lit: true }],
      ['chest', { called: '見習いの荷', fixed: ['bread', 'whiteStone', 'nails*6'] }],
    ],
    弓兵の寝床: [
      ['cot', { called: '' }],
      ['mirror', {}],
    ],
  })
  const cell = t('south5').rooms[0]!,
    door = t('south5').doors[0]!
  s.post(
    'novice',
    'knock',
    '塞がれた戸',
    { layer: 0, x: door.x + Math.cos(door.turn) * 0.5, y: door.y - 0.7, z: door.z },
    {
      text: '「交代か」と若い声がした。「鏡を三枚とも眼へ向ければ、眼は閉じる。……僕は、もう当たったから、開けない」',
      reach: 1.9,
    },
  )
  s.seat(
    'novice',
    'walker',
    { ...inside(cell, 0.6, 0.6), turn: -quarter },
    { mood: 'asleep', look: 'novice', drops: ['ring'] },
  )
  s.post('scratch', 'sign', '塔の壁の線', inside(cell, -1, 0.8), {
    text: '壁に日数の線が引いてある。二十八本目から、線は内側ではなく、壁の向こう側から付いている。',
    reach: 1.8,
  })
  // 城壁の上。通路の幅いっぱいに、番の者が立つ。
  const top = (id: string, kind: string, x: number, y: number, turn: number) =>
    s.seat(id, kind, { ...s.at(x, y, 6), turn }, { routine: 'stand' })
  top('wall1', 'armored', 1161.4, 206.9, 0)
  top('wall2', 'armored', 1155.3, 185, quarter)
  top('wall3', 'walker', 1168, 149, 0)
  top('wall4', 'armored', 1207, 149, Math.PI)
  top('wall5', 'armored', 1223.2, 161, quarter)
  s.put('ballista', 1200.4, 207.2, { up: 6, turn: quarter })
  s.put('brazierIron', 1161, 149, { up: 6, lit: true, size: 0.8 })
  s.put('brazierIron', 1215, 149, { up: 6, lit: true, size: 0.8 })
  s.store('ballista', '据え付けの石弓の箱', s.at(1202.6, 206.6, 6), {
    fixed: ['bolt*8'],
    reach: 1.8,
  })
  s.put('crate', 1202.8, 206.4, { up: 6, turn: 0.2, size: 0.8 })
}
