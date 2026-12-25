import { bodies, worse } from '../../lay/change.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

export function later(s: Site) {
  // 墓の前に、時々人影が立つ。
  s.post('shade', 'shade', '', s.at(453, 656))
  // 兵が連れてきた犬。飼い主が鍋の横にいる間は、綱を外してもらえない。
  s.put('kennel', 481.2, 626, { turn: 0.3 })
  s.seat('camp/dog', 'dog', { ...s.at(481.8, 627.3), turn: 1.4 }, { mood: 'fixed' })
  s.seat('graves/bearer', 'bearer', { ...s.at(463.4, 650.6), turn: 2.4 })
  bodies(
    s,
    'camp',
    [
      [477.6, 614.6, 1.5],
      [479.4, 614.2, 1.62],
      [478.4, 617.8, 1.55],
    ],
    [2, 4],
    [
      '布に、部隊の番号が縫ってある。3人とも、同じ隊の兵だ。',
      '布が2枚になった。1枚分の草が寝て、軍医の天幕まで筋が続いている。',
      '残った布は1枚。横の土に、指で番号が書いてある。次の番号だ。',
    ],
    { x: 479, y: 616.2, name: '並べた遺体' },
  )
  // 食事をしていた兵が、翌朝には椅子を並べた天幕の前に立っている。
  const seat = s.seats.find((v) => v.id === 'foe/field/eater')!
  const s1 = s.shift('council', 468, 629, { days: 1 }, () => {
    things(s, [
      ['stool', 465.6, 625.6, 0.4],
      ['stool', 467, 626.6, 0.9],
      ['stool', 467.8, 629.8, 1.7],
      ['chairBroken', 466.8, 631.4, 2.3],
    ])
    s.post('later/council', 'sign', '並んだ椅子', s.at(467, 628.6), {
      text: '椅子が、将の天幕の口へ向けて並べ直してある。5人分だ。座面に、霜が降りていない。',
      reach: 1.9,
    })
    s.seat(
      'later/council',
      'walker',
      { ...s.at(466.2, 629), turn: Math.PI },
      { routine: 'stand', same: seat.id },
    )
  })
  s.put('stool', 482.4, 633.4, { when: `!${s1}` })
  s.shift('graves', 456, 655, { days: 3 }, () => {
    things(s, [
      ['graveOpen', 460.4, 655.4, 0.1],
      ['stainC', 461.6, 653.8, 0],
    ])
    s.post('later/graves', 'sign', '開いた墓', s.at(460.4, 654.4), {
      text: '札の日付は、昨日だ。土は、内側から外へ崩れている。',
      reach: 2,
    })
  })
  worse(
    s,
    'camp',
    1,
    { x: 500, y: 651 },
    [
      ['bloodVein', 0, 0, 0.4],
      ['corpseHeap', -4, 1.6, 0.3],
      ['stainD', -1.4, 2],
    ],
    [
      ['runner', -3, -1],
      ['runner', 2.6, 1.8],
      ['walker', 3.4, -1.4],
    ],
  )
  worse(
    s,
    'trench',
    2,
    { x: 523.5, y: 698 },
    [
      ['bloodVein', 0, 0, 1.2],
      ['bones', 1.6, 1.4, 0.5],
      ['stainC', -1, -2],
    ],
    [
      ['ghoul', 1, 2.2, { routine: 'eat' }],
      ['hand', -1.6, 1.2],
      ['hand', 2.4, -1.8],
    ],
  )
  worse(
    s,
    'hill',
    3,
    { x: 588, y: 815 },
    [
      ['bloodVein', 0, 0, 0.3],
      ['bloodVein', 3.6, 2.4, 1.5],
      ['boneSpur', -4, 2.4, 0.4],
      ['corpseHeap', 4.6, -1.6, 0.9],
    ],
    [
      ['headless', 0.6, -2.6],
      ['armored', -2.4, 3],
      ['ghoul', 4.2, 0.6, { routine: 'eat' }],
    ],
  )
}
