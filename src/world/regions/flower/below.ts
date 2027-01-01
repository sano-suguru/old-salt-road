import type { CavePlan } from '../../cave.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { gap, shrine } from './land.ts'

const p = (...list: readonly (readonly [number, number])[]) => list.map(([x, y]) => ({ x, y }))
// 岩の隙間の奥。敵は置かない。奥へ行くほど灯りが減り、音の主に近づく。
export const cleft: CavePlan = {
  id: 'flower-cleft',
  name: '岩の隙間',
  region: 'flower',
  look: 'flower',
  wall: 'rock',
  floor: 'rock',
  tall: 3.4,
  chambers: [
    { name: '隙間の口', x: 1130, y: 805.4, w: 4.4, d: 4, z: 12.6, round: true, floor: 'tile' },
    {
      name: '巡礼の間',
      x: 1126,
      y: 794,
      w: 10,
      d: 7.6,
      z: 11.6,
      turn: 0.2,
      round: true,
      floor: 'tile',
    },
    { name: '握った岩の間', x: 1112, y: 787, w: 14, d: 12, z: 9.4, round: true, floor: 'rock' },
  ],
  galleries: [
    { path: p([1130.8, 804.4], [1131.8, 801], [1128.6, 797.4]), wide: 1.9, z0: 12.6, z1: 11.6 },
    {
      path: p([1124, 796], [1121.6, 798.4], [1118.6, 795.6], [1115.6, 790]),
      wide: 1.8,
      z0: 11.6,
      z1: 9.4,
    },
    {
      path: p([1108, 790], [1105.4, 794.6], [1108, 798], [1107.2, 800.4], [1103.4, 801.2]),
      wide: 1.8,
      z0: 9.4,
      z1: 6,
    },
  ],
  patches: [
    { x: 1112, y: 787, r: 3, what: 'flower' },
    { x: 1108.4, y: 784, r: 2.4, what: 'earth' },
    { x: 1116, y: 789.4, r: 2, what: 'earth' },
    { x: 1126, y: 794.6, r: 1.6, what: 'grass' },
    { x: 1104.4, y: 801.2, r: 1.6, what: 'earth' },
  ],
}
export function below(s: Site) {
  s.under('flower-cleft', () => {
    things(s, [
      ['candles', 1131, 806.6, 0, { lit: true }],
      // 奥へ続く道の曲がり角。入った所から灯りが見える。
      ['candles', 1132, 801.4, 0, { lit: true }],
      ['candleWall', 1126.6, 791.7, 0.2, { lit: true }],
      ['prayerSeat', 1125.6, 794.8, 0.2, { lit: true }],
      ['prayerSeat', 1128, 795.2, 0.1],
      ['ribbonPole', 1123.6, 792.4, 0.3],
      ['ribbonPole', 1129, 793, -0.2],
      ['candles', 1120.6, 797.2, 0, { lit: true }],
      // 岩の間。床の割れ目から、日の当たらない花が咲いている。
      ['fistRock', 1110.4, 783.4, 0.3, { up: -0.4 }],
      ['toothRow', 1115.6, 783.2, 0.5, { up: -0.3 }],
      ['flowersWhite', 1112, 787.6, 0.2],
      ['flowersPale', 1113.4, 786.4, 1.4],
      ['flowersWhite', 1110.8, 788.4, 2.2],
      ['flowersPale', 1111.8, 789.6, 0.8],
      ['flowersWhite', 1114, 788.8, 3],
      ['bloodCrystal', 1107.4, 785.4, 0.4],
      ['bloodCrystal', 1116.8, 787.4, 1.8],
      ['candles', 1112.6, 791, 0, { lit: true }],
      ['petalStone', 1109.6, 790.6, 0.4],
      ['candles', 1105.6, 798.4, 0, { lit: true }],
    ])
    s.post('names', 'sign', '布に書かれた言葉', s.at(1124.4, 793.4), {
      text: '「落とさないで」と書いた布が何枚もある。誰に頼んでいるのかは、どの布にも書いていない。',
      reach: 1.9,
    })
    s.post('gap', 'sign', '岩と岩の間', s.at(1111.4, 786), {
      text: '腕が一本、やっと入る隙間がある。奥から、間を置いて、温かい風が吹く。手を入れると、岩が少しだけ緩んで、また閉じた。',
      reach: 2,
    })
    s.put('offering', 1115.4, 785.2, { turn: -0.4, up: 0.16 })
    s.store('offer', '古い供え物', s.at(1115.4, 785.2), {
      fixed: ['whiteStone', 'ring', 'coin*9'],
      reach: 1.9,
    })
  })
  const under = (x: number, y: number, turn: number) => {
    const layer = s.survey.caves.findIndex((c) => c.plan.id === 'flower-cleft') + 1
    return { layer, x, y, z: s.ground(x, y, layer), turn }
  }
  const c = Math.cos(shrine.turn),
    n = Math.sin(shrine.turn),
    deep = { x: shrine.x + 0.9 * n, y: shrine.y - 0.9 * c }
  s.pass(
    'cleft',
    '岩の隙間へ入る',
    {
      layer: 0,
      ...deep,
      z: s.ground(shrine.x, shrine.y, 0) + 0.06,
      turn: shrine.turn - Math.PI / 2,
    },
    under(1130, 806, -Math.PI / 2),
    { place: '岩の隙間' },
  )
  s.pass(
    'gap',
    '岩の裂け目を抜ける',
    { ...s.at(gap.x, gap.y + 0.4), turn: Math.PI / 2 },
    under(1104.6, 801.1, 0),
    { place: '岩の裂け目' },
  )
}
