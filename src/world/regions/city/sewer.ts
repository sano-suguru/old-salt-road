import type { CavePlan } from '../../cave.ts'
import { curved } from '../../land.ts'
import { things } from '../../lay/outside.ts'
import type { House, Site } from '../../site.ts'
import { mouths } from '../heart/index.ts'
import { quarter, water } from './ground.ts'
import { nave } from './halls.ts'
import { inside, roomOf } from './homes.ts'

const half = Math.PI
const line = (...p: readonly (readonly [number, number])[]) => p.map(([x, y]) => ({ x, y }))
// 運河の口から町の下を抜け、牢、酒場、大聖堂の納骨堂、採取局の跡へつながる水路。
const main = line([971.4, 386], [973, 378], [972, 368], [977, 359], [985, 352], [991, 340.6]),
  westward = line([972, 368], [962, 364], [952, 361.4], [947, 356]),
  jailward = line([973, 378], [980, 381], [987.2, 383.2])
export const sewer: CavePlan = {
  id: 'city-sewer',
  name: '都の地下水路',
  region: 'city',
  look: 'plain',
  wall: 'block',
  floor: 'cobble',
  tall: 2.6,
  chambers: [
    { name: '水路の口', x: 971.4, y: 385.4, w: 5, d: 4, z: 8.4 },
    { name: '合流の間', x: 972, y: 368, w: 8.4, d: 7.4, z: 7.4, round: true, floor: 'tile' },
    { name: '貯水槽', x: 947, y: 355.4, w: 9, d: 6.4, z: 7.6, floor: 'tile' },
    {
      name: '穴の底',
      x: 988.6,
      y: 383.4,
      w: 4.4,
      d: 4,
      z: 8.2,
      round: true,
      wall: 'dirt',
      floor: 'earth',
    },
    {
      name: '食い荒らされた部屋',
      x: 984,
      y: 366,
      w: 6,
      d: 4.6,
      z: 7,
      wall: 'dirt',
      floor: 'earth',
      round: true,
    },
    { name: '納骨堂', x: nave.x, y: 336, w: 11, d: 9, z: 6.6, floor: 'tile' },
    { name: '採取局の地下', x: 1007, y: 324.4, w: 9.6, d: 7, z: 6, floor: 'tile' },
  ],
  galleries: [
    { path: main, wide: 2.7, z0: 8.4, z1: 6.7 },
    { path: westward, wide: 2.2, z0: 7.4, z1: 7.6 },
    { path: jailward, wide: 1.6, z0: 7.8, z1: 8.2, wall: 'dirt', floor: 'earth' },
    {
      path: line([977, 361], [981, 364.4], [984, 366]),
      wide: 1.4,
      z0: 7.1,
      z1: 7,
      wall: 'dirt',
      floor: 'earth',
    },
    { path: line([996, 332], [1000.6, 328], [1005, 325.6]), wide: 1.9, z0: 6.6, z1: 6 },
  ],
  patches: [
    { x: 984.4, y: 366, r: 2.2, what: 'gore' },
    { x: 1009, y: 323.4, r: 1.8, what: 'gore' },
    { x: 972, y: 386, r: 1.6, what: 'mud' },
  ],
  water: [...curved(main, 2).slice(0, -3), ...curved(westward, 2).slice(2)].map((p) => ({
    x: p.x,
    y: p.y,
    r: 1.15,
    level: 0,
    deep: 0.22,
  })),
}
const under = (s: Site, x: number, y: number) => {
  const layer = s.survey.caves.findIndex((c) => c.plan.id === sewer.id) + 1
  return { layer, x, y, z: s.ground(x, y, layer) }
}
export function sewers(s: Site) {
  s.put('sewerMouth', 971.4, 388.4, { z: water + 0.15 })
  s.under(sewer.id, () => {
    things(s, [
      ['ladder', 988.8, 381.6, 0],
      ['bones', 989.8, 384.4, 0.4],
      ['basket', 987.4, 384.2, 0.3],
      ['barrel', 969.8, 366, 0],
      ['crate', 975.2, 369.6, 0.3],
      ['chainPost', 969.4, 370, 0],
      ['candles', 974.6, 366, 0, { lit: true }],
      // 貯水槽。酒場の樽が、縄で浮かべて隠してある。
      ['barrel', 943.8, 353.4, 0],
      ['barrel', 944.8, 353.2, 0],
      ['barrel', 943.6, 354.4, 0],
      ['crate', 950.4, 353.4, 0.2],
      ['ladder', 949, 352.6, 0],
      ['bench', 946.6, 357.6, half],
      ['corpseHeap', 983, 367, 0.4],
      ['corpseHeap', 985.6, 365, 1.8],
      ['skulls', 985.8, 367.2, 0.5],
      // 納骨堂。
      ['crypt', nave.x - 3.6, 331.9, 0],
      ['crypt', nave.x + 0.4, 331.9, 0],
      ['coffin', 988.6, 337.4, 0],
      ['coffinOpen', 991, 338.2, 0.1],
      ['coffin', 995.6, 338.4, -0.1],
      ['candelabra', 990, 333.4, 0, { lit: true }],
      ['candles', 994.6, 336.4, 0, { lit: true }],
      ['skulls', 987.6, 334.2, 0.4],
      // 採取局の地下。
      ['bloodTrough', 1009.6, 325.6, 0],
      ['bloodTank', 1008.4, 322, 0, { size: 0.62, lit: true }],
      ['desk', 1004.4, 322.2, 0],
      ['shelf', 1005.8, 321.6, 0],
      ['barrel', 1010.8, 327, 0],
      ['corpseCloth', 1006.4, 327, 0.3],
      ['candles', 1004.6, 326.8, 0, { lit: true }],
    ])
    s.store('stash', '縄で隠した樽', s.at(943.8, 353.4), {
      fixed: ['cheese', 'meatDried*2', 'waterskin'],
      reach: 1.7,
    })
    s.store('crate', '流れ着いた箱', s.at(975.2, 369.6), { table: 'tools' })
    s.store('coffin', '蓋のずれた棺', s.at(991, 338.2), { fixed: ['sword', 'coin*8'], reach: 1.9 })
    s.store('bureau', '採取局の棚', s.at(1005.8, 321.6), {
      fixed: ['bloodVial*3', 'salve'],
      reach: 1.6,
    })
    s.post('elsa7', 'note', 'エルゼの書き置き', s.at(1004.4, 322.2), {
      data: { note: 'elsa7' },
      reach: 1.6,
    })
    s.post('tank', 'sign', '血の貯蔵槽', s.at(1008.4, 324), {
      text: '札が下がっている。「村からの分は、色が違う。混ぜないこと」。',
      reach: 1.9,
    })
    s.post('crypt', 'sign', '納骨堂の床', s.at(992.4, 334.6), {
      text: '床石が、下から押されて丸く盛り上がっている。耳を当てると、遅い太鼓のような音がする。',
      reach: 1.6,
      when: '!heartOpen',
    })
    s.post('cryptSplit', 'sign', '納骨堂の割れた床', s.at(992.4, 334.6), {
      text: '床石の盛り上がりが割れ、割れ目は天井を抜けて、身廊の床まで続いている。下からの赤い光は、東の貯蔵槽の縦穴からも漏れている。',
      reach: 1.6,
      when: 'heartOpen',
    })
    s.seat('sewer/ghoul1', 'ghoul', { ...s.at(983.8, 366.2), turn: 1 }, { routine: 'eat' })
    s.seat('sewer/ghoul2', 'ghoul', { ...s.at(985.2, 366.8), turn: 3 }, { routine: 'eat' })
    s.seat('sewer/ghoul3', 'ghoul', { ...s.at(990.6, 337), turn: 2 }, { mood: 'hidden' })
    for (const [i, x, y] of [
      [0, 973, 376],
      [1, 973.4, 374.6],
      [2, 960, 363.4],
      [3, 958.4, 363],
      [4, 980.4, 355.6],
    ] as const)
      s.seat(`sewer/rat${i}`, 'rat', s.at(x, y))
    // 二つの入口から来た道が合う所に置く。梯子の下では、着いた瞬間に襲われる。
    s.seat('sewer/bowel', 'bowel', s.at(973.4, 369.4))
    s.seat('sewer/leech1', 'leech', s.at(971, 366.6))
    s.seat('sewer/leech2', 'leech', s.at(954.4, 362))
    s.seat('sewer/wisp0', 'wisp', s.at(972.2, 366.4))
    s.seat('sewer/wisp1', 'wisp', s.at(969.6, 366.8))
    s.seat('sewer/wisp2', 'wisp', s.at(956, 361.8))
    s.seat('sewer/hand1', 'hand', s.at(986.4, 350.6))
    s.seat('sewer/hand2', 'hand', s.at(989.4, 335))
    s.seat('sewer/crawl', 'crawler', { ...s.at(944.4, 357), turn: 0 }, { mood: 'ceiling' })
    s.seat('sewer/bloated', 'bloated', { ...s.at(1008, 326.6), turn: 2 }, { routine: 'carry' })
    s.seat('sewer/guard', 'headless', { ...s.at(990.6, 341), turn: quarter }, { routine: 'stand' })
  })
  s.pass(
    'mouth',
    '地下水路の口',
    { ...s.at(971.4, 390), turn: quarter },
    { ...under(s, 971.4, 385.8), turn: -quarter },
  )
  const house = (part: string): House => s.houses.find((h) => h.item.part === part)!
  const cell = house('jail').rooms.filter((r) => r.name === '牢')[2]!
  s.put('graveOpen', cell.cx, cell.cy - 1, { z: cell.z - 0.35, size: 0.5 })
  s.pass(
    'cell',
    '房の床の抜け穴',
    { ...inside(cell, 0.1, -0.7), turn: quarter },
    { ...under(s, 988.6, 383), turn: quarter },
  )
  s.pass(
    'cellar',
    '酒場の床下の梯子',
    { ...inside(roomOf(house('tavern'), '厨房'), -0.9, 1.2), turn: half },
    { ...under(s, 948.8, 354), turn: quarter },
  )
  const hatch = house('cathedralHallC').doors.find((d) => d.kind === 'hatch')
  const choir = house('cathedralHallC').rooms[0]!
  s.pass(
    'crypt',
    '納骨堂への石段',
    { layer: 0, x: hatch?.x ?? choir.cx, y: hatch?.y ?? choir.cy, z: choir.z, turn: half },
    { ...under(s, 996.2, 333.6), turn: half },
  )
  // 4本の楔を打ち終えると、大聖堂の床が裂け、採取局の古い穴も通じる。
  s.during('heartOpen', () => {
    const { gate, shaft } = mouths(s),
      floor = roomOf(house('cathedralHallB'), '身廊')
    s.put('floorBreach', floor.cx + 1.6, floor.cy + 0.2, { z: floor.z + 0.1, lit: true })
    // 裂け目の縁のどこに立っても下りられるように、穴の向こう側まで届かせる。
    s.pass('gate', '裂けた床石の下の段', { ...inside(floor, 1.3, 1.5), turn: quarter }, gate, {
      reach: 4,
    })
    s.pass('shaft', '古い採取坑への縦穴', { ...under(s, 1010.6, 324), turn: half }, shaft)
  })
  // 一度地下へ下りた後は、裏の墓地からも下りられる。倒れて戻るたびに、正面の群れを抜けさせない。
  // 掘りかけの墓の底を破れば、初めの一度から下りられる。
  const cracked = (id: string, when: string) =>
    s.during(when, () => {
      s.put('floorBreach', 981.4, 312.4, { z: s.at(981.4, 312.4).z + 0.08, turn: 0.2, lit: true })
      s.pass(
        id,
        '墓地の裂け目',
        { ...s.at(981.2, 314), turn: -quarter },
        { ...mouths(s).gate, x: 999.4, y: 328 },
        { reach: 4 },
      )
    })
  cracked('graves', 'been/heart')
  cracked('graves/dug', 'graveDug&!been/heart')
}
