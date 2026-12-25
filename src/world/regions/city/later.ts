import { bodies, print, worse } from '../../lay/change.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

const panes = (h: Site['houses'][number]) =>
  h.doors.filter((d) => d.kind === 'window' && d.z - h.item.z < 2).map((d) => d.id)
export function later(s: Site) {
  // 墓の前に、時々人影が立つ。
  s.post('shade', 'shade', '', s.at(993, 319))
  const named = (name: string) => s.houses.find((h) => h.name === name)!
  // 西の門から広場へ、戸口の跡が日ごとに近づく。
  const chandler = named('蝋燭屋'),
    tailor = named('仕立屋'),
    cooper = named('桶屋の長屋'),
    clerk = named('役人の家'),
    mason = named('石工の家')
  s.shift('print1', 916, 345, { days: 1 }, () => {
    print(s, cooper.doors[0]!, -1.2, 1.3)
    print(s, chandler.doors[0]!, -1.3, 1.4)
  })
  s.shift('print2', 930, 345, { days: 3 }, () => {
    print(s, tailor.doors[0]!, 1.25, 1.3)
    print(s, clerk.doors[0]!, -1.2, 1.4)
    print(s, mason.doors[1]!, -1.2, 1.3)
  })
  s.shift('panes', 926, 352, { days: 2, boards: [...panes(tailor), ...panes(chandler)] }, () =>
    s.post('later/panes', 'sign', '仕立屋の窓', s.at(929.6, 349), {
      text: '売り物の服を裂いて、内側から窓に詰めてある。袖が1本、隙間から外へ出ている。',
      reach: 1.9,
    }),
  )
  // 市場の列にいた人が、朝には列を離れて宿の戸を見ている。
  const queue = s.seats.find((v) => v.id === 'foe/city/market/queue4')!
  s.shift('queue', 951, 366, { days: 2 }, () =>
    s.seat(
      'later/queue',
      'walker',
      { ...s.at(949.6, 361.8), turn: -Math.PI / 2 },
      { routine: 'stand', same: queue.id },
    ),
  )
  bodies(
    s,
    'cloister',
    [
      [977.6, 319, 0.2],
      [979, 320.2, 0.1],
      [977.8, 321.6, 0.3],
    ],
    [1, 2],
    [
      '白い布の上に、番号の札が置いてある。百十三番、百十四番、百十五番。',
      '百十五番の布がない。墓は、まだ掘りかけのままだ。',
      '残った札は百十三番だけ。ほかの2枚は、墓標に掛けてある。',
    ],
    { x: 979.6, y: 321.4, name: '番号の付いた遺体' },
  )
  worse(
    s,
    'market',
    1,
    { x: 961, y: 364.4 },
    [
      ['bloodVein', 0, 0, 0.3],
      ['corpseHeap', 5, 1, 0.4],
      ['stainD', -2, 1.6],
    ],
    [
      ['runner', -3, 0.6],
      ['runner', 3, -1.6],
      ['walker', 1, 2.4],
    ],
  )
  worse(
    s,
    'east',
    2,
    { x: 1012, y: 358.6 },
    [
      ['bloodVein', 0, 0, 1],
      ['bloodVein', 3, 2.4, 0.4],
      ['corpseHeap', -3, 2, 0.8],
    ],
    [
      ['ghoul', -1.6, 2.4, { routine: 'eat' }],
      ['ghoul', 2.6, -1.4],
      ['paired', 4, 0.8],
    ],
  )
  worse(
    s,
    'cloister',
    3,
    { x: 1003, y: 334 },
    [
      ['bloodVein', 0, 0, 0.2],
      ['bones', 2, 1.6, 0.7],
      ['stainC', -1.4, 1.4],
    ],
    [
      ['headless', 1.4, -1],
      ['armored', -2.4, 1],
      ['crawler', 3, 1.4],
    ],
  )
  things(s, [['candles', 978.4, 318, 0, { lit: true }]])
}
