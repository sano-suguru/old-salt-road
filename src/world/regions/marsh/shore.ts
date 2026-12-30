import { furnish } from '../../lay/inside.ts'
import { fence, grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { wellUp } from '../scatter.ts'
import { quay } from './land.ts'
import { gate } from './sluice.ts'
import { inside, low, quarter } from './village.ts'

const wood = ['willow', 'alder', 'alder', 'oakDead', 'thornTree', 'birch']
const brush = ['reeds', 'reedsB', 'cattail', 'tallGrass', 'tallGrassB', 'fern', 'bramble']
const loose = ['rockA', 'rockB', 'rockC', 'stump', 'logFallen', 'mossMound', 'rootTangle']
// 岸。マティスの小屋、杭の家、墓の丘、土手と水門。
export function shore(s: Site) {
  ferryman(s)
  hamlet(s)
  graves(s)
  sluice(s)
  dyke(s)
  woods(s)
}
function ferryman(s: Site) {
  const hut = s.house('ferrymanHut', 'マティスの小屋', 729.4, 591, { turn: quarter, lit: true })
  furnish(s, 'hut', hut, {
    マティスの部屋: [
      ['hearth', { lit: true }],
      [
        'table',
        { middle: true, called: '', top: ['candle', 'fishCooked'], lit: true, note: 'elsa4' },
      ],
      ['cot', { called: '' }],
      [
        'chest',
        {
          called: '渡し守の箱',
          fixed: ['rope', 'cloth*2'],
        },
      ],
    ],
  })
  const room = hut.rooms[0]!
  s.post('hut/wall', 'sign', '数を刻んだ壁', inside(room, 1.3, -1.6), {
    text: '縦の線が、5本ずつ束ねてある。205で途切れ、そこから先に、短い線が9本だけ離して刻んである。',
    reach: 1.9,
  })
  const folk = (
    id: string,
    p: { layer: number; x: number; y: number; z: number },
    turn: number,
    data: Record<string, unknown> = {},
  ) =>
    s.post(`mathis/${id}`, 'place', '', p, { turn, data: { who: 'mathis', in: 'marsh', ...data } })
  folk('net', s.at(735.2, 586.6), 0.4, { routine: 'weave' })
  folk('pier', { layer: 0, x: 740.4, y: 580.4, z: quay + 0.9 }, -0.4)
  folk('table', inside(room, 0.9, 0.5), Math.PI)
  // 夜は桟橋の先で、水から上がる者を数える。
  folk('count', { layer: 0, x: 743.2, y: 580.9, z: quay + 0.9 }, -0.6, { night: true })
  folk('sleep', inside(room, 0.6, -0.8), quarter, { night: true })
  things(s, [
    ['brazier', 736, 582.6, 0.2, { lit: true }],
    ['lanternPost', 745.4, 581.4, 0, { z: quay + 0.9, lit: true }],
    ['netRack', 736.6, 588, 0.5],
    ['eelTrap', 740.4, 584.6, 0.9],
    ['boatWreck', 736.4, 593.6, 1.1],
    ['ropeCoil', 738, 581.2, 0, { z: quay + 0.9 }],
    ['oar', 726.2, 585.4, 0.3],
    ['woodpile', 724.8, 588.6, quarter],
    ['chopBlock', 724.4, 585.6, 0],
    ['bench', 733.6, 583.4, -0.3],
    ['bucket', 734.6, 581.4, 0],
    ['dryingRack', 723.6, 594.4, 0.2],
    ['signpost', 731.4, 580.4, 0.3],
    ['reedStack', 726.4, 598.6, 0.3],
    ['reedStack', 729.6, 599.4, 1.2],
    ['willow', 739.6, 589.6, 0.8],
  ])
  s.post('hut/sign', 'sign', '道しるべ', s.at(731.4, 580.4), {
    text: '「東　鉱山」。その下に、炭で「渡し　休み」と書き足してある。',
  })
  // 岸まで引いてきた荷を、舟へ積み替えられる。
  s.post('cart', 'vehicle', '荷車', s.at(735.4, 579.2), { turn: 0.6, data: { kind: 'cart' } })
  s.post(
    'boat',
    'vehicle',
    '舟',
    { layer: 0, x: 744, y: 582.5, z: 5.1 },
    {
      turn: 0.05,
      data: { kind: 'boat' },
    },
  )
  s.zone('marsh/ferry', 733, 584, 12, { name: 'マティスの渡し' })
  // 網小屋。床の落とし戸から、礼拝堂の下の水路へ下りられる。
  const net = s.house('stiltE', '網小屋', 717.5, 566.6, { turn: -0.12 })
  furnish(s, 'net', net, {
    網小屋: [
      ['basket', { called: '' }],
      ['crate', { fixed: ['rope', 'snare', 'hook'] }],
      ['ropeCoil', { called: '' }],
    ],
    樽の部屋: [['barrel', { called: '塩の樽', fixed: ['fish*2', 'meatDried'] }]],
  })
  things(s, [
    ['eelTrap', 710.6, 571.6, 0.4],
    ['netRack', 724.8, 574, 1.4],
    ['boatWreck', 709.6, 563, 2.4],
    ['stakeRow', 725.4, 569.6, 1.3],
  ])
  return net
}
function hamlet(s: Site) {
  // 浅瀬の杭の家。水が引いても、床下は泥のまま残る。
  const z = 4.5
  const tall = s.house('stiltB', '杭の上の二階家', 722.5, 539.6, { z, lit: true }),
    wide = s.house('stiltC', '網を編む人の家', 732.5, 534.5, { z, turn: quarter }),
    lean = s.house('stiltD', '傾いた家', 727.6, 553.6, { z, turn: Math.PI }),
    old = s.house('stiltA', '葦刈りの家', 713.4, 549.4, { z: 4.7, turn: -quarter })
  furnish(s, 'tall', tall, {
    台所: [
      ['stove', {}],
      ['table', { middle: true, called: '', top: ['pots'] }],
      ['cupboard', { fixed: ['grain*2', 'meatDried'] }],
    ],
    寝室: ['bed', ['chest', { fixed: ['bolt*6', 'bandage*2'] }], ['candles', { lit: true }]],
  })
  s.seat(
    'tall/lodger',
    'lodger',
    {
      ...inside(
        tall.rooms.find((r) => r.name === '寝室')!,
        0.6,
        0.7,
      ),
      turn: 2,
    },
    { mood: 'ceiling' },
  )
  furnish(s, 'wide', wide, {
    居間: ['hearth', ['cupboard', { at: [-2.4, -0.5], turn: Math.PI }]],
    寝室: [
      ['cot', { at: [2.4, -1.3] }],
      ['chest', { at: [0.9, -0.5] }],
    ],
    網を編む部屋: [
      ['spinningWheel', { at: [-0.2, 1.7], turn: quarter, called: '' }],
      ['basket', { at: [-2, 1.05], fixed: ['needle', 'cloth*3'] }],
    ],
  })
  furnish(s, 'lean', lean, {
    居間: [
      ['tableRound', { at: [-1.9, -0.9], called: '' }],
      ['shelf', { at: [-2.2, 1.5], turn: Math.PI, table: 'fisher' }],
    ],
    傾いた寝室: [
      ['bed', { at: [2.7, -0.4] }],
      ['crate', { at: [0.9, -1.3], fixed: ['firepot', 'charcoal*2'] }],
    ],
  })
  furnish(s, 'old', old, {
    居間: ['hearth', ['chest', { fixed: ['spear', 'herb*2'] }], ['stool', {}]],
    寝床: [['straw', { at: [1.6, -1] }]],
  })
  // 住んでいた者は、まだ同じ事をしている。
  s.seat('wide/weave', 'walker', inside(wide.rooms[2]!, 0.4, 0.2, 1), { routine: 'weave' })
  s.seat('wide/bed', 'crawler', inside(wide.rooms[1]!, 0.2, 0.2), { mood: 'hidden' })
  s.seat('old/sit', 'walker', inside(old.rooms[0]!, 0.3, 0.8, 2), { routine: 'sit' })
  s.seat('lean/bloated', 'bloated', inside(lean.rooms[1]!, 0.7, -0.9, 0.5), { mood: 'corpse' })
  for (const [x, y, turn] of [
    [717.6, 557.6, -0.95],
    [719.4, 555.1, -0.95],
    [721.1, 550.4, -1.35],
    [721.8, 547.4, -1.2],
    [723.6, 545.6, 0],
    [726.6, 545.6, 0.05],
    [729.6, 546, 0.3],
    [732.3, 547.4, 0.75],
    [727.6, 542.6, -1.35],
    [728.2, 539.8, -1.35],
    [719.6, 553, -1.3],
  ] as const)
    s.put('boardwalk', x, y, { turn, z: 4.83 })
  things(s, [
    ['lampBlood', 725.2, 547, 0, { z: 4.4 }],
    ['boat', 731.2, 541.4, 0.8, { z: 4.62 }],
    ['stakeRow', 719.4, 545.4, 0.2],
    ['eelTrap', 734.6, 542, 1.8],
    ['bucket', 725.9, 544.9, 0, { z: 5.2 }],
    ['basket', 730, 545.4, 0.4, { z: 5.2 }],
    ['corpseCloth', 723.4, 549.6, 0.5],
    ['oakDead', 737.8, 541.4, 1.2],
    ['willow', 712.6, 538.8, 0.6],
  ])
  s.zone('marsh/hamlet', 725, 545, 15, { name: '杭の家' })
}
function graves(s: Site) {
  // マティスが立てた杭。並びの端に、9人分の場所が空いている。
  const r = s.random('graves')
  let n = 0
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 9; i++) {
      const x = 683 + i * 2.7 + Math.sin(j * 1.3) * 0.5 + (r() - 0.5) * 0.7,
        y = 541 + j * 2.5 + Math.sin(i * 0.9) * 0.6 + (r() - 0.5) * 0.6
      if (Math.hypot((x - 694) / 1.15, y - 551.5) > 11 || r() < 0.1) continue
      if (x > 699.4 && y > 546.6) continue
      s.put(r.pick(['graveMark', 'graveMark', 'stakeRow', 'gravestoneB', 'graveMound']), x, y, {
        turn: (r() - 0.5) * 0.5 + (r() < 0.2 ? 0.8 : 0),
        size: 0.85 + r() * 0.25,
      })
      n++
    }
  things(s, [
    ['graveOpen', 702.1, 549.0, -0.15],
    ['graveOpen', 705.1, 550.3, 0.35],
    ['graveOpen', 708.5, 549.2, -0.05],
    ['graveOpen', 702.8, 552.6, 0.3],
    ['graveOpen', 706.3, 553.5, 0.1],
    ['graveOpen', 709.9, 552.4, 0.5],
    ['graveOpen', 701.8, 556.0, -0.2],
    ['graveOpen', 704.9, 557.1, 0.25],
    ['graveOpen', 709.5, 556.2, -0.3],
    ['spade', 707.9, 558.6, 0.6],
    ['tallGrass', 705, 551.4, 0.4],
    ['tallGrass', 709, 551.2, 2],
    ['tallGrass', 708.8, 555, 1.1],
    ['willow', 684.2, 543.6, 0.4],
    ['oakDead', 698.6, 540, 2.6],
    ['shrineRoad', 697.6, 565.6, 0.2],
    ['candles', 698.8, 566.6, 0, { lit: true }],
    ['bench', 700.6, 565.4, 0.3],
    ['lampOld', 704.4, 567.6, 0],
    ['bier', 711.4, 558.6, 1.1],
  ])
  s.post('graves', 'sign', '並んだ杭', s.at(701.6, 560.6), {
    text: '1本ずつ名を彫った杭が、205本。端の9つの穴には、まだ何も立っていない。',
    reach: 2.4,
  })
  s.store('bier', '棺台の包み', s.at(711.4, 558.6), { fixed: ['cloth*2', 'candle*2'], reach: 1.9 })
  s.seat('graves/walker', 'walker', { ...s.at(702.4, 554.2), turn: 2.2 }, { routine: 'hoe' })
  s.seat('graves/crow', 'crow', s.at(692, 552))
  s.seat('graves/crow2', 'crow', s.at(695, 549))
  s.zone('marsh/graves', 694, 553, 14, { name: '名の丘' })
  return n
}
function sluice(s: Site) {
  // 水門。小屋の巻き上げ機で開け閉めする。
  const { z } = gate
  s.put('sluice', gate.x, gate.y, { turn: gate.turn, z, when: '!marshLow' })
  s.put('sluiceOpen', gate.x, gate.y, { turn: gate.turn, z, when: 'marshLow' })
  things(s, [
    ['dyke', 790.4, 560.85, quarter, { z }],
    ['dyke', 790.4, 571.15, quarter, { z }],
    ['dyke', 789.6, 576, quarter + 0.32, { z }],
    ['dyke', 787, 580.2, quarter + 0.75, { z }],
    ['dykeStep', 792.6, 561.2, -quarter, { z }],
    ['dykeStep', 792.6, 571.4, -quarter, { z }],
  ])
  // 初めの向きの画面で、上がり口が見える側へ向ける。
  const hut = s.house('sluiceHouse', '水門の小屋', 801.6, 558.4, { turn: Math.PI })
  furnish(s, 'sluice', hut, {
    巻き上げ機の部屋: [
      ['winch', { middle: true, called: '' }],
      ['shelf', { table: 'tools', fixed: ['tallow*2'] }],
      ['crate', { fixed: ['scrap*3', 'rope'] }],
      ['lanternHook', { lit: true }],
    ],
  })
  const room = hut.rooms[0]!
  const common = { time: 210, sound: 'winch', loud: 34, again: true } as const
  s.post('winch/open', 'act', '巻き上げ機', inside(room, 0, 0.2), {
    when: '!marshLow',
    reach: 2,
    data: {
      ...common,
      verb: '巻き上げ機を回して、水を抜く',
      sets: { marshLow: 1 },
      say: '綱が張り、足の下で水が動き始めた',
    },
  })
  s.post('winch/shut', 'act', '巻き上げ機', inside(room, 0, 0.2), {
    when: 'marshLow',
    reach: 2,
    data: {
      ...common,
      verb: '歯止めを外して、水門を閉じる',
      undo: true,
      sets: { marshLow: 0 },
      say: '弁が閉じた。沼が、また満ち始める',
    },
  })
  s.post('sluice/plate', 'sign', '水門の銘板', s.at(794.8, 563.4), {
    text: '「村の者、皆で築く」。その上から、都の採取局の焼き印が押してある。',
    reach: 1.8,
  })
  // 使っていた村の者が残した物。
  s.put('lampNiche', 796.8, 561.2, { turn: 0.1 })
  s.put('offering', 795.7, 562, { turn: 0.4 })
  s.post(
    'sluice/cloth',
    'sign',
    '骨に結んだ布',
    { layer: 0, x: 790.9, y: 563.7, z: gate.z + 1.2 },
    {
      text: '「今年も、閉じていてくれてありがとう」。同じ文の布が何十枚もある。最後の一枚は「ごめんなさい」だけになっている。',
      reach: 1.8,
    },
  )
  s.span('east', 813.6, 591, { turn: -0.25, z: 5.35 })
  things(s, [
    ['sewerMouth', 801.2, 575, Math.PI + 0.75, { z: 1.55 }],
    // 小屋の戸の脇。
    ['lampBlood', 805, 560.6, 0],
    ['crate', 797.4, 553.8, 0.3],
    ['barrel', 797.2, 556.6, 0],
    ['woodpile', 801.4, 554.6, 0],
    ['sledgeTipped', 812.6, 551.4, 0.6],
    ['alder', 797.2, 577, 0.4],
    ['willow', 807.6, 574.6, 1.4],
    ['gibbet', 806.4, 547.4, 0.3],
  ])
  s.post('handcart1', 'vehicle', '荷車', s.at(806.6, 553.4), { turn: 2.8, data: { kind: 'cart' } })
  s.zone('marsh/sluice', 799, 562, 13, { name: '東の水門' })
}
function dyke(s: Site) {
  // 都の兵が切った土手。血の溝が、切れ目から沼へ落ちている。
  const z = 5
  s.span('north', 766.4, 512.4, { turn: 0.12, z: 5.3 })
  things(s, [
    ['dyke', 737.4, 524.4, -0.35, { z }],
    ['dyke', 742.2, 522.4, -0.4, { z }],
    ['dyke', 747, 520.8, -0.25, { z }],
    ['dyke', 751.9, 519.9, -0.12, { z }],
    ['dyke', 756.6, 519.6, 0.02, { z: z - 0.25 }],
    ['dyke', 771.6, 520.6, 0.1, { z: z - 0.2 }],
    ['dyke', 776.5, 521.3, 0.18, { z }],
    ['dyke', 781.3, 522.6, 0.35, { z }],
    ['dyke', 785.7, 524.8, 0.6, { z }],
    ['dykeStep', 747.4, 518.8, Math.PI - 0.25, { z }],
    ['dykeStep', 777, 519.2, Math.PI + 0.18, { z }],
    ['trenchPlank', 768.6, 503.4, 0.2],
    ['spade', 760.2, 515.4, 0.3],
    ['pickaxe', 760.8, 514.4, 1.3],
    ['sacks', 757.6, 516, 0.2],
    ['tentC', 778.6, 507.6, 0.5],
    ['tentD', 752, 506.4, -1.4],
    ['bannerTorn', 762.2, 518.6, 0.2],
    ['bannerRed', 773.4, 516.4, 0.4],
    ['spearRow', 783.4, 512.6, 0.8],
    ['brazier', 772.2, 509, 0],
    ['crateOpen', 775.6, 512.2, 0.6],
    ['wagonWreck', 746.4, 511.8, 0.4],
    ['corpseHeap', 767.4, 519.8, 0.6],
    ['bloodVein', 768.4, 499.6, 1.9],
    ['bloodVein', 765.4, 513.4, 1.75],
    ['bloodCrystal', 767, 496.6, 0.3],
  ])
  wellUp(s, 'spring', s.at(772.4, 488.8), 0.4)
  s.post('handcart3', 'vehicle', '荷車', s.at(773.6, 513.4), { turn: 2.5, data: { kind: 'cart' } })
  s.post('handcart2', 'vehicle', '荷車', s.at(758.4, 511.6), { turn: 0.7, data: { kind: 'cart' } })
  s.store('dyke/crate', '都の荷箱', s.at(775.6, 512.2), {
    fixed: ['pickaxe', 'bloodVial', 'bread'],
    reach: 1.7,
  })
  s.put('travelPack', 778.4, 507.8, { turn: 0.4 })
  s.store('dyke/tent', '天幕の荷', s.at(778.4, 507.8), { table: 'soldier', reach: 2.2 })
  s.put('bedroll', 752, 506.2, { turn: 0.8 })
  s.store('dyke/bed', '天幕の寝袋', s.at(752, 506.2), { fixed: ['gambeson', 'coin*4'], reach: 1.7 })
  // 水が引くと、切れ目の底に2人いる。207の夜の、余りの2人。
  s.during(low, () => {
    things(s, [
      ['corpseCloth', 764.6, 523.4, 0.6],
      ['corpseCloth', 766.2, 524.6, 1.4],
      ['shield', 765.6, 522.6, 0.6],
    ])
    s.post('two', 'act', '都の兵の遺体', s.at(765.4, 524), {
      reach: 2,
      data: {
        verb: '都の兵の遺体を調べる',
        time: 60,
        sets: { marshTwo: 1 },
        gives: ['coin*6', 'bandage'],
        say: '都の工兵が2人。土手を切った時に、一緒に流されたらしい。村の者ではない',
        done: '都の工兵が2人。村の者ではない',
      },
    })
  })
  s.seat('dyke/dig', 'walker', { ...s.at(759.6, 513), turn: 0.4 }, { routine: 'hoe' })
  s.seat('dyke/dig2', 'walker', { ...s.at(775, 511), turn: 2.4 }, { routine: 'hoe' })
  s.seat('dyke/stand', 'walker', { ...s.at(781.4, 511), turn: 1.4 }, { routine: 'stand' })
  s.seat('dyke/leech', 'leech', s.at(767.4, 500.6))
  s.seat('dyke/leech2', 'leech', s.at(765, 509.6))
  s.zone('marsh/dyke', 766, 513, 15, { name: '切られた土手' })
}
function woods(s: Site) {
  const put = (
    id: string,
    x: number,
    y: number,
    r: number,
    n: number,
    parts = [...wood, ...brush, ...loose],
  ) => grove(s, id, x, y, r, parts, { n, gap: 0.5, clump: 0.6, road: 1.4, size: [0.85, 1.25] })
  // 岸を縁取る葦。
  put('edge/w', 739, 594, 9, 22, brush)
  put('edge/nw', 737, 527, 9, 24, brush)
  put('edge/n', 762, 526, 14, 26, brush)
  put('edge/ne', 789, 533, 10, 30, [...brush, 'willow', 'alder'])
  put('edge/e', 794, 582, 8, 22, brush)
  put('hamlet', 716, 536, 9, 24, [...brush, 'willow'])
  put('w/road', 700, 586, 15, 40)
  put('w/hill', 682, 566, 14, 34)
  put('w/far', 686, 524, 17, 40)
  put('nw', 712, 512, 18, 44)
  put('n/hill', 744, 494, 17, 40)
  put('n/far', 772, 480, 15, 30)
  put('ne', 800, 512, 18, 46)
  put('e/road', 822, 560, 15, 38)
  put('e/hill', 826, 532, 15, 34)
  put('se', 833, 588, 14, 32)
  put('se/channel', 806, 600, 12, 34)
  put('s/hill', 772, 636, 17, 42)
  put('sw', 724, 624, 17, 46)
  put('sw/road', 706, 612, 14, 34)
  put('channel', 816, 600, 13, 26, brush)
  fence(
    s,
    'road',
    ['fenceRail', 'fenceBroken'],
    2.8,
    [
      { x: 706, y: 578.4 },
      { x: 716, y: 574.6 },
    ],
    { loss: 0.25 },
  )
}
