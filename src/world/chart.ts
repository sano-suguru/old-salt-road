import { keysOf } from '../core/keys.ts'
import type { Spot } from '../core/math.ts'

// 島の輪郭、大地の盛り上がり、道、施設の位置。承認された島の地図から写した。
// 画像の座標（幅2352で見た時の画素）を m に直す。
const S = 0.653
const pts = (...v: number[]): Spot[] =>
  Array.from({ length: v.length / 2 }, (_, i) => ({ x: v[i * 2]! * S, y: v[i * 2 + 1]! * S }))

export const size = { w: 1536, h: 1024 } as const
export const coast = pts(
  350,
  95,
  420,
  160,
  530,
  75,
  690,
  80,
  710,
  35,
  830,
  35,
  880,
  85,
  960,
  60,
  1120,
  55,
  1270,
  60,
  1380,
  70,
  1560,
  75,
  1700,
  90,
  1780,
  125,
  1850,
  115,
  1960,
  125,
  2060,
  180,
  2130,
  260,
  2140,
  340,
  2190,
  420,
  2290,
  470,
  2345,
  540,
  2290,
  620,
  2290,
  690,
  2220,
  800,
  2250,
  870,
  2320,
  960,
  2345,
  1060,
  2340,
  1120,
  2270,
  1130,
  2260,
  1095,
  2190,
  1110,
  2120,
  1190,
  2130,
  1260,
  2050,
  1350,
  1960,
  1430,
  1850,
  1420,
  1800,
  1450,
  1700,
  1410,
  1590,
  1460,
  1400,
  1500,
  1200,
  1495,
  1000,
  1500,
  880,
  1535,
  800,
  1500,
  650,
  1490,
  540,
  1475,
  420,
  1430,
  330,
  1380,
  250,
  1370,
  200,
  1380,
  180,
  1340,
  120,
  1280,
  120,
  1190,
  90,
  1110,
  30,
  1040,
  20,
  1005,
  70,
  1000,
  150,
  960,
  130,
  900,
  80,
  850,
  130,
  800,
  100,
  720,
  70,
  600,
  80,
  550,
  130,
  530,
  180,
  440,
  130,
  380,
  170,
  320,
  260,
  240,
  310,
  180,
)
type Ridge = { path: Spot[]; r0: number; r1: number; tall: number }
// 長い丘。ゲーム内では、横たわる体だと説明しない。
export const ridges: Ridge[] = [
  {
    path: pts(1420, 440, 1260, 340, 1100, 290, 920, 320, 760, 345, 680, 360),
    r0: 52,
    r1: 40,
    tall: 7,
  },
  { path: pts(620, 318, 530, 205), r0: 13, r1: 11, tall: 7 },
  { path: pts(600, 335, 460, 262), r0: 13, r1: 12, tall: 8 },
  { path: pts(590, 366, 418, 360), r0: 13, r1: 11, tall: 7.5 },
  { path: pts(610, 400, 470, 458), r0: 13, r1: 11, tall: 6.5 },
  { path: pts(690, 420, 672, 520), r0: 14, r1: 12, tall: 7 },
  { path: pts(1130, 830, 1300, 700, 1480, 560, 1640, 480), r0: 110, r1: 100, tall: 8 },
  { path: pts(1640, 480, 1760, 390), r0: 60, r1: 64, tall: 9 },
  { path: pts(1815, 300, 1825, 295), r0: 92, r1: 92, tall: 19 },
  { path: pts(1080, 790, 930, 720, 780, 720, 560, 830, 370, 935), r0: 66, r1: 44, tall: 7.5 },
  { path: pts(370, 935, 280, 860), r0: 38, r1: 28, tall: 8 },
  { path: pts(1160, 930, 1040, 1110, 890, 1240), r0: 66, r1: 56, tall: 8 },
  { path: pts(890, 1240, 700, 1290, 520, 1320), r0: 54, r1: 40, tall: 8 },
  { path: pts(520, 1320, 440, 1235), r0: 34, r1: 27, tall: 8 },
  { path: pts(1640, 660, 1800, 790, 1950, 940), r0: 56, r1: 46, tall: 7 },
  { path: pts(1950, 940, 1880, 1080, 1790, 1190), r0: 46, r1: 42, tall: 7 },
  { path: pts(1745, 1255, 1735, 1290), r0: 50, r1: 46, tall: 10 },
]
export type RegionId =
  | 'village'
  | 'field'
  | 'marsh'
  | 'mine'
  | 'city'
  | 'forest'
  | 'fortress'
  | 'flower'
  | 'heart'
export const places = {
  ferry: { x: 134, y: 318 },
  village: { x: 431, y: 233 },
  field: { x: 505, y: 650 },
  hill: { x: 580, y: 806 },
  marsh: { x: 764, y: 562 },
  mine: { x: 1019, y: 506 },
  city: { x: 958, y: 372 },
  fortress: { x: 1195, y: 196 },
  forest: { x: 1306, y: 372 },
  flower: { x: 1149, y: 826 },
} as const satisfies Record<string, Spot>
export type Place = keyof typeof places
// 地域の設計が受け持つ半径。その外の野は、地形とまとまりから埋める。
const inner: Record<Place, number> = {
  ferry: 26,
  village: 50,
  field: 95,
  hill: 34,
  marsh: 92,
  mine: 78,
  city: 118,
  fortress: 84,
  forest: 105,
  flower: 46,
}
const discs = keysOf(places).map((id) => ({ id, x: places[id].x, y: places[id].y, r: inner[id] }))
// いちばん近い地域の縁までの距離。地域の内側は負。
export function outside(x: number, y: number) {
  let least = 1e9
  for (const p of discs) least = Math.min(least, Math.hypot(p.x - x, p.y - y) - p.r)
  return least
}
// その場所を受け持つ地域。
export const within = (x: number, y: number): Place | undefined =>
  discs.find((p) => Math.hypot(p.x - x, p.y - y) < p.r)?.id
