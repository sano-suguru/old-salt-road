import { furnish } from '../../lay/inside.ts'
import { mallet, spike, things } from '../../lay/outside.ts'
import type { House, Site } from '../../site.ts'
import { bed, chapelBed, flood, quay } from './land.ts'

export const quarter = Math.PI / 2
// 桟橋の途中の作業台。細い桟橋から逃げ込んで、避ける場所になる。会衆の腕は届く。
export const workings = [
  { x: 744.85, y: 563.4 },
  { x: 754.6, y: 567.7 },
] as const
type At = { cx: number; cy: number; z: number }
export const inside = (r: At, dx = 0, dy = 0, turn = 0) => ({
  layer: 0,
  x: r.cx + dx,
  y: r.cy + dy,
  z: r.z,
  turn,
})
// 桟橋を東西 (turn=0) か南北 (turn=quarter) へ n 枚つなぐ。x と y は始まりの端の中央。
function piers(s: Site, x: number, y: number, n: number, turn = 0) {
  for (let i = 0; i < n; i++) {
    const u = 1.5 + i * 3
    s.put('pier', x + Math.cos(turn) * u, y + Math.sin(turn) * u, {
      turn: turn + (i % 2 ? Math.PI : 0),
      z: quay,
    })
  }
}
// 水が引ききった後と、水が満ちている間。
export const low = 'marshDry'
export const high = '!marshEbb'

