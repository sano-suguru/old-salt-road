import type { Land, Pos, Prop } from '../game/model'
import { noise } from './noise'
import { addProp, intercept, nearby } from './space'

// 01A/13。尾根の中心線（始点、終点）、厚さ、峰の比高。街道と独立した固定地形。
// 峠では抜け道側を開き、沢沿いでは流路と岸の間に歩ける幅を残す。
const ridges = [
  ['苔の岩棚', 405, 414, 399, 535, 11, 5],
  ['苔の岩棚', 430, 411, 427, 449, 7, 3],
  ['苔の岩棚', 463, 639, 458, 709, 12, 5],
  ['苔の岩棚', 440, 841, 438, 957, 9, 6],
  ['苔の岩棚', 405, 813, 397, 900, 11, 5],
  ['苔の岩棚', 400, 1004, 403, 1156, 8, 4],
  ['白い断崖', 776, 561, 944, 567, 13, 6],
  ['白い断崖', 981, 565, 1091, 564, 12, 7],
  ['白い断崖', 1098, 606, 1188, 606, 9, 5],
  ['白い断崖', 1207, 471, 1232, 367, 12, 5],
  ['白い断崖', 1463, 461, 1469, 552, 11, 6],
  ['白い断崖', 1499, 501, 1490, 651, 9, 4],
  ['白い断崖', 1605, 366, 1780, 359, 14, 6],
  ['緑青の崖', 1828, 306, 1933, 299, 13, 6],
  ['緑青の崖', 1838, 332, 1885, 338, 10, 4],
  ['緑青の崖', 2021, 301, 2167, 307, 12, 6],
  ['緑青の崖', 2168, 388, 2203, 503, 9, 5],
  ['緑青の崖', 2194, 355, 2212, 396, 12, 6],
  ['緑青の崖', 2234, 520, 2365, 509, 12, 5],
  ['緑青の崖', 2455, 505, 2547, 506, 9, 6],
  ['緑青の崖', 2504, 612, 2514, 743, 10, 4],
  ['赤い川崖', 2398, 868, 2392, 968, 8, 4],
  ['赤い川崖', 2392, 993, 2400, 1065, 9, 3],
  ['草の段丘', 579, 1474, 617, 1470, 6, 3],
  ['草の段丘', 570, 1426, 576, 1364, 6, 3],
  ['草の段丘', 880, 1382, 1018, 1389, 12, 4],
  ['草の段丘', 1045, 1412, 1151, 1421, 10, 3],
  ['草の段丘', 1390, 894, 1398, 1034, 11, 4],
  ['草の段丘', 1572, 1183, 1563, 1334, 9, 3],
  ['葦の岸', 1860, 1631, 2008, 1628, 9, 3],
  ['葦の岸', 2062, 1632, 2164, 1627, 7, 3],
  ['葦の岸', 2164, 1594, 2271, 1590, 8, 3],
  // 村から離れても向きを読める長い背。水の抜ける切れ目を行き来できる。
  ['苔の岩棚', 183, 242, 218, 515, 18, 6],
  ['苔の岩棚', 271, 617, 130, 863, 23, 6],
  ['苔の岩棚', 161, 1127, 220, 1275, 17, 4],
  ['白い断崖', 698, 191, 1048, 110, 21, 6],
  ['白い断崖', 1123, 169, 1657, 210, 24, 7],
  ['緑青の崖', 1864, 126, 2182, 173, 18, 6],
  ['緑青の崖', 2659, 227, 2823, 528, 21, 5],
  ['緑青の崖', 2793, 632, 2694, 975, 16, 6],
  ['赤い川崖', 2723, 996, 2958, 1218, 19, 5],
  ['草の段丘', 200, 1805, 482, 1874, 15, 3],
  ['草の段丘', 810, 1820, 1203, 1788, 21, 4],
  ['草の段丘', 1239, 1802, 1548, 1897, 16, 3],
  ['葦の岸', 1917, 1822, 2204, 1775, 19, 3],
  ['葦の岸', 2521, 1770, 2827, 1724, 16, 3],
  ['白い断崖', 796, 719, 1077, 814, 20, 5],
  ['苔の岩棚', 643, 953, 816, 1192, 16, 4],
  ['草の段丘', 1068, 1193, 1267, 1164, 15, 4],
  ['赤い川崖', 1781, 718, 1968, 911, 17, 4],
  ['緑青の崖', 1990, 936, 2086, 1158, 16, 5],
  ['草の段丘', 1722, 1298, 1982, 1253, 15, 3],
] as const

