import { bodies, print, worse } from '../../lay/change.ts'
import { things } from '../../lay/outside.ts'
import { lives } from './lives.ts'
import type { Site } from '../../site.ts'

const quarter = Math.PI / 2
// 日が経った後と、楔を打った後の村。何が起きたかは、並べた跡から考えてもらう。
export function later(s: Site) {
  // 墓の前に、時々人影が立つ。
  s.post('shade', 'shade', '', s.at(462.2, 222.6))
  const home = (part: string) => s.houses.find((h) => h.item.part === part)!
  mornings(s, home)
  lives(s)
  // 楔を打つたびに、村を囲む柵と墓地が荒れる。
  worse(
    s,
    'south',
    1,
    { x: 424, y: 292 },
    [
      ['bloodVein', 0, 0.4, 0.2],
      ['palisadeBroken', -3.4, -2.2, 0.5],
      ['stainC', 1.4, -1.8],
      ['corpseCloth', 3.6, 1.2, 0.7],
    ],
    [
      ['walker', 3, -1],
      ['crawler', -2.6, 1.4],
    ],
  )
  worse(
    s,
    'west',
    2,
    { x: 383, y: 253 },
    [
      ['bloodVein', 0, 0, 1.1],
      ['bloodVein', 1.8, 3.2, 1.4],
      ['fenceBroken', 3.4, -2.2, 0.8],
      ['corpseHeap', -2.6, 1.6, 0.4],
      ['stainD', -1.4, 2.8],
    ],
    [
      ['hound', -2, -1.6],
      ['hound', -3.4, 0.4],
      ['runner', 0.8, -3],
    ],
  )
  worse(
    s,
    'yard',
    3,
    { x: 467, y: 218.6 },
    [
      ['bloodVein', 0, 0, 0.3],
      ['graveOpen', -3.4, -2, 0.4],
      ['graveOpen', 2.6, -2.4, -0.2],
      ['bloodCrystal', 1.6, 0.9, 0.4],
      ['stainD', -1.6, 1],
    ],
    [
      ['walker', -2.4, 0.2, { routine: 'pray' }],
      ['walker', 1.8, -1, { routine: 'pray' }],
      ['ghoul', -4.4, -0.6, { routine: 'eat' }],
    ],
  )
}
function mornings(s: Site, home: (part: string) => Site['houses'][number]) {
  const farm = home('houseF'),
    weaver = home('houseC'),
    ruin = home('houseRuin'),
    till = home('houseA'),
    inn = home('houseB'),
    physic = home('physic')
  const lay = s.seats.find((v) => v.id.endsWith('weaver/lying'))!
  // 機織りの床で倒れていた人が、朝には井戸の列の終わりに並んでいる。
  s.shift('weaver', lay.x, lay.y, { days: 1 }, () => {
    s.put('stainC', lay.x, lay.y, { z: lay.z })
    s.post('later/weaver', 'sign', '床の跡', lay, {
      text: '人が倒れていた形に、埃が抜けている。裸足の跡が、戸へ向かっている。',
      reach: 1.8,
    })
    s.seat(
      'later/queue',
      'walker',
      { ...s.at(403.4, 244.4), turn: 3 },
      { routine: 'queue', same: lay.id },
    )
  })
  // 誰もいない家の壁から始まり、数日で広場まで届く。
  s.shift('print1', 418, 209, { days: 1 }, () => print(s, ruin.doors[0]!, 1.7, 1.3))
  s.shift('print2', 408, 230, { days: 2 }, () => {
    print(s, farm.doors[0]!, -1.35, 1.35)
    print(s, farm.doors[0]!, 1.5, 1.1)
    print(s, weaver.doors[0]!, 1.25, 1.4)
  })
  s.shift('print3', 430, 236, { days: 4 }, () => {
    print(s, physic.doors[0]!, 1.7, 1.4)
    print(s, inn.doors[0]!, -1.5, 1.4)
    print(s, inn.doors[1]!, 1.3, 1.2)
    print(s, home('smithy').doors[1]!, 1.4, 1.3)
    s.post('later/print', 'sign', '壁の跡', s.at(427, 229.8), {
      text: '五本の指の跡だ。広げた手が、肩幅より大きい。どの家の跡も、指の開き方まで同じだ。',
      reach: 1.8,
    })
  })
  // 農家の窓。内側から板が打たれるが、出入りした跡がない。
  const panes = farm.doors.filter((d) => d.kind === 'window')
  s.shift('farm', 408, 227, { days: 2, boards: panes.map((d) => d.id) }, () => {
    s.put('candles', farm.rooms[2]!.cx, farm.rooms[2]!.cy + 0.7, {
      z: farm.rooms[2]!.z,
      lit: true,
    })
    s.post('later/farm', 'sign', '農家の窓', s.at(406.2, 230.2), {
      text: '窓は、内側から板を打ってある。釘の頭はまだ光っている。中の床に、足跡は増えていない。',
      reach: 1.8,
    })
  })
  // 畑の案山子が、少しずつ家へ近づく。
  const near = s.shift('scare1', 402, 255, { days: 2 }),
    close = s.shift('scare2', 402, 240, { days: 4 })
  s.put('scarecrow', 404.2, 258.2, { turn: 0.5, when: `!${near}&!${close}` })
  s.put('scarecrow', 399.6, 252.8, { turn: -2, when: `${near}&!${close}` })
  s.during(close, () => {
    s.put('scarecrow', 398.4, 237.4, { turn: -1.8 })
    s.post('later/scare', 'sign', '案山子', s.at(398.4, 237.4), {
      text: '立てた跡のない所に立っている。棒の先に、畑の泥が付いたままだ。',
      reach: 1.8,
    })
    print(s, till.doors[0]!, -1.2, 1.2)
  })
  // 食卓に着いていた人が、ある朝、向かいの二階家の戸を見て立っている。
  const table = s.seats.find((v) => v.id.endsWith('barred/table'))!
  s.shift('barred', table.x, table.y, { days: 3 }, () => {
    s.post(
      'later/barred',
      'sign',
      '引いたままの椅子',
      { ...table, x: table.x, y: table.y },
      {
        text: '食卓に、手を付けていない皿が一つ増えている。閂は、内側から掛かったままだ。',
        reach: 1.7,
      },
    )
    s.seat(
      'later/watcher',
      'walker',
      { ...s.at(445.4, 238.6), turn: 0.8 },
      { routine: 'stand', same: table.id },
    )
  })
  // 墓地に並べた遺体。数が減っても、残りは動いていない。
  bodies(
    s,
    'yard',
    [
      [459.4, 229.4, 0.2],
      [459.6, 230.8, 0.1],
      [459.3, 232.2, 0.25],
    ],
    [1, 3],
    [
      '布を掛けた遺体が3つ。横に、墓穴を掘りかけた跡がある。',
      '遺体は2つ。草が、もう1人分だけ寝ている。',
      '遺体は1つ。布の端が、内側から握られている。',
    ],
    { x: 460.8, y: 230.8, name: '布を掛けた遺体' },
  )
  s.shift('graves', 467, 226, { days: 5 }, () => {
    things(s, [
      ['graveOpen', 463.6, 219.6, 0.3],
      ['spade', 465.4, 219.4, 1.2],
      ['bucket', 462.2, 220.4, 0],
    ])
    s.post('later/hole', 'sign', '新しい墓穴', s.at(463.6, 220.6), {
      text: '長さを測る縄が、穴の縁に置いてある。縄の結び目は、あなたの背丈と同じだ。',
      reach: 2,
    })
  })
  s.put('stool', 446.6, 239, { turn: quarter, when: 'shift/village/barred' })
}
