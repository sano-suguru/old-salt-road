import { print, worse } from '../../lay/change.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

export function later(s: Site) {
  // 墓の前に、時々人影が立つ。
  s.post('shade', 'shade', '', s.at(690, 550))
  s.put('kennel', 732, 597, { turn: 0.3 })
  s.seat('hut/dog', 'dog', { ...s.at(732.6, 598.3), turn: 1.6 }, { mood: 'fixed' })
  // 空けてある9つの場所へ、杭が一本ずつ増える。
  const first = s.shift('stake1', 706, 554, { days: 1 }),
    more = s.shift('stake2', 706, 554, { days: 3 })
  things(s, [
    ['graveCross', 702.8, 551.4, 0.1, { when: first }],
    ['graveCross', 706.3, 552.4, -0.1, { when: more }],
    ['graveCross', 704.9, 556, 0.2, { when: more }],
  ])
  s.post('later/stake1', 'sign', '新しい杭', s.at(702.8, 551.4), {
    when: `${first}&!${more}`,
    text: '空いていた場所に、杭が1本増えた。名は彫りかけで、最初の1字だけが読める。',
    reach: 2,
  })
  s.post('later/stake2', 'sign', '新しい杭', s.at(704.9, 555), {
    when: more,
    text: '杭は3本になった。3本とも、同じ名を途中まで彫ってある。',
    reach: 2,
  })
  // 家の中で座っていた人が、杭の前に立っている。
  const sit = s.seats.find((v) => v.id === 'foe/marsh/old/sit')!
  s.during(first, () =>
    s.seat(
      'later/mourner',
      'walker',
      { ...s.at(704.4, 550.2), turn: 2 },
      { routine: 'stand', same: sit.id },
    ),
  )
  const wide = s.houses.find((h) => h.item.part === 'stiltC')!,
    old = s.houses.find((h) => h.item.part === 'stiltA')!
  s.shift('panes', 732, 535, {
    days: 2,
    boards: wide.doors.filter((d) => d.kind === 'window').map((d) => d.id),
  })
  s.shift('print', 714, 550, { days: 2 }, () => {
    print(s, old.doors[0]!, -1.2, 1.3)
    print(s, old.doors[1]!, -0.9, 0.9)
  })
  worse(
    s,
    'graves',
    1,
    { x: 713, y: 563 },
    [
      ['bloodVein', 0, 0, 0.7],
      ['corpseCloth', 2.6, 1.4, 0.4],
      ['stainD', -1.6, 1.2],
    ],
    [
      ['walker', 2, -1.4],
      ['crawler', -2.2, -1],
      ['crawler', 1, 2.8],
    ],
  )
  worse(
    s,
    'sluice',
    2,
    { x: 806, y: 568 },
    [
      ['bloodVein', 0, 0, 1.4],
      ['fleshMound', 2.8, 2, 0.4],
      ['corpseHeap', -2.6, 2.4, 1],
    ],
    [
      ['bloated', 1.6, -2],
      ['runner', -2.6, -0.4],
      ['runner', 3.4, 0.4],
    ],
  )
  worse(
    s,
    'dyke',
    3,
    { x: 765, y: 506 },
    [
      ['bloodVein', 0, 0, 0.2],
      ['bloodVein', -4, -1.6, 0.9],
      ['corpseHeap', 4.6, -2, 0.4],
    ],
    [
      ['ghoul', 3.4, -0.6, { routine: 'eat' }],
      ['ghoul', -3, 1],
      ['bloated', -5, -1.4],
    ],
  )
}
