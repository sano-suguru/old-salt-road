import { grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'
import { strayed } from '../strayed.ts'

// 葦原。水門を動かしても水位が変わらない、岸伝いの回り道。見通しが悪く、足が遅くなる。
export function reeds(s: Site) {
  for (const [x, y, turn] of [
    [736.6, 598.6, 0.9],
    [738.6, 601.2, 0.8],
    [741.2, 603.6, 0.6],
    [743.9, 605.2, 0.4],
    [753.4, 609.4, 0.35],
    [756.2, 610.6, 0.4],
    [765.2, 612, 0.05],
    [768.2, 611.9, -0.12],
    [780.4, 604.4, -0.7],
    [782.8, 602.4, -0.72],
    [789, 595.4, -0.85],
  ] as const)
    s.put('boardwalk', x, y, { turn, z: 4.72 })
  const gap = { layer: 0, x: 760.6, y: 611.55, z: 5 }
  s.put('boardwalkEnd', gap.x - 2.4, gap.y, { z: gap.z })
  s.put('boardwalkEnd', gap.x + 2.4, gap.y, { z: gap.z, turn: Math.PI })
  s.put('boardwalkPatch', gap.x, gap.y, { z: gap.z, when: 'marshWalk' })
  s.post('boardwalk', 'act', '板道の切れ目', gap, {
    reach: 2.8,
    when: '!marshWalk',
    data: {
      verb: '板道を直す（板4枚・釘8本）',
      time: 180,
      tool: ['hammer'],
      need: [
        ['plank', 4],
        ['nails', 8],
      ],
      sets: { marshWalk: 1 },
      sound: 'nail',
      loud: 17,
      say: '板道がつながった。金槌の音が、葦の向こうまで響いた',
    },
  })
  things(s, [
    ['reedStack', 746.6, 600.8, 0.4],
    ['reedStack', 762.8, 603.4, 1.2],
    ['eelTrap', 750.6, 614.4, 0.3],
    ['eelTrap', 760, 615.4, 1.3],
    ['boatWreck', 758.2, 604.8, 0.5],
    ['boatWreck', 770.2, 606.6, 2.2],
    ['boatWreck', 779.4, 612.2, 1.2],
    ['stakeRow', 747.8, 611.2, 0.2],
    ['stakeRow', 772.4, 614.8, 0.6],
    ['oakDead', 744.4, 613.6, 0.2],
    ['willow', 764.4, 618.6, 1],
    ['oakDead', 786.6, 606.6, 2],
    // 水に浮いて、半分だけ見える。
    ['corpseCloth', 767, 609.6, 0.4, { up: 0.3 }],
    ['bones', 755, 607.6, 1],
    ['impaled', 783.6, 607, 0.4],
    ['lanternPost', 757.8, 609.2, 0, { lit: false }],
    ['fleshMound', 773.6, 603.6, 0.4],
    ['fleshMound', 776.4, 605.6, 2],
  ])
  grove(s, 'reeds/islets', 763, 600, 15, ['reeds', 'reedsB', 'cattail', 'tallGrass'], {
    n: 30,
    gap: 0.2,
    clump: 0.4,
  })
  // 水の中の葦。道の両側を高く囲む。
  const r = s.random('stand')
  for (let i = 0; i < 230; i++) {
    const x = 733 + r() * 60,
      y = 598 + r() * 25,
      deep = s.survey.land.depth(x, y)
    if (deep < 0.2 || deep > 0.9) continue
    if (Math.sin(x * 0.35 + y * 0.2) + Math.sin(y * 0.5 - x * 0.13) < -0.35) continue
    if (s.decksAt(0, x, y).some((d) => Math.hypot(d.x - x, d.y - y) < 1.9)) continue
    s.put(r.pick(['reeds', 'reedsB', 'reeds', 'cattail']), x, y, {
      turn: r() * 6.28,
      size: 1 + r() * 0.3,
    })
  }
  for (const [i, x, y] of [
    [0, 752.6, 619],
    [1, 751, 617],
    [2, 776, 618.4],
    [3, 777.8, 616.2],
    [4, 774, 616.8],
  ] as const)
    s.put(i % 2 ? 'lily' : 'waterWeed', x, y, { z: 4.93, turn: i })
  s.store('wreck', '葦に埋もれた舟', s.at(758.2, 604.8), {
    fixed: ['lure*2', 'arrow*8', 'rope'],
    reach: 2.4,
  })
  s.store('body', '布に巻かれた荷', s.at(767, 609.6), { fixed: ['knife', 'coin*8'], reach: 1.7 })
  s.post('herbs', 'gather', '水辺の薬草', s.at(748.4, 603.6), {
    data: { gives: ['herb'], back: 60 },
  })
  // 馬に見えるもの。
  s.seat('kelpie', 'kelpie', { ...s.at(754, 615.4), turn: -1.2 })
  s.seat('kelpie2', 'kelpie', { ...s.at(722, 543), turn: 0.6 })
  s.seat('kelpie3', 'kelpie', { ...s.at(752, 592), turn: 2.4 })
  s.seat('bowel', 'bowel', s.at(774.6, 607))
  s.seat('crawl1', 'crawler', s.at(745.6, 607.6), { mood: 'hidden' })
  s.seat('crawl2', 'crawler', s.at(760.6, 609), { mood: 'hidden' })
  s.seat('crawl3', 'crawler', s.at(762.2, 613), { mood: 'hidden' })
  s.seat('crawl4', 'crawler', s.at(779.4, 607.6), { mood: 'hidden' })
  s.seat('reap', 'walker', { ...s.at(748, 601.4), turn: 1 }, { routine: 'hoe' })
  // 葦の縁にしゃがみ、水の上を動くものを待つ。
  strayed(s, 'hunter', { ...s.at(722, 588), turn: 0.5 }, 'tend')
  s.seat('bloat', 'bloated', { ...s.at(786.6, 600.6), turn: 2 })
  s.seat('leech1', 'leech', s.at(769.6, 614.4))
  // 板道の切れ目と、水の上に集まる鬼火。急いで渡る水音に寄ってくる。
  for (const [i, x, y] of [
    [0, 749, 607.4],
    [1, 751.2, 605.6],
    [2, 750.4, 610.2],
    [3, 772.6, 609.8],
    [4, 774.8, 608.2],
    [5, 775.6, 611.4],
    [6, 772, 613],
    [7, 786.4, 597.8],
    [8, 788.6, 600],
    [9, 743, 588],
    [10, 746, 586.2],
    [11, 748, 589.4],
  ] as const)
    s.seat(`wisp${i}`, 'wisp', s.at(x, y))
  s.zone('marsh/reeds', 763, 609, 20, { name: '葦の原' })
}
