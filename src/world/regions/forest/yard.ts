import { furnish } from '../../lay/inside.ts'
import { fence, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { chapel, den, gates, great, hammer, hedges, hollow, kiln, meadow } from './land.ts'
import { ropewalk } from './rope.ts'

const quarter = Math.PI / 2
// 地面の上の場所。猟師の小屋、炭焼き窯、髪の門、広場、狼の巣、声のする窪地、幹の祠。
export function grounds(s: Site) {
  // 近くまで行くと、地図に名を書く。
  for (const [id, name, x, y, r] of [
    ['gate', '門番の家', 1314, 397, 10],
    ['hamlet', '森の集落', 1308, 378, 13],
    ['lodge', '猟師の小屋', 1275, 439, 10],
  ] as const)
    s.zone(`forest/${id}`, x, y, r, { name })
  lodge(s)
  burner(s)
  walls(s)
  square(s)
  ropewalk(s)
  wolves(s)
  throat(s)
  shrine(s)
  road(s)
}
function lodge(s: Site) {
  const h = s.house('lodge', '猟師の小屋', 1276.4, 439.6, {
    turn: 0.08,
    lit: true,
    doors: { 3: { bar: -1 } },
  })
  furnish(s, 'lodge', h, {
    猟師の居間: [
      ['hearth', { lit: true }],
      [
        'table',
        {
          middle: true,
          called: '猟師の卓',
          note: 'hunter',
          top: ['candle', 'breadMoldy'],
          lit: true,
        },
      ],
      ['stool', {}],
      ['weaponRack', { called: '猟師の弓掛け', fixed: ['arrow*12', 'bolt*4'] }],
      ['cot', {}],
      ['chest', { called: '猟師の衣装箱', fixed: ['firepot', 'tallow*2', 'bandage'] }],
    ],
    毛皮の部屋: [
      ['crate', { called: '皮を詰めた箱', fixed: ['leather*3', 'knife'] }],
      ['shelf', { called: '罠の棚', fixed: ['snare*2', 'lure*2'] }],
      ['barrel', { called: '塩漬けの樽', fixed: ['meatDried*3'] }],
    ],
  })
  things(s, [
    ['brazier', 1281.6, 447.2, 0, { lit: true }],
    ['dryingRack', 1270, 446.6, 0.3],
    ['dryingRack', 1267.6, 443.8, 1.2],
    ['chopBlock', 1284.6, 442.2, 0],
    ['woodpile', 1284.4, 438.4, quarter],
    ['woodpile', 1286, 436.4, 0.2],
    ['kennel', 1272.2, 450.4, 0.4],
    ['kennel', 1268.4, 449.6, -0.2],
    ['chainPost', 1274.6, 452, 0.2],
    ['cage', 1287.6, 449.6, 0.5],
    ['bones', 1270.6, 452.6, 1],
    ['stainC', 1284.8, 443.4, 0],
    ['bench', 1277.4, 446.4, 0.08],
    ['barrel', 1282, 443.6, 0],
    ['handcart', 1288.8, 441.8, 2.2],
    ['corpseCloth', 1266.4, 436.8, 1.5],
    ['graveMark', 1265, 433.6, 0.1],
    ['graveMound', 1265, 435, 0.1],
  ])
  fence(
    s,
    'lodge',
    ['fenceWattle', 'fenceWattle', 'fenceBroken'],
    2.8,
    [
      { x: 1290, y: 453 },
      { x: 1281, y: 455.6 },
      { x: 1270, y: 455 },
      { x: 1263, y: 449 },
      { x: 1262, y: 440 },
    ],
    { loss: 0.12 },
  )
  s.post('kennel', 'sign', '犬小屋', s.at(1272.4, 451.8), {
    text: '三つの首輪に名前が彫ってある。どの綱も、噛み切られたのではなく、刃物で切ってある。',
    reach: 2,
  })
  s.post('grave', 'sign', '新しい墓', s.at(1265.6, 436), {
    text: '「妻マルタ」と彫った下に、別の手つきで「まだ外で呼んでいる」と刻み足してある。',
    reach: 2,
  })
  s.store('cage', '罠の檻', s.at(1287.6, 449.6), { fixed: ['meatRaw', 'rope'], reach: 2 })
  // 主人を失った三頭。小屋の周りから離れず、呼ばれれば走る。
  s.seat('pack0', 'hound', { ...s.at(1273, 453.4), turn: 0.6 }, { mood: 'asleep' })
  s.seat('pack1', 'hound', { ...s.at(1269.8, 451.4), turn: 2.2 }, { mood: 'asleep' })
  s.seat('pack2', 'hound', { ...s.at(1266.6, 452.8), turn: 4 }, { routine: 'eat' })
}
function burner(s: Site) {
  const { x, y } = kiln
  things(s, [
    ['kiln', x, y - 2.4, 0.1, { lit: true }],
    ['woodpile', x + 4.6, y - 1.6, 0.2],
    ['woodpile', x + 5.4, y + 0.6, 1.5],
    ['woodpile', x + 4.2, y + 2.8, -0.2],
    ['logFallen', x - 5.8, y - 1.4, 0.5],
    ['stump', x - 6.8, y + 2.2, 0],
    ['stump', x - 4.4, y - 5.2, 1],
    ['stump', x + 1.6, y - 7.4, 2],
    ['chopBlock', x - 3.4, y + 1.2, 0.4],
    ['handcart', x - 4.6, y + 4.4, 0.7],
    ['sacks', x + 1.8, y + 3.6, 0.3],
    ['spade', x + 2.4, y + 0.6, 0.8],
    ['bucket', x - 1.8, y + 1.4, 0],
    ['lanternPost', x - 2.6, y + 3.2, 0, { lit: true }],
    ['bench', x + 0.2, y + 4.8, 0.1],
    ['corpseCloth', x + 6.8, y - 4.4, 0.7],
    ['tentB', x + 9, y + 5, -0.5],
  ])
  s.store('kiln', '炭焼き窯の炭', s.at(x, y + 0.2), {
    fixed: ['charcoal*6', 'torch*2'],
    reach: 2,
  })
  s.store('sacks', '炭焼きの袋', s.at(x + 1.8, y + 3.6), {
    fixed: ['firepot', 'flint', 'cloth*2'],
    reach: 1.8,
  })
  s.post('fire', 'hearth', '炭焼き窯の火', s.at(x, y + 0.4), { reach: 1.8 })
  s.post('log', 'note', '炭の袋に留めた紙', s.at(x + 0.2, y + 4.4), {
    data: { note: 'burner' },
    reach: 1.8,
  })
  s.seat('burner', 'walker', { ...s.at(x - 3.4, y + 2.4), turn: -quarter }, { routine: 'chop' })
}
// 二つの門と、その両脇の垣。門だけが夜ごとに伸び、昼に切れば朝の続きまで通れる。
function walls(s: Site) {
  for (const [id, path] of Object.entries(hedges))
    fence(s, id, ['hairThicketA', 'hairThicketB', 'hairThicketA'], 3.7, path)
  for (const id of ['S', 'N'] as const) {
    const q = gates[id]
    s.put('hairGate', q.x, q.y, { turn: q.turn, size: 1.12, when: `gate${id}` })
    // 切った後の残り。両脇に短い束が立つ。
    for (const side of [-1, 1])
      s.put('hairFall', q.x + side * 3, q.y - 0.3, {
        turn: q.turn + side * 1.2,
        size: 0.8,
        when: `!gate${id}`,
      })
    const p = s.at(q.x, q.y),
      when = `gate${id}`
    s.post(`cut${id}`, 'act', '道をふさぐ髪', p, {
      reach: 2.1,
      when,
      data: {
        verb: '髪を断つ',
        time: 140,
        tool: ['hatchet', 'greataxe', 'saw'],
        sets: { [`cut${id}`]: 1 },
        sound: 'chop',
        loud: 15,
        again: true,
        if: `!fire${id}`,
        deny: 'もう火が回っている',
      },
    })
    s.post(`burn${id}`, 'act', '道をふさぐ髪', p, {
      reach: 2.1,
      when,
      data: {
        verb: '松明の火を移す',
        time: 45,
        tool: ['torch'],
        sets: { [`burn${id}`]: 1 },
        sound: 'ignite',
        loud: 8,
        again: true,
        if: `!fire${id}`,
        deny: 'もう火が回っている',
      },
    })
    // 道具が一つもなくても、時間をかければ通れる。
    s.post(`pull${id}`, 'act', '道をふさぐ髪', p, {
      reach: 2.1,
      when,
      data: {
        verb: '手で編み目をほどく',
        time: 780,
        sets: { [`cut${id}`]: 1 },
        sound: 'cloth',
        loud: 5,
        again: true,
        if: `!fire${id}`,
        deny: 'もう火が回っている',
      },
    })
  }
  things(s, [
    ['signpost', 1304.4, 414.4, 0.2],
    ['effigy', 1312.6, 413.4, -0.3],
    ['effigy', 1304.2, 412.2, 0.4],
    ['corpseCloth', 1306.2, 412.8, 0.9],
    ['stainD', 1306.6, 412.6, 0],
    ['rootStair', 1289, 418.4, 0.05],
    ['rootStair', 1296, 323.2, -0.05],
    ['cellarDoor', 1296, 368, 0],
    ['lanternPost', 1292.6, 420.6, 0, { lit: true }],
    ['lanternPost', 1299.6, 325.4, 0, { lit: true }],
    ['candles', 1297.8, 369.4, 0, { lit: true }],
    ['signpost', 1305, 326.6, -0.3],
    ['effigy', 1312.4, 328.8, 0.5],
    ['corpseCloth', 1312.6, 330.6, 0.3],
  ])
  s.post('south', 'sign', '分かれ道の道しるべ', s.at(1304.4, 415), {
    text: '「門が閉じている時は、西の根元の穴か、東の吊り階段へ」。その下に、新しい刃の跡で「呼ばれても、返事をするな」。',
    reach: 2,
  })
  s.post('north', 'sign', '北の道しるべ', s.at(1305, 327.2), {
    text: '「門が閉じている時は、西の根元の穴か、東の吊り階段へ」',
    reach: 2,
  })
  s.store('cutter', '門の前で倒れた男', s.at(1306.2, 412.8), {
    fixed: ['hatchet', 'torch', 'candle'],
    reach: 1.8,
  })
}
function square(s: Site) {
  // 主役の大樹。村の者が供えた灯りが、根の間に残る。
  s.put('greatTrunk', great.x, great.y, { turn: 0.6, up: -0.1 })
  things(s, [
    ['crownA', great.x - 3, great.y + 0.6, 0.3, { up: 13.6, size: 1.25 }],
    ['crownA', great.x + 3, great.y - 0.6, 2.4, { up: 14.2, size: 1.2 }],
    ['crownB', great.x, great.y + 3, 4.2, { up: 14, size: 1.25 }],
    ['crownRed', great.x + 0.6, great.y - 3, 5.2, { up: 14.6, size: 1.2 }],
    ['candles', 1312, 364.6, 0.3, { lit: true }],
    ['candles', 1313.4, 365.6, 0.1, { lit: true }],
    ['candles', 1318, 365.8, 0.6, { lit: true }],
    ['candelabra', 1311.2, 363.4, 0, { lit: true }],
    ['bench', 1311.6, 368, 0.4],
    ['bench', 1315, 369, 0.05],
    ['effigy', 1319.6, 366.2, 0.4],
    ['effigy', 1310.6, 366, -0.5],
    ['ropeCoil', 1316.6, 367.4, 0],
    // 村の下の、共同の井戸と仕事場。
    ['wellRoof', 1299.6, 374.2, 0.2],
    ['bucket', 1301.4, 375.6, 0],
    ['trough', 1296.8, 376.4, 1.4],
    ['table', 1290.8, 383.6, 0.4],
    ['chopBlock', 1288.4, 386.6, 0],
    ['woodpile', 1286.2, 383.6, 1.4],
    ['clothLine', 1291.8, 390.4, 0.15],
    ['handcart', 1310.4, 398, 0.3],
    ['crate', 1311.6, 401, 0.2],
    ['barrel', 1310.4, 402.2, 0],
    ['brazier', 1303, 393.6, 0, { lit: true }],
    ['logFallen', 1299.6, 395.4, 0.5],
    ['stool', 1304.8, 395, 0],
    ['mushroomBig', 1286, 366.4, 0.5],
    ['logHollow', 1288.6, 355.4, 0.7],
    ['rockBig', 1284.4, 349.6, 1.2],
    ['hairRoot', 1293.4, 351.8, 0.6],
    ['hairRoot', 1303.6, 348.6, 2],
    ['bramble', 1300.6, 341.6, 0.3],
    ['cage', 1303.2, 356, 0.6],
    ['wagonWreck', 1299.4, 360.4, 0.9],
  ])
  s.post('well', 'well', '吊り村の井戸', s.at(1299.6, 374.2), { reach: 2.4 })
  s.post('squarefire', 'hearth', '広場の火', s.at(1303, 394.4), { reach: 1.8 })
  s.post('great', 'sign', '大樹に供えた灯り', s.at(1313, 366.6), {
    text: '幹に耳を当てると、遠くで大勢が息を吸う音がする。吐く音は、しない。',
    reach: 2.2,
  })
  s.post('hollowlog', 'hide', 'うろのある倒木', s.at(1288.6, 355.4), { reach: 2 })
  s.store('wagon', '夜逃げの荷馬車', s.at(1299.4, 360.4), {
    fixed: ['cloth*2', 'nails*8', 'bread', 'coin*14'],
    reach: 2.6,
  })
  s.store('handcart', '村の荷車', s.at(1310.4, 398), {
    fixed: ['turnip*2', 'cabbage', 'rope'],
    reach: 2,
  })
  // 物干しの布で遺体を縫う者と、縫い上げた体。
  s.seat('tailor', 'tailor', { ...s.at(1294.6, 390.8), turn: Math.PI })
  s.seat('sewn', 'sewn', { ...s.at(1296.4, 387.4), turn: 1.2 }, { mood: 'corpse' })
  // 声に聞き入る者たち。窪地の方を向いて立ち、大きな音がするまで動かない。
  const list = [
    [1334, 372, 0],
    [1336.4, 374.6, 0],
    [1337.4, 370.4, 0],
    [1339, 377.4, 1],
    [1340.4, 373, 0],
    [1341, 368.6, 2],
    [1342.8, 375.6, 0],
    [1343.6, 371, 0],
    [1335, 379.4, 0],
    [1338, 382, 1],
    [1333.6, 367.6, 0],
    [1344.4, 379.2, 2],
  ] as const
  for (const [i, [x, y, k]] of list.entries())
    s.seat(
      `rapt${i}`,
      ['walker', 'paired', 'runner'][k]!,
      { ...s.at(x, y), turn: Math.atan2(hollow.y - y, hollow.x - x) },
      { mood: 'fixed', when: '!forestCalm' },
    )
  things(s, [
    ['bench', 1331.4, 374.4, 0.1],
    ['effigy', 1332.2, 381.6, 0.2],
    ['effigy', 1346.4, 366.2, -0.4],
    ['effigy', 1347, 374.6, 0.1],
  ])
  s.post('rapt', 'sign', '踏み固められた輪', s.at(1331.4, 375.6), {
    text: '同じ所を何十日も踏んだ足跡が、東を向いて止まっている。踵の下だけ、草が生えている。',
    reach: 2,
  })
}
function wolves(s: Site) {
  const { x, y } = den
  things(s, [
    // 広場側の入口は、髪の束が絡んで筒になっている。
    ['hairTunnel', 1270.6, 374, quarter, { size: 1.05 }],
    ['hairTunnel', 1266.6, 374.2, quarter + 0.1, { size: 0.98 }],
    ['rockBigB', x - 8, y - 8, 0.4],
    ['rockBig', x - 11, y - 3, 1.6],
    ['rockBigB', x - 11.4, y + 3.6, 2.5],
    ['rockBig', x - 8, y + 9, 3.6],
    ['slab', x - 4.6, y - 9.6, 0.5],
    ['logHollow', x - 5.4, y - 1.2, 0.3, { size: 1.2 }],
    ['bones', x - 1.8, y - 3, 0.4],
    ['bones', x - 3.4, y + 2.4, 2],
    ['boneHeap', x - 7, y + 3, 0.7],
    ['horseSkeleton', x + 2.4, y + 5.4, 0.8],
    ['corpseCloth', x + 3, y - 5.6, 2],
    ['stainD', x - 0.6, y - 0.6, 0],
    ['stainD', x + 5, y + 1.4, 1],
    ['hangedCage', x + 7, y - 8.4, 0.6],
    ['pineDead', x - 2, y + 11, 0.2],
    ['bramble', x + 6.4, y + 8.6, 1],
  ])
  const knot = s.at(x - 1, y + 1)
  s.put('hairKnot', knot.x, knot.y, { size: 1.35, turn: 2.2, when: '!knotBurner' })
  s.post('knotBurner', 'act', '髪の結び目', knot, {
    reach: 2.8,
    when: '!knotBurner',
    data: { verb: '結び目をほどく', time: 120, sets: { knotBurner: 1 }, sound: 'cloth', loud: 4 },
  })
  s.put('packBasket', x + 2.7, y - 4.6, { turn: 0.4 })
  s.store('burner', '炭焼きの背負い籠', s.at(x + 3, y - 5.6), {
    fixed: ['charcoal*3', 'firepot', 'torch'],
    reach: 2,
  })
  s.post('claw', 'sign', '髪の道の入口の爪痕', s.at(1273.6, 373.8), {
    text: '髪の束に、人の手の幅の爪痕。焦げた所にだけ、傷がない。',
    reach: 2,
  })
  s.seat('wolf', 'wolf', { ...s.at(x - 4, y + 4.6), turn: 0.4 }, { mood: 'asleep' })
  s.seat(
    'wolf2',
    'wolf',
    { ...s.at(1282, 330), turn: 1.4 },
    {
      rounds: [
        { x: 1282, y: 330 },
        { x: 1268, y: 322 },
        { x: 1252, y: 336 },
        { x: 1262, y: 352 },
      ],
    },
  )
}
// 呼び声の居場所。似た幹が五本並び、そのどれかに紛れている。
function throat(s: Site) {
  const { x, y } = hollow
  things(s, [
    ['mouthCluster', x - 10, y - 14, 0.4],
    ['mouthCluster', x + 13, y + 9, 2.2],
    ['mouthCluster', x - 2, y + 16.4, 1.1],
    ['hairFall', x - 14.6, y - 8, 0.9],
    ['hairFall', x + 9, y - 13.6, -0.4],
    ['hairCurtain', x - 13.4, y + 6.6, 1.2],
    ['hairCurtain', x + 5.6, y + 14, 0.2],
    ['corpseHeap', hammer.x + 1.4, hammer.y - 3, 0.6],
    ['boneHeap', hammer.x + 2.6, hammer.y + 2, 1.7],
    ['skulls', hammer.x - 2, hammer.y + 2.4, 0.3],
    ['stump', hammer.x, hammer.y, 0.4, { size: 1.15 }],
    ['hammerGreat', hammer.x + 0.1, hammer.y, 0.7, { up: 0.52, size: 1.7, when: '!hammerTaken' }],
    // 帰らない者を迎えに来た人たちが、置いていった灯り。
    ['lanternPost', hammer.x - 1.5, hammer.y - 1.2, 0, { lit: true }],
    ['candles', x + 1.2, y + 5.4, 0.3, { lit: true }],
    ['lanternPost', x - 12.6, y + 1.4, 0, { lit: true }],
    ['corpseCloth', x - 12, y + 0.4, 2],
    ['corpseCloth', x - 3, y - 2, 0.3],
    ['corpseCloth', x + 5, y + 3, 1.9],
    ['stainD', x, y, 0],
    ['stainD', x + 7, y - 4, 1],
    ['bramble', x + 16, y - 9, 0],
    ['rockBigB', x + 21, y + 3, 0.6],
    ['rockBig', x + 20, y - 9, 2.6],
    ['hairRoot', x - 7, y + 9, 0],
    ['hairRoot', x + 2, y - 9.6, 1],
    ['logHollow', x - 9.6, y + 12.6, 0.5],
  ])
  s.store('hammer', '切り株の大槌', s.at(hammer.x, hammer.y), {
    fixed: ['greatHammer', 'whiteStone'],
    reach: 2,
  })
  s.post('hammer', 'sign', '大槌の柄', s.at(hammer.x, hammer.y - 0.9), {
    text: '柄に「エルゼ」と焼き印がある。楔を打つ時に使う、頭の重い槌だ。',
    reach: 1.8,
  })
  // 本体と会う前に、戦わない道があることを知らせる。
  s.post('robbed', 'sign', '布を掛けた女の手紙', s.at(x - 12, y + 0.4), {
    text: '「声を借りているだけなら、返させればいい。結び目は三つ。猟師のは根の下、木こりのは吊り村の上の家、炭焼きのは西の狼の巣」。三つ目まで、印は付いていない。',
    reach: 2.2,
  })
  s.post('hollowlog2', 'hide', 'うろのある倒木', s.at(x - 9.6, y + 12.6), { reach: 2 })
  s.seat('caller', 'caller', { ...s.at(x - 6, y - 8), turn: Math.PI }, { when: '!forestCalm' })
}
function shrine(s: Site) {
  const { x, y } = chapel
  things(s, [
    ['chapelTree', x, y, 0, { size: 1.15 }],
    ['crownA', x, y - 0.2, 0.8, { up: 7.2 }],
    ['candles', x - 1.4, y + 4.2, 0, { lit: true }],
    ['candles', x + 1.5, y + 4.4, 0.4, { lit: true }],
    ['candelabra', x + 2.6, y + 3.4, 0, { lit: true }],
    ['pew', x - 1.6, y + 7, 0],
    ['pew', x + 1.4, y + 7.2, 0.06],
    ['bench', x - 1.4, y + 9, 0.1],
    ['flowersWhite', x - 3.4, y + 4.6, 0],
    ['flowersPale', x + 4, y + 5.4, 0],
    ['mushroomRing', x - 4.4, y + 7.6, 0],
    ['standingStone', x + 5.6, y + 1.8, 0.3],
    ['gravestoneA', x - 5.4, y + 2.4, 0.1],
    ['gravestoneB', x - 7, y + 3.6, -0.2],
    ['graveMound', x - 5.4, y + 3.8, 0.1],
  ])
  s.post('chapel', 'sign', '幹の祠', s.at(x, y + 4), {
    text: '「おまえの本当の声を、忘れないうちに言っておけ」。棚に、名前と、その人だけの口癖を書いた木札が並ぶ。「笑ってから呼ぶ人」「戸を二度叩く人」「返事を待たない人」。',
    reach: 2.2,
  })
  s.store('chapel', '祠の供え物', s.at(x + 0.8, y + 3.6), {
    fixed: ['candle*3', 'salve', 'herb*2'],
    reach: 2,
  })
  s.post('pew', 'hide', '長椅子の陰', s.at(x + 1.4, y + 6.6), { reach: 1.7 })
  s.post('herbs', 'gather', '薬草', s.at(x - 3.4, y + 4.8), {
    reach: 1.7,
    data: { gives: ['herb'], back: 48 },
  })
  s.seat('hare0', 'hare', s.at(x + 4.4, y + 8))
  s.seat('hare1', 'hare', s.at(x - 6.4, y + 8.6))
}
function road(s: Site) {
  const m = meadow
  things(s, [
    // 南の入口。
    ['effigy', 1279.4, 465.4, 0.3],
    ['effigy', 1272, 466.4, -0.2],
    ['signpost', 1281.6, 468.8, 0.3],
    ['hangedCage', 1289, 456.6, 0.8],
    ['corpseCloth', 1302.8, 432.6, 0.4],
    ['logFallen', 1312.6, 428, 0.8],
    ['handcart', 1314.4, 423.4, 1.8],
    // 北西の道端。
    ['hairFall', 1287, 294, 0.6],
    ['cairn', 1281, 288, 0],
    ['effigy', 1283, 289, 0.4],
    ['corpseHeap', 1258.6, 296.4, 0.5],
    ['handcart', 1263.4, 293.2, 0.3],
    ['signpost', 1271, 279.4, 0.4],
    ['candles', 1271.9, 280.1, 0.4, { lit: true }],
    ['logHollow', 1294.6, 313.6, 0.2],
    // 角の獣の草地。
    ['standingStone', m.x + 6, m.y - 7, 0.4],
    ['logFallen', m.x - 6, m.y + 7, 1.4],
    ['bones', m.x + 2, m.y + 3, 0.5],
    ['boneSpur', m.x + 9, m.y + 4, 1],
  ])
  s.post('mouth', 'sign', '森の入口の道しるべ', s.at(1281.6, 469.6), {
    text: '「北、見張りの城塞。南、血の鉱山」。板の裏に「日が落ちたら、北の道も南の道も朝まで閉じる」。',
    reach: 2,
  })
  s.post('cage', 'sign', '吊られた檻', s.at(1289, 458), {
    text: '中の者は、耳をそぎ落とされている。床板に爪で「これで聞こえない」と書いてある。',
    reach: 2.4,
  })
  s.store('road', '道で倒れた薬売り', s.at(1302.8, 432.6), {
    fixed: ['tonic', 'herb', 'coin*9'],
    reach: 1.8,
  })
  s.store('north', '北道の荷車', s.at(1263.4, 293.2), {
    fixed: ['wood*3', 'rawWater', 'nails*5'],
    reach: 2,
  })
  s.post('northlog', 'hide', 'うろのある倒木', s.at(1294.6, 313.6), { reach: 2 })
  s.post('stag', 'sign', '角の跡', s.at(m.x + 6, m.y - 5.4), {
    text: '石に、枝分かれした角を研いだ跡がある。新しい粉が、まだ乾いていない。',
    reach: 2,
  })
  s.seat(
    'stag',
    'stag',
    { ...s.at(m.x, m.y), turn: 2.4 },
    {
      rounds: [
        { x: m.x, y: m.y },
        { x: m.x + 9, y: m.y - 3 },
        { x: m.x + 3, y: m.y + 8 },
        { x: 1350, y: 309 },
      ],
    },
  )
  s.seat('hare2', 'hare', s.at(m.x - 8, m.y - 6))
  s.seat('hare3', 'hare', s.at(1300, 446))
  for (const [i, [x, y]] of (
    [
      [1259, 298],
      [1261, 295],
      [1304, 430.6],
      [1292, 455],
    ] as const
  ).entries())
    s.seat(`crow${i}`, 'crow', s.at(x, y))
  s.seat('pair0', 'paired', { ...s.at(1262.6, 299.6), turn: 1.2 }, { routine: 'dig' })
  s.seat('pair1', 'paired', { ...s.at(1291, 362.4), turn: 0.4 })
  s.seat(
    'road0',
    'walker',
    { ...s.at(1296.4, 304), turn: 0.8 },
    {
      rounds: [
        { x: 1296.4, y: 304 },
        { x: 1306, y: 316 },
        { x: 1307, y: 326 },
      ],
    },
  )
  s.seat('road1', 'walker', { ...s.at(1305.4, 424), turn: -1.4 }, { mood: 'corpse' })
  s.seat('villager0', 'walker', { ...s.at(1289, 385), turn: 1.8 }, { routine: 'chop' })
  s.seat('villager1', 'walker', { ...s.at(1291.8, 389), turn: 1.6 }, { routine: 'wash' })
  s.seat('villager2', 'crawler', { ...s.at(1306.4, 392), turn: 2 })
  s.seat('hang0', 'walker', { ...s.at(1327, 419), turn: 2.4 }, { mood: 'corpse' })
}