// 1 m刻みの岩盤。村内道や獣道、既設の家と木、生物の居場所との境では
// 岩を割って開口を残す。住人や資材を移さず、遠方の乱数にも影響しない。
export function bluffs(g: Land) {
  const roads: { a: Pos; b: Pos }[] = []
  for (const { points } of g.roads)
    for (let j = 1; j < points.length; j++) roads.push({ a: points[j - 1]!, b: points[j]! })
  const added: Prop[] = []
  for (const [i, [name, x, y, u, v, depth, peak]] of ridges.entries()) {
    // 一つの尾根から遠い道と住人は、岩ごとの照合から外す。
    // 岩の半幅は最大0.55×厚さ＋丸め0.25m。中心の丸め0.5mと道の余白3.5mを含める。
    const margin = depth + 4
    const left = Math.min(x, u) - margin,
      right = Math.max(x, u) + margin
    const top = Math.min(y, v) - margin,
      bottom = Math.max(y, v) + margin
    const paths = roads.filter(
      ({ a, b }) =>
        Math.min(a.x, b.x) <= right &&
        Math.max(a.x, b.x) >= left &&
        Math.min(a.y, b.y) <= bottom &&
        Math.max(a.y, b.y) >= top,
    )
    const actors = g.actors.filter(
      (a) => !a.floor && a.x >= left && a.x <= right && a.y >= top && a.y <= bottom,
    )
    const east = Math.abs(u - x) > Math.abs(v - y)
    const length = east ? u - x : Math.abs(v - y)
    for (let d = 0; d < length;) {
      const step = Math.min(
        length - d,
        depth >= 15 ? 14 + Math.floor(noise(i, d) * 6) : 5 + Math.floor(noise(i, d) * 5),
      )
      const t = (d + step / 2) / length
      const crest = Math.sin(Math.PI * t)
      const width = Math.round(depth * (0.43 + 0.35 * crest + 0.32 * noise(i + 7, d)))
      const w = east ? step : width,
        h = east ? width : step
      const b: Prop = {
        id: (east ? 'bluff-x-' : 'bluff-y-') + i + '-' + d,
        kind: 'stone',
        name,
        x: Math.round(x + (u - x) * t - w / 2) + w / 2,
        y: Math.round(y + (v - y) * t - h / 2) + h / 2,
        w,
        h,
        floor: 0,
        hp: 1,
        items: [],
        stage: Math.round(180 + 100 * (peak - 1.8) * (0.75 * crest + 0.25 * noise(i, d + 3))),
      }
      d += step
      if (step < 2) continue
      const lane = { ...b, w: w + 7, h: h + 7 }
      if (paths.some((p) => intercept(p.a, p.b, lane) <= 1)) continue
      if (actors.some((a) => Math.abs(a.x - b.x) < w / 2 + 2 && Math.abs(a.y - b.y) < h / 2 + 2))
        continue
      if (
        nearby(g, b, Math.hypot(w, h) / 2 + 2).some(
          (p) => Math.abs(p.x - b.x) < (p.w + w) / 2 + 1 && Math.abs(p.y - b.y) < (p.h + h) / 2 + 1,
        )
      )
        continue
      added.push(b)
    }
  }
  for (const b of added) addProp(g, b)
}
