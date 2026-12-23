import type { Pos } from '../game/model'
import { InvalidLayout } from './alternative'
import type { Face } from './frontage'
import { relief } from './relief'
import { arms, at, centre, spurs, water } from './terrain'

// 集落の地割り。通りを先に引き、その両側へ間口の違う宅地を並べる。
// 座標はすべて集落の中心からの相対値（m）。
type Point = readonly [number, number]
type Box = readonly [left: number, top: number, right: number, bottom: number]
export type Lane = {
  id: string
  points?: Point[]
  // 街道の続きを通りにする場合の、街道側の名前。
  arm?: string
  width: number
  // 家どうしの間隔と、通りの縁から家までの距離。
  gap: readonly [number, number]
  setback: readonly [number, number]
  // 続き屋にする割合。
  row?: number
  // 宅地を置かない側。通りの向きに対し右が1、左が-1。
  bare?: 1 | -1 | 0
  // 端の折れ点は他の通りや入口につながるため動かさない。
  fixed?: boolean
  // 焼けた区画。家を建てず、すべて廃墟にする。家並みの外なので範囲を別に持つ。
  burnt?: Box
}
export type Lot = {
  name: string
  x: number
  y: number
  w: number
  h: number
  face: Face
  reach: number
  row?: boolean
  lane?: string
  order?: number
  burnt?: boolean
}
export type Draw = (placeId: string, purpose: string, index?: number) => number

type Plan = {
  lanes: Lane[]
  // 目印の家。番号は生成後の家IDになるため、並びを変えない。
  marks: [name: string, x: number, y: number][]
  stock: Record<string, number>
  // 家を建てない場所。広場、仕事場、生物の居場所、地下の入口。
  open: Box[]
  // 家並みを置く範囲。
  bounds: Box
  widths: readonly number[]
  depths: readonly number[]
  // 裏木戸と薪置きのために、家の裏に空ける幅。
  rear: number
  // 中心から離れた宅地が空き地になる強さ。
  spread: number
  taste: Record<string, (x: number, y: number) => number>
}

const near = (x: number, y: number, u: number, v: number, r: number) =>
  Math.exp(-(((x - u) / r) ** 2 + ((y - v) / r) ** 2))

const bank: Point[] = [
  [6.5, 0],
  [6.5, -17],
  [26, -18],
  [42.5, -17],
  [43, -8],
  [45, -3.5],
  [45, -1],
]
const village: Plan = {
  marks: [
    ['農家', 1, -8],
    ['納屋', 14, 8],
    ['農家', -14, -8],
    ['教会', 78, -10],
    ['施療棟', 92, -10],
    ['詰所', 36, -8],
    ['粉屋', 65, 8],
    ['粉屋', 36, 25],
    ['詰所', 65, -8],
  ],
  stock: { 農家: 16, 納屋: 10, 詰所: 2, 粉屋: 2, 教会: 1, 施療棟: 1 },
  lanes: [
    {
      id: 'west',
      arm: 'D-west',
      width: 3,
      gap: [2.5, 9],
      setback: [1.2, 4],
    },
    {
      id: 'east',
      arm: 'D-east',
      width: 3,
      gap: [2.5, 9],
      setback: [1.2, 3],
    },
    {
      id: 'mill',
      points: [
        [3, 0],
        [3, 17],
        [43, 17],
        [43, 30],
      ],
      width: 2,
      gap: [2.5, 8],
      setback: [1.4, 3.4],
      fixed: true,
    },
    {
      id: 'bank',
      points: [
        [6.5, 0],
        [6.5, -17],
        [26, -18],
        [45, -17],
        [45, -1],
      ],
      width: 2,
      gap: [2.5, 8],
      setback: [1.4, 3.4],
      fixed: true,
    },
    {
      id: 'back',
      points: [
        [-7, -30],
        [-24, -35],
        [-42, -28],
        [-62, -34],
        [-80, -25],
        [-90, -10],
        [-88, 0],
      ],
      width: 2,
      gap: [3, 13],
      setback: [1.4, 4.5],
    },
    {
      id: 'heath',
      points: [
        [-7, -50],
        [12, -47],
        [28, -36],
        [26, -18],
      ],
      width: 1.8,
      gap: [4, 14],
      setback: [1.6, 5],
    },
    {
      id: 'south',
      points: [
        [3, 17],
        [-2, 28],
        [-13, 38],
        [-12, 52],
        [1, 62],
      ],
      width: 2,
      gap: [3, 11],
      setback: [1.4, 4.5],
    },
    {
      id: 'field',
      points: [
        [-30, 0],
        [-34, 14],
        [-28, 28],
        [-13, 38],
      ],
      width: 2,
      gap: [3, 11],
      setback: [1.4, 4],
    },
    {
      id: 'marsh',
      points: [
        [-34, 14],
        [-52, 22],
        [-70, 19],
        [-82, -1],
      ],
      width: 1.8,
      gap: [3, 13],
      setback: [1.4, 4.5],
    },
  ],
  open: [
    [-7, -6, 0, 3],
    [-6, 5, 1, 15],
    [11, 0, 17, 5],
    [-13, 1, -9, 5],
    [6, -14, 9, -10],
    [-22, 4, -18, 8],
    [39, -16, 47, -9],
    [29, 0, 46, 9],
    [11, 11, 18, 16],
    [2, 61, 10, 70],
    [47, -100, 130, 100],
    [-26, 68, -18, 76],
    [18, 68, 26, 76],
    [-26, -76, -18, -68],
    [18, -76, 26, -68],
  ],
  bounds: [-104, -66, 47, 66],
  widths: [7, 7, 8, 8, 9],
  depths: [7, 7, 8],
  spread: 52,
  rear: 1,
  taste: {
    納屋: (x, y) => 0.5 + Math.hypot(x, y) / 60,
    詰所: () => 1,
    粉屋: () => 1,
  },
}

