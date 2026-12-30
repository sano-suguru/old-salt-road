import type { CavePlan } from '../../cave.ts'
import { curved } from '../../land.ts'
import { grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

const quarter = Math.PI / 2
// 坑口から竪坑まで。岩を木で支えた古い坑道で、奥へ行くほど壁に肉が交ざる。
export const upper: CavePlan = {
  id: 'mine-upper',
  name: '上の坑道',
  region: 'mine',
  look: 'mine',
  wall: 'rock',
  floor: 'rock',
  tall: 2.8,
  chambers: [
    { name: '坑口', x: 998, y: 476, w: 6, d: 6, z: 2.2, wall: 'timber', floor: 'earth' },
    { name: '橇の置き場', x: 986, y: 461, w: 13, d: 8.6, z: 0.4, turn: 0.14, floor: 'earth' },
    { x: 990, y: 457.4, w: 7, d: 5, z: 0.4, round: true, floor: 'mud' },
    { name: '休み場', x: 968, y: 457, w: 7.6, d: 5.4, z: 0.4, wall: 'timber', floor: 'earth' },
    { name: '血の出た坑道', x: 966, y: 473.5, w: 9, d: 8, z: -1.4, round: true, floor: 'mud' },
    { name: '西の棚', x: 1004.1, y: 461, w: 8.2, d: 7, z: 0, floor: 'earth' },
    { name: '大空洞', x: 1019, y: 461, w: 23.6, d: 14, z: -2.4, turn: 0.08, floor: 'rock' },
    { x: 1013, y: 454.6, w: 14, d: 9, z: -2.4, round: true, wall: 'flesh', floor: 'mud' },
    { x: 1026, y: 468, w: 13, d: 9, z: -2.4, round: true, wall: 'flesh', floor: 'flesh' },
    // 橋の下の血溜まり。落ちた者も、下を回る者も、浅い所を選ばないと足音が響く。
    { x: 1024, y: 467, w: 8, d: 5, z: -2.9, round: true, wall: 'flesh', floor: 'mud' },
    { name: '灯具置き場', x: 1021, y: 446, w: 6, d: 5, z: -2.4, wall: 'timber', floor: 'earth' },
    { name: '東の棚', x: 1034.15, y: 461, w: 8.7, d: 7, z: 0, floor: 'earth' },
    { name: '換気の穴', x: 1047, y: 477, w: 3.8, d: 4, z: 3, round: true, floor: 'earth' },
    { x: 1034, y: 479.6, w: 5, d: 4.4, z: -3.2, round: true, wall: 'flesh', floor: 'flesh' },
    { name: '竪坑', x: 1006, y: 487, w: 6.4, d: 5.4, z: -6, wall: 'timber', floor: 'earth' },
  ],
  galleries: [
    {
      path: [
        { x: 998, y: 474 },
        { x: 997, y: 468 },
        { x: 991, y: 463.4 },
      ],
      wide: 2.9,
      z0: 2.2,
      z1: 0.4,
      floor: 'earth',
    },
    {
      path: [
        { x: 981, y: 460 },
        { x: 975, y: 456.6 },
        { x: 970, y: 456.6 },
      ],
      wide: 2,
      z0: 0.4,
      z1: 0.4,
    },
    {
      path: [
        { x: 982, y: 463.6 },
        { x: 977, y: 469 },
        { x: 969, y: 472.6 },
      ],
      wide: 2.1,
      z0: 0.4,
      z1: -1.4,
      floor: 'mud',
    },
    {
      path: [
        { x: 991, y: 459.6 },
        { x: 997, y: 460.4 },
        { x: 1002, y: 461 },
      ],
      wide: 2.7,
      z0: 0.4,
      z1: 0,
    },
    // 棚から空洞の底へ下りる、二つの崩れた斜面。
    {
      path: [
        { x: 1003.6, y: 463 },
        { x: 1007, y: 467.6 },
        { x: 1013.6, y: 467 },
      ],
      wide: 2.2,
      z0: 0,
      z1: -2.4,
      floor: 'rock',
    },
    {
      path: [
        { x: 1035.4, y: 459 },
        { x: 1031.6, y: 454 },
        { x: 1024, y: 455 },
      ],
      wide: 2.2,
      z0: 0,
      z1: -2.4,
      floor: 'rock',
    },
    {
      path: [
        { x: 1015.6, y: 452.6 },
        { x: 1018, y: 449 },
        { x: 1021, y: 447 },
      ],
      wide: 1.8,
      z0: -2.4,
      z1: -2.4,
    },
    // 四番の斜坑。
    {
      path: [
        { x: 1037, y: 463 },
        { x: 1039.6, y: 471 },
        { x: 1034, y: 479 },
        { x: 1022, y: 483.4 },
        { x: 1009, y: 486.6 },
      ],
      wide: 2.5,
      z0: 0,
      z1: -6,
      wall: 'flesh',
      floor: 'rock',
    },
    {
      path: [
        { x: 1037.4, y: 459.6 },
        { x: 1044, y: 462.6 },
        { x: 1047, y: 469 },
        { x: 1047, y: 475.6 },
      ],
      wide: 1.6,
      z0: 0,
      z1: 3,
      floor: 'earth',
    },
  ],
  patches: [
    { x: 1026.4, y: 469, r: 2.4, what: 'gore' },
    { x: 1012, y: 453.6, r: 2, what: 'gore' },
    { x: 986, y: 462, r: 2.2, what: 'mud' },
    { x: 966, y: 474, r: 2.6, what: 'bone' },
  ],
  water: [
    { x: 966, y: 473.5, r: 7, level: -1.12 },
    { x: 1024, y: 467, r: 6, level: -2.56 },
  ],
}
const spanZ = -2.4
// 腐った、三枚目の橋の真ん中。
export const bridge = { x: 1019.1, y: 461, z: 0 } as const
// 坑口から橇の置き場まで続く骨の軌道。
const track = [
  { x: 998, y: 478.6 },
  { x: 998, y: 472.6 },
  { x: 996.6, y: 468 },
  { x: 991.4, y: 463.6 },
  { x: 985, y: 461.2 },
  { x: 980.4, y: 460 },
]
// 線に沿って等間隔に、位置と向きを返す。
export function along(path: readonly { x: number; y: number }[], step: number) {
  const p = curved(path, 0.2),
    out: [number, number, number][] = []
  let left = step / 2
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!,
      b = p[i]!
    left -= Math.hypot(b.x - a.x, b.y - a.y)
    if (left > 0) continue
    left += step
    const c = p[Math.min(p.length - 1, i + 6)]!,
      e = p[Math.max(0, i - 6)]!
    out.push([b.x, b.y, Math.atan2(e.x - c.x, c.y - e.y)])
  }
  return out
}
export function upperLay(s: Site) {
  s.under('mine-upper', () => {
    entry(s)
    rest(s)
    hall(s)
    incline(s)
  })
}
const plate = (s: Site, id: string, n: string, x: number, y: number, text: string) =>
  s.post(`plate${id}`, 'sign', `${n}番の札`, s.at(x, y), { text, reach: 1.8 })
