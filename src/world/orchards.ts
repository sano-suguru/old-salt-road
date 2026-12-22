import type { Land } from '../game/model'
import { InvalidLayout } from './alternative'
import { blocked, inside, nearby } from './space'
import { worldRoll } from './random'
import { orchardVersion } from './version'

type Point = [number, number]
type Beds = [Point, Point, Point, Point, Point, Point, Point, Point]
type Grove = {
  spring: Point
  fruit: Beds
  branch: Beds
  rock: Beds
}

// 03・09A・12。座標は街道の交点から。水は通りを外れた平場、枝は林縁か剪定跡、
// 石は水際や石工の作業跡へ。枝と石の一つ目は人家を探す途中で拾える。
const plots: Record<string, Grove> = {
  // 炭窯から林へ。南の沢で列が分かれ、林側に実生が残る。
  A: {
    spring: [4, 31],
    fruit: [
      [-5, 81],
      [-9, 78],
      [-13, 81],
      [-19, 80],
      [-24, 75],
      [-27, 80],
      [-11, 88],
      [-21, 89],
    ],
    branch: [
      [-5, 3.7],
      [-25, 3],
      [-26.5, 2.8],
      [-33.7, 3.8],
      [-9, 76],
      [-14, 78],
      [-22, 77],
      [-23, 89],
    ],
    rock: [
      [4.8, 3.7],
      [5.7, 29.4],
      [6.5, 31.9],
      [3.5, 32.8],
      [-35.6, 6.8],
      [-36, 4.4],
      [-35.8, 9.1],
      [-34.7, 10.7],
    ],
  },
  // 城外の街道東に二つの小区画。石の欠片は門と排水口に寄せる。
  B: {
    spring: [-4.4, 28.1],
    fruit: [
      [5, 70],
      [10, 70],
      [15, 70],
      [5, 75],
      [10, 75],
      [15, 75],
      [20, 79],
      [20, 84],
    ],
    branch: [
      [-4.8, 3.5],
      [-4.3, 29.7],
      [-6.6, 31.1],
      [4, 67.5],
      [8, 73],
      [17.5, 76.2],
      [20, 81.8],
      [21.8, 86],
    ],
    rock: [
      [5.2, 3.4],
      [-4.6, 18.3],
      [-2.05, 21.28],
      [7.5, 23.8],
      [8, 21.5],
      [-6.7, 28.4],
      [-2.6, 31.1],
      [-4, 32.1],
    ],
  },
  // 露頭をよけて扇形に拓いた坑夫の畑。廃材と石は巻き上げ場へ向かう側。
  C: {
    spring: [5.7, -18.95],
    fruit: [
      [-6, 73],
      [-10, 72],
      [-14, 74],
      [-16, 78],
      [-15, 83],
      [-11, 86],
      [-6, 87],
      [-7, 82],
    ],
    branch: [
      [-4.8, 3.9],
      [-7.3, 7.1],
      [-5.8, -11.6],
      [-8.1, -13.6],
      [-4.8, 71],
      [-9.4, 74.8],
      [-17.6, 76],
      [-18, 80],
    ],
    rock: [
      [5, 3.5],
      [3.5, -18.8],
      [8.2, -18.6],
      [10.2, -18.5],
      [7.7, -11.7],
      [10.2, -13.6],
      [16.5, -15],
      [23.4, -14.8],
    ],
  },
  // 石橋村。手前二本は畑の脇。南の畦道を挟んだ六本は整枝した古い並木。
  D: {
    spring: [5.7, 64.8],
    fruit: [
      [-8, 5.5],
      [7, 4.5],
      [-9, 81.5],
      [-15, 81.5],
      [-21, 81.5],
      [-9, 87.5],
      [-15, 87.5],
      [-21, 87.5],
    ],
    branch: [
      [-5, 4],
      [-6.7, 6.9],
      [-5.7, 8.3],
      [-6.9, 12.5],
      [-7.5, 14.7],
      [-9.8, 79.5],
      [-13.5, 80.1],
      [-22.6, 88.7],
    ],
    rock: [
      [5, 4],
      [5.7, 7],
      [4.1, 8.7],
      [6.4, 13.1],
      [4.3, 63.2],
      [4.7, 66.7],
      [7.4, 66.1],
      [8, 63.9],
    ],
  },
  // 市壁の裏、桟橋へ出る手前の細い地所。水場は酒場の角。
  E: {
    spring: [-5.7, 65],
    fruit: [
      [-5, 75],
      [-9, 78],
      [-13, 75],
      [-17, 78],
      [-21, 75],
      [-25, 78],
      [-29, 75],
      [-33, 78],
    ],
    branch: [
      [-4.5, 4],
      [-8.1, 75.1],
      [-11.3, 79],
      [-18.9, 77.4],
      [-27.2, 76.1],
      [-13, 80.5],
      [-9.6, 81.2],
      [-5.9, 82],
    ],
    rock: [
      [4.9, 3.1],
      [-4, 65.1],
      [-6, 66.8],
      [-7.7, 65.4],
      [-3, 77.1],
      [-3.5, 80],
      [-2.6, 82.7],
      [-5, 83.8],
    ],
  },
  // 葦原。飲み水は運河の北。南は堤に沿い一列をなす。折れ枝が流れ着く。
  F: {
    spring: [5.4, 27.8],
    fruit: [
      [-4, 77],
      [-8, 76],
      [-12, 75],
      [-16, 75],
      [-20, 76],
      [-24, 78],
      [-28, 79],
      [-32, 79],
    ],
    branch: [
      [-4.7, 3.2],
      [3.2, 39.6],
      [7.6, 39.2],
      [11.3, 38.4],
      [-13, 54.5],
      [-15.2, 54],
      [-19.4, 53.8],
      [-20.8, 54.5],
    ],
    rock: [
      [4.4, 4.1],
      [7.2, 27.2],
      [5.2, 39.1],
      [5.4, 29.65],
      [-3.3, 39],
      [-5.1, 39.2],
      [-8.7, 38.3],
      [-9, 40.6],
    ],
  },
}
export function orchard(area: string, seed: number) {
  const plan = plots[area]!
  function spot(kind: 'fruit' | 'branch' | 'rock', i: number): Point {
    const [x, y] = plan[kind][i]!
    if (area === 'D' && (kind === 'fruit' ? i < 2 : i === 0)) return [x, y]
    // 整枝した古木ほど元の畦を保つ。剪定枝と石は歩ける空き地の中だけで動かす。
    const span =
      kind === 'fruit' ? (area === 'A' || area === 'C' ? 1.6 : 0.55) : i === 0 ? 0.25 : 0.55
    const drift = (index: number) =>
      span *
      (worldRoll(seed, {
        version: orchardVersion,
        regionId: area,
        placeId: 'field' + i,
        purpose: kind,
        index,
      }) -
        0.5)
    return [x + drift(0), y + drift(1)]
  }
  return { spring: plan.spring, spot }
}

// 木や水場に触れる足場と、小さな拾得物そのものの位置を区別する。
// 固定地形・堤・門・後から置く庇まで含めて地図を確定する前に検査する。
export function checkGatheringSites(g: Land) {
  for (const b of g.props) {
    if (
      (b.kind !== 'well' && b.kind !== 'branch' && b.kind !== 'rock' && b.kind !== 'apple') ||
      !b.id.includes('-town-')
    )
      continue
    const r = b.w / 2
    if (inside(g, b) || ((b.kind === 'branch' || b.kind === 'rock') && blocked(g, b, r)))
      throw new InvalidLayout('採集場所が塞がっている ' + b.id)
    const collision = nearby(g, b, r * Math.SQRT2).find(
      (t) =>
        b !== t && t.hp && Math.abs(b.x - t.x) < r + t.w / 2 && Math.abs(b.y - t.y) < r + t.h / 2,
    )
    if (collision) throw new InvalidLayout('採集場所の重なり ' + b.id + ' ' + collision.id)
  }
}