const forest: Plan = {
  marks: [
    ['製材所', -28, -8],
    ['小屋', -14, -8],
    ['猟師宅', -14, -25],
  ],
  stock: { 小屋: 10, 猟師宅: 4, 製材所: 4 },
  lanes: [
    {
      id: 'east',
      arm: 'A-east',
      width: 3,
      gap: [6, 18],
      setback: [2, 6],
    },
    {
      id: 'clearing',
      points: [
        [18, 0],
        [24, -16],
        [16, -30],
        [30, -46],
        [52, -42],
        [62, -24],
        [66, -3],
      ],
      width: 1.8,
      gap: [6, 16],
      setback: [2, 6],
    },
    {
      id: 'kilns',
      points: [
        [40, 5],
        [44, 22],
        [32, 36],
        [14, 38],
        [0, 46],
      ],
      width: 1.8,
      gap: [6, 16],
      setback: [2, 6],
    },
    {
      id: 'south',
      arm: 'A-south',
      width: 3,
      gap: [6, 16],
      setback: [2, 5],
    },
  ],
  open: [
    [-7, -5, 0, 2],
    [-90, -60, -5, 20],
    [-32, 70, 2, 92],
    [1, 28, 8, 34],
    [3, 2, 7, 6],
  ],
  bounds: [-34, -60, 100, 62],
  widths: [7, 7, 8, 9],
  depths: [7, 7, 8],
  spread: 60,
  rear: 1,
  taste: { 製材所: (x, y) => 0.4 + Math.hypot(x, y) / 50, 猟師宅: (_, y) => (y < -10 ? 2 : 1) },
}

