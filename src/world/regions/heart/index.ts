import { arc, bow } from '../../../art/forms/heart-prayer.ts'
import type { CavePlan } from '../../cave.ts'
import { curved } from '../../land.ts'
import { things } from '../../lay/outside.ts'
import { beside, core, gather, palms } from './mains.ts'
import type { Region } from '../../region.ts'
import type { Site } from '../../site.ts'

const quarter = Math.PI / 2
// 心臓。都の地下から、血管の道、採血場、骨の回廊を下りて、脈打つ広間へ着く。
// 広間へは、弁を抜ける骨の道と、血に浸かって回り込む道の二つがある。
export const seat = { x: core.x, y: core.y + 13.5 }
const road = [
  { x: 997, y: 325 },
  { x: 994.5, y: 316 },
  { x: 1000, y: 309 },
  { x: 1010, y: 304 },
]
const spine = [
  { x: 1023, y: 302 },
  { x: 1032, y: 305 },
  { x: 1039, y: 301 },
]
const neck = [
  { x: 1041, y: 296 },
  { x: 1039, y: 291 },
  { x: 1039, y: 286 },
]
const stream = [
  { x: 1015, y: 298 },
  { x: 1009, y: 287 },
  { x: 1010.5, y: 274 },
  { x: 1020.5, y: 265.4 },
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
    { name: '大聖堂の地下', x: 997, y: 328, w: 7.4, d: 6, z: -4, wall: 'bone', floor: 'bone' },
    { name: '採血場', x: 1016, y: 302.5, w: 14, d: 10, z: -9, wall: 'bone', floor: 'tile' },
    { name: '古い採取坑', x: 1004, y: 321, w: 5.4, d: 4.6, z: -8, round: true, wall: 'rock' },
    { name: '骨の広間', x: 1042, y: 298.5, w: 10, d: 7, z: -10.5, wall: 'bone', floor: 'bone' },
    {
      name: '人の跡',
      x: 1035,
      y: 313.5,
      w: 6.4,
      d: 5,
      z: -10,
      round: true,
      wall: 'bone',
      floor: 'tile',
    },
    { name: '脈打つ広間', x: 1039, y: 266.5, w: 41, d: 41, z: -12, round: true },
  ],
  galleries: [
    { path: road, wide: 3.2, z0: -4, z1: -9 },
    {
      path: [
        { x: 1013, y: 306.5 },
        { x: 1011, y: 314 },
        { x: 1006, y: 319.5 },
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
        { x: 1032, y: 305 },
        { x: 1034, y: 311 },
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
    { x: 1020, y: 305, r: 1.8, what: 'gore' },
    { x: 1014, y: 299.6, r: 1.6, what: 'gore' },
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
        // 挟まれた者の腕。どこで閉じるかを、床で知らせる。
        if (v.id === 'shutC') continue
        const [c, d] = [Math.cos(v.turn), Math.sin(v.turn)]
        s.put('deadArm', v.x - c * 1.2 + d * 0.5, v.y - d * 1.2 - c * 0.5, { turn: v.turn })
        s.put('deadArm', v.x + c * 1.3 - d * 0.8, v.y + d * 1.3 + c * 0.8, { turn: v.turn + 2 })
      }
    })
  },
}
// 都の側から入る二つの口。4本の楔を打ち終えるまで、都の側が開かない。
export function mouths(s: Site) {
  const layer = s.survey.caves.findIndex((c) => c.plan.id === 'heart') + 1
  const at = (x: number, y: number) => ({ layer, x, y, z: s.ground(x, y, layer) })
  return { gate: { ...at(997, 329.4), turn: -quarter }, shaft: { ...at(1003.4, 322), turn: 0 } }
}
const arches = (s: Site, path: readonly { x: number; y: number }[], list: readonly number[]) => {
  for (const u of list) {
    const p = on(path, u)
    s.put('veinArch', p.x, p.y, { turn: p.turn + quarter })
  }
}
function descent(s: Site) {
  things(s, [
    ['ossuaryWall', 993.7, 328, quarter],
    ['candles', 999.6, 326.2, 0, { lit: true }],
    ['bones', 995.6, 330.3, 0.7],
    ['skulls', 1000, 330, 0.4],
  ])
  arches(s, road, [0.12, 0.27, 0.66, 0.84])
  s.post('gate', 'sign', '裂けた床石', s.at(994.4, 327.6), {
    text: '床石の下は、土ではない。温かく、息をするように上下している。',
  })
  s.post('valve', 'sign', '閉じる弁', s.at(996.3, 317.6), {
    text: '鼓動が響くと開き、すぐに閉じる。挟まれた腕が、指を開いたまま残っている。',
    reach: 1.8,
  })
  // 血吸い虫が火を避けることを、虫に会う前に知らせる。
  const p = on(road, 0.58),
    x = p.x - Math.sin(p.turn) * 0.9,
    y = p.y + Math.cos(p.turn) * 0.9
  s.put('stainD', x, y, {})
  s.put('bones', x, y, { turn: 0.5 })
  s.store('burnt', '松明を握った骨', s.at(x, y), { fixed: ['torch*2'], reach: 1.6 })
  s.post('burnt', 'sign', '床の焦げ跡', s.at(x + 0.4, y + 0.5), {
    text: '燃え尽きた松明の周りに、丸く虫の死骸が積もっている。火の届いた内側には、一匹もいない。',
    reach: 1.8,
  })
  // 火鉢の周りを、虫が一定の間を空けて回っている。
  const fire = { x: p.x - Math.sin(p.turn) * 0.5, y: p.y + Math.cos(p.turn) * 0.5 }
  s.put('brazier', fire.x, fire.y, { lit: true })
  for (const [i, a] of [0.4, 2.5, 4.6].entries())
    s.seat(
      `ember/leech${i + 1}`,
      'leech',
      s.at(fire.x + Math.cos(a) * 2.6, fire.y + Math.sin(a) * 2.6),
    )
}
// 国が血を採っていた場所。桶と帳面が、逃げ出した時のまま残る。
function bleeding(s: Site) {
  things(s, [
    ['bloodPump', 1020.6, 299.4, 0, { lit: true }],
    ['bloodTrough', 1018, 305.4, 0],
    ['barrel', 1022, 305.6, 0],
    ['barrel', 1021.2, 306.4, 0],
    ['crate', 1010.4, 306, 0.2],
    ['desk', 1010.6, 300.2, quarter],
    ['corpseCloth', 1012.4, 304.6, 0.4],
    ['corpseHeap', 1022, 301.4, 0.3],
    ['brazier', 1015.6, 303.4, 0, { lit: true }],
  ])
  s.store('desk', '採取局の机', s.at(1010.6, 300.2), {
    fixed: ['bloodVial*2', 'coin*12'],
    reach: 1.8,
  })
  s.store('stock', '薬の箱', s.at(1010.4, 306), { fixed: ['bandage*3', 'salve', 'torch*2'] })
  // 墓守とは戦わずに済むことを、会う前に知らせる。
  s.post('shift', 'sign', '当番の書き置き', s.at(1009.6, 302.4), {
    text: '「骨を着た番人は、今日も広間を歩いている。足は遅い。見習いが一人、血の口から裏へ入り、心臓に両手を当て続けた。番人は膝をつき、もう誰も追わなかったそうだ」',
    reach: 1.6,
  })
  s.post('tally', 'sign', '採取量の札', s.at(1018, 304.2), {
    text: '「楔を緩める前　日に40桶。抜いた後　日に600桶」。最後の行には「止まらない」とだけある。',
    reach: 2,
  })
  s.post('stream', 'sign', '血の流れる口', s.at(1014, 299), {
    text: '膝まで、神の血が流れている。広間の裏へ続く。長く浸かれば、体が変わる。',
    reach: 1.8,
  })
  s.seat('swollen1', 'bloated', { ...s.at(1019.4, 300.6), turn: 0 }, { routine: 'carry' })
  s.seat('swollen2', 'bloated', { ...s.at(1012, 302), turn: quarter }, { routine: 'carry' })
  s.seat('leech2', 'leech', s.at(1010.2, 290))
  s.seat('leech3', 'leech', s.at(1010, 277))
  s.seat('worm', 'bowel', { ...s.at(1028, 303.6), turn: 0 })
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
    ['ossuaryWall', 1045, 295.5, 0],
    ['skulls', 1038.4, 301, 0.3],
    ['candles', 1044.4, 301, 0, { lit: true }],
  ])
  ;[
    [1038.4, 297.2],
    [1039.4, 299.4],
    [1041.2, 297.6],
    [1042.6, 299.8],
    [1043.8, 297.4],
    [1044.8, 299.2],
    [1041, 300.8],
    [1035.6, 302.2],
    [1028.4, 302.4],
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
  // 広間へ行っている間に、灯りが消える。
  const cold = s.shift('camp', 1035, 313.5, { days: 1, r: 14 })
  s.put('elseCamp', 1035.4, 313.4, { turn: 0.2, lit: true })
  s.put('candles', 1033.4, 314.6, { lit: true, when: `!${cold}` })
  s.during(cold, () => {
    s.put('candles', 1033.4, 314.6, {})
    s.put('stainA', 1036.6, 315, {})
    s.post('cold', 'sign', '消えた灯り', s.at(1033.6, 314), {
      text: '蝋燭は、半分残して消してある。毛布は、あなたが来た時より丁寧に畳んである。',
      reach: 1.5,
    })
  })
  s.post('paving', 'sign', '敷石', s.at(1033.6, 310.8), {
    text: '手前の床は、下から何度も突き上げられて割れている。石を敷いた部屋の中には、その跡がない。',
    reach: 1.4,
  })
  s.post('elsa8', 'note', 'エルゼの書き置き', s.at(1034, 314.4), {
    data: { note: 'elsa8' },
    reach: 1.7,
  })
  s.post('camp', 'bed', '敷いたままの毛布', s.at(1036.2, 314), { reach: 2 })
  s.store('camp', '残された荷', s.at(1036.6, 312.4), {
    fixed: ['bread*2', 'waterskin', 'bandage*2', 'candle*2', 'firepot*2'],
  })
}
// 広間の外側。心臓を拝んだ人々の敷石と供物の台が、壁際に残る。墓守が歩く輪はふさがない。
const hall = plan.chambers.at(-1)!
function prayers(s: Site) {
  // 敷石は心臓を中心に弧を描く。血の流れる西の側は、床に呑まれている。
  for (const [i, k] of [-5, -3, 0, 1, 2, 3, 5].entries()) {
    const a = quarter - k * arc
    s.put(
      i % 2 ? 'prayerFloorB' : 'prayerFloorA',
      core.x + Math.cos(a) * bow,
      core.y + Math.sin(a) * bow,
      {
        turn: a + Math.PI,
      },
    )
  }
  // 壁に沿った角度（度）と、壁からの距離。
  const rim = (
    part: string,
    deg: number,
    gap: number,
    o: { lit?: boolean; turn?: number } = {},
  ) => {
    const a = (deg * Math.PI) / 180,
      r = hall.w / 2 - gap,
      x = hall.x + Math.cos(a) * r,
      y = hall.y + Math.sin(a) * r
    s.put(part, x, y, {
      turn: Math.atan2(core.y - y, core.x - x) + (o.turn ?? 0),
      ...(o.lit ? { lit: true } : {}),
    })
  }
  for (const deg of [114, 148, 24, 338]) rim('prayerAltarLit', deg, 1.5, { lit: true })
  for (const deg of [215, 300]) rim('prayerAltar', deg, 1.5)
  for (const deg of [125, 160, 12, 34, 227]) rim('kneelers', deg, 2.1)
  for (const deg of [137, 0, 206, 290]) rim('ossuaryWall', deg, 0.9, { turn: quarter })
  for (const deg of [104, 72, 350, 240]) rim('skulls', deg, 1.2)
}
function chamber(s: Site) {
  for (const name of ['heartMassA', 'heartMassB', 'heartMassC', 'heartMassD'])
    s.put(name, core.x, core.y, { lit: true })
  // 骨の囲い。血の流れ込む西の側だけが開いていて、墓守が倒れると手前も崩れる。
  for (let i = 0; i < 8; i++) {
    const turn = (i * Math.PI) / 4
    if (i === 3) continue
    if (i === 4) s.put('heartGate', core.x, core.y, { turn, lit: true })
    else if (i === 2) {
      s.put('heartRibs', core.x, core.y, { turn, when: '!sextonDown' })
      s.put('heartRibsOpen', core.x, core.y, { turn, when: 'sextonDown' })
    } else s.put('heartRibs', core.x, core.y, { turn })
  }
  const at = beside(5.15)
  s.put('heartMourners', at.x, at.y, { turn: palms.turn })
  // 四本の楔の先。上は天井の闇に消えるので、暗い奥の側へ寄せる。
  for (const [x, y] of [
    [-16.8, -7],
    [-8.8, -14.2],
    [8.8, -14.2],
    [16.8, -7],
  ] as const)
    s.put('stakeRoot', core.x + x, core.y + y, { turn: Math.atan2(-y, -x) })
  s.put('sextonSeat', core.x + 11.4, core.y + 18.4, { turn: 0.4, size: 1.65 })
  s.put('heartVein', core.x, core.y - 16, {})
  s.put('heartVein', core.x + 14.4, core.y - 12.4, { turn: 1 })
  prayers(s)
  gather(s)
  s.zone('hall', 1039, 266.5, 20.5, { wide: true })
  s.seat('sexton', 'sexton', { ...s.at(seat.x, seat.y), turn: quarter })
  // 墓守が見ている正面を除き、心臓に手の届く所なら、どこからでも両手を当てられる。
  s.post('behind', 'act', '心臓の裏', s.at(core.x, core.y), {
    reach: 3,
    girth: 5.2,
    arc: [-Math.PI / 2, 2.3],
    when: '!sextonDown',
    data: {
      verb: '両手を心臓に当てる',
      main: true,
      time: 150,
      sets: { sextonDown: 1, calmed: 1 },
      sound: 'awaken',
      say: '手の下で、鼓動が一つ遅れた。墓守が膝をつき、心臓までの道が開いた',
    },
  })
  s.during('sextonDown', () => {
    // 両手を当てていた所から、動かずに続けられるようにする。
    s.post('choose', 'core', '心臓', s.at(core.x, core.y), { reach: 3.4, girth: 5.2 })
  })
}
