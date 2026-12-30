import type { CavePlan } from '../../cave.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { key } from '../../../sim/data/items.ts'
import { cellarHatch } from './homes.ts'

key(
  'innKey',
  '二羽の鳥の鍵',
  '輪に、向かい合う二羽の鳥が彫ってある。毎日握られて、角が丸い。',
  'keyBrass',
)

const quarter = Math.PI / 2
// 農家の床下から、薬屋の裏、礼拝堂の納骨室、岩の根元へつながる抜け道。
export const cellar: CavePlan = {
  id: 'village-cellar',
  name: '村の地下',
  region: 'village',
  look: 'village',
  wall: 'block',
  floor: 'cobble',
  chambers: [
    { name: '農家の食料庫', x: 411.5, y: 226, w: 5.4, d: 4.4, z: 7.7, turn: 0.12, floor: 'earth' },
    { name: '酒蔵', x: 426, y: 217.5, w: 6.6, d: 5, z: 7.3 },
    { name: '薬の貯蔵室', x: 427.2, y: 224.2, w: 4, d: 3, z: 7.3, floor: 'tile' },
    {
      name: '掘りかけの穴',
      x: 416.5,
      y: 213,
      w: 3.6,
      d: 3.6,
      z: 7,
      round: true,
      wall: 'dirt',
      floor: 'earth',
    },
    { name: '納骨室', x: 454, y: 223.6, w: 7.6, d: 5, z: 7, wall: 'bone', floor: 'tile' },
    { name: '二階家の床下', x: 448.2, y: 246, w: 4.2, d: 3.2, z: 7.6, floor: 'earth' },
    {
      name: '岩の根元',
      x: 385,
      y: 224.5,
      w: 7,
      d: 5.6,
      z: 6.6,
      round: true,
      wall: 'rock',
      floor: 'rock',
    },
  ],
  galleries: [
    {
      path: [
        { x: 413.5, y: 225 },
        { x: 418, y: 220 },
        { x: 423.5, y: 218 },
      ],
      wide: 1.5,
      z0: 7.7,
      z1: 7.3,
    },
    {
      path: [
        { x: 418, y: 220 },
        { x: 417, y: 214 },
      ],
      wide: 1.3,
      z0: 7.5,
      z1: 7,
      wall: 'dirt',
      floor: 'earth',
    },
    {
      path: [
        { x: 426.6, y: 219.5 },
        { x: 427, y: 223 },
      ],
      wide: 1.3,
      z0: 7.3,
      z1: 7.3,
    },
    {
      path: [
        { x: 428.5, y: 216.5 },
        { x: 436, y: 214.5 },
        { x: 444, y: 218 },
        { x: 451, y: 222.5 },
      ],
      wide: 1.6,
      z0: 7.3,
      z1: 7,
      wall: 'dirt',
      floor: 'earth',
    },
    {
      path: [
        { x: 448.4, y: 245 },
        { x: 449.4, y: 238 },
        { x: 452.6, y: 231.6 },
        { x: 453.4, y: 225.4 },
      ],
      wide: 1.4,
      z0: 7.6,
      z1: 7,
      wall: 'dirt',
      floor: 'earth',
    },
    {
      path: [
        { x: 409.4, y: 226 },
        { x: 402, y: 228.6 },
        { x: 394, y: 227 },
        { x: 387.5, y: 225 },
      ],
      wide: 1.4,
      z0: 7.7,
      z1: 6.6,
      wall: 'dirt',
      floor: 'earth',
    },
  ],
  patches: [
    { x: 384.4, y: 224.6, r: 1.5, what: 'gore' },
    { x: 416.5, y: 213, r: 1.1, what: 'mud' },
  ],
}
export function below(s: Site) {
  s.under('village-cellar', () => {
    things(s, [
      ['shelf', 409.2, 226.7, 0.12 - quarter],
      ['barrel', 413.4, 227.4, 0],
      ['barrel', 412.5, 227.8, 0],
      ['sacks', 410.6, 227.8, 0.3],
      ['ladder', 410, 224.3, 0.12],
      // 酒蔵。樽の陰に、寝泊まりした跡がある。
      ['barrel', 423.6, 215.8, 0],
      ['barrel', 424.6, 215.7, 0],
      ['barrel', 425.7, 215.8, 0],
      ['barrel', 428.4, 219.1, 0],
      ['straw', 424, 219, quarter],
      ['candles', 425.4, 219.4, 0, { lit: true }],
      ['bottles', 427, 215.7, 0],
      // 薬の貯蔵室。
      ['herbShelf', 428.5, 223, 0],
      ['cot', 427.9, 224.9, quarter],
      ['basket', 426, 225.2, 0],
      ['spade', 417.2, 212.2, 0.4],
      ['bones', 415.8, 213.6, 0.8],
      // 納骨室。
      ['ossuaryWall', 454, 221.3, 0],
      ['coffin', 452.2, 225, quarter],
      ['coffinOpen', 455.4, 225, quarter],
      ['skulls', 457, 222, 0],
      ['candles', 453.6, 222.1, 0, { lit: true }],
      // 二階家の床下。冬の蓄えと、子どもの橇が、出て行く用意のまま残っている。
      ['ladder', 447.2, 247.2, quarter],
      ['birdStone', 447.6, 246.2, 0],
      ['shelf', 449.6, 247.2, Math.PI],
      ['sacks', 446.6, 245.2, 0.4],
      ['lampOld', 449.8, 244.9, 0.3, { lit: true }],
      // 岩の根元。白く温かい根が、土から出ている。
      ['tendon', 383.6, 223, 0.6],
      ['bloodSpring', 384.4, 224.8, 0],
    ])
    s.door('rock', 390.6, 226.05, Math.PI + 0.15, { w: 1.1, bar: -1, part: 'doorOld' })
    s.door('physic', 426.85, 221.4, quarter, { w: 1.1, lock: '-' })
    s.store('larder', '貯蔵棚', s.at(409.2, 226.5), {
      fixed: ['turnip*3', 'cheese', 'meatDried'],
      reach: 1.8,
    })
    s.store('herbs', '薬棚', s.at(428.5, 223.2), { fixed: ['herb*3', 'salve'], reach: 1.8 })
    s.store('ale', '酒樽', s.at(424.6, 215.7), { table: 'larder' })
    s.store('inn', '冬の蓄え', s.at(449.6, 247), {
      fixed: ['meatDried*3', 'salve*2', 'candle*3', 'coin*12'],
      reach: 1.8,
    })
    s.store('coffin', '蓋の開いた棺', s.at(455.4, 225), { fixed: ['mace', 'coin*6'], reach: 1.8 })
    s.put('bundle', 416.5, 213, { turn: 0.7, up: -0.08 })
    s.store('pit', '埋めかけの包み', s.at(416.5, 213), { fixed: ['ring', 'coin*14', 'whiteStone'] })
    s.post('straw', 'bed', '藁の寝床', s.at(424, 219))
    s.post('cough', 'knock', '塞がれた戸', s.at(426.85, 220.6), {
      text: '奥で、小さな咳がした。すぐに、口を塞ぐ音がした。',
    })
    s.post('warm', 'sign', '岩の根元', s.at(383.6, 223), {
      text: '岩が、人の肌ほどに温かい。触れた所が、少しへこんで、ゆっくり戻る。',
    })
    s.seat('ghoul', 'ghoul', { ...s.at(454.6, 223.2), turn: 2 }, { routine: 'eat' })
    s.seat('rat1', 'rat', s.at(411.5, 226.4))
    s.seat('rat2', 'rat', s.at(412.4, 225.6))
    s.seat('rat3', 'rat', s.at(436, 214.6))
    s.seat('leech', 'leech', s.at(385.4, 225.4))
  })
  const under = (x: number, y: number) => {
    const layer = s.survey.caves.findIndex((c) => c.plan.id === 'village-cellar') + 1
    return { layer, x, y, z: s.ground(x, y, layer) }
  }
  // 上の家がなくなると、岩の隙間だけが口として残る。
  s.during('!closed', () => {
    const farm = s.houses.find((h) => h.item.part === 'houseF')!,
      hatch = farm.doors.find((d) => d.kind === 'hatch')
    const pantry = farm.rooms.find((r) => r.name === '食料庫')!
    s.pass(
      'farm',
      '梯子で床下へ下りる',
      { layer: 0, x: hatch?.x ?? pantry.cx, y: hatch?.y ?? pantry.cy, z: pantry.z, turn: quarter },
      { ...under(410.2, 225.3), turn: 0 },
      { place: '床下の梯子' },
    )
    const inn = s.houses.find((h) => h.item.part === 'houseB')!.rooms[0]!
    s.pass(
      'inn',
      '床の上げ戸',
      { layer: 0, ...cellarHatch, z: inn.z, turn: quarter },
      { ...under(447.6, 246.4), turn: 0 },
      { lock: 'innKey', stout: true },
    )
    s.pass(
      'yard',
      '地下への段',
      { ...s.at(415.6, 224.2), turn: quarter },
      { ...under(412, 226.3), turn: quarter },
    )
    const chapel = s.houses.find((h) => h.item.part === 'chapelVillage')!.rooms[1]!
    s.pass(
      'chapel',
      '祭壇の裏の石段',
      { layer: 0, x: chapel.cx + 0.2, y: chapel.cy - 1.1, z: chapel.z, turn: Math.PI },
      { ...under(456.6, 224.4), turn: Math.PI },
    )
  })
  s.pass(
    'rock',
    '岩の隙間',
    { ...s.at(380.8, 219.4), turn: Math.PI / 2 },
    { ...under(383.4, 226), turn: 0 },
  )
}
