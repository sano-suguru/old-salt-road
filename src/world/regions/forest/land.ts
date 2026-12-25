import type { Spot } from '../../../core/math.ts'
import { ground, type Op } from '../../land.ts'

// 呼び声の森の地形と、出来事からも使う場所。
const p = (...list: readonly (readonly [number, number])[]) => list.map(([x, y]) => ({ x, y }))
// 広場の地面の高さ。吊り階段の下の端と、橋の高さの基準になる。
export const base = 4.3
export const great = { x: 1316, y: 361 }
// 声を真似るものが紛れる窪地と、髪の幹に見せかけて立つ場所。
export const hollow = { x: 1366, y: 366, r: 19 }
export const perches = [
  { x: 1360, y: 358 },
  { x: 1374, y: 361 },
  { x: 1366, y: 377 },
  { x: 1354, y: 370 },
  { x: 1378, y: 372 },
] as const
export const hammer = { x: 1383.4, y: 364.6 }
export const den = { x: 1250, y: 374, r: 13 }
// 夜ごとに伸びた髪がふさぐ所。turn は門の幅の向き。
export const gates = {
  S: { x: 1308.6, y: 409.6, turn: 0.06 },
  N: { x: 1309, y: 333, turn: -0.08 },
} as const
export const yard = { x: 1283, y: 444 }
export const kiln = { x: 1331, y: 440 }
export const chapel = { x: 1326, y: 300 }
export const meadow = { x: 1362, y: 311 }
// 髪の垣。門の両脇から、窪地と狼の巣の手前まで続く。
export const hedges = {
  southWest: p([1306, 409.4], [1298, 408], [1288, 404], [1278, 402], [1269, 396], [1264, 390]),
  southEast: p([1311.2, 409.8], [1318, 411], [1328, 409], [1338, 404], [1345, 397], [1348, 390]),
  northWest: p([1306.4, 333.2], [1298, 334], [1288, 338], [1278, 340], [1269, 347], [1264, 354]),
  northEast: p([1311.6, 332.8], [1318, 333], [1328, 337], [1338, 341], [1344, 347]),
} as const
export const paths: Record<string, Spot[]> = {
  west: p([1304, 377], [1294, 379], [1284, 375], [1272, 374], [1260, 374]),
  east: p([1308, 377], [1322, 381], [1334, 377], [1345, 371], [1356, 367]),
  lodge: p([1294, 445], [1288, 447.5], [1280, 447]),
  kiln: p([1300, 437], [1310, 440], [1320, 443], [1328, 443.6]),
  chapel: p([1303, 312], [1313, 309], [1321, 305.6], [1326, 304.6]),
}
export const land: Op[] = [
  ground.level(1306, 374, 22, base, 14, 1.2),
  // 吊り階段の下の端は、階段の一段目と同じ高さにする。
  ground.shelf(1321.6, 420.4, 5, 5, base, 5),
  ground.shelf(1318.6, 325, 5, 6, base, 5),
  ground.shelf(1277, 440, 13, 12, 4.5, 6),
  ground.level(kiln.x, kiln.y, 9, 4.1, 7),
  ground.level(chapel.x, chapel.y + 3, 6, 5.2, 7),
  ground.mound(chapel.x + 1, chapel.y - 9, 11, 2.2, 1.6),
  // 声のする窪地は、周りより低い。縁へ来るまで、底は見えない。
  ground.mound(hollow.x, hollow.y, 26, -2.6, 1.7, 0.85),
  ground.mound(1392, 360, 13, 3, 1.8),
  ground.mound(den.x, den.y, 17, -1.7, 1.6, 0.9),
  ground.mound(1236, 366, 12, 3, 1.9),
  ground.mound(1246, 388, 9, 2, 1.6),
  ground.mound(1284, 420, 8, 2.1, 1.8),
  ground.shelf(1289, 419.6, 5, 4, 4.4, 2.4),
  ground.mound(1291, 324, 8, 2, 1.8),
  ground.shelf(1296, 324.4, 5, 4, 4.4, 2.4),
  ground.mound(1337, 356, 9, 1.4, 1.4),
  ground.mound(1286, 392, 8, 1.3, 1.4, 0.7),
  ground.pool(1343, 311, 5.4, 3.5, undefined, 0.7),
  ground.mound(1343, 311, 9, -1.5, 1.6, 0.7),
  // 日の届かない森の床。草は切れ間にだけ残し、落ち葉と湿った土を主にする。
  ground.patch(1308, 372, 70, 'wild', 1.5, 16, 0.95),
  ground.patch(1308, 372, 46, 'leaves', 1.9, 22, 0.95),
  ground.patch(1300, 352, 15, 'leaves', 2.8, 6, 0.8),
  ground.patch(1291, 370, 11, 'leaves', 2.7, 5, 0.8),
  ground.patch(1322, 392, 13, 'leaves', 2.8, 6, 0.6),
  ground.patch(1333, 364, 9, 'leaves', 2.7, 5),
  ground.patch(1292, 398, 9, 'leaves', 2.7, 5, 0.6),
  ground.patch(1310, 350, 8, 'wild', 4.4, 4),
  ground.patch(1328, 377, 7, 'wild', 4.4, 4),
  ground.patch(1296, 389, 9, 'wild', 4.6, 4, 0.7),
  ground.patch(great.x, great.y, 7, 'mud', 2.4, 3),
  ground.patch(hollow.x, hollow.y, 20, 'mud', 2.2, 7),
  ground.patch(hollow.x - 4, hollow.y - 4, 7, 'leaves', 3.4, 4),
  ground.patch(hollow.x + 6, hollow.y + 7, 6, 'leaves', 3.4, 4),
  ground.patch(hammer.x, hammer.y, 4, 'bone', 3.6, 2.4),
  ground.patch(den.x, den.y, 13, 'earth', 2.2, 5),
  ground.patch(den.x - 3, den.y - 2, 5, 'bone', 3, 3),
  ground.patch(den.x + 7, den.y + 5, 6, 'leaves', 3, 4),
  ground.patch(1278, 445, 13, 'earth', 1.7, 5, 0.8),
  ground.patch(1283, 449, 5, 'leaves', 2.6, 3),
  ground.patch(1270, 437, 5, 'leaves', 2.6, 3),
  ground.patch(kiln.x, kiln.y, 11, 'ash', 2.6, 5),
  ground.patch(kiln.x - 2, kiln.y + 2, 5, 'mud', 3.2, 3),
  ground.patch(chapel.x, chapel.y + 5, 8, 'leaves', 2.6, 4),
  ground.patch(meadow.x, meadow.y, 17, 'wild', 1.6, 7),
  ground.patch(1262, 300, 13, 'leaves', 2.2, 6),
  ground.patch(1284, 298, 9, 'earth', 1.8, 5),
  ground.patch(1262, 420, 14, 'leaves', 2.2, 6),
  ground.patch(1306, 440, 12, 'leaves', 2.1, 6),
  ground.patch(1350, 420, 14, 'leaves', 2.2, 7),
  // 踏まれて土の出た細道。
  ...Object.values(paths).map((t) => ground.strip(t, 1.5, 'mud', 2.6, 1.2)),
  ...Object.values(hedges).map((t) => ground.strip(t, 2.2, 'mud', 2.8, 1.2)),
]
