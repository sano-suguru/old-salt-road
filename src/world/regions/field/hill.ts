import { grove, mallet, spike, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { strayed } from '../strayed.ts'
import { crypt, mast, stake } from './land.ts'

const quarter = Math.PI / 2
// 白い岩の丘。頂の楔、道の途中の杭、麓の納骨所の口。
export function hill(s: Site) {
  spike(s, 'field', stake.x, stake.y, { turn: 0.5, up: -0.2 })
  mallet(s, 'field', 582, 803)
  s.post('hill', 'stake', '赤旗の丘の楔', s.at(583.2, 802.2), { reach: 2.6, data: { id: 'field' } })
  s.during('!mastDown', () => s.put('winchPost', mast.x, mast.y, { turn: mast.turn }))
  s.during('mastDown', () => s.put('winchStump', mast.x, mast.y, { turn: mast.turn }))
  s.during('fell/mast', () =>
    s.put(
      'winchPostFallen',
      mast.x + 0.5 * Math.cos(mast.turn),
      mast.y + 0.5 * Math.sin(mast.turn),
      {
        turn: mast.turn,
      },
    ),
  )
  s.post('mast', 'act', '巻き上げ機を掛ける杭', s.at(mast.x - 0.6, mast.y + 0.9), {
    reach: 2.2,
    when: '!mastDown',
    data: {
      verb: '杭の根元に切り込みを入れる',
      tool: ['hatchet', 'greataxe', 'saw'],
      deny: '斧か鋸が要る',
      time: 150,
      sound: 'chop',
      loud: 15,
      sets: { mastNotch: 1 },
      say: '腐った根元が、皮一枚で立っている。重い物を掛ければ折れる',
      done: '根元はもう、皮一枚でつながっているだけだ。',
    },
  })
  things(s, [
    // 岩から突き出た白い柱。楔を囲むように立つ。
    ['ribPale', 596.4, 792.6, 2.5],
    ['ribPale', 602.6, 801.6, 3],
    ['ribPale', 588.6, 786.6, 1.9],
    ['ribBroken', 571.6, 783.4, 0.8],
    ['ribBroken', 563.4, 803.6, 0.2],
    ['boneSpur', 575.4, 789.4, 0.6],
    ['boneSpur', 594.6, 805.4, 1.8],
    ['boneSpur', 566, 812.4, 2.6],
    ['vertebra', 579.4, 824.8, 0.3],
    ['vertebra', 586.8, 827.6, 0.1],
    ['vertebra', 594.6, 829.4, -0.1],
    // 楔を守っていた者の跡。
    ['chainPost', 588.4, 803.6, 0.4],
    ['corpseHeap', 576, 799.4, 0.9],
    ['bannerRed', 579.4, 795.6, -0.2],
    ['bannerRed', 590, 806.8, 0.3],
    ['bannerTorn', 573.6, 807.4, 0.5],
    ['spearRow', 572.6, 811.4, 0.3],
    ['brazierIron', 578.6, 802.4, 0, { lit: true }],
    ['chairBroken', 563.4, 766.8, -0.8],
    ['candles', 563, 764, 0, { lit: true }],
    ['corpseCloth', 566.4, 762.4, 0.6],
    // 花の丘へ向かった者が、最後に祈った所。
    ['graveMark', 603.4, 809.2, 0.4],
    ['offering', 604, 810, 0.2],
    // 丘の裏で野営した者の跡。
    ['kettle', 566.4, 823.6, 0],
    ['cloak', 568, 823.4, 0.4],
    ['cellarDoor', 573.4, 819.6, 0.2],
    // 納骨所の口。斜面へ半ば埋まっている。
    ['ossuary', crypt.x, crypt.y, -quarter],
    ['skulls', 539.4, 768.2, 0.3],
    ['candles', 539.2, 774, 0, { lit: true }],
    ['graveMark', 541.6, 777, 0.2],
    ['boneHeap', 543.6, 767.6, 0.8],
  ])
  s.post('elsa', 'note', '石の下の紙', s.at(567.6, 821.4), { data: { note: 'elsa2' }, reach: 1.9 })
  s.put('note', 567.6, 821.4)
  s.post('view', 'view', '大地を見渡す', s.at(576.4, 813.6), { reach: 2 })
  s.post('skin', 'sign', '白い岩', s.at(579.4, 822.6), {
    text: '継ぎ目のない岩が、同じ間隔で盛り上がっている。雨の跡は、どれも同じ方へ流れている。',
    reach: 2.2,
  })
  s.post('gate', 'sign', '納骨所の口の札', s.at(539.4, 770.2), {
    text: '札に「納骨所」とある。裏に炭で「坂を上がった三人は、巻き上げ機の前で倒れた。私はここから下りる。楔は丘を貫いて、この下まで届いているという」',
    reach: 1.9,
  })
  s.put('signpost', 539.4, 770.2, { turn: -quarter })
  s.store('pack', '置き去りの荷', s.at(568, 823.4), {
    fixed: ['firepot', 'tonic', 'arrow*6'],
    reach: 1.8,
  })
  s.store('heap', '楔を守った兵', s.at(576, 799.4), { fixed: ['whiteStone', 'helm'], reach: 2.6 })
  // 見張りは楔から離す。打つ音で寄ってくるまでに、続けるか退くかを選べる。
  s.seat('guard1', 'armored', { ...s.at(564.6, 786), turn: -2.2 }, { routine: 'stand' })
  s.seat('guard2', 'armored', { ...s.at(597, 818), turn: 0.6 }, { routine: 'stand' })
  s.seat('kneeler', 'walker', { ...s.at(589.6, 793.6), turn: 2.4 }, { routine: 'pray' })
  // 楔へ上がる道に立ち、来る者を止める。
  strayed(s, 'knight', { ...s.at(524, 726), turn: -1.9 }, 'stand')
  s.seat('wyvern', 'wyvern', { ...s.at(634, 778), turn: 2 })
  s.seat('flies9', 'flies', s.at(576, 799.4))
  s.seat('hand6', 'hand', s.at(571, 784.6))
  grove(s, 'foot', 560, 786, 15, ['rockA', 'rockB', 'rockC', 'thistle', 'scree', 'bramble'], {
    n: 20,
    gap: 0.6,
    clump: 0.5,
  })
  grove(s, 'back', 590, 832, 16, ['rockB', 'rockC', 'thornTree', 'bramble', 'tallGrass', 'scree'], {
    n: 24,
    gap: 0.8,
    clump: 0.5,
  })
  s.zone('hill', stake.x, stake.y, 26, { name: '白い岩の丘', wide: true })
  s.zone('mast', mast.x, mast.y, 9, { name: '丘の途中の杭' })
}
