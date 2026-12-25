import type { Spot } from '../../../core/math.ts'
import { furnish } from '../../lay/inside.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { base } from './land.ts'

const quarter = Math.PI / 2
// 吊られた村。南の階段から、二つの髪の門の上を越えて、北の階段まで歩いて抜けられる。
export const low = base + 3.05
export const high = low + 3.05
const half = 1.6
// 二つの縁の間へ橋を掛ける。長さは大きさで合わせる。
function span(s: Site, a: readonly [number, number], b: readonly [number, number], z: number) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  s.put('hangBridge', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, {
    z,
    turn: Math.atan2(dy, dx),
    size: Math.hypot(dx, dy) / 6,
  })
}
const crown = (s: Site, kind: string, x: number, y: number, z: number, turn = 0, size = 1) =>
  s.put(kind, x, y, { z, turn, size })
export function web(s: Site) {
  decks(s)
  homes(s)
  under(s)
}
function decks(s: Site) {
  const flat = (x: number, y: number, z: number) => s.put('hangPlatform', x, y, { z })
  // 南の上がり口。門の手前の、道の東側にある。
  s.put('hangStair', 1322, 419, { z: base, turn: -quarter })
  flat(1322, 415.5, low)
  span(s, [1322, 415.5 - half], [1320.4, 406.4 + half], low)
  flat(1320.4, 406.4, low)
  span(s, [1320.4, 406.4 - half], [1319, 397.2 + half], low)
  flat(1319, 397.2, low)
  span(s, [1319, 397.2 - half], [1320, 388 + half], low)
  flat(1320, 388, low)
  // 道の上を西へ渡り、広場へ下りる。
  span(s, [1320 - half, 388], [1310.8 + half, 388], low)
  flat(1310.8, 388, low)
  span(s, [1310.8 - half, 388], [1301.6 + half, 387], low)
  flat(1301.6, 387, low)
  s.put('hangStair', 1301.6 - half - 1.88, 387, { z: base })
  // 上の段。大樹の東を回って、北の門を越える。
  s.put('hangStair', 1320, 384.5, { z: low, turn: -quarter })
  flat(1320, 381, high)
  span(s, [1320, 381 - half], [1321.4, 371.8 + half], high)
  flat(1321.4, 371.8, high)
  span(s, [1321.4, 371.8 - half], [1322.6, 362.6 + half], high)
  flat(1322.6, 362.6, high)
  span(s, [1322.6, 362.6 - half], [1321, 353.4 + half], high)
  flat(1321, 353.4, high)
  s.put('hangStair', 1321, 349.9, { z: low, turn: quarter })
  flat(1321, 346.4, low)
  span(s, [1321, 346.4 - half], [1319, 337.3 + half], low)
  flat(1319, 337.3, low)
  span(s, [1319, 337.3 - half], [1318.6, 330.4 + half], low)
  flat(1318.6, 330.4, low)
  s.put('hangStair', 1318.6, 326.9, { z: base, turn: quarter })
  // 台を吊る束の先を、樹冠へ差し込む。
  for (const [kind, x, y, z, turn] of [
    ['crownA', 1323, 414.6, low, 0.4],
    ['crownB', 1319.4, 405.6, low, 1.9],
    ['crownRed', 1320.6, 396.4, low, 2.6],
    ['crownA', 1311, 387, low, 0.9],
    ['crownB', 1300.4, 386.2, low, 3.3],
    ['crownA', 1320, 380.4, high, 5.1],
    ['crownB', 1322.8, 361.8, high, 0.7],
    ['crownRed', 1321.6, 352.6, high, 4.2],
    ['crownA', 1320, 345.6, low, 2.2],
    ['crownB', 1318, 336.4, low, 5.5],
    ['crownA', 1319.4, 329.8, low, 3.9],
  ] as const)
    crown(s, kind, x, y, z + 7.2, turn, kind === 'crownB' ? 1 : 0.92)
  things(s, [
    ['lanternHook', 1323, 414.6, 0, { z: low, lit: true }],
    ['ropeCoil', 1321, 414.8, 0.4, { z: low }],
    ['basket', 1321.5, 405.6, 0.3, { z: low }],
    ['candles', 1319.4, 405.4, 0, { z: low, lit: true }],
    ['lanternHook', 1321, 386.9, 0, { z: low, lit: true }],
    ['chair', 1311.8, 387.1, 2.4, { z: low }],
    ['candles', 1309.9, 387, 0.2, { z: low, lit: true }],
    ['bucket', 1302.6, 388, 0, { z: low }],
    ['lanternHook', 1319, 380, 0, { z: high, lit: true }],
    ['corpseCloth', 1322.8, 361.6, 1.4, { z: high }],
    ['candles', 1322, 352.4, 0, { z: high, lit: true }],
    ['effigy', 1320.2, 352.5, 0.5, { z: high, size: 0.8 }],
    ['ropeCoil', 1322, 345.7, 0, { z: low }],
    ['lanternHook', 1320, 336.4, 0, { z: low, lit: true }],
    ['sacks', 1317.6, 329.6, 0.3, { z: low }],
  ])
  const on = (x: number, y: number, z: number) => ({ layer: 0, x, y, z, turn: 0 })
  s.post('plank', 'sign', '台の縁の刻み', on(1321, 415.8, low), {
    text: '「門が閉じたら、上を通れ。橋は一人ずつ。下から名前を呼ばれても、のぞき込むな」',
    reach: 1.7,
  })
  s.store('fallen', '布を掛けた男', on(1322.8, 362, high), {
    fixed: ['rope', 'hatchet', 'meatDried'],
    reach: 1.7,
  })
  s.post('fallen', 'sign', '男の手', on(1322.8, 362.6, high), {
    text: '木こりの男。右手に、女物の櫛を握っている。耳に、蝋を詰めてある。',
    reach: 1.8,
  })
}
function homes(s: Site) {
  // 門の番をしていた家。今は誰も住んでいないのに、夜になると中から呼ばれる。
  const watch = s.house('hangB', '門番の家', 1319 - half - 3.4, 397.2, {
    z: low,
    doors: { 1: { open: false } },
  })
  furnish(s, 'watch', watch, {
    煮炊きの部屋: [
      ['stove', {}],
      ['cupboard', { called: '門番の食器棚' }],
      ['sacks', { called: '干し物の袋', fixed: ['meatDried*2', 'mushroom*2'] }],
      ['stainC', {}],
    ],
    寝床と見張り窓: [
      ['cot', {}],
      ['desk', { called: '見張り窓の机', note: 'gatelog', top: ['candle'], lit: true }],
      ['chest', { called: '門番の長持ち', fixed: ['arrow*8', 'cloth*2'] }],
    ],
  })
  const [kitchen] = watch.rooms
  s.seat(
    'lodger',
    'walker',
    { layer: 0, x: kitchen!.cx - 0.6, y: kitchen!.cy + 0.6, z: kitchen!.z, turn: 0.4 },
    { mood: 'corpse' },
  )
  // 縄を綯って暮らした、木こりの家。
  const cord = s.house('hangC', '木こりの家', 1320 + half + 4.35, 386, { z: low, lit: true })
  furnish(s, 'cord', cord, {
    縄を綯う部屋: [
      ['workbench', { called: '縄綯いの台', fixed: ['rope*2', 'knife'] }],
      ['ropeCoil', {}],
      ['lanternHook', { lit: true }],
    ],
    居間: [
      [
        'table',
        {
          middle: true,
          called: '二人分の食卓',
          note: 'forest',
          top: ['candle', 'stew'],
          lit: true,
        },
      ],
      ['chair', {}],
      ['chair', {}],
      ['bed', {}],
      ['shelf', { called: '木こりの棚', fixed: ['saw', 'nails*6'] }],
    ],
  })
  const nurse = s.house('hangA', '子守の家', 1301.6 + 0.75, 387 - half - 3.55, {
    z: low,
    lit: true,
  })
  furnish(s, 'nurse', nurse, {
    居間: [
      ['stove', {}],
      ['cradle', {}],
      ['desk', { called: '子守の机', note: 'voice', top: ['candle', 'cloth'], lit: true }],
      ['chair', {}],
      ['cupboard', { called: '食器棚' }],
    ],
    二人の寝床: [
      ['bed', {}],
      ['chest', { called: '女の長持ち', fixed: ['bandage*2', 'cloth', 'herb*2'] }],
      ['mirror', {}],
    ],
  })
  const [parlour] = nurse.rooms
  s.post(
    'cradle',
    'sign',
    '揺り籠',
    { layer: 0, x: parlour!.cx - 0.4, y: parlour!.cy + 0.6, z: parlour!.z },
    {
      text: '揺り籠は空だ。預かった子は、道が塞がる前に親元へ帰した、と縁に日付が書いてある。',
      reach: 1.6,
    },
  )
  // 上の段の家。編まれた声の結び目が、梁から下がっている。
  const left = s.house('hangD', '捨てられた家', 1321.4 + half + 3.6, 371.5, {
    z: high,
    doors: { 1: { open: true } },
  })
  furnish(s, 'left', left, {
    捨てられた部屋: [
      ['wardrobe', { called: '傾いた衣装棚', fixed: ['coat', 'cloth'] }],
      ['chairBroken', {}],
      ['stainD', {}],
    ],
  })
  const [room] = left.rooms
  const at = { layer: 0, x: room!.cx + 0.5, y: room!.cy + 0.3, z: room!.z }
  s.put('hairKnot', at.x, at.y, { z: at.z, size: 1.05, turn: 0.4, when: '!knotFeller' })
  s.put('candles', at.x - 1.3, at.y + 0.9, { z: at.z, lit: true })
  s.post('knotFeller', 'act', '髪の結び目', at, {
    reach: 2,
    when: '!knotFeller',
    data: {
      verb: '結び目をほどく',
      time: 120,
      sets: { knotFeller: 1 },
      sound: 'cloth',
      loud: 4,
    },
  })
  for (const [kind, x, y, z, turn] of [
    ['crownB', 1311.6, 395.4, low, 0.3],
    ['crownA', 1316, 399, low, 2],
    ['crownA', 1326.6, 384.4, low, 4.4],
    ['crownRed', 1329.8, 388.4, low, 1.2],
    ['crownA', 1299.4, 381, low, 5.2],
    ['crownB', 1305.8, 380, low, 2.8],
    ['crownA', 1328.8, 369.8, high, 0.1],
    ['crownB', 1324.6, 374, high, 3.6],
  ] as const)
    crown(s, kind, x, y, z + 6.6, turn)
}
// 吊られた家の下。床下から伸びた束と、落ちてきた暮らしの物。
function under(s: Site) {
  const strand: readonly Spot[] = [
    { x: 1312.4, y: 399.4 },
    { x: 1316.4, y: 394.6 },
    { x: 1323.4, y: 388.4 },
    { x: 1328.6, y: 384 },
    { x: 1299.8, y: 380 },
    { x: 1304.6, y: 383.4 },
    { x: 1325, y: 369.6 },
    { x: 1328, y: 373.4 },
  ]
  for (const [i, q] of strand.entries())
    s.put(i % 3 ? 'hairStrand' : 'hairCurtain', q.x, q.y, { turn: i * 1.3, size: 0.8 })
  things(s, [
    ['chairBroken', 1324.6, 391.4, 0.6],
    ['potShards', 1303.6, 387.6, 1],
    ['barrel', 1297.4, 384.4, 0],
    ['hangLift', 1313, 391, 0.5],
    ['woodpile', 1329.6, 391.6, 0.1],
    ['ladderLong', 1331.8, 382.6, 1.2],
    ['mossMound', 1317.6, 401.6, 0.4],
    ['leafPile', 1301.4, 377.4, 0],
  ])
}
