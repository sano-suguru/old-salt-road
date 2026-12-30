import type { CavePlan } from '../../cave.ts'
import { things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

const quarter = Math.PI / 2
const p = (...list: readonly (readonly [number, number])[]) => list.map(([x, y]) => ({ x, y }))
// 大樹の根元の洞窟。二つの髪の門の下を通り、途中で広場へも上がれる。
export const roots: CavePlan = {
  id: 'forest-roots',
  name: '根の下の洞窟',
  region: 'forest',
  look: 'forest',
  wall: 'dirt',
  floor: 'earth',
  tall: 3,
  chambers: [
    { name: '南の口', x: 1289, y: 415.4, w: 5, d: 5, z: 2, round: true },
    { name: '垂れ髪の間', x: 1294, y: 402, w: 11, d: 9, z: 1.2, round: true, floor: 'leaves' },
    {
      name: '声の部屋',
      x: 1277,
      y: 398,
      w: 8,
      d: 7,
      z: 1,
      round: true,
      wall: 'bone',
      floor: 'bone',
    },
    { name: '大樹の下', x: 1313, y: 370, w: 15, d: 13, z: 0.4, round: true, wall: 'rock' },
    { name: '広場の穴蔵', x: 1296, y: 366, w: 5, d: 4.2, z: 1.6, wall: 'block', floor: 'cobble' },
    { name: '古い寝床', x: 1305, y: 344, w: 9, d: 7, z: 0.9, round: true, floor: 'straw' },
    { name: '北の口', x: 1296, y: 328.4, w: 5, d: 5, z: 2, round: true },
  ],
  galleries: [
    { path: p([1289.2, 414.4], [1290.6, 409], [1293, 404]), wide: 1.7, z0: 2, z1: 1.2 },
    { path: p([1290.4, 401], [1285, 402], [1280, 398.6]), wide: 1.3, z0: 1.2, z1: 1 },
    {
      path: p([1297, 398.6], [1301, 392], [1299, 385], [1304, 379], [1308, 375]),
      wide: 1.8,
      z0: 1.2,
      z1: 0.4,
    },
    { path: p([1306.6, 368.6], [1302, 370], [1298.4, 367]), wide: 1.4, z0: 0.4, z1: 1.6 },
    {
      path: p([1314, 364.4], [1317, 357], [1312, 351], [1308, 346.6]),
      wide: 1.7,
      z0: 0.4,
      z1: 0.9,
    },
    { path: p([1302.4, 342.4], [1299, 336.4], [1296.4, 329]), wide: 1.6, z0: 0.9, z1: 2 },
  ],
  patches: [
    { x: 1313, y: 370, r: 4, what: 'mud' },
    { x: 1308, y: 367, r: 2.4, what: 'leaves' },
    { x: 1299, y: 386, r: 2, what: 'mud' },
    { x: 1296, y: 404, r: 2.4, what: 'mud' },
  ],
}
export function below(s: Site) {
  s.under('forest-roots', () => {
    things(s, [
      ['candles', 1287.2, 414.2, 0, { lit: true }],
      ['ropeCoil', 1290.8, 416.6, 0.6],
      ['rootTangle', 1287.6, 417, 0.4],
      // 天井から下りた髪が、部屋を仕切る。
      ['hairCurtain', 1292.6, 403.4, 0.5, { size: 0.86 }],
      ['hairCurtain', 1297, 401.6, 1.7, { size: 0.86 }],
      ['hairStrand', 1290.6, 399.8, 0.9, { size: 0.84 }],
      ['hairStrand', 1295, 399.2, 2.2, { size: 0.84 }],
      ['hairStrand', 1298, 404.4, 4, { size: 0.84 }],
      ['mushroomRing', 1291.4, 405, 0.4],
      ['corpseCloth', 1290.4, 402.6, 0.7],
      ['bones', 1298.4, 402.6, 2],
      ['lanternPost', 1295.6, 404.8, 0, { lit: true }],
      // 声の部屋。連れて来られた者の持ち物が、髪に編み込まれている。
      ['skulls', 1279.6, 400, 0.4],
      ['boneHeap', 1274.6, 400.2, 1.1],
      ['corpseHeap', 1275, 395.8, 0.8, { size: 0.8 }],
      ['candles', 1279.4, 396, 0, { lit: true }],
      ['candles', 1275, 398, 0, { lit: true }],
      ['hairCurtain', 1280.6, 396.6, quarter, { size: 0.84 }],
      ['mushroomBig', 1310.6, 374.6, 0.2],
      ['mushroomRing', 1317.6, 373.4, 1],
      // 大樹の下。上の幹と同じ太さの根が、天井から床へ抜ける。
      ['rootTangle', 1314.4, 366.4, 0.3],
      ['rootTangle', 1318, 368.6, 1.4],
      ['hairRoot', 1311.4, 366.2, 0.4],
      ['hairRoot', 1317, 371.8, 1.1],
      ['bloodVein', 1319, 370.4, 0.8, { size: 0.8 }],
      ['bloodCrystal', 1319.6, 367.8, 0.5, { size: 0.8 }],
      ['trough', 1309.4, 366, 0.4],
      ['bucket', 1310.6, 365.4, 0],
      ['chair', 1308.4, 371.6, 2.5],
      ['candles', 1307.8, 373.2, 0, { lit: true }],
      ['candles', 1313.6, 366.2, 0.5, { lit: true }],
      ['candles', 1318.4, 372.6, 0.2, { lit: true }],
      ['bookPile', 1308, 370.4, 0.4],
      ['rug', 1309.4, 371.8, 0.3],
      ['barrel', 1294.6, 364.8, 0],
      ['shelf', 1296.6, 364.4, 0],
      ['crate', 1298, 364.9, 0.2],
      ['candles', 1294.4, 367.4, 0, { lit: true }],
      ['straw', 1303, 343, 0.4],
      ['straw', 1306.6, 345.6, 1.3],
      ['bones', 1304.6, 346.2, 0.6],
      ['stainD', 1305, 344, 0.2],
      ['hairStrand', 1308, 342.4, 0.4, { size: 0.82 }],
      ['hairCurtain', 1302, 345.6, 1.1, { size: 0.84 }],
      ['rootTangle', 1294.6, 327.2, 0.8],
      ['candles', 1297.6, 327.4, 0, { lit: true }],
    ])
    const knot = s.at(1276.6, 397.6)
    s.put('hairKnot', knot.x, knot.y, { size: 1.3, turn: 0.8, when: '!knotHunter' })
    s.post('knotHunter', 'act', '髪の結び目', knot, {
      reach: 3,
      when: '!knotHunter',
      data: {
        verb: '結び目をほどく',
        time: 120,
        sets: { knotHunter: 1 },
        sound: 'cloth',
        loud: 4,
      },
    })
    s.put('travelPack', 1273.9, 396.9, { turn: -0.5 })
    s.store('hunter', '猟師の荷', s.at(1275, 396), {
      fixed: ['bow', 'arrow*9', 'meatDried'],
      reach: 2,
    })
    s.store('larder', '穴蔵の棚', s.at(1296.6, 365), {
      fixed: ['bread', 'cheese', 'apple*2', 'tallow*2'],
      reach: 1.8,
    })
    s.store('books', '読みさしの本', s.at(1308, 371), {
      fixed: ['candle*2', 'whiteStone'],
      reach: 1.8,
    })
    s.post('drip', 'well', '根のしずくを受ける桶', s.at(1309.4, 366.8), { reach: 1.8 })
    s.post('listener', 'note', '走り書きの束', s.at(1308.4, 372.2), {
      data: { note: 'knots' },
      reach: 1.8,
    })
    s.post('crevice', 'hide', '根の隙間', s.at(1316, 366.6), { reach: 1.7 })
    s.post('caps', 'gather', 'キノコ', s.at(1291.4, 405.2), {
      reach: 1.7,
      data: { gives: ['mushroom'], back: 48 },
    })
    const at = (x: number, y: number, turn: number) => ({ ...s.at(x, y), turn })
    s.seat('hung0', 'walker', at(1291.6, 400.8, 1), { mood: 'corpse' })
    s.seat('hung1', 'walker', at(1296.6, 404.2, 2.4), { mood: 'corpse' })
    s.seat('nest', 'paired', at(1304.6, 343.8, 0.6), { routine: 'sleep' })
    s.seat('crawl', 'crawler', at(1300.6, 391, 1.4), { mood: 'ceiling' })
    s.seat('rat0', 'rat', s.at(1290, 414))
    s.seat('rat1', 'rat', s.at(1297.4, 366.8))
    s.seat('rat2', 'rat', s.at(1312, 351.6))
    s.seat('flies0', 'flies', s.at(1275.6, 396.8))
  })
  const layer = s.survey.caves.findIndex((c) => c.plan.id === 'forest-roots') + 1
  const down = (x: number, y: number, turn: number) => ({
    layer,
    x,
    y,
    z: s.ground(x, y, layer),
    turn,
  })
  s.pass(
    'south',
    '根元の穴へ下りる',
    { ...s.at(1289, 419.2), turn: -quarter },
    down(1289, 416.4, -quarter),
    { place: '根元の穴' },
  )
  s.pass(
    'square',
    '広場の穴蔵へ下りる',
    { ...s.at(1296, 369.6), turn: -quarter },
    down(1296.2, 367.2, -quarter),
    { place: '広場の穴蔵' },
  )
  s.pass(
    'north',
    '根元の穴へ下りる',
    { ...s.at(1296, 324), turn: -quarter },
    down(1296, 327, quarter),
    { place: '根元の穴' },
  )
}
