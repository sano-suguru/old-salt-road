import { grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { drain } from './below.ts'
import { floor, gate, quarter } from './land.ts'

// 城の外。堀の岸、跳ね橋、崩れた西の壁へ上る踏み跡。
export function bank(s: Site) {
  // 堀の上に渡すので、底からではなく門の床の高さに合わせる。
  const up = floor - 0.1 - s.ground(gate.x, gate.y + 6.2, 0)
  s.put('drawbridgeUp', gate.x, gate.y + 6.2, { up, when: '!fortressBridge' })
  s.put('drawbridge', gate.x, gate.y + 6.2, { up, when: 'fortressBridge' })
  s.put('portcullis', gate.x, gate.y + 1.9, { when: '!fortressBridge' })
  things(s, [
    ['boneArch', 1192.4, 223.4, 0, { lit: true }],
    ['watchPost', 1200.4, 222.4, 0],
    ['mantlet', 1186.4, 220.6, Math.PI],
    ['mantlet', 1183.6, 221.2, Math.PI + 0.2],
    ['hangedCage', 1184.6, 225.6, 0.4],
    ['bannerTorn', 1188.6, 218.4, 0],
    ['bannerTorn', 1196.6, 218.2, 0],
    ['siegeRam', 1206.6, 221, 0.3],
    ['catapult', 1212.6, 224.4, 0.5],
    ['corpseHeap', 1203.6, 219.6, 0.6],
    ['corpseCloth', 1190.2, 219.6, 1],
    ['spearRow', 1178, 221.6, 0.1],
    ['wagonWreck', 1177.6, 226.4, 0.6],
    ['signpost', 1195.8, 227, 0.2],
    ['brazierIron', 1189.4, 217.8, 0, { lit: true }],
    // 踏み跡。白い杭と灯りが、崩れた壁まで続く。
    ['cairn', 1166.4, 224.6, 0.4],
    ['lanternPost', 1157.4, 220.4, 0.2, { lit: true }],
    ['boneSpur', 1147.6, 217.4, 0.8],
    ['corpseCloth', 1142, 206.4, 0.5],
    ['lanternPost', 1145.6, 199.6, 0.2, { lit: true }],
    ['siegeBase', 1146.4, 180.8, Math.PI - 0.15],
    ['siegeStand', 1146.4, 180.8, Math.PI - 0.15],
    ['siegeCore', 1146.4, 180.8, Math.PI - 0.15],
    ['ladderLong', 1153.45, 184.6, quarter, { size: 1.09 }],
    ['scree', 1149.6, 192.6, 0.3],
    ['rockBig', 1141.6, 191.4, 0.7],
    ['toothRow', 1240, 196, 1.3],
    ['toothRow', 1241.2, 189.6, 1.5],
    // 北の外。攻城塔から崖の割れ目まで、逃げた者の跡が続く。城壁の裏に隠れないように、壁から離す。
    ['corpseCloth', 1149, 163.6, 1.1],
    ['bannerTorn', 1147.4, 161.6, 0.3],
    ['cairn', 1132.6, 160, 0.5],
    ['lanternPost', 1151, 116.6, 0.2, { lit: true }],
    ['corpseCloth', 1163.4, 122.4, 0.2],
    ['spearRow', 1166.4, 121.6, 0.2],
    // 海から上がる道。崖の割れ目の灯りまで、先に通った者の灯りをたどれる。
    ['lanternPost', 1178.4, 105.4, 0.3, { lit: true }],
    ['cairn', 1180.2, 107.4, 0.4],
    ['ropeCoil', 1184.6, 112.4, 0.4],
    ['lanternPost', 1189.4, 114, 0.1, { lit: true }],
    ['corpseCloth', 1180.6, 125.4, 1.3],
    ['cairn', 1183.4, 131.4, 0.9],
    ['bones', 1170, 214.2, 0.4],
    ['corpseHeap', 1187.6, 214.2, 0.2],
    ['corpseCloth', 1198.4, 214.2, 1.3],
    ['skulls', 1205.4, 214.4, 0.6],
    ['pikes', 1212.4, 214.2, 0.5],
    ['lanternPost', drain.x + 3.4, drain.y + 1.8, 0, { lit: true }],
    ['sewerMouth', drain.x, drain.y, 0],
  ])
  s.post('bridge', 'sign', '上がったままの跳ね橋', s.at(1192.4, 218.4), {
    text: '橋は内側から上げてある。鎖に新しい油が差してある。堀の底、西の方に、排水口の灯りが見える。',
    reach: 2.4,
    when: '!fortressBridge',
  })
  s.post('sign', 'sign', '城塞の立て札', s.at(1195.8, 228), {
    text: '「見張りの城塞」。矢印は二本。門へ、もう一本は西の踏み跡へ。その下に「夜に光る方を、見返すな」。',
    reach: 2.2,
  })
  s.post('tower', 'sign', '攻城塔の残骸', s.at(1149.6, 184), {
    text: '塔は城の外へ向いて立っている。攻めた者の物ではない。中の者が、これで外へ出ようとした。引く綱は、根元で切ってある。梯子が一本、城壁に残っている。',
    reach: 2.6,
  })
  s.store('runner', '壁の外で倒れた兵', s.at(1149, 163.6), {
    fixed: ['bandage', 'coin*7', 'arrow*4'],
    reach: 1.8,
  })
  s.post('cairn', 'sign', '崖へ続く石積み', s.at(1132.6, 160), {
    text: '石に炭で矢印が描いてある。「壁の角を回って、東へ。灯りをたどれ。岩の割れ目から、城の下へ入れる」',
    reach: 2.2,
  })
  s.post('shore', 'sign', '炭で字を書いた石積み', s.at(1180.2, 107.4), {
    text: '「門は開かない。灯りをたどって、崖の割れ目へ入れ。城の下を抜ければ、眼の後ろに出る」',
    reach: 2.2,
  })
  s.store('north', '槍を杖にした兵の荷', s.at(1163.4, 122.4), {
    fixed: ['waterskin', 'bread', 'firepot'],
    reach: 1.8,
  })
  s.put('cargo', 1149.9, 178.2, { turn: 0.5 })
  s.store('tower', '攻城塔の荷', s.at(1149.9, 178.2), {
    fixed: ['rope*2', 'plank*3', 'bandage'],
    reach: 2.8,
  })
  s.put('coffer', 1202.3, 222, { turn: 1.4 })
  s.store('post', '見張り小屋の箱', s.at(1202.3, 222), { table: 'soldier', reach: 2 })
  s.seat('moat1', 'ghoul', { ...s.at(1187, 214.2), turn: 1 }, { routine: 'eat' })
  s.seat('moat2', 'ghoul', { ...s.at(1204, 214.4), turn: 3 }, { routine: 'eat' })
  s.seat('breach1', 'ghoul', { ...s.at(1147.6, 194), turn: 1 }, { mood: 'asleep' })
  s.seat('outWyvern', 'wyvern', { ...s.at(1236, 146), turn: -1.6 })
  s.seat('bank1', 'walker', { ...s.at(1181, 223.6), turn: -1 }, { routine: 'carry' })
  s.seat('bank2', 'walker', { ...s.at(1203, 225.4), turn: -2.2 }, { routine: 'stand' })
  for (const [id, x, y, r, n] of [
    ['west', 1140, 186, 16, 16],
    ['east', 1240, 188, 15, 16],
    ['north', 1190, 138, 24, 20],
    ['south', 1192, 226, 26, 18],
  ] as const) {
    grove(
      s,
      `rock/${id}`,
      x,
      y,
      r,
      ['rockA', 'rockB', 'rockC', 'boneSpur', 'boulder0', 'boulder1'],
      {
        n,
        gap: 0.9,
        clump: 0.5,
        size: [0.7, 1.1],
      },
    )
    grove(s, `scrub/${id}`, x, y, r, ['thornTree', 'pineDead', 'bramble', 'tallGrass', 'thistle'], {
      n: 12,
      gap: 1.2,
      clump: 0.8,
      size: [0.7, 1],
    })
  }
}
