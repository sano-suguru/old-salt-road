import { ground, type Op } from '../../land.ts'
import { fence, grove, things } from '../../lay/outside.ts'
import type { Site } from '../../site.ts'

const quarter = Math.PI / 2
export const floor = 11
// 五つの岩。名、位置、向き。4本目の楔の後は、同じ岩が村の中央へ折れ込む。
export const rocks = [
  ['fingerA', 401, 194, 0.7],
  ['fingerB', 380, 215, 0.2],
  ['fingerC', 374, 238, 0],
  ['fingerD', 386, 272, -0.7],
  ['fingerE', 446, 285, -1.9],
] as const
const brook = [
  { x: 432, y: 300 },
  { x: 412, y: 301.5 },
  { x: 398, y: 307.6 },
  { x: 382, y: 312 },
  { x: 360, y: 323 },
  { x: 338, y: 336 },
  { x: 318, y: 348 },
  { x: 300, y: 355 },
]
export const land: Op[] = [
  ground.level(428, 236, 47, floor, 13),
  // 見張り台の立つ高台。
  ground.mound(437, 205, 15, 3.4, 2.2),
  ground.shelf(395, 303, 10, 7.5, 5.4, 4),
  ...ground.stream(brook, 3, 4.7, 2.6),
  ground.mound(296, 357, 14, -1.6, 1.6),
  ground.pool(296, 357, 13, 2.6),
  ground.patch(431, 236, 8.5, 'cobble', 1.5, 3),
  ground.strip(
    [
      { x: 431, y: 236 },
      { x: 440, y: 235 },
      { x: 451, y: 231 },
    ],
    2.6,
    'cobble',
    1.1,
  ),
  // 礼拝堂の戸は建物の裏側にあるので、石畳で広場から導く。
  ground.strip(
    [
      { x: 437, y: 233.4 },
      { x: 444, y: 230.2 },
      { x: 448, y: 226.6 },
      { x: 450.6, y: 223.9 },
    ],
    1.9,
    'cobble',
    2.2,
    0.8,
  ),
  ground.patch(440, 231.5, 4.5, 'ash', 1.3, 2),
  ground.patch(409, 234, 6, 'straw', 0.8, 4),
  ground.patch(445, 254.5, 5, 'straw', 1, 3),
  ground.patch(396, 247.5, 4, 'mud', 1.3, 2.5),
  // 三つの畑。
  ground.field(403.5, 260, 14, 10, 'mud', 1.7, 0.16),
  ground.field(424.5, 214.5, 9, 5, 'mud', 1.5, -0.05),
  ground.field(430, 270, 12, 8, 'mud', 1.5, 0.1),
  ground.patch(462, 224, 9, 'wild', 0.7, 5),
]
// 村の外まわりと庭。
export function yard(s: Site) {
  for (const [name, x, y] of rocks) {
    // 岩の根元には、崩れた石と草が溜まる。
    grove(
      s,
      `${name}/foot`,
      x,
      y,
      9.5,
      ['rockA', 'rockB', 'rockC', 'fern', 'ferns', 'bramble', 'bush'],
      {
        n: 14,
        inner: 5.4,
        gap: 0.3,
      },
    )
  }
  // 丸太の柵が岩と岩をつなぐ。三つの道に門がある。
  const gates = [
    [391.5, 250.5, 3.2],
    [415.8, 284.5, 3.2],
    [476, 235, 3.2],
  ] as const
  const wall = ['palisade', 'palisade', 'palisade', 'palisade', 'palisadeBroken']
  const line = (id: string, ...p: readonly (readonly [number, number])[]) =>
    fence(
      s,
      id,
      wall,
      2.4,
      p.map(([x, y]) => ({ x, y })),
      { gaps: gates, loss: 0.04 },
    )
  line('a-b', [396, 197], [386, 206], [382.5, 209.5])
  line('b-c', [377.5, 221], [376, 231.5])
  line('c-w', [378.5, 243], [388.8, 248.6])
  line('w-d', [394, 252.6], [390, 260], [388, 266])
  line('d-s', [390.5, 275], [401, 281], [413, 284])
  line('s-e', [418.6, 285], [430, 286.5], [440.5, 286])
  line('e-n', [450.5, 281], [463, 273], [472, 260], [476, 247], [476, 238])
  line(
    'n-a',
    [476, 232],
    [474, 220],
    [465, 209],
    [452, 200],
    [436, 193],
    [420, 189.5],
    [406.5, 190.5],
  )
  const door = (id: string, x: number, y: number, turn: number) => {
    s.house('palisadeGate', '門', x, y, { turn, doors: { 0: { open: id !== 'east' } } })
  }
  door('west', 391.4, 250.6, 0.5 + quarter - 0.35)
  door('south', 415.8, 284.7, 0.12)
  door('east', 476, 235, quarter)
  s.span('ford', 412.6, 301.5, { turn: 1.72, z: 5 })
  things(s, [
    ['signpost', 397.5, 250.4, 0.4],
    ['wellRoof', 431, 238.4, 0.1],
    ['watchtower', 437, 204.5, 0.5],
    ['shrineRoad', 402.6, 239.4, 0.2],
    // 広場。市の立つ日の屋台が、片付けられないまま残る。
    ['stallVillage', 437.6, 240.2, 0.35, { look: 'plain' }],
    ['lampBlood', 434.8, 232.6, 0.2],
    ['brazier', 427.4, 233, 0, { lit: true }],
    ['bench', 426, 240.4, 0.5],
    ['handcart', 441.4, 236.4, 2.6],
    ['crate', 435.6, 241.6, 0.4],
    ['barrel', 434.7, 240.8, 0],
    ['bucket', 432.6, 239.6, 0],
    ['basket', 438.8, 241.5, 1],
    ['potShards', 440.3, 239.2, 0.4],
    ['maple', 420.2, 236.6, 0.6],
    ['leafPile', 421.4, 238.4, 0.2],
    ['leafPile', 418.6, 235, 1.2],
    // 薬屋の前と裏。
    ['lampBlood', 419.8, 230.9, 0],
    ['barrel', 429, 229.8, 0],
    ['beehive', 429.6, 218.8, 0.2],
    ['beehive', 430.8, 219.4, -0.1],
    ['dryingRack', 419, 221.6, 0.1],
    // 農家の庭。
    ['hayStack', 401.4, 226.8, 0],
    ['henhouse', 414.8, 233.4, -0.2],
    ['kennel', 405.4, 233.2, 0.2],
    ['chopBlock', 411.6, 235.2, 0],
    ['woodpile', 404, 231.6, 0.12],
    ['cart', 414.6, 238.4, 0.5],
    ['trough', 417.2, 230.6, 1.5],
    ['cellarDoor', 415.6, 222.4, 0.12],
    // 鍛冶場の前。
    ['grindstone', 435.2, 230.8, 0.5],
    ['wheel', 443.9, 229.6, 0.3],
    ['heap', 445, 228.4, 0],
    ['crate', 433.8, 229.6, 0.3],
    // 二階家と機織りの家。
    ['clothLine', 432.4, 246.4, 0.2],
    ['washtub', 434.6, 246, 0],
    ['woodpile', 454.4, 243.2, quarter],
    ['barrel', 444.8, 240.6, 0],
    ['appleTree', 456, 248.6, 0.4],
    ['basket', 454.8, 247.4, 0],
    ['hayStack', 454.6, 259.8, 0.3],
    ['hayBale', 439.4, 257.8, 0.4],
    ['scarecrow', 431.6, 269.6, -0.4],
    // 西の井戸。死者が椀を持つ手で並ぶ。
    ['wellhead', 397.6, 246, 0],
    ['bucket', 398.8, 246.6, 0],
    // 川べり。
    ['sacks', 400.6, 299.6, 0.6],
    ['handcart', 402.8, 297.6, 0.4],
    ['willow', 386.8, 305.4, 0],
    ['alder', 405, 306.6, 0],
    ['willow', 376, 318.6, 1.2],
  ])
  // 畑の作物は畝に沿って並べる。
  const row = (
    x: number,
    y: number,
    turn: number,
    n: number,
    m: number,
    dx: number,
    dy: number,
    parts: readonly string[],
    id: string,
  ) => {
    const r = s.random(`crop/${id}`),
      c = Math.cos(turn),
      q = Math.sin(turn)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const u = (i - (n - 1) / 2) * dx,
          v = (j - (m - 1) / 2) * dy
        if (r() < 0.12) continue
        s.put(r.pick(parts), x + u * c - v * q, y + u * q + v * c, {
          turn: turn + (r() < 0.5 ? Math.PI : 0),
        })
      }
  }
  row(
    403.5,
    260,
    0.16,
    6,
    4,
    2.1,
    2.2,
    ['cabbagePatch', 'cabbagePatch', 'turnipPatch', 'bareCrop'],
    'west',
  )
  row(424.5, 214.5, -0.05, 4, 2, 2.1, 2.1, ['turnipPatch', 'bareCrop'], 'physic')
  row(430, 270, 0.1, 5, 3, 2.2, 2.2, ['wheat', 'wheat', 'wheatDead'], 'south')
  // 荷車。遠征で集めた物を、背負うより多く運べる。
  s.post('cart', 'vehicle', '荷車', s.at(437.6, 266.8), { turn: 2.2, data: { kind: 'cart' } })
  s.post('west1', 'plot', '畝', s.at(400, 256.6), { data: { crop: 'cabbage', grown: 1 } })
  s.post('west2', 'plot', '畝', s.at(405.5, 262.6), { data: { crop: 'turnip', grown: 1 } })
  s.post('physic1', 'plot', '畝', s.at(422, 214.6), { data: { crop: 'turnip', grown: 0.7 } })
  s.post('physic2', 'plot', '畝', s.at(427, 214.4))
  fence(
    s,
    'west',
    ['fenceWattle', 'fenceWattle', 'fenceWattle', 'fenceBroken'],
    2.8,
    [
      { x: 395.6, y: 253.6 },
      { x: 409.6, y: 255.6 },
      { x: 410.6, y: 266.4 },
      { x: 396.4, y: 264.6 },
    ],
    { loss: 0.12, gaps: [[402.4, 254.6, 1.6]] },
  )
  fence(
    s,
    'physic',
    ['fenceWattle', 'fenceBroken'],
    2.8,
    [
      { x: 419, y: 217.6 },
      { x: 419.4, y: 211.6 },
      { x: 430, y: 211.2 },
      { x: 430, y: 216.8 },
    ],
    { loss: 0.1 },
  )
  fence(
    s,
    'south',
    ['fenceRail', 'fenceRail', 'fenceBroken'],
    2.8,
    [
      { x: 422.6, y: 264.8 },
      { x: 437, y: 265.4 },
    ],
    { loss: 0.15 },
  )
  // 宿を出てすぐの囲い。柵越しに見て、手の止まる距離と寄ってくる距離を覚えられる。
  const pen = { x: 457, y: 237.4 }
  fence(s, 'pen', ['fenceRail'], 2.4, [
    { x: pen.x - 2.3, y: pen.y - 2.3 },
    { x: pen.x + 2.3, y: pen.y - 2.3 },
    { x: pen.x + 2.3, y: pen.y + 2.3 },
    { x: pen.x - 2.3, y: pen.y + 2.3 },
    { x: pen.x - 2.3, y: pen.y - 2.3 },
  ])
  s.post('pen', 'sign', '柵の札', s.at(pen.x - 2.6, pen.y - 2.8), {
    text: '「父です。働いている間は、見ていて構いません。手が止まったら離れてください。柵に寄りかかると、掴まれます」',
    reach: 1.8,
  })
  // 墓地。新しい土の盛り上がりほど、割れている。
  things(s, [
    ['tomb0', 463.2, 228.4, 0.1],
    ['tomb1', 465.6, 227.8, -0.1],
    ['tomb2', 468.2, 228.2, 0.05],
    ['gravestoneA', 463.6, 231.4, 0.1],
    ['graveMark', 466.2, 231.2, -0.12],
    ['graveOpen', 469, 231, 0.05],
    ['gravestoneB', 470.6, 226.6, 0],
    ['graveMark', 464.6, 221.8, 0.2],
    ['graveMound', 464.6, 223.2, 0.2],
    ['graveOpen', 467.6, 222.6, -0.1],
    ['graveMound', 470.8, 222.4, 0.1],
    ['graveMark', 470.8, 221, 0.1],
    ['spade', 468.9, 224.4, 0.5],
    ['oakDead', 472, 217.6, 0.4],
    ['pine', 461.6, 216, 0.4],
  ])
  s.put('fenceRail', 461.2, 231.4, { turn: quarter })
  s.put('gateField', 461.2, 226.6, { turn: quarter })
  passed(s)
  // 庭木と草むら。人の歩かない裏手ほど茂る。
  grove(s, 'north', 424, 199, 13, ['birch', 'oakB', 'bush', 'fern', 'thistle', 'tallGrass'], {
    n: 26,
    gap: 1,
    clump: 0.5,
  })
  grove(s, 'northeast', 456, 211, 9, ['birchB', 'pine', 'bramble', 'ferns', 'tallGrassB'], {
    n: 16,
    gap: 1.1,
    clump: 0.4,
  })
  grove(s, 'west', 386, 226, 8, ['bush', 'ferns', 'nettle', 'tallGrass'], {
    n: 16,
    gap: 0.9,
    clump: 0.4,
  })
  grove(
    s,
    'east',
    466,
    246,
    9,
    ['maple', 'bushRed', 'tallGrass', 'tallGrassB', 'logFallen', 'stump'],
    { n: 18, gap: 1, clump: 0.4 },
  )
  grove(s, 'southeast', 462, 266, 8, ['appleTree', 'bramble', 'tallGrass', 'nettle', 'rockA'], {
    n: 14,
    gap: 1,
    clump: 0.4,
  })
  grove(
    s,
    'nettles',
    428,
    243,
    40,
    ['nettle', 'fern', 'flowersPale', 'tallGrass', 'mushroomRing', 'thistle', 'leafPile'],
    { n: 70, gap: 0.45, clump: 0.8 },
  )
  grove(s, 'brook', 384, 311, 20, ['reeds', 'cattail', 'reedsB', 'fern', 'rockB', 'alder'], {
    n: 34,
    gap: 0.4,
    clump: 0.7,
  })
  // 岩の口の前に、誰かが置いた灯り。藪の奥でも入口に気づけるようにする。
  s.put('candles', 382.4, 220.4, { lit: true })
  s.put('flowersWhite', 379, 220.6, {})
  s.post('herb1', 'gather', '薬草', s.at(389.5, 224), { data: { gives: ['herb'] } })
  s.post('herb2', 'gather', '薬草', s.at(388, 308.6), { data: { gives: ['herb'] } })
  s.post('well', 'well', '井戸', s.at(431, 238.4), { reach: 2.2 })
  s.post('west', 'well', '西の井戸', s.at(397.6, 246), { reach: 1.8 })
  s.post('guard', 'note', '門の貼り紙', s.at(396.2, 249.4), { data: { note: 'guard' } })
  s.put('stakeRow', 395.8, 249.3, { turn: 0.4 })
  s.post('cross', 'sign', '道しるべ', s.at(397.5, 250.4), {
    text: '東　ローデンの都／南　赤旗の古戦場／西　渡し場',
  })
  s.post(
    'tower',
    'view',
    '遠くを見渡す',
    { layer: 0, x: 437, y: 204.5, z: s.ground(437, 204.5) + 5.55 },
    { reach: 1.6 },
  )
  s.zone('tower', 437, 204.5, 9, { name: '見張り台', wide: true })
  s.zone('chapelVillage', 455, 224.5, 10, { name: '礼拝堂' })
  s.zone('mill', 395, 303, 9, { name: '水車小屋' })
  // 昼の死者たち。
  const dead = (id: string, x: number, y: number, turn: number, routine: string, kind = 'walker') =>
    s.seat(id, kind, { ...s.at(x, y), turn }, { routine })
  dead('father', 401.6, 260.6, 0.2, 'hoe')
  dead('mother', 406.6, 258.6, 3.2, 'hoe')
  dead('queue1', 398.9, 245.4, 2.7, 'well')
  dead('queue2', 400.3, 245, 2.9, 'queue')
  dead('queue3', 401.8, 244.8, 3, 'queue')
  dead('pen', pen.x, pen.y, -2.4, 'hoe')
  dead('smith', 439.6, 230.4, -quarter, 'hoe')
  dead('widow', 466, 229.6, -quarter, 'pray')
  dead('miller', 401.6, 298.4, 1.2, 'carry')
  s.seat('field/crawler', 'crawler', { ...s.at(432.6, 271.2), turn: 2 }, { mood: 'hidden' })
  s.seat('grave/hand', 'hand', s.at(467.6, 223.4))
  s.seat('crow1', 'crow', s.at(403.2, 257.4))
  s.seat('crow2', 'crow', s.at(407.4, 261.8))
  s.seat('crow3', 'crow', s.at(471, 219))
  // 川下に、誰の物でもない馬が立っている。
  s.seat('kelpie', 'kelpie', { ...s.at(382, 311.8), turn: -0.8 })
  s.seat('dog', 'dog', { ...s.at(405.9, 234.3), turn: 1.2 }, { mood: 'fixed' })
  s.seat('hen1', 'hen', s.at(413.4, 235))
  s.seat('hen2', 'hen', s.at(415.6, 235.4))
  s.seat('hen3', 'hen', s.at(412.8, 233.6))
  s.store('stall', '屋台', s.at(437.6, 240.2), { fixed: ['apple*3', 'cloth'], reach: 1.9 })
  s.store('handcart', '荷車', s.at(441.4, 236.4), { table: 'crate', reach: 1.6 })
}

