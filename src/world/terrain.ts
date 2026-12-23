import type { Pos } from '../game/model'
import design from '../../data/design.json'

// 左から水門、渡守小屋、魚籠の岸。深い航路の北縁だけを歩ける浅瀬にする。
export const shoals = [
  { x: 2500, width: 4.8, depth: 4.6 },
  { x: 2520, width: 5.6, depth: 3.9 },
  { x: 2550, width: 4.1, depth: 4.9 },
] as const

// 塀が途切れたところにも、石塀の中心を結ぶ墓地の境を使う。
export const churchyard = { west: 580, east: 593, north: 1480.5, south: 1489.2 }
export function inChurchyard(p: Pos) {
  return (
    p.floor === 0 &&
    p.x >= churchyard.west &&
    p.x <= churchyard.east &&
    p.y >= churchyard.north &&
    p.y <= churchyard.south
  )
}

// 徒歩で渡れない深みがある範囲。岸の形や橋、浅瀬での通行は water で調べる。
const forestRiver = { west: 434, east: 444, north: 385, south: 552 }
const villageRiver = { west: 549, east: 573, north: 1280, south: 1792 }
const canal = { west: 1550, east: 2570, north: 1614, south: 1622 }
export const waterways = [forestRiver, villageRiver, canal] as const

// どの村案でも石橋と浅瀬の接続点は固定。河岸道と畑からの見通しを変える。
export function water(x: number, y: number, template = 0, version = 2) {
  // 旧版の世界では沢のあった場所に建てられた家もあるので地形を変えない。
  if (version >= 3 && y >= 850 && y <= 1100 && Math.abs(x - 2380 - 4 * Math.sin(y * 0.05)) <= 3)
    return 'ford'
  if (y >= canal.north && y <= canal.south && x >= canal.west && x <= canal.east) return 'canal'
  if (version >= 4 && x >= 2494 && x <= 2555 && y >= 1609 && y < 1614) {
    for (const bank of shoals) {
      if (((x - bank.x) / bank.width) ** 2 + ((1614 - y) / bank.depth) ** 2 <= 1) return 'ford'
    }
    return undefined
  }
  if (x >= 2490 && x <= 2570 && y >= 1611 && y < 1614) {
    for (const bank of [2500, 2520, 2550]) if ((x - bank) ** 2 + (y - 1615) ** 2 < 12) return 'ford'
  }
  // 水車の西。主流の判定を優先し、板道の手前だけを浅い引き込みにする。
  if (
    x >= villageRiver.west &&
    x <= villageRiver.east &&
    y >= villageRiver.north &&
    y <= villageRiver.south
  ) {
    const bank =
      561 +
      (template - 1) * 2 * Math.sin(((y - 1510) * Math.PI) / 30) +
      Math.sin(((y - 1510) * Math.PI) / 15)
    if (Math.abs(x - bank) <= 4) {
      if (Math.abs(y - 1510) <= 2.5) return 'bridge'
      if (Math.abs(y - 1540) <= 2) return 'ford'
      return 'river'
    }
    if (version >= 8 && x >= 564 && x < 567.05 && Math.abs(y - 1517) < 1.55) return 'ford'
  }
  if (
    x >= forestRiver.west &&
    x <= forestRiver.east &&
    y >= forestRiver.north &&
    y <= forestRiver.south &&
    Math.abs(x - 439 - Math.sin((y - 490) * 0.2)) < 3
  ) {
    if (Math.abs(y - 490) < 2 || Math.abs(y - 468) < 1.1) return 'bridge'
    if (Math.abs(y - 477) < 1.2) return 'ford'
    return 'river'
  }
  return undefined
}

export function at(x: number, y: number, floor = 0): Pos {
  return { x, y, floor }
}

export function centre(id: string) {
  const [x, y] = design.regions.find((r) => r.id === id)!.centerM
  return at(x!, y!)
}

