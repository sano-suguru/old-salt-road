import { TAU } from '../../core/math.ts'
import type { Site } from '../site.ts'
import { along, verge } from '../lay/wayside.ts'
import { ground, type Op } from '../land.ts'

const q = Math.PI / 2
type Kit = readonly (readonly [
  part: string,
  a: number,
  b: number,
  turn?: number | undefined,
  up?: number | undefined,
])[]
type Camp = {
  who: string
  leg: number
  // 立つ所と向き。道に沿った向きと、道から右への距離。
  at: readonly [a: number, b: number, turn: number]
  // いる間だけの物、去った後に残る物、どちらでもある物。
  here?: Kit
  left?: Kit
  both?: Kit
  // 焚き火の所。いる間は燃え、去ると灰になる。
  fire?: readonly [a: number, b: number]
  when?: string
}
// 島の外から来た人の野営地。去った後も、灰や空の瓶が残り、通ったことが分かる。
function camp(s: Site, road: string, u: number, id: string, c: Camp) {
  const v = verge(s, road, u),
    [a, b, turn] = c.at
  const post = s.post(id, 'camp', '', v.at(a, b), {
    turn: v.turn + turn,
    data: { who: c.who, leg: c.leg },
    ...(c.when ? { when: c.when } : {}),
  })
  const lay = (kit: Kit = []) => {
    for (const [part, x, y, t = 0, up = 0] of kit)
      v.put(part, x, y, t, {
        lit: part === 'candles',
        ...(up && { z: s.ground(v.at(x, y).x, v.at(x, y).y) + up }),
      })
  }
  s.during(`lit/${post.id}`, () => {
    lay(c.here)
    if (c.fire) v.put('campfire', ...c.fire, 0, { lit: true })
  })
  s.during(`camp/${post.id}`, () => lay(c.both))
  s.during(`camp/${post.id}&!lit/${post.id}`, () => {
    lay(c.left)
    if (c.fire) v.put('campfireCold', ...c.fire)
  })
  return v
}
// 丈の高い草の中では、踏んで均してから荷を下ろしている。
const hearths = (
  [
    ['city-fortress', 0.5, 4.4],
    ['field-flower', 0.52, 4.6],
    ['field-flower', 0.2, 5],
    ['village-field', 0.17, -3.8],
    ['village-city', 0.41, -4],
    // 脱走兵の火の回り。
    ['city-fortress', 0.378, -7.4, 5],
    ['city-fortress', 0.396, -6, 3.4],
  ] as const
).map(([road, u, b, r = 2.8]) => {
  const { x, y, turn } = along(road, u)
  return { x: x - b * Math.sin(turn), y: y + b * Math.cos(turn), r }
})
export const trodden: Op[] = hearths.map((h) => ground.patch(h.x, h.y, h.r, 'earth', 1.6, 1.3))
// 人が踏み固めた所には、草木が生えない。
export const beaten = (x: number, y: number) =>
  hearths.some((h) => Math.hypot(h.x - x, h.y - y) < h.r)
