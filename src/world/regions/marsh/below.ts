import type { CavePlan } from '../../cave.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { flood } from './land.ts'
import { inside, low, quarter } from './village.ts'

// 礼拝堂の祭壇の裏から、東の水路と西の網小屋へ抜ける暗渠。水門を閉じている間は水で塞がる。
export const culvert: CavePlan = {
  id: 'marsh-culvert',
  name: '礼拝堂の下の水路',
  region: 'marsh',
  look: 'marsh',
  wall: 'block',
  floor: 'mud',
  chambers: [
    { name: '祭壇の下', x: 753, y: 545, w: 5, d: 4, z: 2.05, floor: 'cobble' },
    { name: '名札の部屋', x: 752, y: 535, w: 7.4, d: 5.4, z: 2.1, floor: 'tile' },
    { name: '水のたまる部屋', x: 771, y: 553, w: 9, d: 8, z: 1.25, round: true },
    { name: '東の口', x: 795.5, y: 568, w: 4.4, d: 3.6, z: 1.75, floor: 'cobble' },
    {
      name: '根の部屋',
      x: 734,
      y: 553.5,
      w: 6.4,
      d: 5.6,
      z: 1.85,
      round: true,
      wall: 'dirt',
      floor: 'earth',
    },
    { name: '網小屋の下', x: 720, y: 563.4, w: 4.6, d: 4, z: 2.25, floor: 'earth', wall: 'timber' },
  ],
  galleries: [
    {
      path: [
        { x: 752.6, y: 543 },
        { x: 752, y: 536.4 },
      ],
      wide: 1.5,
      z0: 2.05,
      z1: 2.1,
    },
    {
      path: [
        { x: 755, y: 545.6 },
        { x: 761, y: 547.4 },
        { x: 767, y: 551 },
      ],
      wide: 1.9,
      z0: 1.95,
      z1: 1.5,
    },
    {
      path: [
        { x: 775, y: 555 },
        { x: 781, y: 560.4 },
        { x: 788, y: 562.4 },
        { x: 794, y: 567.4 },
      ],
      wide: 2,
      z0: 1.5,
      z1: 1.75,
    },
    {
      path: [
        { x: 751, y: 546 },
        { x: 745, y: 549.6 },
        { x: 736.6, y: 552.8 },
      ],
      wide: 1.5,
      z0: 2,
      z1: 1.85,
      wall: 'rock',
    },
    {
      path: [
        { x: 731.6, y: 554.6 },
        { x: 726, y: 559.6 },
        { x: 721.6, y: 562.6 },
      ],
      wide: 1.3,
      z0: 1.85,
      z1: 2.25,
      wall: 'dirt',
      floor: 'earth',
    },
    // 肉の混じる横穴。腸の蛇が使う。
    {
      path: [
        { x: 772, y: 556.6 },
        { x: 770, y: 564 },
        { x: 763, y: 567.4 },
      ],
      wide: 2,
      z0: 1.3,
      z1: 1.9,
      wall: 'flesh',
      floor: 'flesh',
    },
  ],
  patches: [
    { x: 763, y: 567.4, r: 1.6, what: 'gore' },
    { x: 771, y: 553, r: 1.4, what: 'gore' },
  ],
  water: [{ x: 758, y: 556, r: 60, level: flood.high, name: flood.name }],
}
export function below(s: Site) {
  s.under(culvert.id, () => {
    things(s, [
      ['shelf', 751.2, 543.6, 0],
      ['candles', 754.7, 543.6, 0, { lit: true }],
      ['ladder', 755, 546.4, Math.PI],
      // 名札の部屋。村の者の名札が、壁いっぱいに並ぶ。
      ['ossuaryWall', 752, 532.7, 0],
      ['coffin', 749.6, 536, quarter],
      ['coffinOpen', 754.4, 536, quarter],
      ['skulls', 755, 533, 0.3],
      ['candelabra', 749, 533.4, 0, { lit: true }],
      ['fleshMound', 773.9, 551, 0.4],
      ['bloodPool', 771, 553, 0.3],
      ['bones', 769.4, 555.6, 1],
      ['bloodCrystal', 770.4, 549.9, 0.6],
      ['bloodCrystal', 767.8, 555.2, 2],
      ['skulls', 772.4, 549.8, 0.5],
      ['candles', 779.4, 560.2, 0.4, { lit: true }],
      ['corpseCloth', 784.6, 560.5, 0.35],
      ['candles', 744.6, 548.8, 0.2, { lit: true }],
      ['bones', 748, 547, 0.4],
      ['bones', 763.6, 566.6, 0.4],
      ['bloodCrystal', 761.8, 567.8, 0],
      ['fleshMound', 765, 568.2, 1.4],
      ['crate', 794.4, 566.8, 0.2],
      ['barrel', 796.6, 569.2, 0],
      ['hairRoot', 733, 552.6, 0.4],
      ['rootTangle', 735.4, 554.6, 1],
      ['basket', 732.2, 555.2, 0.3],
      ['candles', 733.4, 555.9, 0, { lit: true }],
      ['ladder', 720.4, 561.7, 0],
      ['barrel', 718.4, 564.8, 0],
      ['netRack', 721.2, 565, 0.1],
    ])
    s.during(low, () => {
      s.put('straw', 734.8, 552, { turn: 0.8 })
      s.put('coffer', 752.4, 536.6, { turn: 0.35 })
      s.store('names', '名札の箱', s.at(752.4, 536.6), {
        fixed: ['ring', 'coin*12', 'whiteStone'],
        reach: 1.9,
      })
      s.put('bundle', 762.8, 567.3, { turn: 0.8, up: -0.08 })
      s.store('flesh', '肉に呑まれた荷', s.at(762.8, 567.3), {
        fixed: ['bloodVial*2'],
        table: 'treasure',
        reach: 1.8,
      })
      s.post('names', 'sign', '名札の壁', s.at(752, 533.8), {
        text: '札は205枚。上の段だけ、9枚分が空いている。外されたのは、水が来る前だ。',
        reach: 2,
      })
      s.post('basket', 'act', '籠の中', s.at(732.2, 555.2), {
        reach: 1.8,
        data: {
          verb: '籠の中を調べる',
          time: 40,
          sets: { marshNine: 1 },
          say: '乾いた毛布と、名札が9枚。小さな足跡は、西の梯子へ向かい、戻っていない',
          done: '名札は9枚。どれも、水に濡れた跡がない。',
        },
      })
      s.seat('vault/leech1', 'leech', s.at(769, 551.6))
      s.seat('vault/leech2', 'leech', s.at(773.6, 554.4))
      s.seat('vault/leech3', 'leech', s.at(785, 561.8))
      s.seat('vault/bowel', 'bowel', s.at(766, 566.6))
      s.seat('crawler', 'crawler', s.at(778, 557.6), { mood: 'ceiling' })
      s.seat('ghost', 'drowned', { ...s.at(752.4, 536.4), turn: -quarter }, { routine: 'pray' })
      s.seat('rat1', 'rat', s.at(722, 562.6))
      s.seat('rat2', 'rat', s.at(719.4, 562.8))
    })
  })
  const under = (x: number, y: number, turn: number) => {
    const layer = s.survey.caves.findIndex((c) => c.plan.id === culvert.id) + 1
    return { layer, x, y, z: s.ground(x, y, layer), turn }
  }
  const chapel = s.houses.find((h) => h.item.part === 'chapelSunken')!.rooms[0]!,
    net = s.houses.find((h) => h.item.part === 'stiltE')!.rooms[1]!
  s.during(low, () => {
    s.pass('chapel', '祭壇の裏の石段', inside(chapel, -2.2, 2, Math.PI), under(754.4, 545.6, 0))
    s.pass(
      'drain',
      '地下水路の口',
      { ...s.at(800.2, 571.4), turn: -1 },
      under(796.4, 567.4, Math.PI),
    )
    s.pass('net', '床の落とし戸', inside(net, 0, -0.9, quarter), under(720.6, 563, quarter))
  })
  s.during('!marshDry', () => {
    s.post('drain/shut', 'sign', '地下水路の口', s.at(800.2, 571.4), {
      text: '鉄の蓋の向こうで、水が鳴っている。沼の水が引くまで、開かない。',
      reach: 2,
    })
    s.post('net/shut', 'sign', '床の落とし戸', inside(net, 0, -0.9), {
      text: '梯子の3段目から下が、水に沈んでいる。',
      reach: 1.8,
    })
  })
}