// 集落の中を通る街道。中心から外へ向かう折れ点を、中心からの相対値で置く。
// 街道の経路と家並みの両方が同じ線を使う。
type Point = readonly [number, number]
export const arms: Record<string, Point[]> = {
  'A-east': [
    [18, 0],
    [40, 5],
    [66, -3],
    [90, 0],
    [110, 0],
  ],
  'A-south': [
    [0, 24],
    [4, 48],
    [-2, 66],
    [0, 95],
  ],
  'A-west': [[-110, 0]],
  'B-west': [
    [-60, 0],
    [-110, 0],
  ],
  'B-east': [
    [60, 0],
    [110, 0],
  ],
  'B-south': [[0, 90]],
  'C-west': [
    [-34, 0],
    [-60, -5],
    [-84, 0],
    [-110, 0],
  ],
  'C-east': [
    [36, 0],
    [56, 4],
    [84, -4],
    [110, 0],
  ],
  'C-south': [[0, 90]],
  'D-north': [
    [-2, 1],
    [-7, 1],
    [-7, -30],
    [-12, -58],
    [-5, -86],
    [-7, -160],
  ],
  'D-west': [
    [-30, 0],
    [-55, 4],
    [-82, -1],
    [-108, 0],
  ],
  'D-east': [
    [51, 0],
    [110, 0],
  ],
  'E-west': [
    [-20, 0],
    [-46, 3],
    [-70, 0],
    [-110, 0],
  ],
  'E-east': [
    [22, 0],
    [40, -3],
    [60, 0],
    [110, 0],
  ],
  'E-north': [
    [0, -20],
    [4, -46],
    [0, -70],
    [0, -100],
  ],
  'E-south': [[0, 81]],
  'F-west': [
    [-12, 0],
    [-30, -3],
    [-51, 0],
    [-78, 0],
    [-110, 0],
  ],
  'F-east': [
    [30, 4],
    [58, -2],
    [110, 0],
  ],
  'F-north': [
    [0, -26],
    [5, -60],
    [0, -90],
  ],
}
const gates: Record<string, [string, string]> = {
  DA: ['D-north', 'A-south'],
  AB: ['A-east', 'B-west'],
  BC: ['B-east', 'C-west'],
  BE: ['B-south', 'E-north'],
  DE: ['D-east', 'E-west'],
  EF: ['E-east', 'F-west'],
  CF: ['C-south', 'F-north'],
}
// 街道の続きにならない側の道。集落の外れで途切れる。
export const spurs = Object.keys(arms).filter((id) => !Object.values(gates).flat().includes(id))
export function arm(id: string): Pos[] {
  const { x, y } = centre(id[0]!)
  return (arms[id] ?? []).map(([dx, dy]) => at(x + dx, y + dy))
}

// 街道の中継点。出入口を家並みの間に予約し、中心間の実長を検査する。
const bends: Record<string, number[][]> = {
  DA: [
    [420, 1300],
    [420, 800],
    [480, 720],
  ],
  AB: [
    [740, 490],
    [780, 585],
    [1190, 585],
    [1250, 380],
  ],
  BC: [
    [1780, 380],
    [1830, 318],
    [2160, 318],
    [2220, 530],
  ],
  BE: [
    [1480, 710],
    [1375, 770],
    [1375, 1100],
    [1550, 1190],
  ],
  DE: [
    [860, 1510],
    [900, 1400],
    [1160, 1400],
    [1200, 1530],
  ],
  EF: [
    [1760, 1530],
    [1820, 1606],
    [2310, 1606],
    [2360, 1570],
  ],
  CF: [
    [2490, 775],
    [2350, 840],
    [2350, 1230],
    [2540, 1310],
  ],
}
export function routes() {
  return design.roads.map((r) => ({
    cart: r.cart,
    points: [
      centre(r.ends[0]!),
      ...arm(gates[r.ends.join('')]![0]),
      ...bends[r.ends.join('')]!.map(([x, y]) => at(x!, y!)),
      ...arm(gates[r.ends.join('')]![1]).toReversed(),
      centre(r.ends[1]!),
    ],
  }))
}

export const crossings = [
  { x: 561, y: 1510, floor: 0, w: 11, h: 5, name: '石橋' },
  { x: 439, y: 490, floor: 0, w: 8, h: 4, name: '上流の橋' },
  { x: 440, y: 468, floor: 0, w: 8, h: 2.2, name: '林の小橋' },
]
