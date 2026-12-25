import { bodies, print, worse } from '../../lay/change.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

export function later(s: Site) {
  // 墓の前に、時々人影が立つ。
  s.post('shade', 'shade', '', s.at(975, 527))
  s.put('kennel', 968.8, 504, { turn: 0.2 })
  s.seat('lodge/dog', 'dog', { ...s.at(969.6, 505.3), turn: 1 }, { mood: 'fixed' })
  s.seat('graves/bearer', 'bearer', { ...s.at(961, 526), turn: 0.3 })
  s.under('mine-upper', () => s.seat('blood/bowel', 'bowel', s.at(966, 474)))
  bodies(
    s,
    'mouth',
    [
      [1004.6, 506.2, 0.5],
      [1005.6, 507.4, 0.45],
      [1006.4, 508.8, 0.55],
      [1007.4, 510, 0.5],
    ],
    [1, 3],
    [
      '足に名札が結んである。どの札にも、死んだ日が二つ書いてある。',
      '3人になった。残った名札に、三つ目の日付が書き足してある。',
      '2人になった。消えた者の名札が、交代の札掛けに戻してある。',
    ],
    { x: 1007.4, y: 510, name: '布を掛けた列' },
  )
  const lodge = s.houses.find((h) => h.item.part === 'barracks')!,
    office = s.houses.find((h) => h.item.part === 'shedB')!
  s.shift(
    'lodge',
    976,
    500,
    { days: 2, boards: lodge.doors.filter((d) => d.kind === 'window').map((d) => d.id) },
    () => {
      print(s, lodge.doors[0]!, 1.2, 1.3)
      s.post('later/lodge', 'sign', '寝棟の窓', s.at(975, 502.4), {
        text: '内側から板が打ってある。板の隙間に、外を見るための穴が、寝台の数だけ開けてある。',
        reach: 1.8,
      })
    },
  )
  s.shift('office', 1010, 494, { days: 3 }, () => {
    print(s, office.doors[0]!, 1.25, 1.4)
    print(s, office.doors[0]!, -1.2, 1.1)
  })
  // 墓を掘っていた人が、掘り終えた穴の前に立つ。
  const digger = s.seats.find((v) => v.id === 'foe/mine/digger')!
  s.shift('graves', 970, 528, { days: 2 }, () => {
    things(s, [
      ['graveOpen', 966.4, 533.4, 0.2],
      ['graveOpen', 970.4, 533.8, -0.1],
      ['graveOpen', 974.4, 534.2, 0.1],
    ])
    s.post('later/graves', 'sign', '増えた墓穴', s.at(970.4, 532.6), {
      text: '倍の長さの穴が、3つ増えている。どの木札も、まだ何も書いていない。',
      reach: 2,
    })
    s.seat(
      'later/digger',
      'walker',
      { ...s.at(970.8, 535.8), turn: -Math.PI / 2 },
      { routine: 'stand', same: digger.id },
    )
  })
  worse(
    s,
    'yard',
    1,
    { x: 1006, y: 515.4 },
    [
      ['bloodVein', 0, 0, 0.3],
      ['mineCartTipped', 5, 1.4, 1.1],
      ['stainD', 2.4, 2],
    ],
    [
      ['runner', 3, -1],
      ['walker', 2, 3],
      ['walker', 5, -1.4],
    ],
  )
  worse(
    s,
    'graves',
    2,
    { x: 965, y: 537 },
    [
      ['bloodVein', 0, 0, 1],
      ['bones', 2, -1.4, 0.4],
      ['stainC', -1, 1.8],
    ],
    [
      ['ghoul', 1.8, 1.4, { routine: 'eat' }],
      ['ghoul', -2.2, -1],
      ['headless', 3.6, 0],
    ],
  )
  worse(
    s,
    'spoil',
    3,
    { x: 1035, y: 511.4 },
    [
      ['bloodVein', 0, 0, 0.1],
      ['bloodVein', 4, 1.6, 1.2],
      ['bloodCrystal', -3, 2, 0.6],
      ['corpseHeap', 6, -1.6, 0.3],
    ],
    [
      ['paired', 1, -2.6],
      ['bloated', 5, 1],
      ['runner', -3.4, -2],
    ],
  )
}
