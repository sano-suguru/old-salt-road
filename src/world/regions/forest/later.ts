import { bodies, print, worse } from '../../lay/change.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

export function later(s: Site) {
  // 墓の前に、時々人影が立つ。
  s.post('shade', 'shade', '', s.at(1318, 302.6))
  bodies(
    s,
    'fallen',
    [
      [1290.6, 372.4, 0.4],
      [1290, 374, 0.5],
    ],
    [1],
    [
      '森から運ばれた木こりだ。2人の髪が、寝かせた後にも伸びて絡み合っている。',
      '1人になった。残った人の髪が、途中で切れている。切り口は、歯で噛んだ形だ。',
    ],
    { x: 1291.4, y: 373.6, name: '布を掛けた木こり' },
  )
  // 吊られた檻の戸が開き、村の仕事場に、見知った死者が立つ。
  const villager = s.seats.find((v) => v.id === 'foe/forest/villager0')!
  s.shift('watch', 1296, 380, { days: 2 }, () => {
    s.seat(
      'later/watch',
      'walker',
      { ...s.at(1302.6, 389.4), turn: -Math.PI / 2 },
      { routine: 'stand', same: villager.id },
    )
    things(s, [
      ['candles', 1301.4, 390, 0, { lit: true }],
      ['candles', 1304, 389.8, 1, { lit: true }],
    ])
    s.post('later/watch', 'sign', '吊り家の下の灯り', s.at(1303.8, 390.2), {
      text: '子守の家の真下に、灯りが並んでいる。蝋は冷えている。',
      reach: 1.8,
    })
  })
  const nurse = s.houses.find((h) => h.item.part === 'hangA')!,
    lodge = s.houses.find((h) => h.item.part === 'lodge')!
  s.shift('nurse', 1302, 382, {
    days: 2,
    boards: nurse.doors.filter((d) => d.kind === 'window').map((d) => d.id),
  })
  s.shift('lodge', 1276, 440, { days: 1 }, () => {
    print(s, lodge.doors[0]!, 1.3, 1.3)
    print(s, lodge.doors[2]!, 1.1, 1.2)
  })
  worse(
    s,
    'village',
    1,
    { x: 1279, y: 392 },
    [
      ['bloodVein', 0, 0, 0.5],
      ['corpseCloth', 3, 1.4, 0.9],
      ['stainD', -1, 1.8],
    ],
    [
      ['runner', 2, -1.6],
      ['crawler', -2, 1],
      ['walker', 3.6, 0],
    ],
  )
  worse(
    s,
    'road',
    2,
    { x: 1314.6, y: 353.6 },
    [
      ['bloodVein', 0, 0, 1.5],
      ['bones', 1.8, 1.6, 0.3],
      ['stainC', -1.6, 1],
    ],
    [
      ['wolf', 3, -1],
      ['hound', 4, 2],
      ['hound', 0, -3.4],
    ],
  )
  worse(
    s,
    'north',
    3,
    { x: 1289, y: 320.4 },
    [
      ['bloodVein', 0, 0, 0.2],
      ['bloodVein', -3, 2.6, 1],
      ['corpseHeap', 3, 2.4, 0.4],
    ],
    [
      ['paired', -2, -1.6],
      ['runner', 2.4, -2.4],
      ['ghoul', 1.8, 3.4, { routine: 'eat' }],
    ],
  )
}
