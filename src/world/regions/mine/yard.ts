import { ground, type Op } from '../../land.ts'
import { fence, grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { strayed } from '../strayed.ts'
import { lift } from './lift.ts'

const quarter = Math.PI / 2
export const floor = 3.4
// 道の途切れる所から、作業場を抜けて東の道へ出る。
const lane = [
  { x: 998, y: 521.5 },
  { x: 1007, y: 516 },
  { x: 1018, y: 509.6 },
  { x: 1031, y: 505.4 },
  { x: 1046, y: 502.8 },
]
export const land: Op[] = [
  // 北の丘を作業場の縁で切り落とし、坑口の崖にする。
  ground.shelf(982, 450, 74, 38, 9.8, 18),
  ground.shelf(1050, 462, 36, 22, 8.6, 9),
  ground.level(1010, 513, 33, floor, 12),
  // 崖の縁は、張り出しと入り込みを付けて一直線にしない。
  ground.shelf(961, 466, 34, 24, 9.6, 4, 0.16),
  ground.shelf(995, 474, 34, 25, 10.6, 3.4, -0.06),
  ground.shelf(1016, 469, 24, 22, 9.2, 4.6, -0.3),
  ground.shelf(1046, 474, 26, 21, 9.4, 3.6, 0.08),
  ground.shelf(1040, 496, 26, 8, floor, 2),
  // 楔の頭が突き出た高台。
  ground.level(1066, 480, 5, 10.4, 6),
  // 東の古い坑口。
  ground.shelf(1093, 499, 17, 13, 9.4, 3),
  ground.level(1094, 513, 6, 4.4, 5),
  // 坑口の奥。崖の斜面が穴の中へ出ると、入れない浅い窪みに見える。
  // 裏の壁より奥まで削ると、壁と崖の間に落ちて出られない。
  ground.shelf(998, 488.8, 3, 2.6, floor, 0.3),
  ground.shelf(1093, 507.4, 3, 3, 4.4, 0.3),
  // 捨てた石の山。
  ground.mound(1034, 526, 12, 4.2, 1.5),
  ground.mound(1022, 535, 9, 2.6, 1.6),
  ground.mound(1045, 534, 8, 1.8, 1.4),
  // 石を洗った水が溜まった池。
  ground.mound(984, 546, 15, -2.2, 1.7, 0.8),
  ground.pool(984, 546, 12.5, 2.5, undefined, 0.8),
  // 踏み固めた土、炭の混じった捨て石、血の染みを重ねる。
  ground.patch(1012, 508, 25, 'earth', 0.9, 6, 0.7),
  ground.patch(1000, 498, 9, 'rock', 1.3, 4, 0.7),
  ground.patch(1022, 502, 12, 'cobble', 1.8, 3, 0.45),
  ground.patch(1008, 500.4, 5, 'cobble', 1.7, 2.5, 0.6),
  ground.patch(1037, 503, 8, 'rock', 1.3, 4, 0.6),
  ground.patch(1015, 514, 6, 'mud', 1.2, 4, 0.6),
  ground.patch(1036, 524, 15, 'rock', 1.9, 4),
  ground.patch(1022, 535, 9, 'rock', 1.6, 3),
  ground.patch(1036, 527, 5, 'ash', 1.6, 3),
  ground.patch(984, 546, 16, 'mud', 1.6, 4, 0.8),
  ground.patch(1052, 495, 4, 'gore', 1.7, 2),
  ground.patch(1066, 480, 4.5, 'gore', 1.5, 2.5),
  ground.patch(976, 508, 7, 'straw', 0.7, 4, 0.5),
  ground.patch(994, 510, 4.4, 'straw', 1, 3),
  ground.strip(lane, 2.6, 'mud', 1, 0.8),
  ground.strip(
    [
      { x: 1094, y: 512 },
      { x: 1105, y: 510 },
      { x: 1114, y: 500 },
      { x: 1121, y: 489 },
    ],
    1.8,
    'earth',
    1.3,
    0.7,
  ),
]
// 坑口の前の作業場、捨て石の山、洗い場の池、切り株の斜面。
export function yard(s: Site) {
  // 近くまで行くと、地図に名を書く。
  for (const [id, name, x, y] of [
    ['portal', '坑道の口', 998, 492],
    ['wash', '選鉱小屋', 1039, 494],
    ['powder', '火薬庫', 1006, 537],
    ['kitchen', '炊事の小屋', 981, 527],
  ] as const)
    s.zone(`mine/${id}`, x, y, 10, { name })
  works(s)
  pipes(s)
  camp(s)
  spoil(s)
  pond(s)
  heights(s)
  oldMouth(s)
  life(s)
}
function works(s: Site) {
  s.put('minePortal', 998, 490, {})
  for (let y = 493.5; y < 499; y += 3) s.put('boneway', 998, y, {})
  s.put('bonewayBend', 998, 499.4, { turn: -quarter })
  for (let x = 1001; x < 1037; x += 3)
    s.put('boneway', x, 499.4 + (x - 1001) * 0.08, { turn: quarter + 0.08 })
  s.put('headframe', lift.x, lift.y, { lit: true })
  s.put('liftCage', lift.x, lift.y, { when: 'mineLift' })
  // 崖の面。土だけの斜面にせず、割れた岩を見せる。
  things(s, [
    ['cliffTall', 990.4, 487.6, 0.06],
    ['cliffA', 984.6, 487, -0.1, { up: 0.2 }],
    ['cliffB', 978.6, 484.4, 0.18],
    ['cliffTall', 1005.6, 487.4, -0.06, { up: -1 }],
    ['cliffC', 1011.4, 486.6, 0.05],
    ['cliffA', 1016.6, 484.6, -0.3],
    ['cliffB', 1036, 487.4, 0.1],
    ['cliffTall', 1047.6, 487.8, 0.06, { up: -1.2 }],
    ['cliffC', 1053.4, 487.6, 0.14],
  ])
  things(s, [
    ['sledge', 1012, 500.3, quarter + 0.08],
    ['sledgeTipped', 1028.6, 503.6, 0.6],
    ['sledge', 1033.4, 502, quarter + 0.08],
    ['bloodTank', 1053.2, 492, 0.3],
    ['bloodTrough', 1049.4, 497.2, 0.9],
    ['bloodPool', 1052.2, 496.4, 0.5],
    ['barrel', 1048.6, 491.4, 0],
    ['barrel', 1049.5, 490.6, 0],
    ['barrel', 1048.5, 490.2, 0],
    ['handcart', 1046, 499.8, 2.8],
    ['bucket', 1050.4, 498.6, 0],
    ['lampBlood', 1002.8, 503, -0.6],
    ['lampBlood', 1034.6, 505.6, 0.5],
    ['brazier', 1016.6, 505.2, 0, { lit: true }],
    ['ropeCoil', 1018.2, 497.6, 0.3],
    ['lampNiche', 1026.6, 497.8, -0.15],
    ['offering', 1019.4, 498.6, 0.4],
    ['offering', 1000.4, 492.7, -0.3],
    ['offering', 1054.6, 494.4, 0.9],
    ['crate', 1026, 495.6, 0.2],
    ['crate', 1026.8, 494.6, 0.5],
    // 坑口を塞ごうとして、やめた跡。
    ['barricade', 994.6, 495, 0.5],
    ['joist', 1001.4, 494.6, 0.9],
    ['joist', 1002, 495.3, 0.7],
    ['plank', 1000.7, 495.8, 0.3],
    ['spade', 994.8, 497, 0.6],
    ['propPost', 992.2, 493.4, 0],
    ['corpseHeap', 990.6, 497.4, 0.5],
    // 運び出された者は、後から並べる（later.ts）。
    ['stainD', 1008.6, 508.4, 0],
    ['bier', 1002.8, 509.2, 0.6],
    ['candles', 1008.6, 506.6, 0, { lit: true }],
    // 支柱を切り出す所。
    ['logFallen', 1012.6, 508.4, 0.2],
    ['joist', 1013.4, 506.4, 0.25],
    ['joist', 1013.2, 506.9, 0.15],
    ['joist', 1013.6, 507.2, 0.3],
    ['workbench', 1016, 508.6, 0.3],
    ['woodpile', 1010, 511.6, 0.4],
    ['woodpile', 1011.8, 512.6, 0.5],
    // 掘り出した石の山。
    ['scree', 1023.4, 506.8, 0.6],
    ['bloodCrystal', 1022.4, 507.4, 0.5],
    ['basket', 1021, 508.6, 0.2],
    ['basket', 1025.2, 508.4, 1],
    ['trenchPlank', 1001, 512, 1.2],
    ['trenchPlank', 1002, 515, 1.2],
    ['trenchPlank', 1030.2, 508.6, 0.5],
    // 交代の鐘。
    ['bellHammer', 1008.8, 502.4, 0.2],
  ])
  s.store('cart', '橇の石', s.at(1012, 500.3), { fixed: ['stone*4', 'bloodVial'], reach: 1.9 })
  s.store('barrels', '血を詰めた樽', s.at(1048.6, 491.4), { fixed: ['bloodVial*2'], reach: 1.8 })
  s.store('gear', '巻き上げ機の道具箱', s.at(1026, 495.6), {
    fixed: ['hammer', 'rope', 'scrap', 'nails*8'],
    reach: 1.8,
  })
  s.store('mouthDead', '布を掛けた坑夫', s.at(1005.6, 507.4), { fixed: ['torch', 'bandage'] })
  s.store('timber', '支柱の材木', s.at(1011.8, 512.6), { fixed: ['plank*3', 'wood*3', 'nails*4'] })
  s.post('knots', 'sign', '櫓に結んだ布', s.at(1019.4, 498.2), {
    text: '布には、坑へ下りた者の名が書いてある。上がった者は、自分でほどいていく。ほどいた跡は、三つしかない。',
    reach: 1.5,
  })
  s.post('liftRope', 'sign', '櫓の綱', s.at(1024.6, 491.6), {
    text: '管を刺した所ごとに、布が巻いてある。骨の座には「あと三かご。それで終わりにする」と、何度も削ってある。',
    reach: 2,
  })
  s.post('mouth', 'sign', '坑口の板', s.at(994.6, 495.8), {
    text: '板は外から打ってある。釘は、内側から抜かれている。',
    reach: 1.9,
  })
  s.post('tank', 'sign', '血の桶', s.at(1050.8, 494.4), {
    text: '桶の側面に、日付と桶の数が書いてある。最後の日だけ、数の代わりに「止まらない」とある。',
    reach: 1.9,
  })
  s.post('bell', 'act', '交代の鐘', s.at(1008.8, 503.4), {
    reach: 1.8,
    data: { verb: '交代の鐘を鳴らす', time: 20, again: true, sets: { mineBell: 1 } },
  })
}
function camp(s: Site) {
  things(s, [
    // 道の曲がりで倒れた荷。庭の南を空けすぎない。
    ['sledgeTipped', 1005.4, 521.8, 2.4],
    ['scree', 1003.4, 523, 0.7],
    ['whetstone', 1008.4, 521, 0.4],
    ['barrel', 1002, 524.4, 0.2],
    // 札掛けの前。名を呼ばれるのを待つ列ができる。
    ['tagBoard', 994.4, 508.6, 0.1],
    ['bench', 990.4, 511, 0.2],
    ['lampBlood', 991.4, 507.8, 0.3],
    ['fieldKitchen', 984.6, 509.4, 0.4],
    ['tableLong', 988.6, 513.4, 0.5],
    ['stool', 987.2, 512, 0],
    ['stool', 990, 514.6, 0],
    ['potShards', 986.4, 514.6, 0.3],
    ['clothLine', 968.8, 508.2, 0.2],
    ['woodpile', 967.4, 496.6, quarter],
    ['chopBlock', 968.4, 501.2, 0],
    ['trough', 979.6, 505.6, 0.05],
    ['barrel', 982.8, 505.2, 0],
    // 自分たちで掘った墓。最後の穴だけ空いている。
    ['graveMound', 969.6, 526, 0.1],
    ['graveMound', 971.8, 527, 0.05],
    ['graveMound', 967.6, 528.2, 0.2],
    ['graveMound', 970, 529.6, 0.1],
    ['graveMark', 969.4, 524.4, 0.1],
    ['graveMark', 971.6, 525.4, -0.1],
    ['graveMark', 967.2, 526.6, 0.15],
    ['graveOpen', 973.4, 530.4, 0.1],
    ['spade', 975.2, 529.6, 0.5],
  ])
  fence(
    s,
    'west',
    ['palisade', 'palisade', 'palisadeBroken'],
    2.4,
    [
      { x: 957, y: 492 },
      { x: 955.6, y: 502 },
      { x: 958, y: 511 },
    ],
    { loss: 0.2 },
  )
  s.store('kitchen', '炊き出しの釜', s.at(985.4, 511.4), {
    fixed: ['pot*2', 'grain*2', 'turnip*2'],
    reach: 2,
  })
  s.post('board', 'sign', '坑夫の札掛け', s.at(994.4, 509.7), {
    text: '入坑した者の札が裏返してある。戻らなかった者の札が、7枚だけ抜き取られている。',
    reach: 2,
  })
  s.post('graves', 'sign', '空いた墓穴', s.at(973.4, 529.2), {
    text: '木札に「ゴルム」とある。穴は、ほかの墓の倍の長さに掘ってある。',
    reach: 2,
  })
}
function spoil(s: Site) {
  // 山の裾に大きい石、上に細かい石。選り分けに使った足場が残る。
  things(s, [
    ['scaffoldA', 1027.4, 517, 0.35],
    ['rockBig', 1040.6, 517.4, 0.8],
    ['rockBigB', 1024.4, 526.6, 2.2],
    ['rockBig', 1043.4, 526, 0.4],
    ['scree', 1031, 521.6, 0.7],
    ['scree', 1036.4, 521, 2.4],
    ['scree', 1028.6, 529, 1.4],
    ['scree', 1039.4, 529.4, 0.2],
    ['bloodCrystal', 1033.4, 519.4, 0.3],
    ['bloodVein', 1037.6, 516.6, 0.2],
    ['handcart', 1021.6, 520.6, 2.4],
    ['spade', 1023.2, 519.4, 1],
    ['sledgeTipped', 1016.4, 528.6, 2.2],
    ['bones', 1041.8, 520.8, 0.6],
    ['horseSkeleton', 1045.6, 514.4, 0.3],
  ])
  grove(s, 'spoil', 1034, 526, 13, ['rockA', 'rockB', 'rockC', 'boulder1', 'scree'], {
    n: 20,
    gap: 0.5,
    clump: 0.6,
  })
  s.put('bundle', 1041.4, 521.5, { turn: 1.9, up: -0.05 })
  s.store('spoil', '捨て石の中の包み', s.at(1041.8, 520.8), {
    fixed: ['whiteStone*3', 'coin*12'],
    reach: 1.8,
  })
  s.post('spoil', 'sign', '荷車をひいていた馬', s.at(1045.6, 515.8), {
    text: '骨は首から先がない。引き綱は、まだ荷車の方へ張っている。',
    reach: 2,
  })
}
function pond(s: Site) {
  things(s, [
    ['bloodTrough', 992.6, 536.4, 2.5],
    ['chuteWood', 996.6, 541.2, Math.PI - 0.3],
    ['basket', 990.8, 535.4, 0.2],
    ['basket', 993.8, 538.2, 0.8],
    ['pierBroken', 981.6, 536, quarter],
    ['reeds', 973, 541, 0],
    ['reedsB', 971.8, 544.4, 0.6],
    ['reeds', 974.8, 554, 1],
    ['reedsB', 990.6, 556, 0.2],
    ['cattail', 976, 538.4, 0],
    ['oakDead', 998.8, 550.6, 0.5],
    ['corpseCloth', 995.6, 545.6, 0.8],
  ])
  s.store('washer', '洗い場の籠', s.at(990.8, 535.4), { fixed: ['whiteStone', 'cloth*2'] })
  s.post('pond', 'sign', '洗い場の池', s.at(987.6, 536.4), {
    text: '石を洗った水が、昼でもうっすら赤く光っている。洗い手が手を浸していた桶だけ、木が若い芽を吹いている。',
    reach: 2.2,
  })
}
function heights(s: Site) {
  // 切り倒して支柱に使った林。切り株と、残した細い木が続く。
  const cut = ['stump', 'stump', 'stump', 'logFallen', 'sapling', 'bramble']
  grove(s, 'cut-south', 1010, 560, 26, cut, { n: 26, gap: 1.6, clump: 0.5 })
  grove(s, 'cut-east', 1064, 526, 20, cut, { n: 20, gap: 1.6, clump: 0.5 })
  grove(s, 'cut-west', 952, 530, 16, cut, { n: 14, gap: 1.6, clump: 0.5 })
  const pines = ['pine', 'pineB', 'pineDead', 'pine', 'birchB']
  grove(s, 'pines-top', 980, 458, 24, pines, { n: 26, gap: 2.4, clump: 0.5, size: [0.85, 1.15] })
  grove(s, 'pines-north', 1010, 440, 18, pines, { n: 14, gap: 2.4, clump: 0.4 })
  grove(s, 'pines-east', 1052, 456, 15, pines, { n: 14, gap: 2.4, clump: 0.4 })
  grove(s, 'pines-far', 1078, 548, 22, pines, { n: 16, gap: 2.4, clump: 0.6 })
  grove(s, 'pines-south', 1034, 572, 22, pines, { n: 16, gap: 2.4, clump: 0.6 })
  grove(s, 'pines-west', 950, 560, 20, pines, { n: 14, gap: 2.4, clump: 0.6 })
  grove(s, 'pines-gate', 947, 498, 14, pines, { n: 10, gap: 2.4, clump: 0.4 })
  const low = ['fern', 'ferns', 'rockA', 'rockC', 'thistle', 'tallGrassB', 'mossMound']
  grove(s, 'low-top', 984, 466, 30, low, { n: 44, gap: 0.8, clump: 0.7 })
  grove(s, 'low-south', 1006, 556, 34, low, { n: 60, gap: 0.8, clump: 0.7 })
  grove(s, 'low-east', 1066, 520, 28, low, { n: 50, gap: 0.8, clump: 0.7 })
  grove(s, 'low-west', 954, 526, 24, low, { n: 34, gap: 0.8, clump: 0.7 })
  // 崖の下に落ちた石。
  for (const [i, x] of [972, 984, 1012, 1032, 1060].entries())
    grove(s, `foot${i}`, x, 489.4, 6, ['rockA', 'rockB', 'scree', 'rockC', 'boneSpur'], {
      n: 7,
      gap: 0.5,
      clump: 0.4,
    })
  // 地面から突き出た楔の頭。道からも、作業場からも見える。
  s.put('stakeHead', 1066, 480, { when: '!stake/mine', size: 1.5 })
  s.put('stakeHead', 1066, 480, { when: 'stake/mine', size: 1.5, up: -2 })
  things(s, [
    ['bloodVein', 1063, 482.6, 0.6],
    ['chainPost', 1061.6, 477.6, 0.3],
    ['chainPost', 1070.6, 477.4, 0],
    ['chainPost', 1070, 483.6, 0.4],
    ['ropeCoil', 1061.4, 484.8, 0.2],
    ['ropeCoil', 1069.2, 485.6, 1],
  ])
  s.post('head', 'sign', '楔の頭', s.at(1064.2, 482.6), {
    text: '家ほどの太さの楔が、地面から頭だけ出ている。綱の跡が20本、焼け付いたように残っている。',
    reach: 2.6,
  })
}
// 崖から引いた血の管。最後の柱の根元に、ヨーストがいる。
const feed = [
  [1003.9, 485.9],
  [1003.2, 493.8],
  [1001.8, 501.7],
  [996.9, 508],
] as const
function pipes(s: Site) {
  const z = s.ground(1003.2, 493.8)
  for (const [i, [x, y]] of feed.entries()) {
    const next = feed[i + 1]
    if (i) s.put(next ? 'pipePost' : 'pipeEnd', x, y, { turn: i * 1.7 })
    if (next)
      s.put(i % 2 ? 'pipeSpanB' : 'pipeSpanA', x, y, {
        z,
        turn: Math.atan2(next[1] - y, next[0] - x),
      })
  }
}
function oldMouth(s: Site) {
  s.put('minePortal', 1093, 509, { turn: 0.12 })
  things(s, [
    ['propFallen', 1089.4, 512.2, 0.6],
    ['joist', 1096.4, 512.6, 0.4],
    ['sledge', 1097.6, 514.4, 1.1],
    ['fern', 1090.2, 514.4, 0],
    ['ferns', 1098.6, 511.4, 0.4],
    ['mossMound', 1088, 515.2, 0.3],
    ['birchB', 1101.4, 513.4, 0.8],
    ['pineDead', 1086.4, 517, 0.2],
    ['cairn', 1105.6, 507.6, 0.2],
    ['bones', 1099.6, 516.6, 0.7],
  ])
  s.post('oldSign', 'sign', '古い坑口の石積み', s.at(1105.6, 508.6), {
    text: '石の下に、名前のない札が挟んである。「息が合わなくなったら、ここから出ろ」',
    reach: 2,
  })
}
function life(s: Site) {
  const day = (id: string, kind: string, x: number, y: number, turn: number, routine: string) =>
    s.seat(id, kind, { ...s.at(x, y), turn }, { routine })
  // 札を掛ける順番を待つ列。
  for (const [i, [x, y]] of [
    [994.2, 511.2],
    [994.8, 512.6],
    [995.2, 514],
  ].entries())
    day(`queue${i}`, 'walker', x!, y!, -quarter, 'queue')
  day('cook', 'walker', 987.4, 509.8, Math.PI, 'stand')
  day('carry1', 'walker', 1006.8, 498.4, 0, 'carry')
  day('carry2', 'walker', 1019, 502.6, Math.PI, 'carry')
  day('winch', 'walker', 1026.4, 500, -quarter, 'stand')
  day('washer1', 'walker', 990.4, 538, quarter * 1.6, 'well')
  // 選鉱の山を、まだ掘り返している。
  strayed(s, 'robber', { ...s.at(975.6, 519.6), turn: 1.2 }, 'hoe')
  day('digger', 'walker', 974.6, 528.4, 2.4, 'hoe')
  s.seat('mouth', 'crawler', { ...s.at(991.8, 499.4), turn: 0.6 }, { routine: 'eat' })
  s.seat(
    'tank',
    'bailer',
    { ...s.at(1051.2, 495.2), turn: 0.8 },
    { rounds: [{ x: 1051.4, y: 493.4 }], drops: ['bloodVial'] },
  )
  s.seat('tankLeech', 'leech', s.at(1051.6, 497.2))
  s.seat('pondLeech1', 'leech', s.at(983, 542))
  s.seat('pondLeech2', 'leech', s.at(988, 544.6))
  s.seat('pondBloated', 'bloated', { ...s.at(996, 543.4), turn: 2.6 }, { mood: 'asleep' })
  s.seat('spoilTroll', 'troll', { ...s.at(1021, 541), turn: -1.2 }, { mood: 'asleep' })
  s.seat('mouthTroll', 'troll', { ...s.at(1109, 517), turn: 1.8 }, { mood: 'asleep' })
  s.seat('crow1', 'crow', s.at(1004.4, 504.6))
  s.seat('crow2', 'crow', s.at(989.4, 499.6))
  s.seat('crow3', 'crow', s.at(1046.8, 512.6))
  s.seat('hare', 'hare', s.at(1078, 528))
  s.seat('grave', 'walker', { ...s.at(966.6, 531), turn: -1 }, { mood: 'corpse' })
}
