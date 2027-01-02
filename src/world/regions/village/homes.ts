import { furnish } from '../../lay/inside.ts'
import type { Site } from '../../site.ts'
import { dry, runs, tap, tower } from './tower.ts'

const quarter = Math.PI / 2
export const cellarHatch = { x: 450.6, y: 246.95 } as const
// 村の家。どの家にも、住んでいた人と、いなくなった理由の跡を残す。
export function homes(s: Site) {
  // 薬屋。リーゼが暮らしている、村で唯一灯りの絶えない家。
  const physic = s.house('physic', '薬屋', 424, 226, { lit: true })
  furnish(s, 'physic', physic, {
    店: [
      ['tableLong', { middle: true, called: '', top: ['bottleBlood', 'alembic', 'herb', 'book'] }],
      ['herbShelf', { called: '' }],
      ['herbShelf', { called: '薬棚', fixed: ['bandage', 'herb'] }],
      ['shelf', { called: '' }],
      ['candelabra', { lit: true }],
    ],
    台所: [
      ['hearth', { lit: true }],
      ['table', { middle: true, called: '', top: ['stew', 'bread'] }],
      ['cupboard', { called: '' }],
      ['barrel', { called: '' }],
      'chair',
      'chair',
    ],
    寝室: ['bed', ['cradle', { called: '' }], 'rug', 'painting'],
    薬の部屋: [
      ['cot', { at: [2.3, -1.1], turn: -quarter }],
      ['desk', { called: '', top: ['candle', 'book'], lit: true }],
      ['shelfBooks', {}],
      ['dryingRack', {}],
    ],
  })
  // 夜でも薬屋と分かるように、戸口の脇に灯りを提げ、薬草を干しておく。
  s.put('lanternPost', 422.5, 231.2, { lit: true })
  // 窓と戸口を空けて軒下へ寄せる。灯りは戸や広場の火鉢と一緒に手が届かない側に。
  s.put('herbRack', 427.3, 229.36, { lit: true })
  const [shop, kitchen, room, attic] = physic.rooms
  // 奥の寝台。リーゼから話を聞くまでは、中を見せない。
  const cot = s.items.findLast((i) => i.part === 'cot')!,
    child = { layer: 0, x: cot.x, y: cot.y, z: attic!.z }
  s.post('cot', 'sign', '奥の寝台', child, {
    when: '!lieseTold&!childGone',
    text: '厚い毛布が、仕切りの向こうに下げてある。端から、赤い光が細く漏れている。',
    reach: 1.9,
  })
  s.post('cot/told', 'sign', '奥の寝台', child, {
    when: 'lieseTold&!childGone',
    text: '毛布が、静かに上下している。枕元の瓶は、どれも空になっている。',
    reach: 1.9,
  })
  s.during('!childGone', () => {
    for (const dx of [-0.62, 0.62])
      s.put('curtain', cot.x + dx, cot.y + 0.72, { z: cot.z, turn: dx * 0.06 })
    for (const [dx, dy] of [
      [-1.5, 0.34],
      [-1.34, 0.12],
      [-1.44, -0.2],
    ] as const)
      s.put('bottleBlood', cot.x + dx, cot.y + dy, { z: cot.z })
  })
  s.during('childGone', () => {
    s.put('candles', child.x + 0.2, child.y, { z: cot.z + 0.5, lit: true })
    s.post('cot/gone', 'sign', '奥の寝台', child, {
      text: '毛布はきちんと畳んである。もう、赤い光はない。',
      reach: 1.9,
    })
  })
  const folk = (
    id: string,
    who: string,
    at: { cx: number; cy: number; z: number },
    dx: number,
    dy: number,
    turn: number,
    data: Record<string, unknown> = {},
  ) =>
    s.post(
      `${who}/${id}`,
      'place',
      '',
      { layer: 0, x: at.cx + dx, y: at.cy + dy, z: at.z },
      { turn, data: { who, in: 'home', ...data } },
    )
  folk('table', 'liese', shop!, 0.2, 1.4, -quarter, { routine: 'tend' })
  folk('shelf', 'liese', attic!, 0.3, 0.6, quarter, {})
  folk('hearth', 'liese', kitchen!, -0.6, 1.2, -quarter, {})
  folk('night', 'liese', kitchen!, 0.4, 1.3, -quarter, { night: true })
  folk('bed', 'liese', room!, 0.6, 0.4, quarter, { night: true })

  // 向かいの二階家。主人公が最初の夜を越す家で、必要な物が鍵なしで揃う。
  const inn = s.house('houseB', '向かいの二階家', 449, 245.6, { turn: Math.PI })
  // 暗い広場からも戸口が分かるように、灯りを提げておく。
  s.put('lampBlood', 452.6, 241.2, { turn: 0.2 })
  furnish(s, 'inn', inn, {
    // 台所は階段の口まで狭く、通り道を塞ぐ物は土間に置く。
    台所: ['hearth', 'lanternHook'],
    土間: [
      ['cupboard', { called: '食器棚', fixed: ['bread*2', 'waterskin*2', 'cheese'] }],
      ['crate', { called: '薪の箱', fixed: ['wood*6'], at: [1.95, 2.2] }],
      ['table', { at: [0, 0.87], called: '', top: ['candle', 'pots'], note: 'elsa1' }],
      ['chest', { called: '衣装箱', fixed: ['cloth*3', 'candle*2', 'flint'] }],
      // 前の持ち主が、毎晩帰って来て座る椅子。奥の戸口に背を向けている。
      ['chair', { at: [-1.12, 0.87], turn: 0 }],
    ],
    廊下: ['painting'],
    寝室: ['bed', ['wardrobe', { fixed: ['cloak'] }], ['candles', {}], 'rug'],
    子供部屋: ['cot', ['basket', { called: '' }], ['stool', {}]],
  })
  // 前の持ち主の印。戸口の敷石、床の上げ戸、床下の梯子の前に、同じ二羽の鳥がある。
  s.put('birdStone', 450.1, 241.9, {})
  s.put('floorHatch', cellarHatch.x, cellarHatch.y, { z: inn.rooms[0]!.z + 0.07 })
  s.post(
    'hatch',
    'sign',
    '床の上げ戸',
    { layer: 0, ...cellarHatch, z: inn.rooms[0]!.z },
    {
      when: '!open/pass/village/inn',
      text: '白い木で、二羽の鳥が嵌めてある。鍵穴の周りだけが、手の脂で黒い。毎日、誰かが開けていた。',
      reach: 1.5,
    },
  )
  // 農家。台所に家族の伝言が残り、床下から村の外へ抜けられる。
  const farm = s.house('houseF', '農家', 408.5, 226.5, { turn: 0.12 })
  furnish(s, 'farm', farm, {
    台所: [
      'hearth',
      ['tableLong', { middle: true, called: '', note: 'family', top: ['pots', 'breadMoldy'] }],
      'cupboard',
      ['chairBroken', {}],
    ],
    食料庫: [['barrel', {}]],
    土間: [
      ['crate', { table: 'tools' }],
      ['stool', {}],
    ],
    廊下: ['chest', 'spinningWheel'],
    寝室: ['bed', 'cot', 'wardrobe', 'cradle'],
    納戸: [
      ['crate', {}],
      ['sacks', {}],
      ['trough', { called: '' }],
    ],
    家畜小屋: ['trough', 'hayBale', ['bucket', {}]],
  })
  s.seat('farm/crawler', 'crawler', { ...seat(farm.rooms[4]!), turn: 1.2 }, { mood: 'hidden' })
  // ティルの家。両親は毎日、畑へ出ていく。
  const till = s.house('houseA', 'ティルの家', 397.5, 232.5, { turn: -0.18 })
  furnish(s, 'till', till, {
    土間: [
      ['hearth', { lit: true }],
      ['table', { middle: true, called: '', top: ['bread', 'candle'], lit: true }],
      ['basket', { fixed: ['apple*2'] }],
      'stool',
    ],
    寝間: ['cot', 'stool', ['chest', { fixed: ['cloth*2', 'coin*3'] }]],
  })
  folk('gate', 'till', { cx: 393.5, cy: 243.2, z: s.ground(393.5, 243.2) }, 0, 0, 0.6)
  folk('field', 'till', { cx: 404.5, cy: 250.8, z: s.ground(404.5, 250.8) }, 0, 0, quarter)
  folk('night', 'till', till.rooms[0]!, 0.7, 0.4, Math.PI, { night: true })
  // 機織りの家。窓を内側から塞いだまま、住人は中で倒れた。
  const weaver = s.house('houseC', '機織りの家', 439, 252.5, { turn: quarter })
  furnish(s, 'weaver', weaver, {
    寝間: ['cot', ['chest', { fixed: ['cloth*4', 'needle'] }]],
    土間: ['hearth', ['table', { middle: true, called: '' }], 'cupboard', 'spinningWheel'],
    仕事場: ['loom', ['shelf', { fixed: ['cloth*2'] }]],
  })
  s.seat(
    'weaver/lying',
    'walker',
    { ...seat(weaver.rooms[1]!, -0.4, 0.9), turn: 2 },
    { mood: 'corpse' },
  )
  // 閂の掛かった家。食卓に着いたままの死者が、窓から見える。
  const barred = s.house('houseD', '閂の掛かった家', 416.5, 254.2, {
    turn: -quarter,
    doors: { 0: { bar: -1 }, 2: { bar: -1 } },
  })
  furnish(s, 'barred', barred, {
    土間: [
      ['table', { middle: true, called: '', top: ['pots', 'candle'] }],
      ['chest', { fixed: ['coin*9'] }],
      'stool',
    ],
    台所: ['hearth', ['cupboard', { table: 'larder' }], 'barrel'],
    屋根裏: [
      ['chest', { at: [-1.6, -0.6], fixed: ['crossbow', 'bolt*7'] }],
      ['straw', { at: [1.2, 0.4] }],
      ['crate', { at: [-0.3, 1.1] }],
    ],
  })
  s.seat(
    'barred/table',
    'walker',
    { ...seat(barred.rooms[0]!, 0, 1.1), turn: 0 },
    { routine: 'sit' },
  )
  // 半分埋まった古い家。きのこを育てていた。
  const old = s.house('houseE', '土の家', 397, 214.5, { turn: 0.2 })
  furnish(s, 'old', old, {
    石室: [['shelf', { table: 'physic' }], 'barrel'],
    土間: ['hearth', 'cot', ['chest', {}], ['basket', { fixed: ['mushroom*3'] }]],
  })
  s.seat('old/rat', 'rat', seat(old.rooms[0]!))
  s.seat('old/rat2', 'rat', seat(old.rooms[0]!, 0.5, 0.5))
  // 鍛冶場。板と釘と金槌がある。鍛冶屋は、火のない炉の前に立っている。
  const smithy = s.house('smithy', '鍛冶場', 438.5, 224.4)
  furnish(s, 'smithy', smithy, {
    仕事場: [
      ['forge', { called: '' }],
      ['anvil', { middle: true, called: '' }],
      ['workbench', { called: '作業台', fixed: ['hammer', 'nails*18'] }],
      ['weaponRack', { table: 'soldier' }],
    ],
    寝間: ['cot', ['basket', { table: 'chest' }]],
    炭置き場: [['crate', { called: '炭と板の箱', table: 'forge', fixed: ['plank*6'] }]],
  })
  // 納屋。2階から村の外が見える。
  const barn = s.house('barn', '納屋', 446, 262.5, { turn: Math.PI + 0.1 })
  furnish(s, 'barn', barn, {
    納屋: ['cart', 'hayBale', ['sacks', {}], 'trough', ['barrel', {}], 'ropeCoil'],
    農具置き場: [
      ['workbench', { fixed: ['fork', 'saw', 'rope'] }],
      ['crate', { table: 'tools' }],
      ['grindstone', { called: '' }],
      'ladder',
    ],
    干し草の2階: [
      ['chest', { at: [2.6, 0.2], table: 'hunter' }],
      ['straw', { at: [-2.8, -0.8] }],
    ],
  })
  for (let i = 0; i < 3; i++) s.seat(`barn/rat${i}`, 'rat', seat(barn.rooms[1]!, 0, i - 1))
  // 礼拝堂。祈る死者が二人いて、祭壇の裏から地下へ下りられる。
  const chapel = s.house('chapelVillage', '礼拝堂', 455, 224.5, { turn: Math.PI, leaf: 'doorOld' })
  furnish(s, 'chapel', chapel, {
    礼拝堂: [
      ['pew', { at: [1.4, -1.15] }],
      ['pew', { at: [1.4, 1.15] }],
      ['pew', { at: [-0.2, -1.15] }],
      ['pew', { at: [-0.2, 1.15] }],
      ['candelabra', { at: [-2.7, 1.5], lit: true }],
      ['candelabra', { at: [-2.7, -1.5] }],
    ],
    内陣: [['altar', { at: [-4.7, 0], turn: -quarter, called: '祭壇', table: 'altar' }]],
  })
  s.seat(
    'chapel/pray',
    'walker',
    { ...seat(chapel.rooms[0]!, 1.6, -0.2), turn: 0 },
    { routine: 'pray' },
  )
  s.seat(
    'chapel/pray2',
    'walker',
    { ...seat(chapel.rooms[0]!, 0.2, 0.3), turn: 0 },
    { routine: 'pray' },
  )
  s.put('lampNiche', 453.95, 227.9)
  s.put('lampOld', 449.9, 221.6, { turn: 0.4, lit: true })
  s.put('lampOld', 449.5, 226.4, { turn: 2.2 })
  // 血を汲む塔は、内陣の真上に立つ。
  s.put('bloodTower', tower.x, tower.y)
  // 汲み口。血の来る夜は管が膨らみ、汲むほど張り切る。
  s.put('tapLimp', tap.x, tap.y, { when: '!tapFlow' })
  s.put('tapFull', tap.x, tap.y, { when: 'tapFlow&!tapTaut' })
  s.put('tapTaut', tap.x, tap.y, { when: 'tapTaut' })
  s.post('tapDry', 'sign', '血を汲む口', s.at(tap.x, tap.y + 0.9), {
    when: '!tapFlow',
    text: '管は萎びて冷たい。鉢の縁に、夜ごとに汲んだ跡が輪になって重なっている。',
    reach: 1.9,
  })
  s.post('tap', 'act', '血を汲む口', s.at(tap.x, tap.y + 0.9), {
    when: 'tapFlow',
    reach: 1.9,
    data: {
      verb: '血を瓶に汲む',
      time: 110,
      if: 'tapOpen',
      deny: 'まだ滴っているだけだ',
      gives: ['bloodVial*1'],
      sets: { tapped: 1 },
      again: true,
    },
  })
  for (const [n, run] of runs.entries())
    run.forEach(([x, y], i) => {
      const next = run[i + 1],
        z = s.ground(tower.x, tower.y)
      if (i) s.put(next ? 'pipePost' : 'pipeEnd', x, y, { turn: n + i * 1.7 })
      if (next)
        s.put((n + i) % 2 ? 'pipeSpanB' : 'pipeSpanA', x, y, {
          z,
          turn: Math.atan2(next[1] - y, next[0] - x),
        })
    })
  dry.forEach(([x, y], i) => {
    s.put('pipePost', x, y, { turn: 3 + i * 1.7 })
    const next = dry[i + 1]
    if (next)
      s.put('pipeSpanDry', x, y, {
        z: (s.ground(x, y) + s.ground(next[0], next[1])) / 2,
        turn: Math.atan2(next[1] - y, next[0] - x),
      })
  })
  s.post('dryPipe', 'sign', '乾いた管', s.at(404.4, 237.1), {
    text: '管の口の下に、椀が三つ伏せてある。どれも内側まで乾いている。',
    reach: 1.8,
  })
  s.post('towerNames', 'sign', '白い石の柱', s.at(456.6, 229.4), {
    text: '根元に、汲み手の名が並んで彫ってある。いちばん下の名は、彫りかけで終わっている。',
    reach: 2.8,
  })
  s.post('towerCloth', 'sign', '綱に結んだ布', s.at(461.6, 228.2), {
    text: 'どの布にも、同じ字で「今日の分をいただきました」とある。日付の新しい物ほど、字が乱れている。',
    reach: 1.8,
  })
  // 焼けた家と崩れた家。
  const burnt = s.house('houseBurnt', '焼けた家', 462, 254, { turn: 2.9 })
  furnish(s, 'burnt', burnt, {
    土間: ['chairBroken', ['chest', { fixed: ['scrap*3'] }]],
    寝間: [['bones', { called: '' }]],
  })
  const board = { ...s.at(463.38, 254.75), z: burnt.rooms[0]!.z }
  s.during('!boardLifted', () => {
    s.put('looseBoard', board.x, board.y, { z: board.z, turn: 2.9 })
    s.post('board', 'act', '焼けていない床板', board, {
      reach: 1.05,
      data: {
        verb: '浮いた床板を剥がす',
        time: 38,
        sound: 'creak',
        loud: 7,
        sets: { boardLifted: 1 },
        gives: ['ring'],
        say: '床下に指輪があった。内側の名が一つ、削られている',
      },
    })
  })
  s.put('looseBoard', board.x + 0.36, board.y - 0.45, {
    z: board.z,
    turn: 2.2,
    when: 'boardLifted',
  })
  const ruin = s.house('houseRuin', '崩れた家', 419.5, 207.5, { turn: 0.1 })
  furnish(s, 'ruin', ruin, {
    土間: ['tableRound', ['cupboardOpen', {}]],
    物置: [['crate', { table: 'tools' }]],
    寝室: ['bed', ['wardrobe', {}]],
  })
  s.seat('ruin/hand', 'hand', seat(ruin.rooms[0]!))
  // 水車小屋。川の脇に建つ。
  const mill = s.house('mill', '水車小屋', 395, 303.3, { turn: Math.PI })
  furnish(s, 'mill', mill, {
    粉挽き場: [['sacks', { called: '小麦粉の袋', fixed: ['grain*4'] }], 'bucket'],
    袋置き場: ['sacks', 'sack', ['crate', {}], 'basket'],
    粉挽きの寝間: ['cot'],
  })
  s.seat(
    'mill/bloated',
    'bloated',
    { ...seat(mill.rooms[0]!, 1, 0.8), turn: 1 },
    { routine: 'carry' },
  )
}
const seat = (r: { cx: number; cy: number; z: number }, dx = 0, dy = 0) => ({
  layer: 0,
  x: r.cx + dx,
  y: r.cy + dy,
  z: r.z,
})
