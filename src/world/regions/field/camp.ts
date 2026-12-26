import { key } from '../../../sim/data/items.ts'
import { furnish } from '../../lay/inside.ts'
import { fence, grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

key('tollKey', '関所の真鍮の鍵', '将の衣装箱に入っていた鍵。関所の紋が打ってある。', 'keyBrass')

const quarter = Math.PI / 2
// 関所と野営地。戦が終わったのに帰してもらえなかった兵が、そのまま暮らしを続けている。
export function camp(s: Site) {
  toll(s)
  leavers(s)
  tents(s)
  yard(s)
  folk(s)
}
function toll(s: Site) {
  s.house('tollGate', '関所の門', 495.6, 606, { turn: -0.15, doors: { 0: { open: true } } })
  const h = s.house('tollHouse', '関所', 485, 603.4, {
    turn: -quarter,
    doors: { 2: { bar: -1 } },
  })
  furnish(s, 'toll', h, {
    通行料の間: [
      ['desk', { called: '通行料の机', note: 'order', top: ['candle', 'coins'], lit: true }],
      ['chest', { called: '通行料の箱', fixed: ['coin*18', 'ring'], lock: 'tollKey' }],
      ['stool', {}],
      ['shelf', { called: '帳面の棚' }],
      ['sconce', { lit: true }],
    ],
    留置き部屋: ['stool', ['stainB', {}]],
    控えの間: [['weaponRack', { called: '門番の武器掛け', fixed: ['bolt*6'] }]],
    役人の部屋: [
      ['bed', {}],
      ['wardrobe', { called: '役人の衣装棚', fixed: ['cloth*2', 'bandage'] }],
      ['table', { middle: true, called: '食べかけの卓', top: ['candle', 'cheese'] }],
      ['stainD', {}],
      ['sconce', { lit: true }],
    ],
  })
  const [cell, , , upper] = h.rooms
  s.post(
    'cell',
    'sign',
    '留置き部屋の壁',
    { layer: 0, x: cell!.cx, y: cell!.cy, z: cell!.z },
    {
      text: '壁の漆喰に、名前が40ほど刻んである。通行料を払えなかった人ではない。帰ろうとした兵の名だ。',
      reach: 1.8,
    },
  )
  s.seat(
    'clerk',
    'walker',
    { layer: 0, x: upper!.cx, y: upper!.cy + 0.9, z: upper!.z, turn: 0 },
    { routine: 'sit' },
  )
  // 門の両脇の柵。片側は馬車に破られて、開いている。
  const ends = (id: string, ...list: readonly (readonly [number, number])[]) =>
    fence(
      s,
      id,
      ['palisade', 'palisade', 'palisade', 'palisadeBroken'],
      2.4,
      list.map(([x, y]) => ({ x, y })),
      { loss: 0.05 },
    )
  ends('west', [492.4, 606.6], [490, 607.2])
  ends('west2', [480, 609.4], [473, 612.6], [464, 612.8], [456, 617.6])
  ends('east', [499, 605.6], [508, 604.6], [515, 607.2])
  things(s, [
    ['wagonWreck', 519.4, 608.6, 0.5],
    ['corpseCloth', 516.6, 611.4, 0.9],
    ['barrel', 489.2, 600.6, 0],
    ['crate', 489.4, 599.2, 0.3],
    ['signpost', 499.6, 610.2, 0.2],
    ['brazier', 491.2, 609.6, 0, { lit: true }],
    ['hangedCage', 503.4, 601.4, 0.3],
    ['bannerTorn', 493.2, 603.6, 0.3],
    ['bench', 489.6, 606.2, quarter],
  ])
  s.store('wagon', '壊れた荷馬車', s.at(519.4, 608.6), {
    fixed: ['nails*6', 'plank*2', 'rope'],
    reach: 2.6,
  })
}
// 関所の内側。帰ろうとした兵を、関所の弓兵が射た跡。矢楯は、敵ではなく野営地の方を向く。
function leavers(s: Site) {
  things(s, [
    ['mantlet', 503.2, 615.4, 0.1],
    ['mantlet', 507.4, 614.2, -0.06],
    ['mantlet', 512.2, 614.6, -0.2],
    ['arrows', 505.2, 613, 0.6],
    ['bench', 509.6, 611.8, 0.1],
    ['weaponRack', 513.8, 611.4, 0],
    // 射られた順に倒れ、後ろほど重なっている。
    ['stainB', 505.8, 620.4, 0.4],
    ['corpseCloth', 505.6, 620.2, quarter + 0.2],
    ['stainD', 509.8, 622.8, 2],
    ['corpseCloth', 510, 622.6, quarter - 0.4],
    ['shield', 508.4, 621.6, 0.7],
    ['stainA', 506.8, 626.6, 1],
    ['corpseHeap', 507.4, 627, 0.3],
    ['bannerTorn', 511.8, 627.8, 0.4],
    ['stainC', 514.4, 626.4, 2.6],
    ['corpseCloth', 514.6, 626.2, quarter + 0.5],
    ['corpseHeap', 512.6, 632.4, 1.2],
    ['stainB', 512, 633.2, 2.2],
    // 家へ持ち帰るはずだった荷と、片付けの途中で残された荷車。
    ['cart', 517.4, 631.6, 1.1],
    ['horseSkeleton', 519.2, 635.2, 0.9],
    ['sacks', 515.2, 635, 0.4],
    ['crateOpen', 519.8, 630, 0.5],
    ['bannerRed', 517.2, 638.6, -0.2],
    ['oakDead', 521.4, 622.4, 1.3],
    ['bannerTorn', 508.4, 640, -0.3],
    ['stainA', 511, 641.4, 0.2],
    ['corpseCloth', 511.2, 641.6, quarter],
  ])
  for (const [i, [x, y, r, n]] of (
    [
      [508, 619, 4, 12],
      [511, 625, 4.4, 14],
      [508, 631, 4, 9],
      [515, 640, 4.6, 8],
    ] as const
  ).entries())
    grove(s, `shot${i}`, x, y, r, ['arrow', 'arrows', 'boots', 'helm', 'arrow', 'cloth', 'spear'], {
      n,
      gap: 0.12,
      road: 0.2,
    })
  grove(s, 'leave', 521, 641, 9, ['bushRed', 'thistle', 'stump', 'bushRed', 'leafPile', 'rockB'], {
    n: 12,
    gap: 1.1,
    clump: 0.4,
  })
  s.post('leavers', 'sign', '並んだ矢楯', s.at(507.4, 615.2), {
    text: '矢楯が、野営地の方を向いて並んでいる。布を掛けた兵の手から、土産の包みがはみ出している。',
    reach: 2.4,
  })
  s.store('gifts', '土産の袋', s.at(515.2, 635), {
    fixed: ['cloth*2', 'cheese', 'ring'],
    reach: 2,
  })
  const at = (x: number, y: number, turn: number) => ({ ...s.at(x, y), turn })
  s.seat('leaver', 'crawler', at(507.6, 618.2, -quarter))
  s.seat('crow5', 'crow', s.at(512.6, 631.6))
  s.seat('crow6', 'crow', s.at(509.4, 623.8))
}
function tents(s: Site) {
  const chief = s.house('tentCommander', '将の天幕', 460.4, 627, { turn: -quarter, lit: true })
  furnish(s, 'chief', chief, {
    軍議の間: [
      [
        'tableLong',
        { middle: true, called: '軍議の卓', top: ['map', 'candle', 'note'], lit: true },
      ],
      ['chairBroken', {}],
      ['weaponRack', { called: '将の武器掛け', fixed: ['spear', 'arrow*8'] }],
      ['candelabra', { lit: true }],
    ],
    将の寝所: [
      ['cot', {}],
      ['chest', { called: '将の衣装箱', fixed: ['firepot', 'coin*12', 'tollKey'] }],
      ['rug', {}],
    ],
  })
  const plan = chief.rooms[0]!
  s.post(
    'plan',
    'sign',
    '軍議の卓の地図',
    { layer: 0, x: plan.cx, y: plan.cy, z: plan.z },
    {
      text: '塹壕の図に、赤い線が一本引いてある。詰所の戸口から、塹壕を伝って、納骨所まで。横に「旗に見られずに通れるのは、ここだけ」とある。',
      reach: 2,
    },
  )
  const doctor = s.house('tentA', '軍医の天幕', 471.4, 616.6, { turn: 0.06 })
  furnish(s, 'doctor', doctor, {
    兵の天幕: [
      [
        'desk',
        { called: '軍医の机', note: 'bannerlog', top: ['candle', 'bottleBlood'], lit: true },
      ],
      ['cot', {}],
      ['herbShelf', { called: '薬箱', fixed: ['bandage*2', 'salve', 'saw'] }],
      ['stainC', {}],
    ],
  })
  const lean = s.house('tentB', '傾いた天幕', 485, 619.6, { turn: -0.5 })
  furnish(s, 'lean', lean, {
    傾いた天幕: [
      ['straw', {}],
      ['sacks', { called: '兵の荷' }],
      ['stool', {}],
    ],
  })
  const last = s.house('tentA', '兵の天幕', 464.4, 643.4, { turn: -quarter + 0.2, look: 'marsh' })
  furnish(s, 'last', last, {
    兵の天幕: [
      ['cot', {}],
      ['straw', {}],
      ['chest', { called: '兵の衣装箱', table: 'soldier' }],
    ],
  })
  // 詰所。戸口の先が、そのまま連絡壕になる。
  const post = s.house('dugout', '詰所', 484.6, 662.4, { turn: 0, lit: true })
  furnish(s, 'dugout', post, {
    詰所: [
      ['stove', {}],
      [
        'table',
        { middle: true, called: '兵の卓', top: ['candle', 'breadMoldy', 'pots'], lit: true },
      ],
      ['stool', {}],
      ['lanternHook', { lit: true }],
    ],
    弾薬置き場: [
      ['crate', { called: '火の壺の箱', fixed: ['firepot*2', 'cloth'] }],
      ['barrel', { called: '脂の樽', fixed: ['tallow*3'] }],
      ['shelf', { called: '矢弾の棚', fixed: ['arrow*10', 'bolt*8'] }],
    ],
  })
}
function yard(s: Site) {
  things(s, [
    // 釜の周り。火はまだ誰かが守っている。
    ['fieldKitchen', 477.4, 631.4, 0.25],
    ['kettle', 480.6, 635.6, 0, { lit: true }],
    ['bench', 478.4, 637.6, 0.2],
    ['logFallen', 484.6, 637, 1.5],
    ['barrel', 474.2, 629.6, 0],
    ['barrel', 473.3, 630.4, 0],
    ['sacks', 473.6, 632.6, 0.4],
    ['woodpile', 474.4, 634.8, quarter],
    ['chopBlock', 471.8, 636.6, 0],
    ['bucket', 476, 634.6, 0],
    // 天幕の並びと干し物。
    ['clothLine', 471.6, 625.4, 0.3],
    ['weaponRack', 466, 632.8, -quarter],
    ['crate', 467.2, 620.6, 0.3],
    ['crateOpen', 466.2, 619.6, 0.1],
    ['mantlet', 490.4, 627.2, -0.9],
    ['bannerRed', 466.4, 624.6, -0.3],
    ['bannerRed', 466.8, 630.4, -0.2],
    ['brazier', 467.6, 628, 0, { lit: true }],
    ['archeryButt', 455.6, 644.6, -1.1],
    ['archeryButt', 453.4, 640.8, -1.3],
    ['spearRow', 459.6, 637.4, 0.2],
    ['cartOverturned', 496, 640.6, 0.8],
    ['oakDead', 456.6, 633.6, 0.7],
    // 兵の墓地。土が足りなくなって、途中で終わっている。
    ['graveCross', 451.6, 652.4, 0.1],
    ['graveMound', 451.6, 653.8, 0.1],
    ['graveCross', 454.6, 652, -0.05],
    ['graveMound', 454.6, 653.5, 0],
    ['graveCross', 457.6, 652.6, 0.12],
    ['graveMound', 457.6, 654.1, 0.1],
    ['graveOpen', 461, 653.6, 0.05],
    ['corpseHeap', 465.4, 655.4, 0.6],
    ['spade', 462.8, 652.2, 0.8],
    ['oakDead', 448.6, 657.2, 2],
    // 詰所の前。土塁と逆茂木が、塹壕の側を向く。
    ['trenchPlank', 491.2, 664.4, 1.3],
    ['barrel', 488.4, 659.4, 0],
    ['crate', 479.6, 667.2, 0.2],
    ['palisadeStakes', 474.4, 672.4, 0.1],
    ['palisadeStakes', 469.8, 670.6, 0.3],
    ['palisadeStakes', 500, 672.6, -0.2],
  ])
  s.post('handcart1', 'vehicle', '荷車', s.at(474.4, 642.4), { turn: 0.6, data: { kind: 'cart' } })
  s.store('pyre', '埋めきれなかった遺体', s.at(465.4, 655.4), { table: 'soldier', reach: 2.6 })
  s.store('block', '薪割り台', s.at(471.8, 636.6), { fixed: ['hatchet', 'wood*3'], reach: 1.8 })
  s.store('pot', '煮立った釜', s.at(477.4, 632.8), { fixed: ['stew*2', 'grain*2'], reach: 2.2 })
  s.post('graves', 'sign', '兵の墓', s.at(456, 655.6), {
    text: '同じ手で彫った札が並ぶ。日付は、どれも戦が終わった後になっている。',
    reach: 2.4,
  })
  grove(s, 'west', 449, 634, 13, ['oakDead', 'stump', 'bramble', 'thistle', 'nettle', 'stump'], {
    n: 16,
    gap: 1,
    clump: 0.5,
  })
  grove(s, 'north', 466, 603, 14, ['pineDead', 'stump', 'bush', 'thistle', 'nettle', 'rockB'], {
    n: 18,
    gap: 1,
    clump: 0.6,
  })
  const goods = [
    'pots',
    'bones',
    'bucket',
    'sack',
    'boots',
    'bottles',
    'basket',
    'potShards',
    'wood',
  ]
  for (const [i, [x, y, r, n]] of (
    [
      [478, 634, 6, 9],
      [465, 621, 5, 8],
      [463, 640, 5, 8],
      [486, 624, 4, 6],
      [474, 617, 5, 6],
      [486, 657, 5, 8],
      [495, 643, 4, 6],
      [517, 610, 4, 7],
    ] as const
  ).entries())
    grove(s, `goods${i}`, x, y, r, goods, { n, gap: 0.15, road: 0.3 })
  s.zone('camp', 477, 632, 20, { name: '赤旗の野営地' })
}
// 昼の間は、生前の仕事を続ける。釜の周りに集まり、裏へ回れば数は少ない。
function folk(s: Site) {
  const at = (x: number, y: number, turn: number) => ({ ...s.at(x, y), turn })
  s.seat('cook', 'walker', at(476.6, 634.2, -1.4), { routine: 'tend' })
  s.seat('eater', 'walker', at(478.8, 638.6, -1.2), { routine: 'eat' })
  s.seat('eater2', 'walker', at(483.2, 634.6, 2.8), { routine: 'eat' })
  s.seat('sweeper', 'walker', at(469.6, 639.8, 0.6), { routine: 'sweep' })
  s.seat('hauler', 'walker', at(487.6, 645, 2), { routine: 'carry' })
  s.seat('mourner', 'walker', at(456, 656.8, -quarter), { routine: 'pray' })
  s.seat('gate1', 'armored', at(492.6, 610.2, -1.6), { routine: 'stand' })
  s.seat('guard', 'armored', at(466, 627.4, 0), { routine: 'stand' })
  s.seat('sleeper', 'runner', at(485, 619.4, 1), { mood: 'asleep' })
  s.seat('flies1', 'flies', s.at(465.4, 655.4))
  s.seat('crow1', 'crow', s.at(463, 657))
  s.seat('crow2', 'crow', s.at(453, 650.6))
  s.seat('rat1', 'rat', s.at(474.6, 633.4))
}