export function camps(s: Site) {
  surveyor(s)
  monk(s)
  buyer(s)
  clerk(s)
}
function surveyor(s: Site) {
  // 歩いて測った所。布の付いた杭が、分かれ道と渡れる所を示す。
  for (const [road, u, side] of [
    ['ferry-village', 0.06, -2.2],
    ['ferry-village', 0.16, 2.2],
    ['ferry-village', 0.27, -2.2],
    ['ferry-village', 0.46, 2.2],
    ['ferry-village', 0.62, -2.2],
    ['ferry-village', 0.83, 2.2],
    ['village-city', 0.09, 2.6],
    ['village-field', 0.1, 2.2],
  ] as const)
    verge(s, road, u).put('surveyStake', 0, side, side)
  const tools: Kit = [
    ['tripod', 1.6, 1.4, 0.4],
    ['bedroll', -2.4, 0.8, 0.5],
    ['basket', -2.2, 1.9, 0.2],
  ]
  camp(s, 'ferry-village', 0.34, 'survey0', {
    who: 'surveyor',
    leg: 0,
    at: [0.2, 3.6, -q],
    here: tools.map(([p, a, b, t]) => [p, a, b + 3.4, t] as const),
    both: [
      ['surveyStake', 1.4, 2.6, 0.6],
      ['surveyStake', 3.8, 3.1, 2],
      ['surveyStake', -1.4, 2.5, 4],
    ],
    left: [
      ['cloth', 0.9, 4.3, 0.4],
      ['bottleEmpty', -1.7, 5, 1],
    ],
    fire: [-0.6, 5.1],
  })
  for (const [road, u, id, side] of [
    ['village-city', 0.5, 'survey1a', 1],
    ['village-field', 0.66, 'survey1b', 1],
    ['marsh-mine', 0.5, 'survey1c', 1],
  ] as const)
    camp(s, road, u, id, {
      who: 'surveyor',
      leg: 1,
      at: [0, 4 * side, -q * side],
      here: [
        ['bedroll', -0.5, 5 * side, 0.1],
        ['tripod', 2, 4.6 * side, 1],
      ],
      both: [
        ['surveyStake', 2.6, 2.6 * side, 0.6],
        ['surveyStake', -3, 2.8 * side, 3],
        ['bandage', 0.8, 4.9 * side, 0.4],
        ['stainB', 0.6, 4.5 * side, 0.4],
      ],
      left: [['bottleEmpty', -1.4, 4.4 * side, 1]],
      fire: [1.5, 5.7 * side],
    })
  // 描くのをやめた所。図面を火にくべている。
  for (const [road, u, id] of [
    ['city-fortress', 0.5, 'survey2a'],
    ['mine-forest', 0.46, 'survey2b'],
    ['field-flower', 0.52, 'survey2c'],
  ] as const)
    camp(s, road, u, id, {
      who: 'surveyor',
      leg: 2,
      at: [0, 4.4, 0.4],
      here: [['map', 0.7, 3.8, 0.6]],
      both: [
        ['surveyStake', 2.6, 4.9, 2],
        ['surveyStake', 2.9, 5.4, 4],
        ['surveyStake', 2.4, 5.7, 5],
        ['tripod', -1.8, 5.4, 0.9],
      ],
      left: [['charcoal', 0.6, 4.6, 0.2]],
      fire: [1.4, 4.3],
    })
  camp(s, 'ferry-village', 0.035, 'survey3a', {
    who: 'surveyor',
    leg: 3,
    at: [0, 3.2, Math.PI],
    here: [['bedroll', 1.2, 3.9, 0.3]],
    fire: [0.9, 2.6],
  })
  // 都の川岸の、舟着き場。
  const wharf = s.post('survey3b', 'camp', '', s.at(957.5, 388.4), {
    turn: q,
    data: { who: 'surveyor', leg: 3 },
  })
  s.during(`lit/${wharf.id}`, () => {
    s.put('campfire', 959, 389, { lit: true })
    s.put('bedroll', 955.8, 387.6, { turn: 0.3 })
  })
}
function monk(s: Site) {
  const wax: Kit = [
    ['candles', 0.7, 0, 0.3],
    ['offering', 1.1, 0.9, 1],
  ]
  const around = (b: number, kit: Kit): Kit => kit.map(([p, x, y, t]) => [p, x, y + b, t] as const)
  for (const [road, u, id] of [
    ['village-city', 0.125, 'monk0a'],
    ['village-field', 0.17, 'monk0b'],
  ] as const)
    camp(s, road, u, id, {
      who: 'monk',
      leg: 0,
      at: [0, -3.4, q],
      here: around(-3.6, [['bedroll', -1.4, -0.7, 0.4]]),
      both: around(-3.8, [['offering', 1.1, 0.3, 1]]),
      left: around(-3.8, [['candleItem', 0.5, 0.2, 0.4]]),
    })
  for (const [road, u, id] of [
    ['village-city', 0.41, 'monk1a'],
    ['village-field', 0.51, 'monk1b'],
    ['marsh-mine', 0.8, 'monk1c'],
  ] as const) {
    const v = camp(s, road, u, id, {
      who: 'monk',
      leg: 1,
      at: [0, -3.8, q],
      here: around(-4, wax),
      both: around(-4, [
        ['corpseCloth', -1.8, -0.6, 0.3],
        ['corpseCloth', -2.9, -0.4, 0.2],
      ]),
      left: around(-4, [['candleItem', 0.7, 0.1, 0.4]]),
    })
    s.post(`${id}/dead`, 'sign', '布を掛けた二人', v.at(-2.3, -3.7), {
      text: '並べて寝かせてある。どちらの手も、地面に触れるように置き直してある。',
      reach: 1.9,
      when: `camp/camp/road/${id}`,
    })
  }
  // 死者の輪の中で膝をつく。静かにしていれば、死者は祈りをやめない。
  for (const [road, u, id] of [
    ['field-marsh', 0.61, 'monk2a'],
    ['city-fortress', 0.25, 'monk2b'],
    ['mine-forest', 0.72, 'monk2c'],
  ] as const) {
    const v = camp(s, road, u, id, {
      who: 'monk',
      leg: 2,
      at: [0, -5.2, 0],
      here: around(-5.2, wax),
      left: around(-5.2, [['offering', 1.1, 0, 1]]),
    })
    s.during(`lit/camp/road/${id}`, () => {
      for (let i = 0; i < 5; i++) {
        const a = 0.9 + (i / 5) * TAU * 0.86,
          r = 2.5 + 0.4 * (i % 2),
          p = v.at(1 + Math.cos(a) * r, -5.2 + Math.sin(a) * r)
        s.seat(
          `${id}/pray${i}`,
          i % 3 ? 'walker' : 'crawler',
          { ...p, turn: v.turn + a + Math.PI },
          { routine: 'pray' },
        )
      }
    })
  }
  // 大聖堂の正面。床が開いた後に着く。
  s.post('monk3', 'camp', '', s.at(989.2, 355.6), { turn: q, data: { who: 'monk', leg: 3 } })
  s.during('lit/camp/road/monk3', () => {
    s.put('candles', 988.2, 355, { lit: true })
    s.put('offering', 990.3, 354.9, { turn: 0.5 })
  })
}
const empties = (n: number): Kit =>
  Array.from({ length: n }, (_, i) => [
    'bottleEmpty',
    -1.6 + 0.62 * i + 0.3 * Math.sin(i * 5),
    0.6 * Math.sin(i * 2.3),
    i * 1.7,
  ])