// 祈った跡と、島の外から来た者が通った跡。
function passed(s: Site) {
  things(s, [
    // 管の柱と塔の根元には、血を汲ませてもらう礼が置かれている。
    ['offering', 457.4, 230.6, 0.3],
    ['candles', 450.8, 232, 0, { lit: true }],
    ['flowersWhite', 455.4, 231.2, 0.8],
    ['offering', 397.4, 206, 1.1],
    ['offering', 442.3, 279.3, -0.7],
    // 測量士の杭は、東の門から西の門まで一直線に村を横切る。
    ['surveyStake', 470.8, 238.6, 0.2],
    ['surveyStake', 449.8, 238.2, 1.4],
    ['surveyStake', 425.6, 237.6, 2.2],
    ['surveyStake', 404, 237.2, 0.7],
    ['tripod', 472.6, 240.6, 0.5],
    // 血の買い付け人は、管の先で瓶を満たして行った。
    ['crateOpen', 444.2, 232.4, 0.3],
    ['bottleEmpty', 443.4, 233.2, 0.4],
    ['bottleEmpty', 444, 233.5, 2],
    ['bottleEmpty', 443.2, 232.6, 4],
    // 修道士は村の中では寝ず、礼拝堂の裏で夜を明かした。
    ['campfireCold', 443, 219, 0],
    ['bedroll', 445, 217.6, 0.7],
    ['candles', 446.2, 219.4, 0],
  ])
  s.post('measure', 'sign', '杭に結んだ紙', s.at(449.8, 238.2), {
    text: '「東の門から西の門まで、九十一歩。昨日は八十九歩だった。歩幅は変えていない」',
    reach: 1.5,
  })
  s.post('bottled', 'sign', '木箱の札', s.at(444.2, 232.4), {
    text: '「二十四本。向こうでは、一本で家が建つ」',
    reach: 1.5,
  })
}
