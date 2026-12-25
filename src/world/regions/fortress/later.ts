import { print, worse } from '../../lay/change.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

export function later(s: Site) {
  // 兵舎で寝ていた兵が、起きて中庭の番に立つ。跡は、出て行った戸の側にだけ増える。
  const bunk = s.seats.find((v) => v.id === 'foe/fortress/bunk4')!,
    mess = s.seats.find((v) => v.id === 'foe/fortress/mess1')!,
    barracks = s.houses.find((h) => h.item.part === 'garrison')!
  s.shift('watch', 1172, 199, { days: 1 }, () => {
    s.seat(
      'later/bunk',
      'armored',
      { ...s.at(1178.6, 182.6), turn: -Math.PI / 2 },
      { routine: 'stand', same: bunk.id },
    )
    print(s, barracks.doors[6]!, 1.1, 1.3)
    s.post('later/bunk', 'sign', '空いた寝台', s.at(1174, 199.2), {
      text: '毛布が、兵の形にへこんでいる。靴が片方だけ、戸へ向けて揃えてある。',
      reach: 1.7,
    })
  })
  s.shift(
    'mess',
    1166,
    199,
    {
      days: 3,
      boards: barracks.doors
        .filter((d) => d.kind === 'window' && d.z - barracks.item.z < 2)
        .map((d) => d.id),
    },
    () => {
      s.seat(
        'later/mess',
        'walker',
        { ...s.at(1180.8, 183.4), turn: -Math.PI / 2 },
        { routine: 'stand', same: mess.id },
      )
      print(s, barracks.doors[0]!, 1.1, 1.3)
      print(s, barracks.doors[0]!, -1.05, 1.5)
    },
  )
  s.shift('graves', 1207, 187, { days: 2 }, () => {
    things(s, [
      ['graveOpen', 1204.4, 186.4, 0.2],
      ['helm', 1204.6, 188.2, 0.4],
    ])
    s.post('later/graves', 'sign', '開いた墓', s.at(1204.6, 188), {
      text: '「三の番」の墓が空いている。兜は、磨いて縁に置いてある。',
      reach: 1.7,
    })
  })
  worse(
    s,
    'ward',
    1,
    { x: 1190, y: 173.6 },
    [
      ['bloodVein', 0, 0, 0.4],
      ['bones', -2, 1.8, 0.5],
      ['stainD', 2, -1],
    ],
    [
      ['armored', -2.4, -1.4],
      ['runner', 2, 1.6],
      ['runner', -3.6, 1],
    ],
  )
  worse(
    s,
    'gate',
    2,
    { x: 1201, y: 194 },
    [
      ['bloodVein', 0, 0, 1.2],
      ['corpseCloth', 2.4, 0.6, 0.3],
      ['stainC', -0.6, 1.4],
    ],
    [
      ['ghoul', 1.6, -0.6, { routine: 'eat' }],
      ['headless', -1.6, -1.6],
      ['crawler', 3, 2],
    ],
  )
  worse(
    s,
    'bank',
    3,
    { x: 1186, y: 233 },
    [
      ['bloodVein', 0, 0, 0.2],
      ['bloodVein', 4, 1.6, 1.3],
      ['corpseHeap', -3, 2, 0.4],
    ],
    [
      ['paired', -1.6, -2],
      ['armored', 3, -1.4],
      ['ghoul', -2, 3.4, { routine: 'eat' }],
    ],
  )
}
