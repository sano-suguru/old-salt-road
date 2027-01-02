import { furnish } from '../../lay/inside.ts'
import { fence, grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { gap, pond, shrine } from './land.ts'

const quarter = Math.PI / 2
// 花の丘。何も襲ってこない。怖い物は、岩の隙間の奥の音だけにする。
export function hill(s: Site) {
  fist(s)
  unbuilt(s)
  hut(s)
  blooms(s)
  watch(s)
  herd(s)
}
// 閉じたままの岩の拳と、その隙間に作った祈りの場。
function fist(s: Site) {
  things(s, [
    ['fingerB', 1120.6, 801.4, 0.5, { up: -1.6 }],
    ['fingerC', 1129.4, 795.4, 1.2, { up: -0.8 }],
    ['fingerD', 1140.2, 798.2, 2.1, { up: -1.8 }],
    ['fingerE', 1114, 812.4, 0.1, { up: -2.4 }],
    ['rockShrine', shrine.x, shrine.y, shrine.turn, { lit: true }],
    ['stoneSteps', 1131.8, 812.9, shrine.turn, { z: 12.98 }],
    ['candleWall', 1136.8, 805.8, shrine.turn - 0.3, { lit: true }],
    ['candleWall', 1122.8, 809.4, shrine.turn + 0.4, { lit: true }],
    ['prayerSeat', 1128, 819.6, shrine.turn + 0.3, { lit: true }],
    ['prayerSeat', 1131, 821.2, shrine.turn + 0.1],
    ['prayerSeat', 1135.8, 819.8, shrine.turn - 0.3, { lit: true }],
    ['ribbonPole', 1126.4, 814.6, 0.3],
    ['ribbonPole', 1137.6, 813.4, -0.4],
    ['ribbonPole', 1117.6, 829.4, 0.2],
    ['ribbonPole', 1148.6, 805.6, 1.3],
    ['petalStone', 1121.4, 833.8, 0.4],
    ['petalStone', 1125.2, 824.8, 1.2],
    ['petalStone', 1134.6, 826.2, 2],
    ['petalStone', 1143.6, 819, 0.7],
    ['petalStone', 1144.8, 832.8, 1.6],
    ['petalStone', 1160.4, 834, 2.4],
  ])
  s.post('candles', 'sign', '石棚の蝋燭', s.at(1137, 807.4), {
    text: 'どの蝋燭も、今朝灯したばかりの長さで揃っている。足跡は、どこにもない。',
    reach: 2.2,
  })
  s.post('seat', 'sign', '祈りの座', s.at(1131, 822.2), {
    text: '石に、名前がいくつも彫ってある。古い名は、膝で擦れて読めない。一番新しい名は、エルゼ。',
    reach: 1.9,
  })
  s.put('offering', 1128.8, 809.6, { turn: 0.5 })
  s.store('gift', '隙間への供え物', s.at(1128.8, 809.6), {
    fixed: ['candle*2', 'apple*2', 'coin*3'],
    reach: 1.7,
  })
  grove(s, 'foot', 1127, 803, 17, ['rockA', 'rockB', 'fern', 'ferns', 'mossMound', 'bush'], {
    n: 26,
    inner: 9,
    gap: 0.4,
    road: 1.4,
  })
  s.zone('flower', 1131, 813, 11, { name: '岩の隙間の祈り場' })
  // 裏へ抜ける裂け目。岩の間に、巡礼の布だけが見える。
  things(s, [
    ['rockBigB', gap.x - 2.6, gap.y - 1.6, 0.4],
    ['rockBig', gap.x + 2.9, gap.y - 1.2, 2.2],
    ['slab', gap.x - 0.2, gap.y - 2.6, 0.2, { up: 0.6 }],
    ['ribbonPole', gap.x + 1.6, gap.y + 2.4, 0.3],
    ['ferns', gap.x - 2.4, gap.y + 1.6, 0.6],
    ['candles', gap.x + 0.7, gap.y - 0.4, 0, { lit: true }],
    ['campfireCold', gap.x - 1.4, gap.y + 4.2, 0.4],
  ])
  s.post('drag', 'sign', '消えた焚き火', s.at(gap.x - 1.2, gap.y + 5.4), {
    text: '灰のそばから、重い物を引きずった跡が、北の森の方へ続いている。大槌の頭と同じ幅だ。',
    reach: 2.2,
  })
}
// エルゼが一晩だけ立つ所。way は、夜明け前に丘を下りていく向き。
function watch(s: Site) {
  const p = s.at(1127.4, 822.6)
  s.post('watch', 'vigil', '', p, { turn: 0.9, data: { way: 2.3 } })
  s.during('elsaWent', () => {
    s.put('candles', p.x, p.y, { lit: true })
    s.post('went', 'sign', '新しい蝋燭', p, {
      text: '蝋燭が一本だけ、灯したまま置いてある。そばの土に、刃の先を突いた深い跡がある。花を踏んだ跡はない。',
      reach: 2,
    })
  })
}
// 塔を建てに来た者が、組みかけでやめた足場。
function unbuilt(s: Site) {
  const { x, y } = { x: 1143.5, y: 812 }
  s.put('hillScaffold', x, y, { turn: 0.12 })
  things(s, [
    ['ropeCoil', x + 3.6, y - 0.4, 0.6],
    ['flowersWhite', x - 1.2, y + 0.2, 0],
    ['flowersPale', x + 1.6, y - 0.6, 1],
    ['flowersWhite', x - 3.2, y + 1.4, 2],
    ['tallGrass', x + 0.6, y - 1.7, 0.4],
  ])
  s.post('scaffold', 'sign', '組みかけの足場', s.at(x + 1.5, y + 1.8), {
    text: '柱に炭で「ここには建てない」とある。六人分の名前が続き、道具は下に揃えて置いてある。',
    reach: 2.2,
  })
}
// 庵。主はいないが、暮らしの道具は手入れされたままになっている。
function hut(s: Site) {
  const h = s.house('hermitHut', '庵', 1163, 811, { turn: 0.06, lit: true })
  furnish(s, 'hut', h, {
    庵: [
      ['hearth', { lit: true }],
      ['desk', { called: '書き物机', note: 'hermit', top: ['candle'], lit: true }],
      ['cot', {}],
      ['shelf', { called: '乾いた花の棚', fixed: ['herb*3', 'salve', 'seeds*2'] }],
    ],
  })
  const [room] = h.rooms
  s.put('note', room!.cx + 0.4, room!.cy + 0.5, { z: room!.z + 0.02 })
  s.post(
    'elsa',
    'note',
    '床に置かれた紙',
    { layer: 0, x: room!.cx + 0.4, y: room!.cy + 0.5, z: room!.z },
    { data: { note: 'elsa6' }, reach: 1.6 },
  )
  things(s, [
    ['wellRoof', 1157, 821.6, 0.2],
    ['bench', 1160.6, 815.6, 0.1],
    ['woodpile', 1158.2, 809.4, quarter],
    ['chopBlock', 1157, 813, 0],
    ['clothLine', 1170, 820.4, 0.2],
    ['beehive', 1168.6, 806.6, 0.1],
    ['beehive', 1170.2, 806.2, -0.1],
    ['beehive', 1171.8, 806.6, 0.2],
    ['cabbagePatch', 1171, 810.6, 0.08],
    ['turnipPatch', 1171, 813, 0.08],
    ['cabbagePatch', 1174, 811, 0.08],
    ['turnipPatch', 1174, 813.4, 0.08],
    ['bucket', 1166.4, 816.4, 0],
    ['basket', 1168.6, 815.6, 0.4],
    ['appleTree', 1154, 811.4, 0.7],
    ['appleTree', 1178.6, 817.4, 2],
    ['appleTree', 1176, 803.6, 1.2],
    // 庵の主が、先に来た人を埋めた所。
    ['graveMound', 1180.4, 826.4, 0.2],
    ['graveMound', 1183, 827.6, 0.1],
    ['petalStone', 1180.4, 824.8, 0.3],
    ['petalStone', 1183, 826, 1],
    ['flowersWhite', 1181.6, 828, 0.4],
  ])
  fence(
    s,
    'garden',
    ['fenceWattle'],
    2.6,
    [
      [1168.4, 808.6],
      [1177, 809.2],
      [1176.8, 815.8],
      [1168.6, 815.4],
    ].map(([x, y]) => ({ x: x!, y: y! })),
    { gaps: [[1170, 815.4, 1.6]] },
  )
  s.post('well', 'well', '庵の井戸', s.at(1157, 821.6), { reach: 2.4 })
  s.store('honey', '蜂の巣箱', s.at(1170.2, 806.8), { fixed: ['tallow*2', 'salve'], reach: 1.9 })
  s.store('garden', '庵の畑', s.at(1172.4, 812), { fixed: ['cabbage*2', 'turnip*2'], reach: 2 })
  s.store('tree', '林檎の木', s.at(1154, 812.6), { fixed: ['apple*3'], reach: 2 })
  s.zone('hut', 1163, 814, 9, { name: '庵' })
}
// 花と木。中央は低い花だけにして開け、縁へ行くほど背の高い物を増やす。
function blooms(s: Site) {
  const beds = [
    [1124, 838, 8, 26],
    [1138, 834, 7, 18],
    [1154, 826, 7, 18],
    [1140, 850, 9, 24],
    [1166, 830, 8, 20],
    [1172, 838, 8, 20],
    [1144, 811, 6, 13],
    [1160, 848, 7, 16],
    [1118, 823, 5, 11],
  ] as const
  // 眠るたびに一つおきの花壇から枯れ、最後は丘じゅうが枯れる。
  for (const [i, [x, y, r, n]] of beds.entries()) {
    const gone = i % 2 ? 'flowerWorn' : 'flowerSpoilt',
      o = { n, gap: 0.1, road: 0.5, clump: 0.3, size: [0.8, 1.25] } as const
    grove(s, `bed${i}`, x, y, r, ['flowersWhite', 'flowersWhite', 'flowersPale', 'tallGrass'], {
      ...o,
      lay: { when: `!${gone}` },
    })
    grove(s, `bed${i}`, x, y, r, ['flowersDead', 'flowersDead', 'flowersDead', 'bareCrop'], {
      ...o,
      lay: { when: gone },
    })
  }
  things(s, [
    ['willow', 1142.4, 846.6, 0.4],
    ['reeds', 1154.8, 840.6, 0],
    ['reedsB', 1155.8, 842.2, 1],
    ['cattail', 1145.4, 841.4, 0.4],
    ['lily', 1149, 843, 0, { z: pond - 0.02 }],
    ['lily', 1151.6, 845.6, 1.4, { z: pond - 0.02 }],
    ['lily', 1148.4, 846.4, 2.2, { z: pond - 0.02 }],
    ['rockA', 1156, 846.6, 0.3],
    ['bench', 1172.4, 845.4, -0.6],
    ['ribbonPole', 1174.6, 843.8, 0.6],
    ['birch', 1168.6, 849.4, 0.8],
    ['birchB', 1177, 847.6, 2],
    ['birch', 1116, 846, 1.4],
  ])
  s.post('view', 'view', '丘の端から眺める', s.at(1172.8, 846.6), { reach: 2.2 })
  grove(s, 'east', 1187, 832, 13, ['birch', 'birchB', 'birch', 'bush', 'ferns', 'sapling'], {
    n: 22,
    gap: 1.2,
    clump: 0.4,
  })
  grove(s, 'south', 1142, 864, 14, ['birch', 'birchB', 'bush', 'bramble', 'fern', 'tallGrassB'], {
    n: 24,
    gap: 1.2,
    clump: 0.4,
  })
  grove(s, 'north', 1165, 796, 10, ['birch', 'birchB', 'pine', 'bush', 'ferns', 'sapling'], {
    n: 14,
    gap: 1.2,
    clump: 0.4,
  })
  grove(s, 'west', 1104, 846, 10, ['birch', 'oakC', 'bush', 'ferns', 'flowersPale'], {
    n: 14,
    gap: 1.2,
    clump: 0.4,
  })
}
// 角の獣は丘の外で草を食べる。近づきすぎなければ、道を空ける。
function herd(s: Site) {
  s.seat('stag1', 'stag', { ...s.at(1200, 843), turn: 2.6 })
  s.seat('stag2', 'stag', { ...s.at(1119, 873), turn: -0.8 })
  s.seat('stag3', 'stag', { ...s.at(1080, 828), turn: 0.4 })
  s.seat('hare1', 'hare', s.at(1141, 836))
  s.seat('hare2', 'hare', s.at(1158, 829))
  s.seat('hare3', 'hare', s.at(1174, 822))
  s.seat('hen1', 'hen', s.at(1160, 818.6))
  s.seat('hen2', 'hen', s.at(1165.6, 818.8))
}
