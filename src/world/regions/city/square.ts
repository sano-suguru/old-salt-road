import { fence, grove, things } from '../../lay/outside.ts'
import { keeper, lamp } from '../../lay/lamp.ts'
import type { Site } from '../../site.ts'
import { strayed } from '../strayed.ts'
import { nave } from './halls.ts'
import { quarter, water } from './ground.ts'
import { district } from './hung.ts'

const half = Math.PI
// 血の灯り。大聖堂と広場の周りだけが、昔に作られた灯り。
// 向きは灯りの張り出す向き。
const lamps = [
  [921.4, 318.6, quarter],
  [927.4, 328.6, quarter],
  [927.2, 344.6, -quarter],
  [943, 357.2, 1.2, 'Old'],
  [948.8, 364.4, -0.6, 'Old'],
  [963, 382.6, half],
  [972.4, 363.4, 0.5, 'Old'],
  [983.6, 360.6, 0.2, 'Old'],
  [1002.4, 352.6, 0.6, 'Old'],
  [1003, 372.4, -quarter],
  [950.6, 389.6, 0.1],
  [980.4, 390.4, 0, 'Old'],
  [968.4, 402, half],
  [915.4, 371.4, -quarter],
  [956.4, 339.6, 0.2, 'Old'],
  [934, 412.4, 0.2],
  [948.4, 412.2, -0.3],
] as const
export function square(s: Site) {
  lamps.forEach(([x, y, turn, age], i) => lamp(s, `lamp${i}`, x, y, turn, !!age))
  for (const [i, way] of [
    [10, -0.6],
    [15, -1.2],
  ] as const)
    keeper(s, `lamp${i}`, lamps[i][0], lamps[i][1], way)
  district(s)
  street(s)
  market(s)
  gallows(s)
  forecourt(s)
  grave(s)
  slum(s)
  wharf(s)
}
function street(s: Site) {
  things(s, [
    ['signpost', 913.6, 306.6, 0.4],
    ['corpseHeap', 921.6, 307.4, 0.5],
    ['pikes', 912, 309, 0.2],
    ['cartOverturned', 922.2, 312.8, 2.2],
    ['brazier', 914.8, 319.6, 0],
    ['crate', 926.6, 331, 0.4],
    ['barrel', 927.4, 331.6, 0],
    ['bench', 929.4, 341.8, 2],
    ['basket', 930.6, 342, 0.4],
    ['heap', 940.8, 355.4, 0.4],
    ['barrel', 926.2, 346.4, 0],
    ['clothLine', 924, 345.4, 0.9],
    ['leafPile', 928.4, 339.6, 0.4],
    ['puddleRug', 932, 344.2, 0.6],
  ])
  s.post('handcart1', 'vehicle', '荷車', s.at(934.4, 354.8), { turn: 1.9, data: { kind: 'cart' } })
  s.post('gate', 'sign', '西の門の札', s.at(913.8, 308), {
    text: '「ローデンの都」。「逃げて来た者は、市場の北東の大聖堂へ。丘、沼、鉱山、城で見たことを、助祭に話すこと」。脇の紙には「日没の後、大通りに立つな」とある。紙には、馬車ほどの幅の泥の跡が付いている。',
    reach: 2,
  })
  s.put('signpost', 1037.8, 346.4, { turn: 2.4 })
  s.post('gate/east', 'sign', '東の門の札', s.at(1037.8, 346.4), {
    text: '門番の日誌が、一枚だけ留めてある。「今朝も、鐘楼のあった所に鐘楼がない。日が落ちてから大通りに立っていた者が、また三人減った」',
    reach: 2,
  })
  // 通りにいた死者は、裂けた床へ下りていった。石畳を割って流れる神の血が、大聖堂までの道を示す。
  s.during('heartOpen', () => {
    const way = [
      [921.6, 317],
      [925.6, 331],
      [931, 345],
      [944, 349],
      [959, 350.4],
      [974, 351],
      [983.6, 356.4],
    ] as const
    for (const [i, [x, y]] of way.entries()) {
      const [nx, ny] = way[i + 1] ?? [989.6, 356]
      const far = Math.hypot(nx - x, ny - y),
        n = Math.max(1, Math.round(far / 6.5))
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n
        s.put('bloodVein', x + (nx - x) * t, y + (ny - y) * t, {
          turn: Math.atan2(ny - y, nx - x),
          size: 0.9,
          lit: true,
        })
      }
    }
    s.put('corpseCloth', 921.4, 322.6, { turn: 0.7 })
    s.post('gate/scrap', 'sign', '握られた紙', s.at(921.4, 322.6), {
      text: '「通りの連中は、血の筋をたどって大聖堂の床の裂け目へ下りていった。残りは正面で祈っている。避けるなら、酒場の厨房の床下だ。水路に下りて、東の端まで行け。そこの縦穴も、あの夜に底まで抜けた」',
      reach: 1.9,
    })
  })
  s.seat('gate/crow1', 'crow', s.at(920.8, 308.4))
  s.seat('gate/crow2', 'crow', s.at(922.6, 306.8))
  s.seat(
    'street/sweep',
    'walker',
    { ...s.at(931.4, 343.2), turn: 1 },
    { routine: 'sweep', when: '!heartOpen' },
  )
  s.seat(
    'street/knock',
    'walker',
    { ...s.at(928.9, 335.4), turn: -0.4 },
    { routine: 'knock', when: '!heartOpen' },
  )
  s.seat(
    'street/carry',
    'walker',
    { ...s.at(926, 337), turn: 1 },
    { routine: 'carry', rounds: [s.at(926.4, 337.4), s.at(940.4, 360.8)] },
  )
  s.seat(
    'street/run',
    'runner',
    { ...s.at(923.4, 340.6), turn: 0.4 },
    { mood: 'asleep', when: '!heartOpen' },
  )
}
// 市場。死者が、品のない店に並び続けている。
function market(s: Site) {
  things(s, [
    ['marketHall', 956, 377.6, 0.04],
    ['fountain', 967.6, 371.2, 0.2],
    ['stallA', 946, 366.4, 0.5],
    ['stallB', 973, 378, -0.5],
    ['stallC', 965.8, 380.2, 0.3],
    ['stallA', 952, 372, 0.1, { look: 'field' }],
    ['tableLong', 954, 378.4, 0.1],
    ['tableLong', 958.4, 376.4, 1.5],
    ['crate', 950.6, 375.6, 0.3],
    ['basket', 953, 375.2, 1],
    ['sacks', 960, 379.4, 0.6],
    ['butcherBlock', 956.4, 379.8, 0],
    ['pots', 954.4, 378.4, 0, { up: 0.8 }],
    ['crateOpen', 947.8, 368, 0.7],
    ['barrel', 943.8, 367.6, 0],
    ['barrel', 971, 380.4, 0],
    ['basket', 971.6, 376.2, 0.4],
    ['potShards', 962.4, 375.4, 0.5],
    ['cage', 975, 376.8, 0.3],
    ['leafPile', 964.8, 374.2, 0.2],
    ['leafPile', 949.4, 379.6, 1.1],
    ['leafPile', 971.2, 369, 0.8],
    ['maple', 942.6, 379.4, 0.4],
    ['bushRed', 974.6, 382.2, 0],
    ['bench', 962.4, 362.6, 0],
    ['bookPile', 973.8, 361.6, 0.3],
  ])
  s.post('handcart2', 'vehicle', '荷車', s.at(966.6, 362.8), { turn: 2.8, data: { kind: 'cart' } })
  s.store('stall', '屋台の台', s.at(946, 366.4), { table: 'kitchen', reach: 2 })
  s.store('stall2', '鳥籠の並ぶ屋台', s.at(973, 378), { fixed: ['feather*4', 'arrow*5'], reach: 2 })
  s.store('meat', '肉切り台', s.at(956.4, 379.8), { fixed: ['meatDried*2', 'knife'], reach: 1.8 })
  s.post('fountain', 'sign', '広場の噴水', s.at(967.6, 371.2), {
    text: '像の口から垂れた黒い筋が、乾かずに光っている。鼓動のたびに、筋が一つ太くなる。',
    reach: 2.9,
  })
  s.put('signpost', 976.4, 361.6, { turn: 0.3 })
  // 近くまで行くと、地図に名を書く。
  for (const [id, name, x, y, r] of [
    ['square', '泉の広場', 967.6, 371.2, 13],
    ['belfry', '鐘楼', 1012, 372, 13],
    ['minster', '大聖堂', 992.2, 340, 17],
    ['west', '西の門', 917, 315, 14],
    ['east', '東の門', 1029, 344.5, 14],
    ['bridge', '運河の橋', 957.4, 391, 11],
    ['gaol', '牢', 982, 384, 9],
  ] as const)
    s.zone(`city/${id}`, x, y, r, { name })
  s.post('way', 'sign', '道しるべ', s.at(976.4, 361.6), {
    text: '「北東　大聖堂」「西　西の門」「南　運河の橋」。大聖堂の板だけ、手の跡で黒く磨り減っている。',
    reach: 1.9,
  })
  s.post('hall', 'sign', '市場の掟', s.at(951.2, 380), {
    text: '「夜は屋根の下に残らないこと」。柱が一本だけ、上から踏まれて縮んでいる。',
    reach: 1.8,
  })
  // 屋台に並ぶ列、荷を運ぶ者、立ち尽くす者。
  for (let i = 0; i < 5; i++)
    s.seat(
      `market/queue${i}`,
      'walker',
      { ...s.at(947.6 + i * 1.15, 368.6 + i * 0.5), turn: half + 0.4 },
      { routine: 'queue' },
    )
  for (const [i, x, y, turn] of [
    [0, 953.8, 379.6, -1.2],
    [1, 957.6, 378, 0.2],
    [2, 971.4, 377.4, 0.3],
    [3, 965, 378.6, 1.4],
  ] as const)
    s.seat(`market/stand${i}`, 'walker', { ...s.at(x, y), turn }, { routine: 'stand' })
  s.seat(
    'market/carry',
    'walker',
    { ...s.at(962, 368), turn: 0 },
    { routine: 'carry', rounds: [s.at(952, 372.4), s.at(975, 366.6)] },
  )
  s.seat('market/well', 'walker', { ...s.at(967.4, 374.2), turn: -quarter }, { routine: 'well' })
  s.seat('market/pair', 'paired', { ...s.at(960.2, 372.6), turn: 2 }, {})
  s.seat('market/flies', 'flies', s.at(957, 380.6))
  s.seat('market/harpy', 'harpy', { ...s.at(956, 377.6), z: s.at(956, 377.6).z + 7.2, turn: 1 })
}
// 処刑場。首のない死者が、台の前に並び直している。
function gallows(s: Site) {
  things(s, [
    ['scaffoldStage', 983.6, 371.6, 0],
    ['chopBlock', 984.2, 370.8, 0.3, { up: 1.42 }],
    ['basket', 984.9, 371.4, 0.3, { up: 1.42 }],
    ['gibbet', 992.6, 372.6, 0.3],
    ['gibbet', 995.8, 375.4, -0.4],
    ['wheel', 980, 378.4, 0.4],
    ['wheel', 997.6, 369.6, 1.2],
    ['pikes', 979, 370, 0.5],
    ['pikes', 989, 377.8, 0.1],
    ['heap', 991.4, 377, 0],
    ['hangedCage', 998.4, 378.4, 0.3],
    ['chainA', 986.6, 367.2, 0.4],
    ['stocks', 993.4, 367.8, 0.2],
    ['corpseHeap', 994.4, 379.2, 0.8],
    ['bannerTorn', 988, 370.4, 0],
    ['bench', 995.6, 365.4, -0.3],
    ['bones', 987.6, 375.6, 0.3],
    ['skulls', 990.2, 374.6, 0.5],
  ])
  s.post('stage', 'sign', '処刑台の札', s.at(985.8, 375), {
    text: '「七日、同じ男」。名前の欄は、書いては削られ、板が薄くなっている。',
    reach: 1.9,
  })
  s.store('headsman', '処刑人の籠', s.at(980.4, 374.4), {
    fixed: ['greataxe', 'whetstone', 'cloth*2', 'coin*4'],
    reach: 1.6,
  })
  s.put('basket', 980.4, 374.4, { turn: 0.2 })
  ;[
    [982.3, 376.6],
    [982.1, 378],
    [983.4, 379],
  ].forEach(([x, y], i) =>
    s.seat(
      `gallows/queue${i}`,
      'headless',
      { ...s.at(x!, y!), turn: -quarter },
      { routine: 'queue' },
    ),
  )
  // 首のない列を前に、台の脇で次を待っている。
  strayed(s, 'headsman', { ...s.at(986.6, 374), turn: 2.6 }, 'stand')
  s.seat('gallows/head1', 'severed', { ...s.at(990.6, 374.4), turn: 1 }, { mood: 'hidden' })
  s.seat('gallows/head2', 'severed', { ...s.at(979.4, 375.6), turn: 0 }, {})
  s.seat('gallows/hand1', 'hand', s.at(987.4, 376.4))
  s.seat('gallows/hand2', 'hand', s.at(993, 370.8))
  s.seat('gallows/flies1', 'flies', s.at(991.4, 377))
  s.seat('gallows/flies2', 'flies', s.at(994.6, 379.4))
  s.seat('gallows/crow1', 'crow', s.at(989.6, 371.8))
  s.seat('gallows/crow2', 'crow', s.at(995, 372.4))
  s.seat('gallows/harpy', 'harpy', { ...s.at(998, 372), z: s.at(998, 372).z + 9, turn: 2 })
}
// 大聖堂の前。胸の方角を向いて祈る群れが、門の前を埋めている。
function forecourt(s: Site) {
  const rail = (id: string, ...p: readonly (readonly [number, number])[]) =>
    fence(
      s,
      id,
      ['railing'],
      5.2,
      p.map(([x, y]) => ({ x, y })),
    )
  rail('west', [971, 357.6], [976.2, 359.4], [986.4, 359])
  rail('east', [992.6, 356.2], [997.6, 353.4], [998.6, 352])
  things(s, [
    ['saint', 986.8, 357.4, 0.1],
    ['saint', 991.8, 355.4, -0.2],
    ['tomb0', 974.4, 353.6, 0.1],
    ['tomb1', 978.2, 355.6, -0.1],
    ['tomb2', 976, 350.4, 0.2],
    ['gravestoneA', 980.4, 352.8, 0.1],
    ['gravestoneB', 980.8, 355.6, -0.2],
    ['maple', 973, 348.4, 0.3],
    ['maple', 983.8, 354.6, 1.1],
    ['candles', 989.6, 353, 0, { lit: true }],
    ['candles', 994.8, 353.4, 0.3, { lit: true }],
    ['candles', 987.4, 355.4, 0.6, { lit: true }],
    ['bier', 996.6, 351.6, quarter],
    ['corpseCloth', 984.4, 351.2, 0.5],
    ['leafPile', 982.2, 356.6, 0.4],
    ['leafPile', 990.6, 356.8, 1.4],
    ['bucket', 995.4, 355, 0],
    ['brazier', 988.6, 351.8, 0, { lit: true }],
    ['brazier', 996.4, 353.6, 0, { lit: true }],
  ])
  s.post('door', 'sign', '大聖堂の扉', s.at(995.4, 352.2), {
    text: '扉の外に、爪の跡が千も重なっている。内側に傷は一つもない。',
    reach: 1.7,
  })
  let n = 0
  for (const [y, xs] of [
    [354.6, [988.6, 990.4, 993.2]],
    [356.6, [984.4, 988.8, 990.2]],
    [360, [985, 987.6, 990.2, 992.8]],
    [361.4, [983.6, 988.6, 991.6]],
  ] as const)
    for (const x of xs) {
      const at = s.at(x, y)
      s.seat(
        `crowd${n}`,
        n % 6 === 5 ? 'headless' : 'walker',
        { ...at, turn: Math.atan2(nave.y + 9 - y, nave.x - x) },
        // 地下が開くと、扉に近い者から先に下りていく。
        { routine: 'pray', ...(y < 357 && { when: '!heartOpen' }) },
      )
      n++
    }
  const high = (id: string, x: number, y: number, up: number, turn: number) =>
    s.seat(id, 'gargoyle', { ...s.at(x, y), z: s.at(x, y).z + up, turn })
  high('gargoyle1', 985, 352.4, 6, quarter)
  high('gargoyle2', 999.6, 351.4, 6, quarter)
  high('gargoyle3', 983.8, 338, 6.4, half)
  high('gargoyle4', 1000.6, 333, 6.4, 0)
}
// 大聖堂の裏の墓地。夜は担ぎ屋が回る。
function grave(s: Site) {
  for (const x of [1003.4, 1007.4]) s.put('cloister', x, 331.4)
  things(s, [
    ['wellCity', 1004.6, 341.4, 0.2],
    ['saint', 1001.8, 346, 0.2],
    ['bush', 1007.6, 345.8, 0],
    ['ferns', 1001.8, 336.8, 0.4],
    ['maple', 1007.4, 337.4, 0.6],
    ['tomb1', 978.6, 322.6, 0.1],
    ['tomb0', 983.4, 320.4, -0.1],
    ['tomb2', 988.8, 322.4, 0.2],
    ['graveOpen', 981, 316.4, 0.2],
    ['graveOpen', 995.4, 317, -0.1],
    ['graveMound', 985.8, 316.4, 0],
    ['graveMound', 990.4, 317.8, 0.1],
    ['graveMark', 985.8, 315.2, 0],
    ['graveMark', 990.4, 316.6, 0.1],
    ['gravestoneA', 977, 317.6, 0.1],
    ['gravestoneB', 994.8, 322.8, -0.1],
    ['gravestoneA', 1000.8, 320.6, 0.2],
    ['gravestoneB', 1003.4, 323.6, 0],
    ['spade', 982.8, 315.6, 0.4],
    ['corpseHeap', 1006.6, 324.6, 0.4],
    ['oak', 975, 323.4, 0.2],
    ['maple', 998.6, 324, 1.8],
    ['coffin', 1001, 326.6, 0.3],
    ['railing', 976.4, 326.6, 0.1],
    ['railing', 981.6, 326.9, 0],
  ])
  const sunk = 'heartOpen&!been/heart&!graveDug'
  s.post('grave', 'sign', '掘りかけの墓', s.at(981, 317.8), {
    text: '墓標には名がなく、番号だけがある。百十二番の下に、もう一度、百十二番とある。',
    reach: 2,
  })
  // 心臓への道が開いた後は、底の石の割れ目から光が漏れる。
  s.put('bloodVein', 981, 316.4, { turn: 0.2, size: 0.44, up: 0.03, lit: true, when: 'heartOpen' })
  s.post('grave/glow', 'sign', '墓の底', s.at(981, 316.4), {
    text: '底の石が割れ、下から赤い光が漏れている。割れ目に耳を寄せると、鼓動が聞こえる。',
    reach: 2.2,
    when: sunk,
  })
  s.post('grave/dig', 'act', '墓の底', s.at(981, 316.4), {
    reach: 2.2,
    when: sunk,
    data: {
      verb: '墓の底の石を砕く',
      tool: ['pickaxe'],
      time: 240,
      sound: 'dig',
      loud: 32,
      sets: { graveDug: 1 },
      say: '底の石が抜けた。割れ目が墓の外まで走り、熱い息のような風が上がってきた',
    },
  })
  s.post('well', 'well', '回廊の井戸', s.at(1004.6, 341.4), { reach: 1.9 })
  s.store('sexton', '墓掘りの棺', s.at(1001, 326.6), { fixed: ['spade', 'nails*8'], reach: 1.8 })
  s.seat('grave/bearer', 'bearer', { ...s.at(990.6, 320.4), turn: 0.4 }, {})
  s.seat('grave/ghoul1', 'ghoul', { ...s.at(982.2, 317.6), turn: 2 }, { routine: 'eat' })
  s.seat('grave/ghoul2', 'ghoul', { ...s.at(1005.4, 325.6), turn: 0.4 }, { routine: 'eat' })
  s.seat('grave/dig', 'walker', { ...s.at(996.6, 318.6), turn: 2 }, { routine: 'hoe' })
  // 屋敷町の裏庭。
  things(s, [
    ['oak', 941.4, 319, 0.4],
    ['oakC', 951.6, 321.4, 1.4],
    ['beehive', 947.4, 316.6, 0.2],
    ['beehive', 948.8, 316.2, 0],
    ['bench', 955.4, 320.4, 0],
    ['saint', 959.8, 319.8, 0.2],
    ['houseCrushed', 968.6, 318.6, 0.3],
    ['chimneyStack', 972.4, 314.4, 0.2],
    ['wallA', 962.6, 323.8, 0.1],
    ['wallA', 938.4, 324.4, quarter],
    ['scarecrow', 945, 312.8, 0.3],
    ['bush', 957.4, 317.4, 0],
    ['bush', 943.8, 316, 0],
  ])
  s.post('handcart3', 'vehicle', '荷車', s.at(953, 314.6), { turn: 0.6, data: { kind: 'cart' } })
  for (const [i, x, y] of [
    [0, 948.6, 312.4],
    [1, 951, 313.4],
  ] as const)
    s.seat(`garden/hoe${i}`, 'walker', { ...s.at(x, y), turn: 2 }, { routine: 'hoe' })
  s.post('crushed', 'sign', '踏み抜かれた家', s.at(966.4, 322.6), {
    text: '屋根から床まで、一度に抜けている。中央の窪みは、五本の指の形をしている。',
    reach: 2.2,
  })
  // 屋根の道の下。前の家々から逃げ出せなかった人が、戸を叩き続ける。
  things(s, [
    ['barrel', 953.6, 349.4, 0],
    ['crate', 954.6, 347, 0.3],
    ['corpseCloth', 968, 349.6, 1.2],
    ['bones', 957.4, 344.4, 0.2],
    ['woodpile', 953.6, 340.4, quarter],
    ['clothLine', 968.2, 341, 0.2],
    ['potShards', 962.4, 350.2, 0.6],
  ])
  for (const [i, x, y, turn] of [
    [0, 947.4, 349.4, -quarter],
    [1, 961.8, 348.6, -quarter],
    [2, 963.4, 350.6, 0.4],
    [3, 956.8, 351, 2.6],
    [4, 954.2, 343, 1.6],
    [5, 968.4, 345.4, 1.4],
    [6, 972, 350.4, 3],
    [7, 959, 356, 1.6],
  ] as const)
    s.seat(
      `under${i}`,
      i === 6 ? 'runner' : 'walker',
      { ...s.at(x, y), turn },
      { routine: i < 2 ? 'knock' : 'stand', ...(i === 4 || i === 7 ? {} : { when: '!heartOpen' }) },
    )
  // 屋根の橋。
  for (const x of [953.8, 968.2]) {
    const right = x > 960 ? 0.8 : 0
    s.put('roofBridge', x, 345 - right, { up: 5.64 })
  }
  s.post(
    'roof',
    'sign',
    '屋根の上の書き付け',
    { ...s.at(947.2, 342), z: s.at(947.2, 342).z + 5.7 },
    {
      text: '炭で「下を見るな。鳥が鳴いたら伏せろ」。字の横に、東の大聖堂へ矢の印がある。',
      reach: 2.4,
    },
  )
}
// 西の貧しい町。
function slum(s: Site) {
  things(s, [
    ['houseCrushed', 907.4, 340.6, 1.5],
    ['chimneyStack', 906.4, 333.6, 0.4],
    ['wellCity', 922.4, 370.4, 0.4],
    ['maple', 927, 371.6, 0.2],
    ['oak', 907.6, 389.6, 0.5],
    ['oakC', 906, 401.6, 1.2],
    ['crate', 914.6, 345.6, 0.4],
    ['crate', 913.6, 346.2, 0.1],
    ['barrel', 912.8, 344.8, 0],
    ['washtub', 916.2, 357, 0],
    ['woodpile', 914, 358.8, -quarter],
    ['clothLine', 916.6, 371.6, 0.2],
    ['bucket', 921, 372, 0],
    ['corpseCloth', 918.4, 351.6, 0.6],
    ['corpseHeap', 924.8, 366.8, 0.3],
    ['kennel', 925.4, 374.4, 0.4],
    ['mossMound', 908.6, 346.8, 0],
    ['ferns', 906.6, 358.4, 0.3],
    ['heap', 910.6, 387.6, 0.3],
    ['scree', 906.4, 384.2, 0.4],
    ['leafPile', 924.2, 372.4, 0.4],
    ['leafPile', 929.4, 370.2, 1],
    ['puddleRug', 917, 366.6, 0.4],
    ['signpost', 928.8, 344.2, 2.4],
  ])
  s.post('handcart4', 'vehicle', '荷車', s.at(917.4, 370.6), { turn: 2.2, data: { kind: 'cart' } })
  s.post('slumwell', 'well', '長屋の井戸', s.at(922.4, 370.4), { reach: 1.9 })
  s.post('marks', 'sign', '戸口の印', s.at(914.4, 361), {
    text: '戸ごとに、白い手形が一つずつ押してある。手形の数だけ、家の中の寝台が空いている。',
    reach: 1.9,
  })
  s.seat('slum/run1', 'runner', { ...s.at(916.4, 353.6), turn: 1.4 }, { mood: 'asleep' })
  s.seat('slum/run2', 'runner', { ...s.at(930.4, 377.4), turn: 3 }, { mood: 'asleep' })
  s.seat('slum/pair', 'paired', { ...s.at(915.6, 367.6), turn: 1.5 }, {})
  s.seat('slum/crawl', 'crawler', { ...s.at(908.6, 344.8), turn: 0.4 }, { mood: 'hidden' })
  s.seat('slum/well', 'walker', { ...s.at(924.2, 371.4), turn: 3 }, { routine: 'well' })
  s.seat('slum/well2', 'walker', { ...s.at(925.4, 372.8), turn: 3.4 }, { routine: 'queue' })
  s.seat('canal/kelpie', 'kelpie', { ...s.at(945, 393.8), turn: 1.2 })
  s.seat('slum/dog', 'dog', { ...s.at(924.6, 375.4), turn: 2 }, {})
  s.seat('slum/flies', 'flies', s.at(924.8, 366.8))
  s.seat('slum/rat1', 'rat', s.at(911, 386.4))
  s.seat('slum/rat2', 'rat', s.at(910, 388.2))
}
// 運河の両岸と職人町。
function wharf(s: Site) {
  things(s, [
    ['canalBridge', 935.2, 393.9, quarter],
    ['canalBridge', 957.4, 393.2, quarter],
    ['canalBridge', 1000.4, 392.1, quarter],
    ['boat', 943.4, 393.8, 0.1, { z: water - 0.15 }],
    ['boatWreck', 1012, 393.4, 0.3, { z: water - 0.7 }],
    ['ropeCoil', 947, 390.4, 0],
    ['crate', 963.6, 389.8, 0.3],
    ['barrel', 964.8, 389.6, 0],
    ['sacks', 921.6, 397.8, 0.3],
    ['crate', 982.4, 398.2, 0.2],
    ['crate', 983.4, 398.4, 0.6],
    ['barrel', 984.4, 398, 0],
    ['wheel', 989.6, 398, 0.3],
    ['oakC', 924.4, 400, 0.3],
    ['oak', 951.6, 399.8, 1.4],
    ['oakC', 996.4, 399.8, 0.8],
    ['bushRed', 953.4, 401.8, 0],
    ['leafPile', 926.2, 400.6, 0.3],
    ['leafPile', 950, 401.8, 1],
    ['leafPile', 994.6, 398, 0.4],
    ['netRack', 1013, 398.4, 0.2],
    ['clothLine', 918.6, 412.2, 0.1],
    ['clothLine', 924.2, 413.2, 0.3],
    // 鋳造場の前。
    ['bellHammer', 946.4, 413, 0.4],
    ['cart', 952.6, 414.2, 0.2],
    ['woodpile', 951, 409, quarter],
    ['bench', 936.6, 411.4, 0],
    ['crate', 968.4, 413.6, 0.4],
    ['barrel', 969.6, 413.8, 0],
    ['wagonWreck', 981.6, 414.4, 0.3],
    ['hayBale', 960.6, 416, 0.2],
    ['corpseCloth', 973.4, 414.8, 1.2],
    ['scree', 1031, 388.4, 0.4],
    ['oak', 1027.6, 389.6, 0.6],
    ['maple', 1026.6, 356.6, 0.2],
    ['bush', 1024, 360.4, 0],
    ['saint', 1007.8, 377.6, 0.3],
    ['bench', 1004.4, 369, quarter],
    ['graveMark', 1018.4, 379, 0.2],
    ['leafPile', 1016.4, 377.4, 0.4],
  ])
  s.post('bertasign', 'sign', '鋳造場の看板', s.at(936.4, 412.2), {
    text: '「鐘　釣鐘　半鐘　鋳ます」。下に新しい字で「静かに叩いてください」とある。',
    reach: 1.8,
  })
  s.store(
    'boat',
    'つながれた舟',
    { ...s.at(943.4, 392), z: water },
    {
      fixed: ['rope', 'fishingRod', 'waterskin'],
      reach: 2.4,
    },
  )
  s.seat(
    'wharf/carry',
    'bloated',
    { ...s.at(980, 397.8), turn: 0 },
    { routine: 'carry', rounds: [s.at(980, 397.8), s.at(962, 398)] },
  )
  s.seat('wharf/stand', 'walker', { ...s.at(944.4, 390.6), turn: quarter }, { routine: 'stand' })
  s.seat('wharf/run', 'runner', { ...s.at(996, 402.6), turn: 2 }, { mood: 'asleep' })
  s.seat('wharf/corpse', 'walker', { ...s.at(972.6, 415.6), turn: 1 }, { mood: 'corpse' })
  s.seat('wharf/pair', 'paired', { ...s.at(1006, 400.4), turn: 2 }, {})
  s.seat('east/harpy', 'harpy', { ...s.at(1021, 374), z: s.at(1021, 374).z + 9, turn: 2 })
  s.seat('east/pray', 'walker', { ...s.at(1008.6, 374.8), turn: -1.4 }, { routine: 'pray' })
  s.seat('east/pray2', 'walker', { ...s.at(1011.4, 375.4), turn: -1.6 }, { routine: 'pray' })
  s.seat('east/bearer', 'bearer', { ...s.at(1026, 393), turn: 3 }, {})
  for (const [id, x, y, r] of [
    ['bank', 966, 399.6, 5],
    ['yard', 1026, 380, 7],
    ['wall', 930, 416.4, 6],
    ['wall2', 1010, 411.4, 5],
  ] as const)
    grove(
      s,
      id,
      x,
      y,
      r,
      ['fern', 'ferns', 'bush', 'mossMound', 'leafPile', 'potShards', 'bramble'],
      {
        n: 9,
        gap: 0.5,
        clump: 0.5,
      },
    )
}