function buyer(s: Site) {
  const stock: Kit = [
    ['barrel', -1.2, 0.9, 0],
    ['crate', -2.2, 0.4, 0.3],
    ['bottleBlood', -2.2, 0.4, 0, 0.78],
  ]
  const shift = (b: number, kit: Kit): Kit => kit.map(([p, x, y, t, up]) => [p, x, y + b, t, up])
  // 村の門の外。通る人に声を掛けられる所で店を広げる。
  camp(s, 'village-city', 0.05, 'buyer0', {
    who: 'buyer',
    leg: 0,
    at: [0, 3.6, -q],
    here: [...shift(4, stock), ['handcart', 2, 4.8, 0.3]],
    left: shift(4.4, empties(3)),
    fire: [1.1, 5.9],
  })
  for (const [road, u, id] of [
    ['village-city', 0.71, 'buyer1a'],
    ['field-marsh', 0.4, 'buyer1b'],
    ['mine-forest', 0.3, 'buyer1c'],
  ] as const)
    camp(s, road, u, id, {
      who: 'buyer',
      leg: 1,
      at: [0, 3.8, -q],
      here: shift(4.2, stock),
      both: shift(4.9, empties(5)),
      left: [['stainB', 0.2, 4.4, 1]],
      fire: [1.4, 5.4],
    })
  // 光を嫌い、火を焚かなくなる。
  for (const [road, u, id] of [
    ['city-fortress', 0.7, 'buyer2a'],
    ['marsh-mine', 0.29, 'buyer2b'],
    ['field-flower', 0.2, 'buyer2c'],
  ] as const)
    camp(s, road, u, id, {
      who: 'buyer',
      leg: 2,
      at: [0, 4.6, -q],
      here: [['barrel', -1.1, 5.4, 0]],
      both: [...shift(5.2, empties(9)), ['stainC', 0.3, 4.4, 0.6], ['campfireCold', 1.8, 5.8]],
    })
  // 血のにじむ所に座り込み、根を張る。薬が効いた時は、舟着き場で待つ。
  for (const [road, u, id, side] of [
    ['ferry-village', 0.56, 'buyer3a', 1],
    ['city-fortress', 0.2, 'buyer3b', 1],
  ] as const)
    camp(s, road, u, id, {
      who: 'buyer',
      leg: 3,
      at: [0, 4.2 * side, -q * side],
      both: [
        ...shift(4.6 * side, empties(11)),
        ['bloodVein', 0, 4.4 * side, 0.4],
        ['bloodVein', 0.4, 4.8 * side, 2.2],
        ['stainD', 0, 4.2 * side, 0.6],
      ],
      when: '!buyerCured',
    })
  const quay = s.post('buyer3c', 'camp', '', s.at(937, 388), {
    turn: q,
    data: { who: 'buyer', leg: 3 },
    when: 'buyerCured',
  })
  s.during(`lit/${quay.id}`, () => {
    s.put('sack', 935.8, 387.4, { turn: 0.4 })
    s.put('campfire', 938.6, 388.8, { lit: true })
  })
}
function clerk(s: Site) {
  // 通りの溝に落ちた首。声がするまで、誰も気づかない。
  const p = s.post('clerk0', 'camp', '', s.at(936.6, 350.8), {
    turn: 0.9,
    reach: 1.9,
    data: { who: 'clerk', leg: 0 },
  })
  s.during(`camp/${p.id}`, () => {
    s.put('hat', 937.3, 351.5, { turn: 0.8 })
    s.put('stainB', 936.4, 350.6)
    s.put('note', 936, 351.6, { turn: 0.4 })
  })
}
