import { grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { trenches } from './land.ts'
import { crossing, siege } from './siege.ts'

const quarter = Math.PI / 2
// 塹壕帯。溝の中は徴兵官から見えない。溝の間の地面は、遺体と、遺体に紛れた死者で埋まっている。
export function belt(s: Site) {
  walls(s)
  works(s)
  siege(s)
  dead(s)
  east(s)
  litter(s)
}
// 戦のあとに残った物。爆ぜた窪みと、人の倒れた所のまわりに固める。
function litter(s: Site) {
  const arms = ['spear', 'shield', 'helm', 'arrows', 'sword', 'boots', 'bones', 'cloth', 'buckler']
  const wreck = ['crate', 'potShards', 'bones', 'barrel', 'stump', 'boulder0', 'skulls', 'rope']
  const heaps = [
    [508, 698, 5, 11],
    [531, 713, 6, 12],
    [517, 720, 5, 10],
    [541, 737, 6, 12],
    [551, 754, 5, 9],
    [473, 712, 6, 10],
    [563, 709, 6, 11],
    [488, 712, 5, 8],
    [574, 706, 5, 7],
    [548, 662, 5, 7],
    [563, 658, 5, 8],
    [538, 662, 4, 6],
    [584, 662, 5, 8],
    [531, 629, 5, 8],
  ] as const
  for (const [i, [x, y, r, n]] of heaps.entries()) {
    grove(s, `arms${i}`, x, y, r, arms, { n, gap: 0.12, road: 0.2 })
    grove(s, `wreck${i}`, x, y, r + 1.5, wreck, { n: Math.round(n / 3), gap: 0.4, road: 0.6 })
  }
  // 焼け残った草むら。伏せて隠れられる。
  for (const [i, [x, y, r, n]] of (
    [
      [500, 713, 5, 7],
      [524, 731, 6, 9],
      [547, 703, 5, 6],
      [567, 718, 5, 7],
      [477, 716, 5, 6],
      [545, 653, 6, 7],
      [573, 668, 6, 8],
      [515, 676, 6, 8],
      [540, 676, 7, 9],
      [506, 744, 8, 12],
    ] as const
  ).entries())
    grove(s, `tuft${i}`, x, y, r, ['tallGrass', 'thistle', 'nettle', 'tallGrassB', 'bramble'], {
      n,
      gap: 0.5,
      road: 0.8,
      clump: 0.4,
    })
}
// 溝の北側と西側の土留め。所々が崩れて、そこから上がれる。
function walls(s: Site) {
  const r = s.random('trench')
  for (const [id, path] of Object.entries(trenches))
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i]!,
        b = path[i + 1]!,
        far = Math.hypot(b.x - a.x, b.y - a.y),
        way = Math.atan2(b.y - a.y, b.x - a.x),
        n = Math.floor((far - 1.4) / 3.05)
      // 見える面は手前側だけなので、奥にあたる側へ立てる。
      const side = Math.cos(way) > 0 ? -1 : 1,
        nx = -Math.sin(way) * side,
        ny = Math.cos(way) * side
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n,
          x = a.x + (b.x - a.x) * u,
          y = a.y + (b.y - a.y) * u,
          turn = side < 0 ? way : way + Math.PI
        s.put('trenchPlank', x, y, { turn: way + (r() - 0.5) * 0.1 })
        if (r() < (id === 'hill' ? 0.6 : 0.12)) continue
        const at = [x + nx * 1.45, y + ny * 1.45] as const,
          // 塔の倒れてくる所の土留めは、一緒に潰れる。
          when = Math.hypot(at[0] - crossing.x, at[1] - crossing.y) < 2.6 ? '!fell/siege' : ''
        s.put('trenchWall', ...at, { turn, z: s.ground(x, y), ...(when && { when }) })
      }
    }
}
function works(s: Site) {
  things(s, [
    ['trenchLadder', 473.4, 692.2, 0],
    ['trenchLadder', 549, 690.6, 0],
    ['trenchLadder', 484.6, 725, 0],
    ['trenchLadder', 567.6, 723.4, 0],
    // 北の溝の砲座と見張り台。丘へ向けて構えている。
    ['gunPit', 463, 701, 0.1],
    ['gunPit', 560, 699.4, -0.15],
    ['watchPost', 529.6, 684.4, 0],
    ['watchPost', 498.6, 733.6, 0.1],
    ['mantlet', 509, 700.6, 0.2],
    ['mantlet', 519.6, 702.4, -0.3],
    ['palisadeStakes', 480, 701.4, 0.1],
    ['palisadeStakes', 484, 702.2, 0.2],
    ['palisadeStakes', 542.4, 699.4, -0.1],
    ['palisadeStakes', 546.2, 698.8, 0.1],
    ['palisadeStakes', 473, 717.8, 3.2],
    ['palisadeStakes', 477.4, 717, 3],
    ['palisadeStakes', 556, 717.4, 3.1],
    ['palisadeStakes', 560, 716.2, 3.3],
    ['palisadeStakes', 578.6, 716, 3.2],
    // 南北の溝の間。動かなくなった大きな物が、目印と隠れ場所になる。
    ['catapult', 486, 713.6, 0.4],
    ['spearRow', 511.4, 709.6, 0.3],
    ['spearRow', 555.6, 706.4, -0.4],
    ['bannerTorn', 491.6, 704.2, 0.2],
    ['bannerRed', 548.4, 724, -0.2],
    ['bannerTorn', 466.4, 720.8, 0.4],
    ['impaled', 476.4, 707.2, 0.4],
    ['impaled', 527.2, 706.8, -0.3],
    ['impaled', 567.8, 713, 0.7],
    ['wagonWreck', 457.6, 712.4, 0.9],
    ['horseSkeleton', 539.6, 702.8, 1.1],
    ['oakDead', 494.4, 717.4, 1.2],
    ['oakDead', 573.6, 703.4, 2.1],
    ['stump', 505, 706.4, 0],
    ['boneHeap', 526.6, 722.4, 0.4],
    ['mantlet', 523.6, 708.6, 0.5],
    ['cartOverturned', 528.4, 697.4, 0.9],
    ['corpseHeap', 513.6, 713.4, 0.2],
    ['palisadeStakes', 531.6, 703.6, 2.9],
    // 南の溝から丘の麓まで。
    ['cartOverturned', 556.4, 739.4, 0.4],
    ['bannerRed', 531.4, 730.6, 0.1],
    ['bannerTorn', 546.6, 746.4, -0.3],
    ['mantlet', 536.2, 735.6, 2.9],
    ['spearRow', 541.2, 751.2, 0.5],
    ['corpseHeap', 565.4, 734.6, 0.3],
    ['boneSpur', 527.6, 750.6, 0.5],
    ['boneSpur', 571.6, 755.6, 2.4],
    ['brazierIron', 533, 737.8, 0, { lit: true }],
    ['brazierIron', 513.6, 688.4, 0, { lit: true }],
  ])
  s.put('coffer', 463.8, 698.5, { turn: 0.5 })
  s.store('gun', '砲座の箱', s.at(463.8, 698.5), { fixed: ['firepot', 'bolt*6'], reach: 2.6 })
  s.store('cart', '矢を積んだ荷車', s.at(556.4, 740.6), {
    fixed: ['arrow*12', 'cloth*2'],
    reach: 2.4,
  })
  // ティルの父の荷。北の溝の行き止まりで見つかる。
  s.put('corpseCloth', 451.6, 696.4, { turn: 0.7 })
  s.put('candles', 453, 695.6, { lit: true })
  s.store('father', '布を掛けた兵', s.at(451.8, 696.2), {
    fixed: ['pipe', 'bread', 'coin*3'],
    reach: 2.4,
  })
  s.post('letter', 'note', '塹壕の手紙', s.at(455, 694), {
    data: { note: 'soldier' },
    reach: 2,
  })
  s.put('note', 455, 694)
  // 板の裏へ人の入れる窪み。通り過ぎるのを待つために使う。
  s.post('nook', 'hide', '土留めの窪み', s.at(502, 701.4), { reach: 1.7 })
  s.post('nook2', 'hide', '土留めの窪み', s.at(519.6, 742), { reach: 1.7 })
  s.zone('belt', 515, 709, 30, { name: '塹壕帯' })
}
// 本物の遺体には肉蝿がたかり、紛れている者には蝿が寄らない。
function dead(s: Site) {
  const lie = (id: string, x: number, y: number, turn: number, kind = 'walker') =>
    s.seat(id, kind, { ...s.at(x, y), turn }, { mood: 'corpse' })
  // 名が dead で始まる席は、本当に死んでいる。区別は scenes/field.ts が付ける。
  lie('dead1', 505.6, 697.4, 0.6)
  lie('dead2', 507.4, 699.2, 2.1)
  lie('sham1', 509.8, 696.6, 4)
  lie('dead3', 531.8, 711.6, 1.2, 'armored')
  lie('sham2', 529.6, 713.4, 5.2)
  lie('sham3', 538.4, 720.2, 3.4)
  lie('dead4', 516.2, 722.4, 0.2)
  lie('dead5', 519.4, 719.6, 2.6)
  lie('sham4', 517.4, 717.4, 4.4, 'runner')
  lie('dead6', 540.6, 734.4, 1.8)
  lie('dead7', 538.8, 740.2, 0.4)
  lie('sham5', 545.4, 742.4, 5.6, 'armored')
  lie('sham6', 550.4, 736.4, 2.2)
  lie('dead8', 550.8, 755, 1, 'armored')
  lie('sham7', 558.6, 753.4, 3.8)
  lie('dead9', 472.4, 713.4, 2)
  lie('sham8', 480.4, 709.8, 0.8)
  lie('dead10', 561.4, 710.4, 2.8)
  lie('sham9', 565.6, 708.2, 5)
  s.seat('flies2', 'flies', s.at(506.6, 698.4))
  s.seat('flies3', 'flies', s.at(531.8, 711.6))
  s.seat('flies4', 'flies', s.at(517.8, 721))
  s.seat('flies5', 'flies', s.at(539.8, 737.4))
  s.seat('flies6', 'flies', s.at(565.4, 734.6))
  s.seat('flies7', 'flies', s.at(561.4, 710.4))
  // 溝の中には、這う手と、溝を家にした死者がいる。
  s.seat('hand1', 'hand', s.at(478, 691))
  s.seat('hand2', 'hand', s.at(499, 709))
  s.seat('hand3', 'hand', s.at(500.6, 703))
  s.seat('hand4', 'hand', s.at(554, 694.6))
  s.seat('hand5', 'hand', s.at(562, 722.6))
  const digger = s.seat('digger', 'walker', { ...s.at(543, 689.6), turn: 0.4 }, { routine: 'hoe' })
  const soil = s.at(
    digger.x + 0.76 * Math.cos(digger.turn),
    digger.y + 0.76 * Math.sin(digger.turn),
  )
  s.during('!soilDug', () => {
    s.put('dugSoil', soil.x, soil.y, { turn: digger.turn })
    s.post('buried', 'act', '掻き返された土', soil, {
      reach: 1.1,
      data: {
        verb: '土から布の端を引き出す',
        time: 45,
        sound: 'dig',
        loud: 6,
        sets: { soilDug: 1 },
        gives: ['tonic'],
        say: '布の中は血抜きの薬だ。瓶には歯形がついている',
      },
    })
  })
  s.seat('scribe', 'walker', { ...s.at(467.4, 696.6), turn: quarter }, { routine: 'sit' })
  // 遺体の山から山へ、血を吸って回る。
  s.seat(
    'louse',
    'louse',
    { ...s.at(516.1, 711), turn: 2.38 },
    {
      rounds: [
        { x: 513.6, y: 713.4 },
        { x: 526.6, y: 722.4 },
      ],
    },
  )
  s.seat('watch1', 'runner', { ...s.at(490, 728.4), turn: -0.6 }, { routine: 'stand' })
  s.seat('watch2', 'runner', { ...s.at(573, 727.4), turn: -2.2 }, { routine: 'stand' })
  s.seat('oswald', 'oswald', { ...s.at(540, 744), turn: -quarter })
}
// 沼への道の南。遮る物のない泥地を、軍馬が守っている。
function east(s: Site) {
  things(s, [
    ['catapult', 527.6, 628.4, -0.4],
    ['siegeRam', 542.6, 632.4, 0.7],
    ['crate', 531, 630.6, 0.4],
    ['boulder1', 530.4, 626.4, 0],
    ['horseSkeleton', 548.6, 662, 0.6],
    ['horseSkeleton', 572.4, 672, 2.2],
    ['corpseHeap', 563, 656.4, 0.4],
    ['spearRow', 540.4, 657.4, 0.2],
    ['bannerTorn', 566.4, 675.6, 0.2],
    ['wagonWreck', 584.6, 660.6, 0.3],
    ['impaled', 534.4, 664.8, 0.4],
    ['oakDead', 590.4, 672.4, 0.4],
    ['fenceBroken', 527, 657, quarter],
    ['fenceRail', 526.8, 661, quarter],
  ])
  s.store('ammo', '投石機の箱', s.at(531, 630.6), {
    fixed: ['stone*6', 'rope', 'nails*4'],
    reach: 2,
  })
  s.store('saddle', '馬車の荷', s.at(584.6, 660.6), { fixed: ['leather*3', 'boots'], reach: 2.6 })
  s.seat('charger1', 'charger', { ...s.at(556, 668), turn: 2.6 })
  s.seat('charger2', 'charger', { ...s.at(577, 676), turn: -2 })
  s.seat(
    'louse2',
    'louse',
    { ...s.at(566.2, 654.2), turn: 2.54 },
    { rounds: [{ x: 563, y: 656.4 }] },
  )
  s.seat('flies8', 'flies', s.at(563, 656.4))
  s.seat('crow3', 'crow', s.at(550, 660.4))
  s.seat('crow4', 'crow', s.at(546.8, 663.4))
  s.seat('smith', 'walker', { ...s.at(529.6, 631.6), turn: -1.6 }, { routine: 'tend' })
  s.seat('hauler2', 'walker', { ...s.at(544.4, 635.4), turn: 2.4 }, { routine: 'carry' })
  grove(s, 'east', 598, 668, 12, ['oakDead', 'thistle', 'bramble', 'stump', 'rockB'], {
    n: 14,
    gap: 1.1,
    clump: 0.6,
  })
}
