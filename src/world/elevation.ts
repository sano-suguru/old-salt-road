import type { Land, Pos, Prop } from '../game/model'
import { relief, uneven } from './relief'
import { terrainVersion } from './version'

// 谷を横切る測線。各行の左は南北座標、右は西から東へ順に測った標高（m）。
// 集落と水面は平場に、峠から鉱山へ下る運鉱道と旧軍道は長い坂にする。
const east = [0, 640, 768, 1024, 1168, 1280, 1648, 1792, 2160, 2224, 2384, 2624, 3072]
const levels = [
  [0, 12, 12, 14, 16, 17, 18, 18, 17, 16, 17, 17, 17, 20],
  [304, 7, 7, 10, 12, 14, 16, 16, 15, 14, 13, 13, 13, 16],
  [448, 7, 7, 9, 11, 12, 16, 16, 14, 13, 11, 10, 10, 15],
  [608, 7, 7, 9, 11, 12, 14, 14, 12, 11, 10, 10, 10, 13],
  [784, 6, 6, 8, 10, 11, 11, 11, 10, 9, 8, 8, 8, 12],
  [1024, 4, 4, 5, 7, 8, 6, 6, 6, 5, 5, 4, 4, 9],
  [1216, 1, 1, 3, 5, 5, 4, 3, 3, 2, 2, 2, 2, 6],
  [1312, 0, 0, 1, 4, 4, 3, 2, 1, 1, 1, 1, 1, 3],
  [1424, 0, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0, 1],
  [1472, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [1664, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [1792, 0, 0, 1, 4, 5, 4, 1, 1, 2, 2, 2, 2, 4],
  [1920, 4, 2, 3, 7, 9, 7, 4, 3, 5, 5, 5, 4, 6],
  [2048, 7, 4, 6, 9, 11, 9, 7, 6, 8, 8, 8, 7, 9],
]
const span = 193
const heights = new Float32Array(span * 129)
for (let j = 1; j < levels.length; j++) {
  const a = levels[j - 1]!,
    b = levels[j]!
  for (let i = 1; i < east.length; i++) {
    const left = east[i - 1]!,
      right = east[i]!
    for (let x = left; x <= right; x += 16) {
      const u = (x - left) / (right - left)
      const north = a[i]! * (1 - u) + a[i + 1]! * u,
        south = b[i]! * (1 - u) + b[i + 1]! * u
      for (let y = a[0]!; y <= b[0]!; y += 16)
        heights[(y >> 4) * span + (x >> 4)] =
          north + ((south - north) * (y - a[0]!)) / (b[0]! - a[0]!)
    }
  }
}

// 16mごとの測点間は1m格子の頂点でも足元でも同じ双一次補間。
// 教会と施療棟の敷地は川岸の上の段丘。粉屋、詰所との境に短い登りがある。
export function height(x: number, y: number) {
  return valley(x, y) + relief(x, y)
}
function valley(x: number, y: number) {
  if (y <= 1664 && (y >= 1472 || (x < 640 && y >= 1312))) {
    if (x <= 580 || x >= 640 || y <= 1456 || y >= 1520) return 0
    return (
      0.85 *
      Math.min(1, (x - 580) / 2, (640 - x) / 32) *
      Math.min(1, (y - 1456) / 16, (1520 - y) / 6)
    )
  }
  if (y >= 304 && y <= 448) {
    if (x >= 1280 && x <= 1648) return 16
    if (x <= 640) return 7
  }
  const xx = Math.max(0, Math.min(3071.99999, x)),
    yy = Math.max(0, Math.min(2047.99999, y))
  const i = xx >> 4,
    j = yy >> 4,
    k = i + j * span
  const u = xx / 16 - i,
    v = yy / 16 - j
  return (
    (heights[k]! * (1 - u) + heights[k + 1]! * u) * (1 - v) +
    (heights[k + span]! * (1 - u) + heights[k + span + 1]! * u) * v
  )
}
// 炭焼き林はy=608の測線まで7 mの平場。描画用の単精度頂点は
// そのまま同じ高さを使い、地形に接する判定は従来の倍精度内挿を保つ。
export function vertexHeight(x: number, y: number) {
  return x <= 640 && y >= 304 && y <= 608 ? 7 + relief(x, y) : height(x, y)
}
export function altitude(g: Land, p: Pos) {
  return !p.floor && (g.generatorVersion ?? 0) >= terrainVersion ? height(p.x, p.y) : 0
}
export function rise(g: Land, a: Pos, b: Pos) {
  return altitude(g, b) - altitude(g, a)
}
export const scarp = (b: Prop) => b.kind === 'stone' && b.id.startsWith('bluff-')
export function pitch(g: Land, a: Pos, b: Pos & { z?: number }) {
  return Math.atan2((b.z ?? 1) - 1 + rise(g, a, b), Math.hypot(a.x - b.x, a.y - b.y))
}

// 低地の平場だけが見える場合は、地表と全ての小物の頂点を触らずに済む。
// 余白、光源と影の参照先を含む半径を渡す。
export function lowland(x: number, y: number, r: number) {
  if (uneven(x, y, r)) return false
  if (y + r > 1664 || y - r < 1312) return false
  if (x + r <= 580) return true
  if (x - r < 640) return false
  return y - r >= 1472 || (x - r >= 1280 && x + r <= 2624 && y - r >= 1424)
}