type Road = {
  id: string
  from: Place
  to: Place
  path: Spot[]
  wide: number
  // 石を敷いた道。擦り減って、所々は土が出ている。
  paved?: true
}
export const roads: Road[] = [
  {
    id: 'ferry-village',
    from: 'ferry',
    to: 'village',
    wide: 3,
    paved: true,
    path: pts(205, 487, 290, 450, 400, 420, 480, 390, 560, 400, 625, 372, 660, 360),
  },
  {
    id: 'village-city',
    from: 'village',
    to: 'city',
    wide: 3.6,
    path: pts(
      660,
      360,
      760,
      362,
      860,
      358,
      1000,
      332,
      1120,
      315,
      1230,
      340,
      1330,
      390,
      1390,
      450,
      1420,
      520,
      1455,
      575,
    ),
  },
  {
    id: 'village-field',
    from: 'village',
    to: 'field',
    wide: 3.2,
    path: pts(660, 360, 640, 420, 625, 500, 690, 620, 745, 740, 755, 900, 772, 995),
  },
  {
    id: 'field-hill',
    from: 'field',
    to: 'hill',
    wide: 3,
    path: pts(772, 995, 790, 1080, 830, 1160, 888, 1234),
  },
  {
    id: 'field-marsh',
    from: 'field',
    to: 'marsh',
    wide: 3,
    path: pts(772, 995, 920, 975, 1020, 935, 1090, 895, 1130, 880),
  },
  {
    id: 'marsh-mine',
    from: 'marsh',
    to: 'mine',
    wide: 3,
    path: pts(1200, 850, 1280, 820, 1400, 795, 1490, 785, 1530, 800),
  },
  {
    id: 'mine-forest',
    from: 'mine',
    to: 'forest',
    wide: 3,
    path: pts(1600, 770, 1700, 740, 1850, 742, 1955, 722, 2005, 640, 2000, 570),
  },
  {
    id: 'city-fortress',
    from: 'city',
    to: 'fortress',
    wide: 3.4,
    path: pts(1500, 560, 1580, 525, 1650, 490, 1740, 440, 1810, 385, 1826, 345),
  },
  {
    id: 'fortress-forest',
    from: 'fortress',
    to: 'forest',
    wide: 2.8,
    path: pts(1826, 345, 1880, 385, 1950, 420, 2005, 490, 2000, 570),
  },
  {
    id: 'mine-flower',
    from: 'mine',
    to: 'flower',
    wide: 2.8,
    path: pts(1700, 740, 1830, 825, 1905, 920, 1915, 985, 1850, 1110, 1800, 1185, 1762, 1225),
  },
  {
    id: 'field-flower',
    from: 'field',
    to: 'flower',
    wide: 2.6,
    path: pts(888, 1234, 1000, 1262, 1200, 1290, 1400, 1330, 1520, 1330, 1640, 1295, 1700, 1275),
  },
]
// 舟の着く岸から、街道や門までの細い道。
export const tracks: Pick<Road, 'id' | 'path' | 'wide'>[] = [
  {
    id: 'shore-city',
    wide: 1.7,
    path: pts(1465.5, 92, 1455, 184, 1430, 291, 1400, 383, 1389, 449),
  },
  { id: 'shore-mine', wide: 1.7, path: pts(1685, 1397, 1678, 1348, 1654, 1311, 1639, 1296) },
  { id: 'shore-flower', wide: 1.7, path: pts(1731, 1397, 1735, 1348, 1746, 1302, 1760, 1280) },
  { id: 'shore-marsh', wide: 1.7, path: pts(1170, 1470, 1182, 1409, 1198, 1348, 1200, 1292) },
  { id: 'shore-field', wide: 1.7, path: pts(773, 1473, 796, 1409, 835, 1332, 876, 1259) },
]
// 地面の溝を流れる神の血。
export const veins: Spot[][] = [
  pts(700, 368, 860, 345, 1000, 322, 1100, 330, 1240, 350, 1350, 400, 1420, 500),
  pts(1480, 700, 1530, 740, 1580, 770),
  pts(1170, 860, 1040, 1010, 930, 1100, 800, 1135, 660, 1135, 480, 1110, 260, 1175),
  pts(1180, 870, 1100, 1060, 980, 1190, 880, 1250, 700, 1295, 590, 1318),
  pts(1160, 855, 960, 790, 780, 748, 640, 790, 440, 885),
  pts(1200, 855, 1340, 842, 1470, 842, 1560, 780),
  pts(1650, 700, 1780, 770, 1900, 900, 1930, 980, 1850, 1120, 1770, 1220),
]