const fortress: Plan = {
  marks: [
    ['門楼', 14, 8],
    ['塔', 14, -25],
    ['兵舎', -14, -8],
  ],
  stock: { 兵舎: 8, 塔: 4, 作業場: 6, 門楼: 2 },
  lanes: [
    {
      id: 'west',
      arm: 'B-west',
      width: 3,
      gap: [0.2, 4],
      setback: [1, 2],
      row: 0.4,
    },
    {
      id: 'east',
      arm: 'B-east',
      width: 3,
      gap: [0.2, 4],
      setback: [1, 2],
      row: 0.4,
    },
    {
      id: 'ward',
      points: [
        [-8, 0],
        [-6.5, -17],
        [14, -17],
        [30, -15],
        [44, -20],
        [46, 0],
      ],
      width: 2,
      gap: [0.2, 4],
      setback: [0.6, 1.6],
      row: 0.4,
    },
    {
      id: 'keep',
      points: [
        [-6.5, -17],
        [-22, -20],
        [-26, -8],
        [-27, 0],
      ],
      width: 2,
      gap: [0.2, 4],
      setback: [0.6, 1.6],
      row: 0.4,
    },
    {
      id: 'road',
      arm: 'B-south',
      width: 3,
      gap: [3, 9],
      setback: [2, 5],
    },
    {
      id: 'stables',
      points: [
        [0, 50],
        [-18, 48],
        [-32, 40],
        [-50, 30],
      ],
      width: 2,
      gap: [2, 8],
      setback: [1, 3],
    },
    {
      id: 'camp',
      points: [
        [0, 52],
        [16, 55],
        [32, 48],
        [46, 34],
      ],
      width: 2,
      gap: [2, 8],
      setback: [1, 3],
    },
  ],
  open: [
    [-7, -5, 0, 2],
    [-18, -1, -10, 6],
    [-10, 12, 11, 47],
    [2, 64, 24, 90],
    [-26, 60, -8, 130],
    [-60, 12, 60, 16],
    [3, -21, 13, -14],
    [-60, -80, -20, -24],
  ],
  bounds: [-57, -46, 57, 62],
  widths: [7, 8, 9],
  depths: [7, 7, 8],
  spread: 60,
  rear: 1,
  taste: {
    作業場: (_, y) => (y > 16 ? 4 : 0.6),
    塔: (x, y) => (y > 16 ? 0.05 : 0.3 + Math.abs(x) / 40),
    門楼: (x, y) => (y > 16 ? 0.05 : Math.abs(x) > 40 ? 5 : 0.5),
  },
}

const mine: Plan = {
  marks: [
    ['炉屋', 14, -8],
    ['工房', -14, -8],
    ['坑夫宅', 28, -8],
  ],
  stock: { 坑夫宅: 8, 工房: 5, 炉屋: 3 },
  lanes: [
    {
      id: 'west',
      arm: 'C-west',
      width: 3,
      gap: [1.6, 8],
      setback: [1, 3],
    },
    {
      id: 'east',
      arm: 'C-east',
      width: 3,
      gap: [1.6, 8],
      setback: [1, 3],
    },
    {
      id: 'south',
      arm: 'C-south',
      width: 3,
      gap: [2, 8],
      setback: [1, 3],
    },
    {
      id: 'slag',
      points: [
        [0, 24],
        [18, 27],
        [34, 20],
        [52, 26],
        [56, 4],
      ],
      width: 2,
      gap: [1.6, 8],
      setback: [0.8, 3],
    },
    {
      id: 'dump',
      points: [
        [0, 26],
        [-18, 22],
        [-32, 30],
        [-50, 22],
        [-60, -5],
      ],
      width: 2,
      gap: [1.6, 8],
      setback: [0.8, 3],
    },
  ],
  open: [
    [-7, -5, 0, 2],
    [2, -40, 40, -11],
    [-60, -40, 60, -19],
    [17, -14, 24, -3],
    [-22, 68, 2, 92],
    [10, 80, 24, 115],
  ],
  bounds: [-80, -18, 80, 62],
  widths: [7, 7, 8],
  depths: [7, 7, 8],
  spread: 45,
  rear: 1,
  taste: { 工房: (x) => (x < 0 ? 2 : 0.7), 炉屋: (_, y) => (y > 14 ? 3 : 0.7) },
}

