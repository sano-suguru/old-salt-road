import { noise } from './noise'

// 地形の種類。進み方、足音、下草、地面の色を同じ区分から決める。
export type Biome =
  | 'heath'
  | 'wheat'
  | 'deadwood'
  | 'stumps'
  | 'candles'
  | 'battle'
  | 'bog'
  | 'crag'
  | 'slag'
  | 'street'
  | 'yard'

// 中心と半径（m）。先に書いた区画を優先する。街道は固定の経路なので、地形も世界座標に固定する。
type Zone = readonly [Biome, x: number, y: number, rx: number, ry: number]
const zones: readonly Zone[] = [
  ['street', 1552, 1534, 66, 86],
  ['street', 1480, 372, 64, 48],
  ['yard', 497, 1508, 74, 52],
  ['yard', 588, 1504, 28, 28],
  ['candles', 1234, 1452, 52, 74],
  ['battle', 1040, 1402, 128, 66],
  ['battle', 1552, 1318, 62, 78],
  ['battle', 1375, 960, 58, 96],
  ['wheat', 700, 1500, 116, 88],
  ['wheat', 452, 1380, 104, 74],
  ['wheat', 420, 1560, 70, 60],
  ['stumps', 470, 760, 120, 150],
  ['stumps', 860, 575, 210, 84],
  ['deadwood', 440, 1010, 180, 215],
  ['deadwood', 500, 470, 210, 190],
  ['bog', 2070, 1604, 330, 92],
  ['bog', 2540, 1600, 160, 130],
  ['bog', 2460, 1250, 150, 210],
  ['slag', 2470, 540, 160, 130],
  ['slag', 2420, 800, 130, 190],
  ['crag', 1210, 470, 160, 190],
  ['crag', 1930, 330, 330, 120],
  ['crag', 1470, 600, 130, 180],
  ['crag', 1480, 360, 240, 150],
]

export function soft(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    a = x - i,
    b = y - j
  return (
    (noise(i, j) * (1 - a) + noise(i + 1, j) * a) * (1 - b) +
    (noise(i, j + 1) * (1 - a) + noise(i + 1, j + 1) * a) * b
  )
}
export function biome(x: number, y: number): Biome {
  // 境は大小二つのうねりで崩し、楕円の輪郭を見せない。
  let edge = 0
  let ready = false
  for (const [kind, cx, cy, rx, ry] of zones) {
    const u = (x - cx) / rx,
      v = (y - cy) / ry
    const d = u * u + v * v
    // うねりは境を0.525までしか動かさない。離れた所では計算を省く。
    if (d > 1.6) continue
    if (d < 0.47) return kind
    if (!ready) {
      edge = (soft(x / 23, y / 23) - 0.5) * 0.75 + (soft(x / 7, y / 7) - 0.5) * 0.3
      ready = true
    }
    if (d + edge < 1) return kind
  }
  return 'heath'
}
