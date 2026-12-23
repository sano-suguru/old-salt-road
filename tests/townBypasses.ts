import { distance, pos, type Pos } from '../src/game/model'
import { projection } from '../src/view/projection'

export type Point = [number, number]
export type Walk = {
  name: string
  hour: number
  start: Point
  route: (Point | '井戸' | '戸' | '下る' | '上る' | '横木' | '地下倉の横木' | { wait: number })[]
  foes: string[]
}

// 518の家並み。玄関と同じ通りを西から東へ。通りの中央が塞がる場合は路肩を選ぶ。
// 群れや家にいる相手のIDはここで決めず、生成した地図と実際に通った軌跡から調べる。
function street(name: string, y: number, west: number, east: number): Walk {
  return { name, start: [west, y], route: [[east, y]], hour: 14, foes: [] }
}

export const towns: Walk[] = [
  street('林・猟師宅前', 456, 552, 575),
  street('林・貯炭庫の坂', 473, 455, 479),
  street('林・通りの南端', 491.6, 495, 545),
  street('林・東の小屋', 490, 565, 588),
  street('林・南の小屋', 507, 454, 505),
  street('砦・荷捌き場', 329, 1440, 1464),
  street('砦・西の作業場', 363, 1426, 1450),
  street('砦・稽古場', 363, 1510, 1533),
  street('砦・東の作業場', 363, 1552, 1576),
  street('砦・西塔', 380, 1384, 1408),
  street('砦・番所の西', 380, 1422, 1474),
  // 門楼の裏では元衛兵が伏せている。石壁沿いに走り、立ち上がる前に通る。
  street('砦・門楼裏', 393.25, 1486, 1516),
  street('砦・兵舎', 380, 1525, 1576),
  street('砦・南塔', 414, 1440, 1464),
  street('砦・南の兵舎', 431, 1384, 1408),
  street('山・西の坑夫宅', 496, 2408, 2432),
  street('山・支柱の隙間', 515, 2482, 2500),
  street('山・工房通りの南端', 531.8, 2505, 2558),
  street('山・東の坑夫宅', 530, 2576, 2599),
  street('山・西の工房', 547, 2464, 2488),
  street('山・南東の坑夫宅', 564, 2576, 2599),
  street('山・南端の坑夫宅', 581, 2520, 2544),
  street('村・北の納屋', 1459, 484, 508),
  street('村・農家から納屋へ', 1493, 442, 507),
  street('村・井戸の西', 1510, 456, 494),
  street('村・詰所から教会前へ', 1510, 570, 613),
  street('村・粉屋', 1527, 512, 551),
  street('村・脱穀場', 1561, 402, 438),
  street('町・北東の荷捌き場', 1496, 1636, 1655),
  street('町・北西の家並み', 1514, 1440, 1464),
  street('町・市場への南の路肩', 1514.75, 1476, 1520),
  street('町・市場の店先', 1513, 1525, 1576),
  street('町・染物の露店の脇', 1511, 1570, 1620),
  street('町・大通りの西', 1530, 1495, 1548),
  {
    name: '町・大通りの店から倉庫へ',
    hour: 14,
    start: [1566, 1532],
    route: [
      [1581, 1532],
      [1585, 1528],
      [1625, 1528],
      [1628, 1532],
      [1646, 1532],
    ],
    foes: [],
  },
  street('町・東の家並み', 1549, 1585, 1628),
  street('町・南西の店', 1564, 1468, 1492),
  street('町・酒場前', 1564, 1510, 1548),
  street('町・南東の家並み', 1564, 1622, 1646),
  street('町・染物と荷捌き場', 1581, 1468, 1534),
  street('リート沼・北の漁師宅', 1553, 2612, 2636),
  street('リート沼・漁師宅の表通り', 1570, 2542, 2566),
  street('リート沼・西の舟小屋', 1587, 2458, 2482),
  street('リート沼・水門の北', 1587, 2500, 2525),
  street('リート沼・堤沿いの舟小屋', 1587, 2540, 2566),
  street('リート沼・漁師宅の並ぶ通り', 1587, 2570, 2606),
  street('リート沼・東端の漁師宅', 1587, 2612, 2636),
  {
    name: '貯炭庫・炭俵の北を搬出口へ',
    hour: 14,
    start: [452, 473],
    route: [[452, 475], '下る', [446, 473.5], [460, 473.5], [463, 475], '上る', [476, 473]],
    foes: [],
  },
  {
    name: '坑道・岩盤を縫い巻き上げ場の脇へ',
    hour: 14,
    start: [2500, 515],
    route: [
      [2504, 515],
      '下る',
      [2502, 517],
      [2506, 513],
      [2511, 513],
      [2515, 515],
      '上る',
      [2528, 515],
    ],
    foes: [],
  },
  {
    name: '地下倉・酒場から樽を回って荷揚げ口へ',
    hour: 21,
    start: [1536, 1564],
    route: [
      [1536, 1567.5],
      '戸',
      [1536, 1570.5],
      '下る',
      // 樽の東端を回って北へ。走る死者を西壁へ誘い、足が鈍ったところで南へ。
      [1547, 1598],
      [1546.75, 1593.25],
      [1537, 1593.25],
      [1537, 1598],
      { wait: 100 },
      [1537, 1602.5],
      [1553.8, 1602.5],
      [1553.8, 1599.7],
      '地下倉の横木',
      [1554.3, 1598],
      [1561, 1598],
      '上る',
      [1556, 1610.4],
    ],
    foes: [],
  },
  {
    name: '点検廊・水路の北から下流へ',
    hour: 14,
    start: [2508, 1604],
    route: [
      [2512, 1604],
      '下る',
      [2502, 1600],
      [2507, 1602],
      [2513, 1603],
      [2517, 1603],
      [2523, 1604],
      '上る',
      [2537, 1605],
    ],
    foes: [],
  },
]

// 追加区間では目的地ごとに視点を一つ選び、その視点のWASDだけで向きを調整する。
function keys(angle: number) {
  const view = projection(angle, 16)
  const dirs = []
  for (const u of [-1, 0, 1])
    for (const v of [-1, 0, 1]) {
      if (!u && !v) continue
      const { x, y } = view.unproject(u, v, 0)
      const length = Math.hypot(x, y)
      dirs.push({ x: x / length, y: y / length })
    }
  return dirs
}
const horizontal = keys(120),
  vertical = keys(30)
export function steer(player: Pos, dest: Pos) {
  const start = pos(player)
  const x = dest.x - start.x,
    y = dest.y - start.y
  const length = distance(start, dest)
  const dirs = Math.abs(x) > Math.abs(y) ? horizontal : vertical
  return () => {
    const advance = Math.min(1, (distance(start, player) + 0.32) / length)
    const dx = start.x + x * advance - player.x,
      dy = start.y + y * advance - player.y
    return dirs.reduce((best, d) => (d.x * dx + d.y * dy > best.x * dx + best.y * dy ? d : best))
  }
}