const city: Plan = {
  marks: [
    ['店', 14, -8],
    ['門楼', -84, -8],
    ['倉庫', 14, 76],
    ['店', -14, 42],
  ],
  stock: { 家屋: 20, 店: 14, 倉庫: 6, 門楼: 2 },
  lanes: [
    {
      id: 'west',
      arm: 'E-west',
      width: 3.4,
      gap: [1.6, 2.6],
      setback: [0.4, 0.9],
      row: 0.75,
    },
    {
      id: 'east',
      arm: 'E-east',
      width: 3.4,
      gap: [1.6, 2.6],
      setback: [0.4, 0.9],
      row: 0.75,
    },
    {
      id: 'quay',
      arm: 'E-south',
      width: 3.4,
      gap: [1.6, 2.6],
      setback: [0.4, 0.9],
      row: 0.7,
    },
    {
      id: 'north',
      arm: 'E-north',
      width: 3.4,
      gap: [1.6, 2.6],
      setback: [0.4, 0.9],
      row: 0.7,
    },
    {
      id: 'tanner',
      points: [
        [0, -20],
        [-14, -21],
        [-27, -17],
        [-42, -21],
      ],
      width: 2.4,
      gap: [1.6, 2.4],
      setback: [0.3, 0.6],
      row: 0.8,
    },
    {
      id: 'well',
      points: [
        [-27, 0],
        [-27, -17],
        [-22, -30],
        [-24, -44],
        [0, -46],
      ],
      width: 2.4,
      gap: [1.6, 2.4],
      setback: [0.3, 0.6],
      row: 0.8,
    },
    {
      id: 'wax',
      points: [
        [0, 19],
        [-14, 18],
        [-28, 21],
        [-44, 18],
        [-46, 3],
      ],
      width: 2.4,
      gap: [1.6, 2.4],
      setback: [0.3, 0.6],
      row: 0.8,
    },
    {
      id: 'tavern',
      points: [
        [0, 34],
        [-14, 34],
        [-28, 35],
        [-28, 21],
      ],
      width: 2.4,
      gap: [1.6, 2.4],
      setback: [0.3, 0.6],
      row: 0.7,
      fixed: true,
    },
    {
      id: 'yard',
      points: [
        [0, 51],
        [-14, 51],
        [-28, 50],
        [-28, 35],
      ],
      width: 2.4,
      gap: [1.6, 2.4],
      setback: [0.3, 0.6],
      row: 0.5,
      fixed: true,
    },
    {
      id: 'scribe',
      points: [
        [0, 22],
        [13, 21],
        [28, 24],
        [42, 20],
        [40, -3],
      ],
      width: 2.4,
      gap: [1.6, 2.4],
      setback: [0.3, 0.6],
      row: 0.8,
    },
    {
      id: 'cooper',
      points: [
        [28, 24],
        [25, 38],
        [29, 52],
        [14, 57],
        [0, 56],
      ],
      width: 2.4,
      gap: [1.6, 2.4],
      setback: [0.3, 0.6],
      row: 0.7,
    },
    {
      id: 'ash-north',
      points: [
        [-66, 0],
        [-64, -18],
        [-70, -36],
        [-58, -52],
        [-36, -62],
        [-10, -64],
      ],
      width: 2.4,
      gap: [1.6, 3],
      setback: [0.3, 1.2],
      row: 0.6,
      burnt: [-78, -70, -3, 60],
    },
    {
      id: 'ash-south',
      points: [
        [-68, 0],
        [-66, 16],
        [-72, 34],
        [-60, 50],
        [-46, 62],
      ],
      width: 2.4,
      gap: [1.6, 3],
      setback: [0.3, 1.2],
      row: 0.6,
      burnt: [-90, -76, -48, 70],
    },
    {
      id: 'ash-west',
      points: [
        [-64, -18],
        [-52, -24],
        [-42, -21],
      ],
      width: 2.4,
      gap: [1.6, 3],
      setback: [0.3, 1.2],
      row: 0.6,
      burnt: [-90, -76, -48, 70],
    },
    {
      id: 'dyers',
      points: [
        [60, 0],
        [62, 18],
        [56, 34],
        [60, 52],
        [44, 60],
        [29, 52],
      ],
      width: 2.4,
      gap: [1.6, 3],
      setback: [0.3, 1.2],
      row: 0.6,
      burnt: [42, 3, 76, 76],
    },
    {
      id: 'close',
      points: [
        [60, 0],
        [64, -18],
        [60, -30],
        [62, -58],
        [30, -62],
        [8, -60],
      ],
      width: 2.4,
      gap: [1.6, 3],
      setback: [0.3, 1.2],
      row: 0.6,
      burnt: [6, -78, 70, -4],
    },
  ],
  open: [
    [-11, -7, 9, 6],
    [11, 0, 17, 5],
    [-110, -90, -50, 60],
    [6, -62, 58, -20],
    [-9, 58, -3, 70],
    [-38, 70, -2, 90],
    [3, 78, 9, 90],
    [9, 66, 19, 73],
    [-24, 34.5, -4, 50],
  ],
  bounds: [-48, -58, 56, 70],
  widths: [7, 7, 7, 8],
  depths: [7, 8, 9],
  spread: 80,
  rear: 0,
  taste: {
    店: (x, y) => 0.4 + 6 * near(x, y, 0, 0, 26),
    倉庫: (_, y) => (y > 38 ? 8 : 0.2),
    門楼: (x) => (x > 34 ? 6 : 0.1),
    家屋: (x, y) => 1 + 2 * near(x, y, -28, -20, 24),
  },
}

