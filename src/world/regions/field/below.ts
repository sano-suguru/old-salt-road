import type { CavePlan } from '../../cave.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { crypt } from './land.ts'
import { breach } from './siege.ts'

const quarter = Math.PI / 2
// 丘の中の納骨所。整列したまま眠る隊の横を抜けるか、這う手のいる狭い穴を行くかを選ぶ。
export const ossuary: CavePlan = {
  id: 'field-ossuary',
  name: '赤旗の納骨所',
  region: 'field',
  look: 'field',
  wall: 'bone',
  floor: 'tile',
  tall: 3.2,
  chambers: [
    { name: '遺骨を納める部屋', x: 533, y: 771.6, w: 6, d: 4.6, z: 3.2, wall: 'block' },
    { name: '骨の棚の廊下', x: 536, y: 785, w: 5.4, d: 13, z: 2.4 },
    { name: '整列の間', x: 556, y: 796, w: 17, d: 11, z: 2, wall: 'block' },
    { name: '番人の部屋', x: 547, y: 780.5, w: 5, d: 4, z: 2.4, wall: 'block', floor: 'earth' },
    {
      name: '楔の下',
      x: 582,
      y: 800,
      w: 13,
      d: 11,
      z: 1.2,
      round: true,
      wall: 'rock',
      floor: 'bone',
    },
    { name: '掘り手の溜まり', x: 556, y: 753, w: 5, d: 3.8, z: 2.5, wall: 'dirt', floor: 'earth' },
    { name: '裏の上がり口', x: 575, y: 815.6, w: 4.4, d: 4, z: 2.6, wall: 'rock', floor: 'rock' },
  ],
  galleries: [
    { path: p([533.6, 773], [535, 779]), wide: 1.7, z0: 3.2, z1: 2.4 },
    { path: p([537.6, 789], [543, 793], [549, 794.6]), wide: 1.8, z0: 2.4, z1: 2 },
    { path: p([538, 781], [545, 780.6]), wide: 1.3, z0: 2.4, z1: 2.4, wall: 'block' },
    // 番人が掘りかけた穴。狭く、泥で音が立たないが、手がいる。
    {
      path: p([549, 780], [556, 782], [563, 786], [570, 791], [577, 796.4]),
      wide: 1.2,
      z0: 2.4,
      z1: 1.2,
      wall: 'dirt',
      floor: 'mud',
    },
    // 丘の下へ掘り進んだ坑道。天井が落ちて口が塞がっている。塔が倒れると、そこへ通じる。
    {
      path: p([breach.x, breach.y + 0.6], [558.4, 738], [554.8, 744.6], [556, 752]),
      wide: 1.6,
      z0: 2.6,
      z1: 2.5,
      wall: 'dirt',
      floor: 'earth',
    },
    {
      path: p([556, 754], [551.4, 760.6], [553, 768], [548.6, 774.4], [547.4, 779.4]),
      wide: 1.5,
      z0: 2.5,
      z1: 2.4,
      wall: 'dirt',
      floor: 'mud',
    },
    { path: p([563.6, 797], [570, 799], [577, 800]), wide: 2, z0: 2, z1: 1.2, wall: 'rock' },
    {
      path: p([580, 804], [577, 809], [575.8, 814.4]),
      wide: 1.9,
      z0: 1.2,
      z1: 2.6,
      wall: 'rock',
      floor: 'rock',
    },
  ],
  patches: [
    // 隊列の両脇は骨が散り、踏むと鳴る。中央の通りだけは掃かれている。
    { x: 552, y: 793.4, r: 2.6, what: 'bone' },
    { x: 559, y: 793, r: 2.6, what: 'bone' },
    { x: 553, y: 799.4, r: 2.4, what: 'bone' },
    { x: 560, y: 799.4, r: 2.4, what: 'bone' },
    ...[549.4, 551.6, 554, 556.4, 558.8, 561.2, 563.4].map((x) => ({
      x,
      y: 796.4,
      r: 1.3,
      what: 'ash' as const,
    })),
    { x: 582, y: 800, r: 2.6, what: 'gore' },
    { x: 547, y: 781, r: 1.2, what: 'straw' },
  ],
}
function p(...list: readonly (readonly [number, number])[]) {
  return list.map(([x, y]) => ({ x, y }))
}
export function below(s: Site) {
  s.under('field-ossuary', () => {
    things(s, [
      ['bier', 531.6, 771, 0],
      ['corpseCloth', 531.8, 772.8, 0.1],
      ['candles', 532.8, 769.9, 0, { lit: true }],
      ['spade', 535, 773, 0.4],
      // 骨棚。左右で段の数と崩れ方を変える。
      ['ossuaryWall', 534.1, 783.4, -quarter],
      ['crypt', 534, 788, -quarter],
      ['bonePillar', 537.8, 785.6, 0],
      ['skulls', 537.6, 787.4, 0.6],
      ['boneHeap', 534.6, 790.4, 0.3],
      ['candles', 537.8, 783.4, 0, { lit: true }],
      ['candelabra', 534.4, 780.4, 0, { lit: true }],
      ['candelabra', 537.6, 790.2, 0, { lit: true }],
      ['candelabra', 549.2, 797.4, 0, { lit: true }],
      ['candelabra', 563, 798, 0, { lit: true }],
      ['lanternHook', 548.4, 778.8, 0, { lit: true }],
      // 整列の間。旗と祭壇へ向いて、隊が立ったまま眠る。
      ['altar', 556, 791.6, 0],
      ['bannerRed', 552.6, 791.3, 0],
      ['bannerRed', 559.6, 791.3, 0],
      ['candelabra', 554, 791.8, 0, { lit: true }],
      ['candelabra', 558.2, 791.8, 0, { lit: true }],
      ['bonePillar', 549.4, 799.8, 0],
      ['bonePillar', 562.8, 800.2, 0],
      ['bonePillar', 549.4, 792.4, 0],
      ['bonePillar', 562.8, 792.4, 0],
      ['spearRow', 556, 801, 0],
      // 番人の部屋。
      ['cot', 547, 782, quarter],
      ['desk', 546.4, 779.1, 0],
      ['candles', 545.4, 782, 0, { lit: true }],
      ['chest', 549, 781.8, quarter],
      ['pickaxe', 549.2, 780.7, 0.8, { when: '!sapPick' }],
      ['candles', 549, 779, 0, { lit: true }],
      // 楔の先。岩の天井を破って、広間の中央まで届いている。
      ['stakeRoot', 582, 800, 0.3, { up: 0.6, when: '!stake/field' }],
      ['stakeRootDriven', 582, 800, 0.3, { up: -1.75, when: 'stake/field' }],
      ['bloodPool', 582, 800, 0.4],
      ['candelabra', 578.6, 798.2, 0, { lit: true }],
      ['candelabra', 585.2, 802.4, 0, { lit: true }],
      ['candles', 583.6, 796.8, 0, { lit: true }],
      ['candelabra', 571.4, 797.6, 0, { lit: true }],
      ['bloodCrystal', 578.4, 803.4, 0.6],
      ['bloodCrystal', 586.4, 797, 1.4],
      ['boneSpur', 587, 803, 0.8],
      ['boneSpur', 577, 797.8, 2.2],
      ['skulls', 580, 804, 0.3],
      ['ladder', 575.6, 814, 0],
      ['candles', 573.8, 816.6, 0, { lit: true }],
      ['cloak', 576.4, 816.6, 0.6],
      // 坑道。塔を丘へ寄せる間に、下からも掘っていた。
      ['propFrame', 558.5, 736.8, 0.1, { size: 0.78 }],
      ['propFrame', 555.1, 746.4, -0.16, { size: 0.78 }],
      ['propFrame', 552.1, 763.6, -0.2, { size: 0.76 }],
      ['propPost', 554.1, 751.8, 0.2],
      ['cot', 557.6, 751.9, 0],
      ['lanternPost', 556.4, 751.5, 0, { lit: true }],
      ['candles', 553.2, 766.6, 0, { lit: true }],
      ['pickaxe', 554.2, 754.3, 0.6],
      ['spade', 548.4, 772.4, 1.2],
      ['corpseCloth', 552, 758.4, 1.9],
      ['boneSpur', 558.1, 754.2, 2.4],
      ['propFallen', breach.x - 0.1, breach.y + 2, 0.06, { when: '!fell/siege' }],
      ['scree', breach.x, breach.y + 1.2, 0, { when: '!fell/siege' }],
      ['rockOut', breach.x, breach.y + 1.3, quarter, { when: 'fell/siege' }],
    ])
    s.store('sap', '寝床の下の包み', s.at(557.2, 752.8), {
      fixed: ['firepot', 'tallow*2', 'rope'],
      reach: 1.8,
    })
    s.post('sap/wall', 'sign', '掘り止めた壁', s.at(557.6, 753.9), {
      text: '白い石に当たり、つるはしの跡がそこで終わっている。「硬い。削ると濡れる。避けて南へ掘る」と板に書いてある。',
      reach: 1.8,
    })
    s.post('sap/roof', 'sign', '落ちた天井', s.at(breach.x, breach.y + 3.5), {
      text: '柱が折れ、土が道を塞いでいる。真上で、重い物が軋んでいる。',
      reach: 2,
      when: '!fell/siege',
    })
    // 掘ると塔の足元が抜ける。
    s.post('sap/dig', 'act', '落ちた天井', s.at(breach.x, breach.y + 3.5), {
      reach: 2,
      when: '!fall/siege&!sapDug',
      data: {
        verb: '土を掘り崩す',
        tool: ['pickaxe'],
        time: 240,
        sound: 'dig',
        loud: 32,
        sets: { sapDug: 1 },
      },
    })
    s.post('pick', 'act', 'つるはし', s.at(549.2, 780.7), {
      reach: 1.7,
      when: '!sapPick',
      data: { verb: 'つるはしを取る', time: 12, gives: ['pickaxe'], sets: { sapPick: 1 } },
    })
    s.store('bier', '布を掛けた隊長', s.at(531.6, 771.6), {
      fixed: ['candle*2', 'coin*8'],
      reach: 2,
    })
    s.store('altar', '隊の祭壇', s.at(556, 792.6), { fixed: ['whiteStone', 'firepot'], reach: 1.8 })
    s.store('chest', '番人の箱', s.at(548.6, 781.8), {
      fixed: ['bandage', 'tallow*2', 'salve'],
      reach: 1.8,
    })
    s.post('keeper', 'sign', '番人の書き付け', s.at(546.4, 779.8), {
      text: '「隊は毎晩、自分で降りてきて並ぶ。骨を踏むな。灰を撒いた所だけ歩け。起きたら、つるはしの脇の、掘りかけの穴へ入れ。鎧は穴を通れない」',
      reach: 1.8,
    })
    s.post('tip/driven', 'sign', '打ち直した楔の先', s.at(582, 802.2), {
      text: '楔の先が、床を割って下の肉へ沈んでいる。雫は止まり、割れ目から冷えた血が滲む。',
      reach: 2.4,
      when: 'stake/field',
    })
    s.post('tip', 'sign', '楔の先', s.at(582, 802.2), {
      when: '!stake/field',
      text: '天井を抜けた楔の先が、宙で止まっている。先から落ちる雫が、床に着く前に燃える。頭は真上の頂に出ている。梯子は、その裏へ続く。',
      reach: 2.4,
    })
    s.post('crack', 'hide', '骨棚の隙間', s.at(537.4, 780.6), { reach: 1.6 })
    const at = (x: number, y: number, turn: number) => ({ ...s.at(x, y), turn })
    // 前の列は鎧、後ろの列は鎧のない兵。間に、人ひとり分の通りがある。
    for (const [i, x] of [551.6, 554.4, 557.6, 560.6].entries()) {
      s.seat(`file${i}`, 'armored', at(x, 794, -quarter), { mood: 'asleep' })
      s.seat(`rear${i}`, i === 2 ? 'runner' : 'walker', at(x + 0.4, 798.8, -quarter), {
        mood: 'asleep',
      })
    }
    s.seat('gnaw', 'walker', at(536.6, 788.6, 1), { routine: 'eat' })
    s.seat('hand7', 'hand', s.at(558, 782.8))
    s.seat('hand8', 'hand', s.at(571, 791.6))
    s.seat('rat2', 'rat', s.at(547, 782))
    s.seat('rat3', 'rat', s.at(535, 784))
  })
  const under = (x: number, y: number, turn: number) => {
    const layer = s.survey.caves.findIndex((c) => c.plan.id === 'field-ossuary') + 1
    return { layer, x, y, z: s.ground(x, y, layer), turn }
  }
  s.pass(
    'crypt',
    '納骨所へ下りる',
    // 入口の奥ではなく、敷居の所で下りられるようにする。
    {
      ...s.at(crypt.x + 0.5, crypt.y),
      z: s.ground(crypt.x + 0.5, crypt.y, 0) + 0.08,
      turn: Math.PI,
    },
    under(534.6, 771.8, Math.PI),
    { place: '納骨所の口' },
  )
  s.pass(
    'sap',
    '塔の下の坑道',
    { ...s.at(breach.x, breach.y), turn: Math.PI + breach.turn },
    under(breach.x, breach.y + 2.1, quarter),
    { when: 'fell/siege' },
  )
  s.pass(
    'back',
    '岩の落とし戸',
    { ...s.at(573.8, 821.2), turn: quarter },
    under(575.4, 815.2, quarter),
    // 戸の奥側と横からも開けられるようにする。
    { reach: 3.6 },
  )
}
