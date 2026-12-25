import type { CavePlan } from '../../cave.ts'
import { curved } from '../../land.ts'
import { things } from '../../lay/outside.ts'
import type { Region } from '../../region.ts'
import type { Site } from '../../site.ts'

const quarter = Math.PI / 2
// 心臓。都の地下から、血管の道、採血場、骨の回廊を下りて、脈打つ広間へ着く。
// 広間へは、弁を抜ける骨の道と、血に浸かって回り込む道の二つがある。
export const core = { x: 1000, y: 385 }
export const seat = { x: 1000, y: 396.5 }
const road = [
  { x: 958, y: 443 },
  { x: 955.5, y: 434 },
  { x: 961, y: 427 },
  { x: 971, y: 422 },
]
const spine = [
  { x: 984, y: 420 },
  { x: 993, y: 423 },
  { x: 1000, y: 419 },
]
const neck = [
  { x: 1002, y: 414 },
  { x: 1000, y: 409 },
  { x: 1000, y: 403 },
]
const stream = [
  { x: 976, y: 416 },
  { x: 972.5, y: 405 },
  { x: 976, y: 394 },
  { x: 985, y: 387 },
]
// 道の途中の点と、そこでの向き。
function on(path: readonly { x: number; y: number }[], u: number) {
  const p = curved(path, 0.5),
    i = Math.min(p.length - 2, Math.floor(u * (p.length - 1))),
    a = p[i]!,
    b = p[i + 1]!
  return { x: a.x, y: a.y, turn: Math.atan2(b.y - a.y, b.x - a.x) }
}
// 鼓動で開き、しばらくすると閉じる弁。血が流れる順に、少しずつ遅れて動く。
export const valves = [
  { id: 'shutA', ...on(road, 0.46), late: 0 },
  { id: 'shutB', ...on(neck, 0.4), late: 0.5 },
  { id: 'shutC', ...on(stream, 0.42), late: 0.9 },
] as const
export const plan: CavePlan = {
  id: 'heart',
  name: '心臓への道',
  region: 'heart',
  look: 'heart',
  wall: 'flesh',
  floor: 'flesh',
  tall: 3.4,
  chambers: [
    { name: '大聖堂の地下', x: 958, y: 446, w: 7.4, d: 6, z: -4, wall: 'bone', floor: 'bone' },
    { name: '採血場', x: 977, y: 420.5, w: 14, d: 10, z: -9, wall: 'bone', floor: 'tile' },
    { name: '古い採取坑', x: 965, y: 439, w: 5.4, d: 4.6, z: -8, round: true, wall: 'rock' },
    { name: '骨の広間', x: 1003, y: 416.5, w: 10, d: 7, z: -10.5, wall: 'bone', floor: 'bone' },
    { name: '人の跡', x: 996, y: 431.5, w: 6.4, d: 5, z: -10, round: true, wall: 'bone' },
    { name: '脈打つ広間', x: 1000, y: 387, w: 35, d: 33, z: -12, round: true },
  ],
  galleries: [
    { path: road, wide: 3.2, z0: -4, z1: -9 },
    {
      path: [
        { x: 974, y: 424.5 },
        { x: 972, y: 432 },
        { x: 967, y: 437.5 },
      ],
      wide: 1.8,
      z0: -9,
      z1: -8,
      wall: 'rock',
      floor: 'rock',
    },
    { path: spine, wide: 4, z0: -9, z1: -10.5, wall: 'bone', floor: 'bone' },
    {
      path: [
        { x: 993, y: 423 },
        { x: 995, y: 429 },
      ],
      wide: 1.7,
      z0: -9.8,
      z1: -10,
      wall: 'bone',
      floor: 'bone',
    },
    { path: neck, wide: 3.2, z0: -10.5, z1: -12 },
    { path: stream, wide: 2.9, z0: -9.1, z1: -12 },
  ],
  patches: [
    { x: 981, y: 423, r: 1.8, what: 'gore' },
    { x: 975, y: 417.6, r: 1.6, what: 'gore' },
  ],
  water: curved(stream, 2)
    .slice(2, -1)
    .map((p) => ({ x: p.x, y: p.y, r: 2.2, level: 0, deep: 0.5 })),
}
export const heart: Region = {
  id: 'heart',
  name: '',
  look: 'heart',
  reach: 0,
  ground: () => [],
  caves: () => [plan],
  lay(s) {
    s.under('heart', () => {
      descent(s)
      bleeding(s)
      bones(s)
      camp(s)
      chamber(s)
      for (const v of valves) {
        const turn = v.turn + quarter
        s.put('valve', v.x, v.y, { turn, when: v.id })
        s.put('valveOpen', v.x, v.y, { turn, when: `!${v.id}` })
      }
    })
    // 4本の楔を打ち終えるまで、口は開かない。
    s.during('heartOpen', () => {
      const { gate, shaft } = mouths(s)
      s.pass('gate', '裂けた床石の下の段', { ...s.at(958, 450), turn: quarter }, gate)
      s.pass('shaft', '古い採取坑への縦穴', { ...s.at(966, 440), turn: 0 }, shaft)
    })
  },
}
// 大聖堂の地下と、地下水路の奥。
export function mouths(s: Site) {
  const layer = s.survey.caves.findIndex((c) => c.plan.id === 'heart') + 1
  const at = (x: number, y: number) => ({ layer, x, y, z: s.ground(x, y, layer) })
  return { gate: { ...at(958, 447.4), turn: -quarter }, shaft: { ...at(964.4, 440), turn: 0 } }
}
const arches = (s: Site, path: readonly { x: number; y: number }[], list: readonly number[]) => {
  for (const u of list) {
    const p = on(path, u)
    s.put('veinArch', p.x, p.y, { turn: p.turn + quarter })
  }
}
function descent(s: Site) {
  things(s, [
    ['ossuaryWall', 956, 443.6, 0],
    ['candles', 960.6, 444.2, 0, { lit: true }],
    ['bones', 955.2, 447.6, 0.7],
    ['skulls', 961, 448, 0.4],
  ])
  arches(s, road, [0.12, 0.27, 0.66, 0.84])
  s.post('gate', 'sign', '裂けた床石', s.at(955.4, 445.6), {
    text: '床石の下は、土ではない。温かく、息をするように上下している。',
  })
  s.post('valve', 'sign', '閉じる弁', s.at(957.3, 435.6), {
    text: '鼓動が響くと開き、すぐに閉じる。挟まれた腕が、指を開いたまま残っている。',
    reach: 1.8,
  })
  s.seat('leech1', 'leech', s.at(963.6, 425.4))
}
// 国が血を採っていた場所。桶と帳面が、逃げ出した時のまま残る。
function bleeding(s: Site) {
  things(s, [
    ['bloodPump', 981.6, 417.4, 0, { lit: true }],
    ['bloodTrough', 979, 423.4, 0],
    ['barrel', 983, 423.6, 0],
    ['barrel', 982.2, 424.4, 0],
    ['crate', 971.4, 424, 0.2],
    ['desk', 971.6, 418.2, quarter],
    ['corpseCloth', 973.4, 422.6, 0.4],
    ['corpseHeap', 983, 419.4, 0.3],
    ['brazier', 976.6, 421.4, 0, { lit: true }],
  ])
  s.store('desk', '採取局の机', s.at(971.6, 418.2), {
    fixed: ['bloodVial*2', 'coin*12'],
    reach: 1.8,
  })
  s.store('stock', '薬の箱', s.at(971.4, 424), { fixed: ['bandage*3', 'salve', 'torch*2'] })
  s.post('tally', 'sign', '採取量の札', s.at(979, 422.2), {
    text: '「楔を緩める前　日に40桶。抜いた後　日に600桶」。最後の行には「止まらない」とだけある。',
    reach: 2,
  })
  s.post('stream', 'sign', '血の流れる口', s.at(975, 417), {
    text: '膝まで、神の血が流れている。広間の裏へ続く。長く浸かれば、体が変わる。',
    reach: 1.8,
  })
  s.seat('swollen1', 'bloated', { ...s.at(980.4, 418.6), turn: 0 }, { routine: 'carry' })
  s.seat('swollen2', 'bloated', { ...s.at(973, 420), turn: quarter }, { routine: 'carry' })
  s.seat('leech2', 'leech', s.at(973.4, 408))
  s.seat('leech3', 'leech', s.at(975, 397))
  s.seat('worm', 'bowel', { ...s.at(989, 421.6), turn: 0 })
}
// 胸の方を向いて祈る死者の列。足音を立てなければ、間を抜けられる。
function bones(s: Site) {
  for (const u of [0.1, 0.42, 0.78]) {
    const p = on(spine, u)
    s.put(
      'boneArcade',
      p.x + Math.cos(p.turn - quarter) * 1.8,
      p.y + Math.sin(p.turn - quarter) * 1.8,
      {
        turn: p.turn,
      },
    )
  }
  things(s, [
    ['ossuaryWall', 1003, 413.6, 0],
    ['ossuaryWall', 1006.6, 415, quarter],
    ['skulls', 999.4, 419, 0.3],
    ['candles', 1005.4, 419, 0, { lit: true }],
  ])
  ;[
    [999.4, 415.2],
    [1000.4, 417.4],
    [1002.2, 415.6],
    [1003.6, 417.8],
    [1004.8, 415.4],
    [1005.8, 417.2],
    [1002, 418.8],
    [996.6, 420.2],
    [989.4, 420.4],
  ].forEach(([x, y], i) =>
    s.seat(
      `kneel${i}`,
      i % 4 === 3 ? 'headless' : 'walker',
      { ...s.at(x!, y!), turn: Math.atan2(core.y - y!, core.x - x!) },
      { mood: 'fixed', routine: 'pray' },
    ),
  )
}
function camp(s: Site) {
  s.put('elseCamp', 996.4, 431.4, { turn: 0.2, lit: true })
  s.put('candles', 994.4, 432.6, { lit: true })
  s.post('elsa8', 'note', 'エルゼの書き置き', s.at(995, 432.4), {
    data: { note: 'elsa8' },
    reach: 1.7,
  })
  s.post('camp', 'bed', '敷いたままの毛布', s.at(997.2, 432), { reach: 1.5 })
  s.store('camp', '残された荷', s.at(997.6, 430.4), {
    fixed: ['bread*2', 'waterskin', 'bandage*2', 'candle*2', 'firepot*2'],
  })
}
function chamber(s: Site) {
  for (const name of ['heartMassA', 'heartMassB', 'heartMassC', 'heartMassD'])
    s.put(name, core.x, core.y, { lit: true })
  // 骨の囲い。手前と、血の流れる西の側だけが開いている。
  for (let i = 0; i < 8; i++) {
    const turn = (i * Math.PI) / 4
    if (i === 2 || i === 4) {
      s.put('heartRibsOpen', core.x, core.y, { turn })
    } else s.put('heartRibs', core.x, core.y, { turn })
  }
  // 四本の楔の先。上は天井の闇に消えるので、暗い奥の側へ寄せる。
  for (const [x, y] of [
    [986, 379],
    [993, 374],
    [1007, 374],
    [1014, 379],
  ] as const)
    s.put('stakeRoot', x, y, { turn: Math.atan2(core.y - y, core.x - x) })
  s.put('wardenSeat', 1007.5, 400, { turn: 0.4 })
  s.put('heartVein', 1000, 371.6, {})
  s.put('heartVein', 1012, 374.4, { turn: 1 })
  s.zone('hall', 1000, 387, 17, { wide: true })
  s.seat('warden', 'warden', { ...s.at(seat.x, seat.y), turn: quarter })
  // 両手を当てられるのは、守るものがいない時か、裏から回り込んだ時だけ。
  s.post('behind', 'act', '心臓の裏', s.at(core.x - 6.1, core.y), {
    reach: 2,
    when: '!wardenDown',
    data: {
      verb: '両手を心臓に当てる',
      time: 150,
      sets: { wardenDown: 1, calmed: 1 },
      sound: 'awaken',
      say: '手の下で、鼓動が一つ遅れた。守るものが、膝をついて動かなくなった',
    },
  })
  s.during('wardenDown', () => {
    s.post('choose', 'core', '心臓', s.at(core.x, core.y + 6.2), { reach: 2.6 })
    s.post('chooseWest', 'core', '心臓', s.at(core.x - 6.1, core.y), { reach: 2.2 })
  })
}