const marsh: Plan = {
  marks: [
    ['渡守小屋', -14, 25],
    ['漁師宅', 14, 8],
    ['舟小屋', 14, 25],
    ['渡守小屋', -42, 25],
    ['舟小屋', -28, 25],
  ],
  stock: { 漁師宅: 8, 舟小屋: 6, 渡守小屋: 2 },
  lanes: [
    {
      id: 'west',
      arm: 'F-west',
      width: 3,
      gap: [3, 12],
      setback: [1.4, 5],
    },
    {
      id: 'east',
      arm: 'F-east',
      width: 3,
      gap: [3, 12],
      setback: [1.4, 5],
    },
    {
      id: 'levee',
      points: [
        [-49, 6],
        [-64, 12],
        [-80, 26],
        [-66, 34],
        [-51, 33],
      ],
      width: 2,
      gap: [3, 9],
      setback: [1.2, 4],
    },
    {
      id: 'north',
      arm: 'F-north',
      width: 3,
      gap: [4, 12],
      setback: [2, 5],
    },
    {
      id: 'reeds',
      points: [
        [0, -26],
        [20, -30],
        [40, -22],
        [58, -2],
      ],
      width: 1.8,
      gap: [4, 12],
      setback: [1.6, 5],
    },
  ],
  open: [
    [-7, -5, 0, 2],
    [-54, 27, 24, 100],
    [3, 20, 9, 32],
    [-40, 60, 10, 90],
  ],
  bounds: [-86, -48, 74, 36],
  widths: [7, 7, 8],
  depths: [7],
  spread: 60,
  rear: 1,
  taste: { 舟小屋: (x, y) => (x < -40 && y > 2 ? 6 : 0.3), 漁師宅: (x) => (x > -40 ? 2 : 0.8) },
}
export const settlements: Record<string, Plan> = {
  A: forest,
  B: fortress,
  C: mine,
  D: village,
  E: city,
  F: marsh,
}

// 折れ点を種ごとに少し動かしてから、角を丸めた短い線分にする。
function bend(lane: Lane, draw: Draw): Point[] {
  if (lane.arm) return [[0, 0], ...arms[lane.arm]!]
  const course = lane.points!
  const last = course.length - 1
  const points = course.map(([x, y], i): Point => {
    if (lane.fixed || i === 0 || i === last || course.length < 3) return [x, y]
    return [
      x + (draw(lane.id, 'bend', i * 2) - 0.5) * 5,
      y + (draw(lane.id, 'bend', i * 2 + 1) - 0.5) * 5,
    ]
  })
  const out: Point[] = [points[0]!]
  for (let i = 1; i < last; i++) {
    const [px, py] = points[i - 1]!,
      [x, y] = points[i]!,
      [nx, ny] = points[i + 1]!
    const a = Math.hypot(px - x, py - y),
      b = Math.hypot(nx - x, ny - y)
    const r = Math.min(4, a / 2.2, b / 2.2)
    out.push([x + ((px - x) / a) * r, y + ((py - y) / a) * r])
    out.push([
      x + (((px - x) / a) * r + ((nx - x) / b) * r) / 4,
      y + (((py - y) / a) * r + ((ny - y) / b) * r) / 4,
    ])
    out.push([x + ((nx - x) / b) * r, y + ((ny - y) / b) * r])
  }
  out.push(points[last]!)
  return out
}

