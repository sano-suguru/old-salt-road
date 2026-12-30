import type { CavePlan } from '../../cave.ts'
import { grove, mallet, spike as stand, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { along } from './upper.ts'

const quarter = Math.PI / 2
const sump = { dry: -18.2, full: -14.9 } as const
// 竪坑の下。壁も床も肉に変わり、いちばん奥で楔が天井を貫いている。
export const deep: CavePlan = {
  id: 'mine-deep',
  name: '底の坑道',
  region: 'mine',
  look: 'mine',
  wall: 'flesh',
  floor: 'flesh',
  // 巨人が背を伸ばせる高さ。
  tall: 4.4,
  chambers: [
    { name: '梯子の下', x: 1006, y: 486, w: 6, d: 5, z: -12, wall: 'rock', floor: 'rock' },
    { name: '昇降機の底', x: 1021, y: 494, w: 10, d: 8, z: -13.5, wall: 'timber', floor: 'earth' },
    { name: '血の貯蔵庫', x: 1037, y: 477, w: 16, d: 11, z: -14.5, wall: 'rock', floor: 'cobble' },
    { x: 1043, y: 471.6, w: 9, d: 7, z: -14.5, round: true, floor: 'gore' },
    { name: '血溜まり', x: 1050, y: 486, w: 9, d: 7.6, z: -17.3, round: true, floor: 'mud' },
    // 暗い坑道の、横へ掘りかけた穴。
    { x: 1014.2, y: 506.4, w: 7.4, d: 2.6, z: -14.1, turn: 0.1, floor: 'rock' },
    { x: 1021.2, y: 517.6, w: 2.8, d: 9, z: -14.8, turn: 0.2, floor: 'rock' },
    { x: 1034.4, y: 514.4, w: 2.8, d: 6, z: -15.6, floor: 'rock' },
    { x: 1045.6, y: 519.8, w: 2.8, d: 7.6, z: -16.3, turn: -0.1, floor: 'rock' },
    { name: '大きな掘り場', x: 1067, y: 504, w: 31, d: 21, z: -17, round: true },
    { x: 1057.6, y: 499, w: 15, d: 13, z: -17, round: true, floor: 'rock' },
    { x: 1077.6, y: 509, w: 14, d: 13, z: -17, round: true, wall: 'rock', floor: 'rock' },
    { name: '楔の間', x: 1067, y: 479.6, w: 15.6, d: 14, z: -19, round: true, floor: 'gore' },
    { name: '七番の奥', x: 1081, y: 527, w: 8, d: 6.4, z: -16.2, round: true },
    { name: '古い坑道', x: 1092, y: 503, w: 5.4, d: 5, z: -9, wall: 'rock', floor: 'earth' },
  ],
  galleries: [
    {
      path: [
        { x: 1008, y: 487 },
        { x: 1013, y: 490.4 },
        { x: 1018, y: 493 },
      ],
      wide: 2.1,
      z0: -12,
      z1: -13.5,
      wall: 'rock',
      floor: 'rock',
    },
    {
      path: [
        { x: 1024, y: 492 },
        { x: 1028.6, y: 485.6 },
        { x: 1033, y: 480 },
      ],
      wide: 3.6,
      z0: -13.5,
      z1: -14.5,
      floor: 'rock',
    },
    {
      path: [
        { x: 1042.6, y: 480.6 },
        { x: 1048, y: 484.6 },
      ],
      wide: 4.4,
      z0: -14.5,
      z1: -17.3,
      floor: 'mud',
    },
    {
      path: [
        { x: 1051.6, y: 487.6 },
        { x: 1057, y: 494 },
      ],
      wide: 4.4,
      z0: -17.3,
      z1: -17,
      floor: 'mud',
    },
    // 暗い坑道。灯りも、光る血もない。
    {
      path: [
        { x: 1021, y: 497 },
        { x: 1018.6, y: 505 },
        { x: 1022.6, y: 514 },
        { x: 1033, y: 518.4 },
        { x: 1044.6, y: 516 },
        { x: 1054, y: 508 },
      ],
      wide: 4.4,
      z0: -13.5,
      z1: -17,
      wall: 'flesh',
      floor: 'rock',
    },
    {
      path: [
        { x: 1067, y: 496 },
        { x: 1067, y: 485 },
      ],
      wide: 4.4,
      z0: -17,
      z1: -19,
      floor: 'gore',
    },
    {
      path: [
        { x: 1080, y: 512 },
        { x: 1085, y: 518.6 },
        { x: 1082, y: 526 },
      ],
      wide: 2.2,
      z0: -17,
      z1: -16.2,
    },
    // 楔の間から上る、人ひとり分の古い坑道。
    {
      path: [
        { x: 1072.6, y: 479 },
        { x: 1081, y: 480.6 },
        { x: 1088, y: 488 },
        { x: 1091.6, y: 501 },
      ],
      wide: 1.9,
      z0: -19,
      z1: -9,
      wall: 'rock',
      floor: 'earth',
    },
  ],
  patches: [
    { x: 1062, y: 505, r: 2.6, what: 'gore' },
    { x: 1072, y: 499.6, r: 2.2, what: 'gore' },
    { x: 1076, y: 510, r: 2.4, what: 'mud' },
    { x: 1037, y: 477, r: 3.4, what: 'gore' },
  ],
  water: [
    { x: 1050, y: 486, r: 7, level: sump.full, name: 'mineSump' },
    { x: 1067, y: 479.6, r: 9, level: -18.93 },
  ],
}
// 綱で倒せる太い支柱。x と y は瓦礫の落ちる所、rope は綱を引く所。
export const props = [
  { id: 'mineProp1', x: 1059.4, y: 501.4, rope: [1053, 498.6] },
  { id: 'mineProp2', x: 1068.4, y: 507, rope: [1068.6, 513] },
  { id: 'mineProp3', x: 1075.6, y: 501, rope: [1081.4, 504.4] },
] as const
export const cage = { x: 1021, y: 492.4 } as const
// 巨人が一人で歩く道筋。大きな掘り場から暗い坑道を通り、昇降機の底まで来る。
const beat = [
  { x: 1066, y: 502 },
  { x: 1054.6, y: 507.6 },
  { x: 1044.6, y: 516 },
  { x: 1033, y: 518.4 },
  { x: 1022.8, y: 514 },
  { x: 1018.8, y: 505.4 },
  { x: 1021.4, y: 497.6 },
  { x: 1021.2, y: 493.8 },
]
export function deepLay(s: Site) {
  s.under('mine-deep', () => {
    landing(s)
    store(s)
    dark(s)
    face(s)
    spike(s)
    seventh(s)
  })
}
const plate = (s: Site, id: string, n: string, x: number, y: number, text: string) =>
  s.post(`plate${id}`, 'sign', `${n}番の札`, s.at(x, y), { text, reach: 1.8 })
function landing(s: Site) {
  s.put('liftCage', cage.x, cage.y, { when: 'mineLift' })
  s.put('liftCage', cage.x, cage.y, { when: '!mineLift&!mineCage', up: 3.3 })
  s.put('liftCage', cage.x, cage.y, { when: 'fell/mineCage&!mineLift' })
  s.put('scree', cage.x + 1.9, cage.y + 0.9, { when: 'fell/mineCage' })
  s.put('joist', cage.x - 1.4, cage.y + 1.5, { when: 'fell/mineCage', turn: 0.5 })
  things(s, [
    ['ladderShaft', 1004.4, 485.2, 0],
    ['lanternHook', 1007.6, 483.7, 0, { lit: true }],
    ['scree', 1003.6, 487.6, 0.6],
    ['bones', 1008, 487.8, 0.8],
    ['joist', 1019.2, 498.4, 1.3],
    ['joist', 1022.6, 497.8, 1.9],
    ['plank', 1019.6, 499.6, 0.6],
    ['lampBlood', 1016.8, 492, -0.4],
    ['crate', 1017, 496.8, 0.1],
    ['crate', 1018.1, 497.1, 0.5],
    ['barrel', 1025.4, 497.3, 0],
    ['sledge', 1024.6, 496.2, 0.5],
    ['cot', 1016.9, 494.6, 0],
    ['brazier', 1018.6, 491.2, 0],
    ['ropeCoil', 1025, 494.2, 0.4],
    ['bloodVein', 1023.6, 489.9, 0.1, { up: 0.1 }],
  ])
  plate(
    s,
    'Five',
    '五',
    1023.2,
    497,
    '「五番　昇降機」。南は暗い坑道。「この先、火も声も出すな。ゴルムが来たら、横穴で止まれ」',
  )
  s.post('campBed', 'bed', '坑夫の寝床', s.at(1016.9, 494.6), { reach: 1.9 })
  s.post('campFire', 'hearth', '火鉢', s.at(1018.6, 491.9))
  s.store('camp', '残された荷', s.at(1017, 496.8), {
    fixed: ['stone*6', 'pot*2', 'bread', 'bandage'],
  })
  s.post('cage', 'act', '吊られた籠', s.at(1025, 494.2), {
    reach: 1.9,
    data: {
      verb: '籠を吊る綱を切る',
      time: 40,
      if: '!mineLift',
      deny: '新しい綱は太くて切れない',
      sets: { mineCage: 1 },
      done: '籠はもう落ちている。',
    },
  })
  s.seat('landRat', 'rat', s.at(1007.4, 486.8))
}
function store(s: Site) {
  things(s, [
    ['bloodTank', 1033, 474.6, 0.2],
    ['bloodTank', 1041.4, 473.6, 2.6],
    ['bloodPump', 1037.4, 477.8, 0.1],
    ['offering', 1035.7, 479.2, 0.5],
    ['offering', 1039.3, 478.9, -0.6],
    ['bloodTrough', 1034, 477.6, 0.1],
    ['bloodPool', 1037.4, 475.4, 0.4],
    ['bloodPool', 1043.6, 473.6, 1],
    ['barrel', 1029.8, 475.6, 0],
    ['barrel', 1029.8, 476.7, 0],
    ['barrel', 1029.9, 472.6, 0],
    ['crate', 1043.8, 476.2, 0.3],
    ['skinDrape', 1037.2, 471.9, 0],
    ['bloodCrystal', 1045.4, 470.6, 0.3],
    ['fleshMound', 1042.4, 469.8, 0.8],
    ['corpseCloth', 1039.6, 478.8, 0.9],
    ['joist', 1027, 485.4, 2.2],
    ['joist', 1029.4, 487, 2],
    ['stakeRow', 1046.4, 485.8, 0.9],
  ])
  plate(
    s,
    'Six',
    '六',
    1031.2,
    481.6,
    '「六番　血の貯蔵庫」。「血が上がったら汲み上げ機を回せ。回せば、血の下の近道を通れる」',
  )
  s.post('pump', 'act', '汲み上げ機', s.at(1037.4, 479), {
    reach: 2,
    when: '!minePump',
    data: {
      verb: '壊れた汲み上げ機を直す',
      time: 150,
      tool: ['hammer'],
      need: [
        ['scrap', 2],
        ['rope', 1],
      ],
      sets: { minePump: 1, mineRev: 1 },
      level: { mineSump: sump.dry },
      sound: 'winch',
      loud: 24,
      say: '汲み上げ機が動き出した。音が、坑道の奥まで響いている',
    },
  })
  s.post('pumpBlood', 'act', '汲み上げ機の血の管', s.at(1037.4, 479), {
    reach: 2,
    when: '!minePump',
    data: {
      verb: '汲み上げ機に神の血を注ぐ',
      time: 40,
      need: [['bloodVial', 2]],
      sets: { minePump: 1, mineRev: 1, mineRoar: 1 },
      level: { mineSump: sump.dry },
      vein: 8,
      sound: 'winch',
      loud: 64,
      say: '管が脈を打ち、汲み上げ機が勝手に回り出した。奥の足音が、こちらへ向きを変えた',
    },
  })
  s.during('minePump', () => {
    s.post('rev', 'act', '汲み上げ機', s.at(1038.4, 479), {
      reach: 2,
      data: {
        verb: '汲み上げ機を空回しする',
        time: 40,
        again: true,
        sets: { mineRev: 1 },
        sound: 'winch',
        loud: 18,
      },
    })
    s.post('tap', 'gather', '樋に溜まった血', s.at(1034, 478.4), {
      data: { gives: ['bloodVial*2'], back: 30, verb: '汲む' },
      reach: 2,
    })
  })
  s.post('sorry', 'sign', '石に削った字', s.at(1035.7, 479.2), {
    text: '「すまない」と削ってある。同じ字が、違う手で何十も重なっている。いちばん新しい字は、途中で終わっている。',
    reach: 1.4,
  })
  s.post('sump', 'sign', '血の溜まった坑道', s.at(1046, 483), {
    text: '下り坂の先が、天井近くまで血に沈んでいる。血の向こうで、重い物を引きずる音がする。',
    reach: 1.9,
    when: '!minePump',
  })
  s.store('store', '量り役の箱', s.at(1043.8, 476.2), {
    fixed: ['bloodVial*2', 'tonic', 'coin*7'],
  })
  s.seat('storeLeech1', 'leech', s.at(1037, 476))
  s.seat('storeLeech2', 'leech', s.at(1044.6, 472.6))
  s.seat('storeWisp0', 'wisp', s.at(1038.4, 475))
  s.seat('storeWisp1', 'wisp', s.at(1043.4, 473.6))
  s.seat('storeBloated1', 'bloated', { ...s.at(1035.8, 471.4), turn: 1.4 }, { routine: 'stand' })
  // 血溜まりから、六番の樋まで運ぶ。
  s.seat(
    'storeBailer',
    'bailer',
    { ...s.at(1038.9, 475.6), turn: Math.PI + 0.1 },
    { rounds: [{ x: 1035, y: 476.6 }], drops: ['bloodVial'] },
  )
  s.seat('weigher', 'walker', { ...s.at(1032.2, 479), turn: quarter }, { routine: 'tend' })
}
function dark(s: Site) {
  things(s, [
    // 坑木の枠は、巨人が通るたびに肩で割られ、壁際に倒れている。
    ['joist', 1017.4, 503, 1.8],
    ['joist', 1017.6, 503.8, 1.5],
    ['plank', 1018, 505, 0.4],
    ['joist', 1026.2, 515, 0.5],
    ['plank', 1027.2, 515.4, 0.9],
    ['joist', 1038.6, 519.2, -0.2],
    ['joist', 1040, 518.8, -0.35],
    ['scree', 1051.2, 512.6, 0.9, { size: 0.6 }],
    ['corpseCloth', 1012.4, 506.2, 0.1],
    ['candles', 1012, 507.1, 0],
    // ペーターは支柱を抱えたまま死んでいる。
    ['propPost', 1021.2, 521.4, 0.1],
    ['corpseHeap', 1021.6, 520.2, 0.4, { size: 0.6 }],
    ['crate', 1034.4, 512.6, 0],
    ['bones', 1034.8, 513.8, 0.9],
    ['tendon', 1030, 520.2, 0.2],
    ['skinDrape', 1046, 523.1, Math.PI - 0.1],
  ])
  s.store('peter', '支柱を抱えた坑夫', s.at(1021.3, 520.2), {
    fixed: ['minersTag', 'nails*6'],
    reach: 1.8,
  })
  s.post('peter', 'sign', '壁の刻み', s.at(1021.8, 518.6), {
    text: '「ペーターが支える。みんなは先へ行け。三つ数えたら走れ」。その下に、数えた線が四十本ある。',
    reach: 1.7,
  })
  s.store('niche', '横穴の箱', s.at(1034.4, 512.6), { fixed: ['stone*5', 'pot', 'waterskin'] })
  s.put('listener', 1044.95, 521.7, { turn: Math.PI / 2 })
  s.store('jan', '壁へ耳を当てた坑夫', s.at(1046, 521.8), {
    fixed: ['minersTag', 'pickaxe'],
    reach: 1.8,
  })
  s.post('jan', 'sign', '耳を当てた跡', s.at(1045.6, 520), {
    text: '坑夫の頬は壁とつながっている。床に炭で「ヤン。まだ歌が聞こえる。七番だ」とある。',
    reach: 1.7,
  })
  s.zone('dark', 1030, 516, 12)
}
function face(s: Site) {
  // 骨の橇を引いた道。上を歩けて、突進の邪魔にもならない。
  const track = [
    { x: 1067.4, y: 494.6 },
    { x: 1068.4, y: 499.6 },
    { x: 1072, y: 504.2 },
    { x: 1077, y: 506.8 },
    { x: 1081, y: 507.4 },
  ]
  for (const [x, y, turn] of along(track, 2.9)) s.put('boneway', x, y, { turn })
  for (const p of props) {
    s.put('propPost', p.x, p.y, { when: `!${p.id}`, size: 1.35, turn: 0.4 })
    s.put('propFallen', p.x, p.y, { when: `fell/${p.id}`, size: 1.2, turn: 0.4 })
    s.put('scree', p.x + 1.4, p.y + 1, { when: `fell/${p.id}` })
    const [x, y] = p.rope
    s.put('chainPost', x, y - 0.9, { turn: 0.2 })
    s.put('ropeCoil', x, y, {})
    s.post(p.id, 'act', '支柱に掛けた綱', s.at(x, y), {
      reach: 1.8,
      data: {
        verb: '支柱の綱を引く',
        time: 12,
        sets: { [p.id]: 1 },
        done: '支柱はもう倒れている。',
      },
    })
  }
  things(s, [
    ['bloodSpring', 1062, 505.4, 0.2],
    ['bloodSpring', 1078, 513.4, 1.8],
    ['bloodVein', 1072, 499.4, 0.6],
    ['bloodVein', 1064.6, 510.4, 2.4],
    ['bloodVein', 1055, 494.6, 0.8],
    ['bloodCrystal', 1079.6, 498.4, 0.5],
    ['bloodCrystal', 1051, 499.4, 1.4],
    ['bloodCrystal', 1071.2, 494.8, 2.2],
    ['bloodCrystal', 1062.4, 512.6, 0.9],
    ['fleshWall', 1061.4, 492.6, 0.1],
    ['fleshWall', 1075.4, 494.8, 0.3],
    ['fleshMound', 1069.6, 513.2, 0.2],
    ['fleshMound', 1057.6, 507.6, 1.1],
    ['tendon', 1061.8, 495, 0.1],
    ['tendon', 1083.6, 507, 1.9],
    ['ribBroken', 1074.8, 495.2, 0.2],
    ['sledgeTipped', 1061.4, 510.6, 0.4],
    ['corpseHeap', 1064.8, 513.2, 0.4],
    ['corpseHeap', 1052.4, 503.2, 1.6],
    ['rockC', 1059.4, 513, 0.4],
    ['bones', 1066, 500.4, 0.3],
    ['bones', 1073.6, 509, 1.4],
    ['scaffoldB', 1073, 515.2, 0.2],
    ['crate', 1083.7, 511.1, 0.4],
    ['lanternPost', 1082.2, 502.4, 0.4, { lit: true }],
    // 楔の間の口。
    ['lanternPost', 1069.2, 494.8, 0.4, { lit: true }],
  ])
  grove(s, 'faceStones', 1067, 504, 14, ['boulder0', 'boulder1', 'boulder2'], {
    n: 14,
    gap: 0.7,
    clump: 0.6,
  })
  plate(
    s,
    'Seven',
    '七',
    1079.4,
    512.8,
    '「七番　入るな」。板に爪で書き足してある。「叩くと縮む。歌うと緩む」',
  )
  s.store('face', '掘り手の道具箱', s.at(1083.7, 511.1), {
    fixed: ['pot*2', 'stone*4', 'bloodVial'],
  })
  s.post('sewn', 'sign', '大きなつるはし', s.at(1064.8, 513.2), {
    text: '柄の太さが、腕ほどある。刃に「ゴルム」と彫ってある。最後の一振りは、壁ではなく床に刺さっている。',
    reach: 2.2,
  })
  s.seat('golm', 'golm', { ...s.at(1066, 502), turn: 2.4 }, { rounds: beat })
  s.zone('face', 1067, 503, 15, { name: '大きな掘り場', wide: true })
}
function spike(s: Site) {
  stand(s, 'mine', 1067, 477.6)
  // 人ひとりが抜けられる隙間を残して、崩れた石が口を塞ぐ。
  s.put('propFallen', 1066.2, 490, { when: '!mineBreach', size: 1.05, turn: 0.1 })
  s.put('rockBig', 1065.5, 489.4, { when: '!mineBreach', size: 0.8 })
  s.put('scree', 1066, 490, { when: 'fell/mineBreach', turn: 0.4 })
  s.put('scree', 1067.8, 488.4, { when: 'fell/mineBreach', turn: 1.8 })
  things(s, [
    ['chainPost', 1062.4, 482.4, 0.4],
    ['chainPost', 1071.6, 482.6, 2],
    ['ropeCoil', 1062.6, 480.6, 0],
    ['ropeCoil', 1071, 484, 1],
    ['bloodSpring', 1061.4, 476, 0.4],
    ['bloodCrystal', 1072.8, 475.4, 0.8],
    ['bloodCrystal', 1062.8, 473.8, 2],
    ['fleshMound', 1070.8, 472.8, 0.4],
    ['corpseHeap', 1061, 479, 0.9],
    ['candles', 1069.8, 483.8, 0],
    // 古い坑道の口。壁の切れ目だけでは出口に見えない。
    ['candles', 1076.4, 478.7, 0, { lit: true }],
    ['lanternHook', 1080.6, 479.6, 0.4, { lit: true }],
    ['corpseCloth', 1090.4, 503.6, quarter],
    ['lanternHook', 1092.4, 500.7, 0, { lit: true }],
    ['ladder', 1093.6, 502.2, 0.5],
  ])
  mallet(s, 'mine', 1066, 482.4)
  s.post('stake', 'stake', '楔', s.at(1067, 481.4), { data: { id: 'mine' }, reach: 2.4 })
  s.post('ropes', 'sign', '巻かれた太い綱', s.at(1062.6, 480.6), {
    text: '綱は20本。どれも、引いた手の形に血が染みている。9日分の弁当の包みが、隅に重ねてある。',
    reach: 1.9,
  })
  s.door('old', 1082.6, 481.7, 0.75, { w: 1.5, bar: -1 })
  s.store('oldBag', '出口で倒れた坑夫', s.at(1090.4, 503.6), {
    fixed: ['coin*14', 'salve', 'torch'],
  })
  s.seat('spikeWisp', 'wisp', s.at(1062.2, 478.2))
  s.seat('spikeLeech', 'leech', s.at(1062.4, 477))
}
function seventh(s: Site) {
  // 歌うと緩み、道が開く壁。
  s.put('fleshWall', 1084.2, 517.2, { when: '!mineSong', turn: 0.95 })
  s.post('wall', 'act', '七番の壁', s.at(1083, 515.7), {
    reach: 1.9,
    data: {
      verb: '壁に向かって坑夫の歌を歌う',
      time: 170,
      sets: { mineSong: 1, mineSing: 1 },
      say: '壁が息を吐くように緩み、奥から同じ歌が返ってきた',
      done: '壁は緩んでいる。',
    },
  })
  things(s, [
    ['skinDrape', 1081, 530, Math.PI],
    ['fleshMound', 1083.8, 528, 0.4],
    ['bloodSpring', 1078.6, 526, 0.3],
    ['candles', 1080.6, 528.4, 0],
    ['corpseCloth', 1081.6, 527, 0.3],
    ['corpseCloth', 1081.9, 528.2, 0.3],
  ])
  s.during('mineSong', () => {
    s.post('sing', 'act', '緩んだ壁', s.at(1081.6, 515.4), {
      reach: 1.9,
      data: { verb: '坑夫の歌を歌う', time: 170, again: true, sets: { mineSing: 1 } },
    })
    s.store('twinA', '手をつないだ坑夫', s.at(1081.4, 526.8), {
      fixed: ['minersTag', 'ring'],
      reach: 1.7,
    })
    s.store('twinB', '同じ顔の坑夫', s.at(1082, 528.4), {
      fixed: ['minersTag', 'bloodVial*2', 'whiteStone*2'],
      reach: 1.7,
    })
    s.post('twins', 'sign', '壁に書かれた歌詞', s.at(1079.8, 528.2), {
      text: '歌の文句が、五日分の日付ごとに書いてある。六日目からは、壁の筋が同じ文句をなぞっている。',
      reach: 1.8,
    })
  })
}