// 沈んだ村。家の1階は水門を開けた時だけ歩け、屋根はいつでも渡れる。
export function village(s: Site) {
  const chapel = nave(s)
  roofs(s)
  streets(s)
  return chapel
}
function roofs(s: Site) {
  // 西の桟橋から、藁屋根、板屋根、瓦屋根、塔、東の藁屋根の順に続く。
  const west = s.house('drownedB', '網元の家', 745.9, 576, { z: bed }),
    middle = s.house('drownedA', '樽屋の家', 762.35, 569, { z: bed, turn: quarter }),
    slate = s.house('drownedC', '石積みの家', 762.35, 556.5, { z: bed + 0.15, turn: -quarter }),
    east = s.house('drownedE', '東の家', 773.2, 545, { z: bed + 0.2 }),
    alone = s.house('drownedD', '離れた家', 774.2, 571.8, { z: bed, turn: 0.12 }),
    north = s.house('drownedF', '北の家', 745, 553.8, { z: bed, turn: 0.3 })
  piers(s, 737, 580.7, 6)
  things(s, [
    ['pierCorner', 756.5, 580.7, 0, { z: quay }],
    ['pierCorner', 744.8, 567.6, -quarter, { z: quay }],
    ['pierBroken', 742.9, 567.5, 0.1, { z: quay - 0.12 }],
    ['workStageNets', workings[0].x, workings[0].y, 0, { z: quay }],
    ['workStageBoat', workings[1].x, workings[1].y, 0, { z: quay }],
    ['pierStair', 795.4, 549.7, 0, { z: quay }],
    ['roofBridge', 762.35, 550.3, quarter, { z: chapelBed + 6.55 }],
    ['roofBridge', 762.35, 562.65, quarter, { z: bed + 5.28 }],
    ['roofBridge', 767.66, 545, 0, { z: chapelBed + 6.52 }],
  ])
  piers(s, 756.5, 582.2, 1, quarter)
  piers(s, 744.8, 569.1, 1, quarter)
  piers(s, 746.3, 567.6, 2)
  piers(s, 733.6, 548.9, 4)
  piers(s, 744.85, 557.8, 1, quarter)
  piers(s, 772.9, 549.7, 7)
  // 桟橋の曲がり角と上がり口。水と板の色が近づく夕方も、道の続きが分かるようにする。
  for (const [x, y] of [
    [758.2, 579.6],
    [743.2, 566],
    [734, 547.5],
    [746.7, 548.6],
    [773.4, 551.1],
    [794.4, 548.3],
  ] as const)
    s.put('pierLamp', x, y, { z: quay })
  // 作業台に残る、網と舟を直していた人の道具。逃げ込む場所をふさがないよう、縁に寄せる。
  const top = quay + 0.9
  things(s, [
    ['netRack', 742.95, 562.6, quarter, { z: top }],
    ['eelTrap', 746.4, 561.35, 0.2, { z: top }],
    ['basket', 743.3, 565.3, 0.4, { z: top }],
    ['ropeCoil', 745.6, 561.3, 0.6, { z: top }],
    ['bucket', 752.7, 565.6, 0, { z: top }],
    ['ropeCoil', 753.4, 565.6, 0.4, { z: top }],
    ['basket', 756.4, 565.6, 1.2, { z: top }],
  ])
  // 屋根の上に残る、水が来た夜の跡。
  things(s, [
    ['basket', 760.8, 568.2, 0.4, { z: bed + 5.4 }],
    ['ropeCoil', 758.9, 558.9, 0, { z: bed + 3.07 }],
    ['crate', 771.7, 542, 0.2, { z: bed + 3.18 }],
    ['corpseCloth', 772.4, 544.98, 0, { z: bed + 5.72 }],
    ['candles', 775.3, 545.1, 0, { z: bed + 5.72 }],
  ])
  s.post(
    'roofChild',
    'sign',
    '布に包まれた人',
    { layer: 0, x: 772.4, y: 545, z: bed + 5.72 },
    {
      text: '縄で、棟木に結んである。流されないように、誰かが結んだのだろう。',
      reach: 1.8,
    },
  )
  s.store(
    'roofCrate',
    '軒に載せた木箱',
    { layer: 0, x: 771.7, y: 542, z: bed + 3.18 },
    {
      fixed: ['rope', 'cloth*2', 'tallow'],
      reach: 1.7,
    },
  )
  // 舟でだけ寄れる屋根。
  things(s, [['chest', 772.1, 575.05, 0.12, { z: bed + 3.05 }]])
  s.store(
    'afloat/chest',
    '軒に引き上げた衣装箱',
    { layer: 0, x: 772.1, y: 575.05, z: bed + 3.05 },
    {
      fixed: ['coin*18', 'bloodVial', 'salve', 'fishingRod'],
      reach: 2.2,
    },
  )
  // 1階。水が引くと、食卓も寝床もそのまま出てくる。
  s.during(low, () => {
    furnish(s, 'west', west, {
      土間: [
        ['table', { middle: true, called: '', top: ['pots'] }],
        ['chest', { fixed: ['ring', 'coin*7'] }],
        ['basket', { called: '' }],
      ],
    })
    furnish(s, 'middle', middle, {
      食卓の部屋: [
        ['tableLong', { middle: true, called: '', top: ['pots', 'bottles'] }],
        ['cupboardOpen', { fixed: ['knife', 'cloth'] }],
        ['barrel', { called: '栓をした樽', fixed: ['cheese', 'meatDried*2'] }],
      ],
      寝床: ['bedRich', ['cradle', { called: '' }]],
    })
    furnish(s, 'slate', slate, {
      物置: [
        ['shelf', { table: 'physic' }],
        ['crateOpen', { table: 'tools' }],
      ],
      炉のある部屋: [
        ['tableRound', { middle: true, called: '' }],
        ['wardrobe', { fixed: ['cloak'] }],
        ['bench', { called: '' }],
      ],
    })
    furnish(s, 'east', east, {
      土間: [
        ['loom', { called: '' }],
        ['chest', { fixed: ['cloth*4', 'needle', 'tallow'] }],
        ['bones', { called: '' }],
      ],
    })
    furnish(s, 'alone', alone, {
      食卓の部屋: [
        ['table', { middle: true, called: '' }],
        ['cupboard', { table: 'larder' }],
        ['crate', { fixed: ['nails*12', 'saw'] }],
      ],
      寝床: [
        ['bed', { called: '' }],
        ['chest', { fixed: ['mail'] }],
      ],
    })
    furnish(s, 'north', north, {
      土間: [
        ['altar', { called: '' }],
        ['basket', { called: '' }],
        ['skulls', { called: '' }],
        ['shelf', { fixed: ['bloodVial', 'candle*3'] }],
      ],
    })
    // 戸口の柱に、家族の人数だけ刻み目がある。
    const notch = (id: string, h: House, n: string) => {
      const d = h.doors.find((o) => o.kind === 'door')!
      s.post(
        `notch/${id}`,
        'sign',
        '戸口の刻み目',
        { layer: 0, x: d.x, y: d.y, z: d.z },
        {
          text: n,
          reach: 1.7,
        },
      )
    }
    notch('west', west, '背丈の刻み目が、7人分。いちばん低い印は、膝より下にある。')
    notch('middle', middle, '背丈の刻み目が、5人分。樽の栓だけが、きちんと閉めてある。')
    notch('slate', slate, '刻み目が11人分。隣の家の子の名も、混じっている。')
    notch('east', east, '刻み目が4人分。織りかけの布は、4人目の産着だった。')
    notch('alone', alone, '刻み目はない。一人で暮らしていたらしい。')
    notch('north', north, '刻み目が9人分。上から順に、同じ手で線が引いてある。')
  })
  // 村長の家。水が来ても2階が残り、西の桟橋から入れる。
  const manor = s.house('houseSunken', '村長の家', 755.5, 589.25, { turn: Math.PI, z: quay })
  furnish(s, 'manor', manor, {
    寝室: [
      ['bed', {}],
      ['desk', { called: '村長の机', fixed: ['coin*5'], note: 'marshDyke', top: ['candle'] }],
      ['stool', {}],
    ],
    物置: [
      ['wardrobe', { fixed: ['coat'] }],
      ['crate', { fixed: ['plank*4', 'nails*8'] }],
    ],
  })
  // 盛り土の上へ、葦原の側から上がる段。
  things(s, [
    ['pierStair', 760.1, 585.8, 0, { z: quay }],
    ['pierCorner', 758.9, 585.4, Math.PI, { z: quay - 0.015 }],
  ])
  s.seat('manor/lying', 'walker', inside(manor.rooms[1]!, 0.2, 0.8, 1), { mood: 'corpse' })
}
// 礼拝堂。水がある間は塔の上からしか入れず、身廊は水の下にある。
function nave(s: Site) {
  const chapel = s.house('chapelSunken', '沈んだ礼拝堂', 758, 545, {
    z: chapelBed,
    doors: { 0: { open: true }, 1: false, 2: false, 3: false },
    leaf: 'doorOld',
  })
  // 会衆が突き破ると、西の壁は口が開いたまま戻らない。
  s.put('chapelGable', 758, 545, { z: chapelBed, when: '!chapelBroken' })
  s.put('chapelBreach', 758, 545, { z: chapelBed, when: 'chapelBroken' })
  const [hall, , belfry] = chapel.rooms
  furnish(s, 'belfry', chapel, {
    鐘のあった部屋: [
      ['desk', { at: [5.35, -1.2], turn: Math.PI, called: '', note: 'chapel' }],
      ['lectern', { at: [3.2, 0.9], turn: -quarter, called: '' }],
      ['ropeCoil', { at: [4.7, 0.3], called: '' }],
    ],
  })
  s.post('roll', 'note', '死者の名簿', inside(belfry!, -1.05, 0.9), {
    data: { note: 'marshRoll' },
    reach: 1.7,
  })
  // 名を読み上げると、沈んだ者が水の中で足を止める。長く立ち止まる間に、音で敵が寄る。
  s.post('read', 'act', '塔の窓', inside(belfry!, 0.2, 1.3), {
    reach: 1.8,
    data: {
      verb: '205人の名を読み上げる',
      time: 780,
      if: 'marshRoll',
      deny: '読む名を知らない',
      sets: { marshNamed: 1 },
      sound: 'toll',
      loud: 60,
      say: '最後の名を読み終えた。水の面が、いっせいに揺れて、静かになった。東の土手に、水門の小屋が見える',
      done: '返事の代わりに、水の匂いだけが上がってくる',
    },
  })
  s.during(low, () => {
    furnish(s, 'nave', chapel, {
      身廊: [
        ['pew', { at: [1.05, -1.7], called: '' }],
        ['pew', { at: [1.05, 1.3], called: '' }],
      ],
      塔の階段: [['bones', { at: [4.4, 0.2], called: '' }]],
    })
    s.post('marks', 'sign', '壁の高い所の手の跡', inside(hall!, -2.4, -2.3), {
      text: '小さな手の跡が、窓の高さまで続いている。その先に、板を外した跡がある。',
      reach: 1.9,
    })
  })
  spike(s, 'marsh', 756.4, 545, { z: chapelBed - 0.2, turn: 0.5 })
  mallet(s, 'marsh', 757.4, 547.8, chapelBed + 0.06)
  s.post(
    'stake',
    'stake',
    '沼の楔',
    { layer: 0, x: 756.4, y: 547, z: chapelBed + 0.03 },
    { when: low, reach: 2.1, data: { id: 'marsh' } },
  )
  s.post('tepid', 'sign', '塔の下の水', inside(belfry!, 0.6, -1.4), {
    when: high,
    text: '石段が水へ続いている。手を入れると、人の肌の温かさがある。',
    reach: 2,
  })
  return chapel
}
function streets(s: Site) {
  // 沈んだ通り。水がある間は見えず、引くと泥の中から出てくる。
  things(s, [
    ['wellRoof', 756.4, 555.8, 0.3, { z: bed }],
    ['cartOverturned', 748.6, 577.6, 0.7],
    ['wagonWreck', 768.6, 564.6, -0.3],
    ['boatWreck', 770.4, 579.4, 0.9],
    ['boatWreck', 742.4, 560.6, 1.9],
    ['shrineRoad', 767.6, 551.8, 0.4],
    ['oakDead', 751.4, 573.6, 0.4],
    ['oakDead', 781.5, 577.5, 2.2],
    ['thornTree', 770.4, 536.4, 1],
    ['oakDead', 749.6, 540.6, 3.6],
    ['willow', 778.6, 566.4, 0.2],
    ['stakeRow', 779.8, 551.6, 0.5],
    ['stakeRow', 749.8, 547.4, 1.4],
    ['fenceBroken', 750.2, 570.4, -0.5],
    ['fenceBroken', 771.8, 556.4, -0.3],
    ['corpseHeap', 766.6, 541.4, 0.4],
    ['corpseHeap', 780.6, 571.2, 1.3],
    ['barrel', 758.5, 570.9, 0],
    ['barrel', 758.9, 571.8, 0],
    ['crate', 768.6, 567.6, 0.3],
    ['sacks', 766.9, 561.9, 0.8],
    ['potShards', 758.7, 562.2, 0.4],
    ['bones', 764.6, 563.8, 1],
    ['bones', 753.3, 555.4, 2],
    ['skulls', 750.4, 549.8, 0.7],
    ['corpseCloth', 753, 557.6, 0.2],
    ['corpseCloth', 753.6, 552.4, 1.2],
    ['handcart', 757.6, 541.4, 2.2],
    ['graveMark', 749.6, 537.6, 0.1],
    ['graveMark', 752, 538.6, -0.2],
    ['graveMark', 754.6, 537.8, 0.3],
    ['gravestoneA', 757.4, 538.4, 0.1],
    ['gravestoneB', 760, 537.6, -0.1],
    ['graveOpen', 763, 537.4, 0.2],
    ['bellBuoy', 771.6, 581.4, 0.4, { z: quay + 0.45, when: high }],
    ['bellBuoy', 771.4, 581, 1.4, { z: 0.9, when: low }],
    ['mossMound', 747.4, 562.6, 0],
    ['mossMound', 770.8, 562.2, 1],
    ['mossMound', 762.4, 577, 2],
    ['rootTangle', 752.4, 575.4, 0],
    ['stakeRow', 743.6, 563.8, 2.4],
  ])
  // 水が引くと、離れた所からは立っている人に見える。
  s.post('buoy', 'sign', '泥に立つ人影', s.at(771.4, 581), {
    text: '人ではなく、鐘の付いた浮きだった。水が引いて、泥に立っている。服に見えたのは、巻き付いた藻と布だ。',
    reach: 2,
    when: low,
  })
  // 水面に浮く物。流れの止まる家と岸の陰に固まる。
  s.during(high, () => {
    for (const [part, x, y, turn] of [
      ['barrel', 748.8, 579, 0.4],
      ['crate', 750, 578.4, 1],
      ['logHollow', 761.4, 574.8, 0.1],
      ['corpseCloth', 757.8, 562.6, 1.9],
      ['corpseCloth', 767.4, 556, 0.6],
      ['corpseCloth', 768.6, 557.2, 2.4],
      ['logFallen', 779.6, 543.6, 0.5],
      ['barrel', 777.4, 547.4, 1.2],
      ['basket', 759.3, 559.6, 0.2],
      ['logFallen', 742.6, 548.4, 2.2],
      ['corpseCloth', 752, 547.6, 1.1],
      ['crate', 786.4, 560.4, 0.4],
      ['logFallen', 786.8, 568.4, 1.3],
      ['barrel', 785.8, 563.8, 0.4],
      ['corpseCloth', 780.6, 566.8, 0.3],
    ] as const)
      s.put(part, x, y, { turn, z: flood.high - (part === 'corpseCloth' ? 0.12 : 0.34) })
  })
  // 水草は、水面に浮く物と、泥に伏せた物を入れ替える。岸と家の周りへ寄せる。
  const r = s.random('weed'),
    { land } = s.survey
  for (const [x, y, wide, n] of [
    [742, 583.6, 3.4, 12],
    [750.4, 570.6, 3.6, 12],
    [757.6, 575.6, 3, 8],
    [741, 558, 3.6, 12],
    [752.4, 549.4, 3.2, 9],
    [748.4, 532.6, 5, 16],
    [766, 529.4, 4, 10],
    [778, 536, 4.6, 14],
    [786, 557.4, 3, 9],
    [769.8, 551.4, 2.4, 6],
    [768.8, 563.6, 2.6, 7],
    [782.4, 574.8, 4.4, 14],
    [768, 584, 4, 12],
    [762.6, 581.8, 2.6, 6],
    [732, 545, 3, 8],
    [723.4, 548.4, 3.4, 9],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28,
        o = wide * r() ** 0.7,
        px = x + Math.cos(a) * o,
        py = y + Math.sin(a) * o,
        deep = land.depth(px, py)
      if (deep < 0.3 || s.decksAt(0, px, py).some((d) => Math.hypot(d.x - px, d.y - py) < 2))
        continue
      const part = r() < 0.45 ? 'lily' : 'waterWeed',
        turn = r() * 6.28
      s.put(part, px, py, {
        z: flood.high - 0.02,
        turn,
        when: high,
        size: 0.7 + r() * 0.6,
      })
      if (deep > 1.4 && r() < 0.5)
        s.put('waterWeed', px, py, { turn, when: low, size: 0.6 + r() * 0.5 })
    }
}