// 線分が矩形から limit 未満の距離を通るか。
function crosses(a: Point, b: Point, box: Box, limit: number) {
  const x0 = box[0],
    y0 = box[1],
    x1 = box[2],
    y1 = box[3]
  if (
    (a[0] >= x1 + limit && b[0] >= x1 + limit) ||
    (a[0] <= x0 - limit && b[0] <= x0 - limit) ||
    (a[1] >= y1 + limit && b[1] >= y1 + limit) ||
    (a[1] <= y0 - limit && b[1] <= y0 - limit)
  )
    return false
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d2 = dx * dx + dy * dy
  for (const [x, y] of [a, b]) {
    const u = Math.max(x0 - x, 0, x - x1),
      v = Math.max(y0 - y, 0, y - y1)
    if (u * u + v * v < limit * limit) return true
  }
  // 角が線分の両側に分かれていれば、線分が矩形を貫いている。
  let left = false,
    right = false
  for (const x of [x0, x1])
    for (const y of [y0, y1]) {
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / d2))
      const u = x - a[0] - dx * t,
        v = y - a[1] - dy * t
      if (u * u + v * v < limit * limit) return true
      if (t > 0 && t < 1) {
        if (dx * (y - a[1]) - dy * (x - a[0]) > 0) left = true
        else right = true
      }
    }
  return left && right
}
const boxOf = (l: Pick<Lot, 'x' | 'y' | 'w' | 'h'>): Box => [
  l.x - l.w / 2,
  l.y - l.h / 2,
  l.x + l.w / 2,
  l.y + l.h / 2,
]
const behind = (b: Box, face: Face, d: number): Box => [
  b[0] - (face === 0 ? d : 0),
  b[1] - (face === 1 ? d : 0),
  b[2] + (face === 2 ? d : 0),
  b[3] + (face === 3 ? d : 0),
]
const apart = (a: Box, b: Box) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3])

export type Settlement = { lots: Lot[]; vacant: Lot[]; roads: { cart: boolean; points: Pos[] }[] }