function entry(s: Site) {
  for (const [x, y, turn] of along(track, 2.9)) s.put('boneway', x, y, { turn })
  things(s, [
    ['propFrameWide', 998, 473, 0],
    ['propFrameWide', 997.2, 469.2, -0.3],
    ['propFrameWide', 994, 465.6, -0.9],
    ['lanternPost', 995.5, 476, -quarter, { lit: true }],
    ['brazier', 995.9, 478.1, 0, { lit: true }],
    ['corpseCloth', 1000, 477.4, 0.3],
    ['stainC', 997.2, 471, 0],
    // 橇の置き場。死者がまだ同じ橇を押している。
    ['sledge', 984.6, 461.1, 1.87],
    ['sledge', 981.8, 460.4, 1.82],
    ['sledgeTipped', 990.6, 458, 0.4],
    ['horseSkeleton', 989.6, 455.8, 0.2],
    ['trough', 987.4, 457.4, 0.14],
    ['hayBale', 985.6, 457.2, 0.2],
    ['crate', 981.4, 463.8, 0.2],
    ['barrel', 980.6, 462.6, 0],
    ['brazier', 987.6, 464.2, 0, { lit: true }],
    ['bloodCrystal', 992.6, 456.4, 0.4],
    ['bloodVein', 993.6, 459.4, 1.2],
    ['signpost', 983.2, 465, 0.3],
  ])
  plate(
    s,
    'One',
    '一',
    999.6,
    474.2,
    '「一番　坑口」。札の裏に、出た者の数が刻んである。朝の数より、7つ少ない。',
  )
  plate(
    s,
    'Two',
    '二',
    983.2,
    464.6,
    '「二番　橇の置き場」。矢印が三つ。西は休み場、南は血が出て行き止まり、東の三番が奥へ続く。',
  )
  s.store('stable', '倒れた橇', s.at(990.6, 458), { table: 'mine', reach: 1.9 })
  s.store('tools', '坑道の道具箱', s.at(981.4, 463.8), {
    fixed: ['torch*2', 'stone*3', 'bandage'],
  })
  s.seat('pusher1', 'walker', { ...s.at(985.8, 461.2), turn: Math.PI + 0.1 }, { routine: 'carry' })
  s.seat('pusher2', 'walker', { ...s.at(986.4, 459.8), turn: Math.PI + 0.1 }, { routine: 'carry' })
  s.seat('horse', 'rat', s.at(989, 456.8))
  s.seat('horse2', 'rat', s.at(990.4, 457))
  s.seat('hay', 'rat', s.at(985.2, 458.4))
}
function rest(s: Site) {
  things(s, [
    ['tableLong', 968.4, 456.8, 0],
    ['bench', 968.4, 458, 0],
    ['stool', 966, 456.6, 0],
    ['candles', 968.8, 456.8, 0, { lit: true, up: 0.8 }],
    ['cot', 965.2, 455.4, 0],
    ['straw', 965.6, 458.8, quarter],
    ['crate', 971, 455, 0.1],
    ['potShards', 970.4, 458.8, 0.4],
    // 血の出た坑道。石になった者が、逃げる向きのまま立つ。
    ['propFrame', 975.6, 469.6, 0.9],
    ['bloodSpring', 963.6, 471.6, 0.4],
    ['fleshMound', 966, 470.4, 0.3],
    ['bones', 964, 474.6, 2],
    ['standingStone', 969.4, 476.2, 0.4],
    ['standingStone', 968.8, 470.6, 1.1],
    ['corpseHeap', 963.6, 476, 0.5],
  ])
  s.store('rest', '坑夫の弁当箱', s.at(971, 455), {
    fixed: ['bread*2', 'cheese', 'waterskin'],
  })
  s.post('restBed', 'bed', '藁の寝床', s.at(965.6, 458.8), { reach: 1.9 })
  s.post('restNote', 'note', '板書き', s.at(968.4, 456.8), { data: { note: 'miner' }, reach: 1.9 })
  s.store('nest', '固まった坑夫の袋', s.at(963.6, 476), {
    fixed: ['whiteStone*2', 'ring', 'coin*16', 'tonic'],
    reach: 2,
  })
  s.post('stones', 'sign', '人の高さの石', s.at(968.8, 470.6), {
    text: '石に、革の帯が巻かれている。帯の内側だけ、まだ柔らかい。',
    reach: 1.9,
  })
  s.seat('basilisk', 'basilisk', { ...s.at(965.4, 473.2), turn: 0.3 }, { mood: 'asleep' })
}
function hall(s: Site) {
  // 三枚目の橋は腐っている。渡ると落ち、底の者がいっせいに起きる。
  for (let i = 0; i < 5; i++)
    s.put(i === 2 ? 'scaffoldRotten' : 'scaffoldBridge', 1009.1 + i * 5, 461, {
      z: spanZ,
      ...(i === 2 ? { when: '!mineFall' } : {}),
    })
  things(s, [
    ['propPost', 1011.6, 461, 0, { up: -0.35 }],
    ['propPost', 1016.6, 461, 0.2, { up: -0.35 }],
    ['propPost', 1021.6, 461, 0.1, { up: -0.35 }],
    ['propPost', 1026.6, 461, 0, { up: -0.35 }],
    ['propFrameWide', 1000.4, 461, quarter],
    ['propFrameWide', 1038, 461, quarter],
    ['sconce', 1003, 457.7, 0, { lit: true }],
    ['lanternPost', 1035, 457.7, 0, { lit: true }],
    // 橋の乗り口。左右の縁に柵を立て、灯りで渡る所を示す。
    ['lanternPost', 1005.9, 459.8, 0, { lit: true }],
    ['fenceRail', 1006.4, 458.6, quarter],
    ['fenceRail', 1006.4, 463.2, quarter],
    ['crate', 1001.4, 458.6, 0.1],
    ['barrel', 1005, 458.4, 0],
    ['ropeCoil', 1004.2, 459.2, 0],
    ['fleshWall', 1012.6, 451.2, 0.05],
    ['fleshWall', 1027.6, 472, Math.PI + 0.1],
    ['bloodSpring', 1026.6, 469, 0.6],
    ['bloodVein', 1022.4, 466.4, 0.4],
    ['bloodCrystal', 1009.8, 453.4, 0.6],
    ['bloodCrystal', 1010.9, 452.4, 1.6],
    ['fleshMound', 1011.4, 459, 0.4],
    ['fleshMound', 1029.6, 465.6, 1.2],
    ['tendon', 1009.6, 456.6, 0.9],
    ['sledgeTipped', 1022.6, 457.2, 2.2],
    ['scree', 1029, 459, 0.6],
    ['rockBig', 1030, 464, 0.4],
    ['corpseHeap', 1024.6, 463.6, 0.2],
    ['corpseCloth', 1014, 464, 0.6],
    ['spade', 1012.8, 456.6, 0.4],
    // 灯具置き場。
    ['shelf', 1021, 444.1, 0],
    ['crate', 1023, 444.4, 0.1],
    ['barrel', 1018.9, 444.4, 0],
    ['candles', 1021.4, 447, 0, { lit: true }],
    ['corpseCloth', 1022.6, 447.2, quarter],
  ])
  grove(s, 'hallStones', 1021, 462, 8.5, ['rockA', 'rockB', 'rockC', 'bones', 'boulder1'], {
    n: 11,
    gap: 0.6,
    clump: 0.6,
  })
  plate(
    s,
    'Three',
    '三',
    1001.8,
    463.4,
    '「三番　大空洞」。下に走り書きがある。「三枚目の板は腐っている。一人ずつ、そっと渡れ。下で寝ている者を起こすな」',
  )
  s.store('lamps', '灯具の棚', s.at(1021, 444.1), {
    fixed: ['lantern', 'tallow*2', 'torch*2'],
  })
  s.store('lampsCrate', '縄の箱', s.at(1023, 444.4), { fixed: ['rope*2', 'scrap*2', 'pot*2'] })
  s.store('pit', '底に落ちた坑夫', s.at(1024.6, 463.6), {
    fixed: ['coin*9', 'bloodVial', 'splint'],
    reach: 2,
  })
  s.post('hallNote', 'note', 'エルゼの書き置き', s.at(1005, 459.4), {
    data: { note: 'elsa3' },
    reach: 1.7,
  })
  // 夜勤の列。壁へ向いて立ったまま眠っている。
  const sleepers = [
    [1010.4, 455.6, -1.2],
    [1012, 457.8, -1.6],
    [1014.4, 452.8, -1.5],
    [1016.4, 453.6, -1.4],
    [1018.6, 457.4, -2],
    [1020.6, 455.6, -0.6],
    [1013.4, 465, 1.6],
    [1016.6, 465.6, 1.5],
    [1019.6, 465.8, 1.4],
    [1022.4, 469.4, 0.4],
    [1024.2, 471, 1],
    [1028.6, 468.6, 0.6],
    [1026.4, 466, 2.4],
    [1029, 461.6, 0.2],
  ] as const
  for (const [i, [x, y, turn]] of sleepers.entries())
    s.seat(
      `shift${i}`,
      i % 5 === 4 ? 'runner' : 'walker',
      { ...s.at(x, y), turn },
      { mood: 'asleep' },
    )
  s.seat('hallBailer', 'bailer', { ...s.at(1022.6, 467.4), turn: 1.9 }, { drops: ['bloodVial'] })
  s.seat('hallBloated2', 'bloated', { ...s.at(1011.6, 462.8), turn: 2 }, { mood: 'asleep' })
  s.seat('hallLeech', 'leech', s.at(1026.4, 468.4))
  s.zone('hall', 1019, 461, 13, { wide: true })
}
function incline(s: Site) {
  things(s, [
    ['propFrame', 1038.4, 465.6, 0.1],
    ['propFrame', 1039.2, 470.4, 0.2],
    ['propFrame', 1029.6, 481.2, quarter + 0.4],
    ['propFrame', 1016, 485.2, quarter + 0.2],
    ['bloodVein', 1037.6, 475.4, 2.2],
    ['bloodSpring', 1035.4, 481, 0.8],
    ['fleshMound', 1032, 478.5, 0.8],
    ['tendon', 1025.4, 483.6, 2.6],
    ['skinDrape', 1020.4, 482.6, 0.2],
    // 倒れた者のそばだけ、まだ蝋燭が残っている。
    ['candles', 1039.2, 473.4, 0.3, { lit: true }],
    ['candles', 1027.2, 480.8, 0.3, { lit: true }],
    ['candles', 1013.6, 484.7, 0.3, { lit: true }],
    ['corpseCloth', 1012.4, 485.4, 1.1],
    ['spade', 1011.4, 487, 0.4],
    // 竪坑の口。
    ['ladderShaft', 1004.4, 485.4, 0, { up: -2.7 }],
    ['lanternHook', 1007.4, 484.4, 0, { lit: true }],
    ['crate', 1008, 489, 0.2],
    ['ropeCoil', 1003.8, 489, 0],
    // 換気の穴。
    ['ladder', 1048.2, 475.9, 0.8],
    ['bones', 1046.2, 478, 0.4],
  ])
  plate(
    s,
    'Four',
    '四',
    1036.2,
    464,
    '「四番　斜坑」。矢印は下を向く。その下に、東へ細い矢印と「換気の穴。閂は中から」とある。',
  )
  s.door('vent', 1045.8, 466, 1.13, { w: 1.6, bar: -1, part: 'doorIron' })
  s.store('shaft', '竪坑の荷', s.at(1008, 489), { table: 'mine', fixed: ['bandage', 'pot'] })
  s.post('wallBeat', 'sign', '濡れた壁', s.at(1033, 480.6), {
    text: '壁に背をつけて倒れた坑夫がいる。手のひらが、壁に沈んでいる。',
    reach: 1.9,
  })
  s.seat('inclineLeech', 'leech', s.at(1034.4, 479))
  s.seat('inclineLeech2', 'leech', s.at(1025.6, 482))
  s.seat('inclineBloated', 'bloated', { ...s.at(1020.2, 484.2), turn: 0.4 }, { routine: 'stand' })
  s.seat('ventRat1', 'rat', s.at(1046.8, 471))
  s.seat('ventRat2', 'rat', s.at(1047.2, 472.4))
}
