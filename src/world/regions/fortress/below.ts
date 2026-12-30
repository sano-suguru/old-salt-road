import type { CavePlan } from '../../cave.ts'
import { things } from '../../lay/outside.ts'
import type { House, Site } from '../../site.ts'
import { quarter, socket } from './land.ts'
import { tearAt } from './socket.ts'

const line = (...p: readonly (readonly [number, number])[]) => p.map(([x, y]) => ({ x, y }))
export const drain = { x: 1180.6, y: 211.4 } as const
// 神経の道の出口。広間の東の裂け目に出る。
export const tear = {
  x: socket.x + Math.cos(socket.face + tearAt) * 9.3,
  y: socket.y + Math.sin(socket.face + tearAt) * 9.3,
}
// 城壁に寄せると、標準の向きでは壁の裏に隠れる。岩場の中ほどで、口を画面の手前へ向ける。
export const cliff = { x: 1186.4, y: 123, turn: 0.72 } as const
// 城の下。排水口から地下牢と地下倉を抜けて、奥は岩ではなく骨と神経の道になる。
export const below: CavePlan = {
  id: 'fortress-below',
  name: '城塞の地下',
  region: 'fortress',
  look: 'fortress',
  wall: 'block',
  floor: 'tile',
  tall: 3,
  chambers: [
    { name: '排水口', x: 1180.6, y: 207, w: 5, d: 4.4, z: 17.6, floor: 'cobble' },
    { name: '地下牢', x: 1166, y: 192, w: 15, d: 8.4, z: 15 },
    { name: '牢番の部屋', x: 1179, y: 188.4, w: 5.4, d: 4.6, z: 15 },
    { name: '地下倉', x: 1163.6, y: 161, w: 10, d: 8, z: 15, floor: 'earth' },
    {
      name: '石の番兵の間',
      x: 1184,
      y: 158,
      w: 18,
      d: 14,
      z: 12,
      round: true,
      wall: 'bone',
      floor: 'bone',
    },
    { name: '骨の割れ目', x: 1190, y: 146, w: 6, d: 5, z: 13.4, round: true, wall: 'bone' },
    {
      name: '脈打つ管の間',
      x: 1210,
      y: 157,
      w: 9,
      d: 8,
      z: 15,
      round: true,
      wall: 'flesh',
      floor: 'flesh',
    },
  ],
  galleries: [
    { path: line([1180, 205.4], [1177, 199], [1172, 194]), wide: 2, z0: 17.6, z1: 15 },
    { path: line([1172.6, 191], [1177, 189]), wide: 1.5, z0: 15, z1: 15 },
    {
      path: line([1160.6, 189], [1158.6, 180], [1160, 171], [1162.4, 164]),
      wide: 2,
      z0: 15,
      z1: 15,
    },
    {
      path: line([1167, 161], [1172, 163.6], [1178, 161]),
      wide: 2.8,
      z0: 15,
      z1: 12,
      wall: 'bone',
      floor: 'bone',
    },
    // 番兵の間から、海の崖へ抜ける割れ目。番兵も追って入れる幅にする。
    { path: line([1185, 152.6], [1189, 147.4]), wide: 2.6, z0: 12, z1: 13.4, wall: 'bone' },
    {
      path: line([1189.4, 144.6], [1187, 138], [1189, 131], [1186.4, 124.4]),
      wide: 2.5,
      z0: 13.4,
      z1: 13.8,
      wall: 'rock',
      floor: 'earth',
    },
    // 神経の道。壁が脈を打ち、上の眼が動くたびに引かれる。
    {
      path: line([1191.4, 157], [1197, 154], [1203, 153.6], [1208, 156]),
      wide: 2.5,
      z0: 12,
      z1: 15,
      wall: 'flesh',
      floor: 'flesh',
    },
  ],
  patches: [
    { x: 1184, y: 158, r: 3, what: 'ash' },
    { x: 1166, y: 192, r: 2.4, what: 'straw' },
    { x: 1210, y: 157, r: 2.4, what: 'gore' },
    { x: 1163.6, y: 161, r: 2.4, what: 'mud' },
  ],
}
export function belowLay(s: Site) {
  s.under('fortress-below', () => {
    prison(s)
    cellar(s)
    nest(s)
    nerves(s)
  })
  const layer = s.survey.caves.findIndex((c) => c.plan.id === 'fortress-below') + 1
  const under = (x: number, y: number, turn = 0) => ({
    layer,
    x,
    y,
    z: s.ground(x, y, layer),
    turn,
  })
  const keep = s.houses.find((h: House) => h.item.part === 'keepC')!,
    hatch = keep.doors.find((d) => d.kind === 'hatch')!,
    entry = keep.rooms[0]!
  s.pass(
    'drain',
    '排水口',
    { ...s.at(drain.x, drain.y + 1.1), turn: quarter },
    under(1180.6, 208.2, -quarter),
  )
  s.pass(
    'shaft',
    '地下牢の落とし戸',
    { ...s.at(1163.4, 185.6), turn: quarter },
    under(1163.4, 194.4, -quarter),
  )
  s.pass(
    'cellar',
    '地下倉の落とし戸',
    { layer: 0, x: hatch.x + 0.5, y: hatch.y + 0.7, z: entry.z, turn: 0 },
    under(1160.4, 159, 0),
  )
  s.pass(
    'nerve',
    '管の道の裂け目',
    { ...s.at(tear.x, tear.y), turn: socket.face + Math.PI + tearAt },
    under(1211, 155, quarter),
  )
  s.pass(
    'cliff',
    '崖の割れ目',
    // 両脇の岩に遮られないよう、口より手前で受け付ける。
    {
      ...s.at(cliff.x + Math.cos(cliff.turn) * 1.3, cliff.y + Math.sin(cliff.turn) * 1.3),
      turn: cliff.turn,
    },
    under(1186.6, 124.9, 1),
    { reach: 2.8 },
  )
  things(s, [
    ['cleftMouth', cliff.x - 0.95, cliff.y - 0.8, cliff.turn],
    ['rockBig', cliff.x - 3.2, cliff.y - 4.9, 1.1, { size: 1.25 }],
    ['rockBigB', cliff.x - 4.4, cliff.y - 2.6, 0.3, { size: 1.5 }],
    ['rockBig', cliff.x - 4.4, cliff.y + 1, 2.4, { size: 1.3 }],
    ['lanternPost', cliff.x + 2, cliff.y - 1.7, 0, { lit: true }],
  ])
}
function prison(s: Site) {
  things(s, [
    ['lanternPost', 1178.6, 205.4, 0, { lit: true }],
    ['bloodTrough', 1182.2, 206.4, quarter],
    ['bones', 1181.6, 208, 0.4],
    ['ladderLong', 1163.4, 195.6, 0],
    ['cage', 1159.8, 189.4, 0.1],
    ['cage', 1162.4, 189.2, -0.1],
    ['cage', 1165.2, 189.3, 0.05],
    ['cage', 1168, 189.2, 0],
    ['straw', 1171.4, 195, 0.3],
    ['straw', 1159.4, 191.8, 0],
    ['stocks', 1168.2, 194.8, 0],
    ['chainPost', 1165.8, 195.4, 0],
    ['bonePillar', 1166.6, 192.2, 0.3, { size: 0.8 }],
    ['candles', 1172.8, 189, 0, { lit: true }],
    ['brazier', 1164.4, 193.8, 0, { lit: true }],
    ['corpseCloth', 1161.6, 192.6, 0.6],
    ['stainD', 1169, 192.6, 0.4],
    ['desk', 1179.4, 186.8, 0],
    ['candles', 1179.7, 186.8, 0, { up: 0.78, lit: true }],
    ['lanternPost', 1181.2, 187.4, 0, { lit: true }],
    ['stool', 1179.2, 188.2, 0],
    ['cot', 1180.8, 189.4, 0],
  ])
  s.post('cells', 'sign', '檻の並ぶ壁', s.at(1166.6, 190.6), {
    text: '檻は空で、鍵は内側に掛けてある。壁の字は「ここは光が届かない」。どの檻にも、同じ手で書いてある。',
    reach: 2.2,
  })
  s.store('jailer', '牢番の机', s.at(1179.4, 187.6), {
    fixed: ['coin*9', 'bandage', 'rope'],
    reach: 1.8,
  })
  s.post('jailer', 'note', '牢番の書き置き', s.at(1178.6, 188.6), {
    data: { note: 'jailer' },
    reach: 1.8,
  })
  s.seat('jail1', 'headless', { ...s.at(1169.6, 192.4), turn: Math.PI }, { routine: 'stand' })
  s.seat('jail2', 'walker', { ...s.at(1160.6, 191.8), turn: 1 }, { mood: 'asleep' })
  s.seat('jail3', 'walker', { ...s.at(1164.2, 191.6), turn: 2 }, { mood: 'asleep' })
  s.seat('jailRat', 'rat', { ...s.at(1178, 200), turn: 1 })
}
function cellar(s: Site) {
  things(s, [
    ['ladder', 1160.4, 157.8, 0],
    ['barrel', 1165, 157.8, 0],
    ['barrel', 1166.1, 157.9, 0],
    ['barrel', 1167.2, 158.1, 0],
    ['sacks', 1159.6, 163.8, 0.3],
    ['crate', 1167.4, 163.8, 0.2],
    ['candles', 1166.1, 157.9, 0, { up: 0.9, lit: true }],
    ['candles', 1167.4, 163.8, 0.2, { up: 0.75, lit: true }],
    ['shelf', 1163, 157.4, 0],
    ['lanternPost', 1162.2, 164.2, 0, { lit: true }],
    ['bones', 1168.6, 161.8, 0.7],
  ])
  s.store('cellar', '地下倉の棚', s.at(1163, 157.9), {
    fixed: ['meatDried*2', 'turnip*3', 'cheese'],
    reach: 1.7,
  })
  s.store('crate', '籠城の備え', s.at(1167.4, 163.4), {
    fixed: ['waterskin*2', 'torch*2', 'bandage'],
    reach: 1.7,
  })
  s.post('cold', 'sign', '石になった鼠', s.at(1168.6, 161.4), {
    text: '鼠が五匹、同じ方を向いて固まっている。指で弾くと、石の音がする。奥から、喉を鳴らす音がする。',
    reach: 1.9,
  })
  s.seat('cellarRat', 'rat', { ...s.at(1162, 162.4), turn: 2 })
}
function nest(s: Site) {
  // 石になった番兵。柱の代わりになり、息を遮る。
  for (const [x, y, turn] of [
    [1179.4, 156, 0.4],
    [1181.2, 161, 0.2],
    [1186.4, 160.4, 3],
    [1187, 154.6, 2.4],
    [1183.2, 153.4, 1.4],
    [1190.4, 161.6, 3],
  ] as const)
    s.put('saint', x, y, { turn, size: 0.85 })
  things(s, [
    ['scree', 1184.4, 162.6, 0.4, { size: 0.7 }],
    ['boneHeap', 1177.8, 158.8, 0.5],
    ['boneHeap', 1188.6, 162, 1.4],
    ['ribBroken', 1184, 163.4, 0.2],
    ['bloodCrystal', 1191.4, 160.2, 0.4],
    ['bloodCrystal', 1179, 152.8, 1.4],
    ['skulls', 1186.2, 157, 0.4],
    ['bones', 1181.8, 157.6, 1.9],
    ['boneSpur', 1191.6, 144.4, 0.7],
    ['candles', 1191.6, 147.2, 0, { lit: true }],
    ['candles', 1182.2, 160.2, 0.4, { lit: true }],
    ['candles', 1186.2, 155.4, 1.2, { lit: true }],
    ['corpseCloth', 1189.6, 146.6, 0.6],
    // 海へ抜ける通路。逃げてきた者が、灯りを残して力尽きている。
    ['lanternPost', 1186.4, 137.2, 0.6, { lit: true }],
    ['bones', 1187.6, 135, 0.8],
    ['candles', 1189.4, 130.6, 0.2, { lit: true }],
    ['skulls', 1188.8, 132, 1.6],
  ])
  s.post('stone', 'sign', '石の番兵', s.at(1181.2, 162), {
    text: '石像ではない。鎧の下まで石だ。どの顔も、耳を塞いでいる。盾の内側に「鳴いたら、後ろへ回れ」と彫ってある。',
    reach: 1.9,
  })
  s.put('stoneGrip', 1186.8, 162, { turn: 0.3 })
  s.store('stone', '石の手が握る袋', s.at(1186.4, 161.4), {
    fixed: ['salve*2', 'coin*12'],
    reach: 1.8,
  })
  s.store('cleft', '崖で倒れた番兵', s.at(1189.6, 146.6), {
    fixed: ['tonic', 'arrow*6', 'stone*3'],
    reach: 1.8,
  })
  // 割れ目から入る者が、部屋の獣を見る前に読む。
  s.post('blind', 'sign', '炭で書いた字', s.at(1188.4, 145.2), {
    text: '「この先の獣に目はない。足音で来る。石を投げれば、そちらへ行く。喉が明るくなったら、離れろ」',
    reach: 2,
  })
  s.seat('basilisk', 'basilisk', { ...s.at(1184.6, 157.4), turn: 2.6 }, { mood: 'asleep' })
  // 割れ目と地下倉のどちらから入っても、姿を見てから管の道へ抜けるか選べるように、奥の南側で背を向けて待つ。
  s.seat('basilisk2', 'basilisk', { ...s.at(1183.6, 160.4), turn: 1.6 })
  s.zone('nest', 1184, 158, 9, { name: '石の番兵の間', wide: true })
}
function nerves(s: Site) {
  things(s, [
    ['bloodVein', 1199.8, 153.4, 0.2],
    ['fleshMound', 1213.2, 158.6, 0.4],
    ['bloodSpring', 1207.4, 160, 0.8],
    ['bloodCrystal', 1206.8, 154.2, 0.4],
    ['tendon', 1206.6, 157.6, 1.6, { size: 0.6 }],
    ['bloodVein', 1212.6, 160, 1.2],
  ])
  s.post('nerve', 'sign', '脈を打つ管', s.at(1209.4, 157.6), {
    text: '管は天井を抜けて、上へ続いている。触れると、頭の上で重い物が向きを変えた。',
    reach: 1.9,
  })
  s.seat('nerveLeech', 'leech', s.at(1208, 158.6))
}