const half = (v: number) => Math.round(v * 2) / 2
export function settle(
  area: string,
  draw: Draw,
  template: number,
  sizes: Record<string, { w: number; h: number }>,
  keep: { trails: Point[][]; spots: Point[] },
): Settlement {
  const plan = settlements[area]!
  const town = centre(area)
  // 畑道の案では、道の角に納屋を固めて置く。
  const barns: Plan['marks'] =
    area === 'D' && template === 1
      ? [
          ['納屋', 14, 25],
          ['納屋', 28, 8],
        ]
      : []
  const lots: Lot[] = [...plan.marks, ...barns].map(([name, x, y], i) => {
    const size = sizes[name] ?? {
      w: area === 'D' && i === 0 ? 8 : 7 + Math.floor(draw('h' + i, 'width') * 3),
      h: 7,
    }
    return { name, x, y, w: size.w, h: size.h, face: y > 0 ? 3 : 1, reach: 8 }
  })
  // 曲げた路地が先に決まった家へ掛かる時は、下書きの道筋のまま通す。
  const lanes = plan.lanes.map((raw) => {
    // 川が西へ寄る案では、河岸の道も水際から離す。
    const shifted = area === 'D' && template === 2 && raw.id === 'bank'
    const lane = shifted ? { ...raw, points: bank } : raw
    const points = bend(lane, draw)
    const clear = lots.every(
      (l) =>
        !points.some((b, i) => i > 0 && crosses(points[i - 1]!, b, boxOf(l), lane.width / 2 + 0.3)),
    )
    return { ...lane, points: clear ? points : bend({ ...lane, fixed: true }, draw) }
  })
  const ways = [
    ...lanes.map(({ points, width }) => ({ points, width })),
    // 宅地を並べない側の街道も、家で塞がない。
    ...Object.entries(arms)
      .filter(([id]) => id[0] === area && !plan.lanes.some((lane) => lane.arm === id))
      .map(([, points]) => ({ points: [[0, 0] as const, ...points], width: 3 })),
    ...keep.trails.map((points) => ({ points, width: 1.4 })),
  ]
  // 宅地の候補ごとに全ての道を調べるので、離れた道は範囲だけで除く。
  const strips = ways.map(({ points, width }) => {
    const limit = width / 2 + 0.3
    const xs = points.map(([x]) => x),
      ys = points.map(([, y]) => y)
    const range: Box = [
      Math.min(...xs) - limit,
      Math.min(...ys) - limit,
      Math.max(...xs) + limit,
      Math.max(...ys) + limit,
    ]
    return { points, limit, range }
  })
  const onWay = (box: Box) =>
    strips.some(({ points, limit, range }) => {
      if (apart(box, range) >= 0) return false
      for (let i = 1; i < points.length; i++)
        if (crosses(points[i - 1]!, points[i]!, box, limit)) return true
      return false
    })
  // 同じ通りの家並みは壁を寄せる。背中合わせの敷地には人が通れる幅を残す。
  const taken = lots.map((l) => behind(boxOf(l), l.face, plan.rear))
  const fits = (box: Box, clearance: number, burnt?: Box) => {
    const [x0, y0, x1, y1] = burnt ?? plan.bounds
    if (box[0] < x0 || box[1] < y0 || box[2] > x1 || box[3] > y1) return false
    if (!burnt && plan.open.some((b) => apart(box, b) < 0.6)) return false
    // 直前に置いた宅地と重なることが多い。
    if (taken.findLast((b) => apart(box, b) < clearance)) return false
    const close = ([x, y]: Point) =>
      x > box[0] - 2 && x < box[2] + 2 && y > box[1] - 2 && y < box[3] + 2
    if (keep.spots.some(close)) return false
    const base = relief(town.x + box[0], town.y + box[1])
    for (const x of [box[0] - 0.5, (box[0] + box[2]) / 2, box[2] + 0.5])
      for (const y of [box[1] - 0.5, (box[1] + box[3]) / 2, box[3] + 0.5])
        if (relief(town.x + x, town.y + y) !== base || water(town.x + x, town.y + y, template))
          return false
    return true
  }
  const found: Lot[] = []
  for (const lane of lanes) {
    const edge = lane.width / 2
    const spans = lane.points.slice(1).map((b, i) => {
      const a = lane.points[i]!
      return { a, b, d: Math.hypot(b[0] - a[0], b[1] - a[1]) }
    })
    const length = spans.reduce((n, s) => n + s.d, 0)
    for (const side of [-1, 1] as const) {
      if (lane.bare === side) continue
      let along = 1 + draw(lane.id, 'start' + side) * 4,
        n = 0
      while (along < length - 1) {
        let rest = along
        const span = spans.find((s) => (rest <= s.d ? true : ((rest -= s.d), false)))!
        const dx = (span.b[0] - span.a[0]) / span.d,
          dy = (span.b[1] - span.a[1]) / span.d
        const px = span.a[0] + dx * rest,
          py = span.a[1] + dy * rest
        // 通りの右手（side=1）は進行方向を右へ90度回した側。
        const ox = -dy * side,
          oy = dx * side
        const flat = Math.abs(oy) >= Math.abs(ox)
        const key = lane.id + side + '-' + n
        const wide = plan.widths[Math.floor(draw(key, 'width') * plan.widths.length)]!,
          deep = plan.depths[Math.floor(draw(key, 'depth') * plan.depths.length)]!
        const setback = lane.setback[0] + draw(key, 'setback') * (lane.setback[1] - lane.setback[0])
        const w = flat ? wide : deep,
          h = flat ? deep : wide
        const face: Face = flat ? (oy > 0 ? 3 : 1) : ox > 0 ? 2 : 0
        let lot: Lot | undefined
        for (let push = 0; push < 5 && !lot; push++) {
          const out = edge + setback + deep / 2 + push * 0.5
          const x = half(flat ? px : px + Math.sign(ox) * out),
            y = half(flat ? py + Math.sign(oy) * out : py)
          const box = boxOf({ x, y, w, h })
          const yard = behind(box, face, plan.rear)
          const row = found.at(-1)
          const joined = !!row?.row && row.lane === key.slice(0, key.lastIndexOf('-'))
          if (!fits(yard, joined ? 0.1 : 1.45, lane.burnt) || onWay(box)) continue
          // 戸口からまっすぐ出た先で、この通りの中心に着く距離。
          let reach = 0
          for (let d = deep / 2 + edge; d <= 12 && !reach; d += 0.25) {
            const u = x + (flat ? 0 : -Math.sign(ox) * d),
              v = y + (flat ? -Math.sign(oy) * d : 0)
            if (spans.some(({ a, b }) => crosses(a, b, [u, v, u, v], 0.45))) reach = d
          }
          if (!reach) continue
          lot = {
            name: '',
            x,
            y,
            w,
            h,
            face,
            reach,
            lane: lane.id + side,
            order: n,
          }
        }
        if (!lot) {
          along += 0.5
          continue
        }
        // 続き屋では次の家の壁を寄せ、ところどころに人一人の通れる隙間を残す。
        const attached = draw(key, 'attached') < (lane.row ?? 0)
        if (attached) lot.row = true
        if (lane.burnt) lot.burnt = true
        found.push(lot)
        taken.push(behind(boxOf(lot), lot.face, plan.rear))
        n++
        const slope = Math.max(Math.abs(dx), Math.abs(dy))
        const gap = attached ? 0.2 : lane.gap[0] + draw(key, 'gap') * (lane.gap[1] - lane.gap[0])
        along += (wide + gap) / slope
      }
    }
  }
  // 続き屋の片割れは、次の家が実際に隣へ寄った時だけ残す。
  for (const [i, lot] of found.entries()) {
    const box = boxOf(lot)
    lot.row = [found[i - 1], found[i + 1]].some(
      (o) => o && o.lane === lot.lane && apart(box, boxOf(o)) < 0.6,
    )
  }
  const stock = { ...plan.stock }
  for (const { name } of lots) stock[name] = stock[name]! - 1
  const names = Object.entries(stock).flatMap(([name, n]) => Array<string>(n).fill(name))
  const plots = found.filter((lot) => !lot.burnt)
  if (plots.length < names.length)
    throw new InvalidLayout(`宅地の不足 ${area} ${plots.length}/${names.length}`)
  // 中心から遠い宅地ほど空き地になりやすい。
  const ranked = plots
    .map((lot) => {
      const key = lot.lane + '-' + lot.order
      const score =
        -Math.log(1 - draw(key, 'plot')) *
        Math.exp(Math.hypot(lot.x, lot.y) / plan.spread) *
        (lot.row ? 0.7 : 1)
      return { lot, key, score }
    })
    .toSorted((a, b) => a.score - b.score)
  const chosen = ranked.slice(0, names.length)
  // 立地を選ぶ家種から先に決め、残りを数の多い家種で埋める。
  const order = Object.keys(stock).toSorted((a, b) => stock[a]! - stock[b]!)
  for (const [trade, name] of order.entries())
    for (let i = 0; i < stock[name]!; i++) {
      const taste = plan.taste[name] ?? (() => 1)
      const best = chosen
        .filter((v) => !v.lot.name)
        .map((v) => ({
          v,
          rank: -Math.log(1 - draw(v.key, 'trade', trade)) / taste(v.lot.x, v.lot.y),
        }))
        .reduce((a, b) => (b.rank < a.rank ? b : a)).v
      best.lot.name = name
    }
  for (const name of Object.keys(stock))
    lots.push(...chosen.filter((v) => v.lot.name === name).map((v) => v.lot))
  return {
    lots,
    vacant: [...ranked.slice(names.length).map((v) => v.lot), ...found.filter((lot) => lot.burnt)],
    roads: [
      ...lanes
        .filter((lane) => !lane.arm)
        .map(({ points }) => ({
          cart: false,
          points: points.map(([x, y]) => at(town.x + x, town.y + y)),
        })),
      ...spurs
        .filter((id) => id[0] === area)
        .map((id) => ({
          cart: true,
          points: [[0, 0], ...arms[id]!].map(([x, y]) => at(town.x + x, town.y + y)),
        })),
    ],
  }
}
