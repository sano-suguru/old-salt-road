import type { House } from '../game/model'
import { lodging } from './shelter'

type Spot = [number, number]
type Layout = {
  shelf: Spot
  chest: Spot
  hearth: Spot
  bench: Spot
  bed?: Spot
  bunk?: Spot
}

// 14。戸側を手前（+y）とする。左右は収納を置く側に合わせて家ごとに反転。
// 入口の板戸を開けた時の軌跡と屋内の逃げ道を空け、二人部屋にも寝箱を残す。
const common: Layout = {
  shelf: [-2, -2],
  chest: [2, -0.45],
  bed: [2, -1.95],
  hearth: [2.3, 1.7],
  bench: [-2, 1.6],
}
const stock: Layout = {
  shelf: common.shelf,
  chest: [2, -1.85],
  hearth: common.hearth,
  bench: common.bench,
}
const kitchen: Layout = {
  shelf: [-2.25, -2.45],
  chest: [2, -0.45],
  bed: [2.1, -1.95],
  hearth: [-2.5, 0.25],
  bench: [1.89, 1.3],
}
const yard: Layout = {
  shelf: [-2, -2.5],
  chest: [2.33, -0.11],
  bed: [2.42, 1.33],
  hearth: [1.75, -2.6],
  bench: [-1.92, 0.28],
}
const windowSeat: Layout = {
  shelf: [-2.3, -2.35],
  chest: [2.33, 0.33],
  bed: [2.22, -1.18],
  hearth: [-2.25, 2.28],
  bench: [1.84, 1.59],
}
const watch: Layout = {
  shelf: [-2, 2.29],
  chest: [2, -0.45],
  bed: [2, -1.95],
  hearth: [2.3, 1.36],
  bench: [-1.85, -0.81],
}
const barracks: Layout = {
  ...watch,
  bench: [-1.95, -0.55],
  bunk: [-2.33, -2],
}
const row: Layout = {
  ...common,
  hearth: [-2.39, 2.1],
  bench: [-1.95, 0.48],
  bunk: [2.33, 1.65],
}
const counter: Layout = {
  shelf: [2.35, -2.1],
  chest: [-2.22, -1.95],
  hearth: [2.3, 0.3],
  bench: [-1.97, 1.1],
}
const loading: Layout = {
  shelf: [-1.96, 2.4],
  chest: [-2.39, -1.37],
  hearth: [2.32, -2.1],
  bench: [1.88, -0.68],
}
const forge: Layout = {
  shelf: [-2.15, -2.23],
  chest: [2.34, -0.59],
  hearth: [-2.33, -0.03],
  bench: [-1.79, 1.5],
}
const warehouse: Layout = {
  shelf: [-2.22, -2.15],
  chest: [1.87, 1.48],
  hearth: [1.61, -2.38],
  bench: [2.07, -0.17],
}
const stall: Layout = {
  shelf: [-2, 2.12],
  chest: [2.46, -2.34],
  hearth: [-2.43, -2.4],
  bench: [1.84, 1.6],
}

// 同じ戸口でも、家を出る支度で荷を戸の側へ、襲撃で卓を窓の前へ寄せる。
// 先頭が普段、次が持ち出し、最後が襲撃の時に多い間取り。
type Plans = [Layout, Layout, Layout]
const homes: Plans = [kitchen, yard, windowSeat]
const huts: Plans = [kitchen, common, watch]
const guard: Plans = [watch, common, kitchen]
const workshops: Plans = [forge, loading, counter]
const shops: Plans = [counter, warehouse, stall]
const barns: Plans = [warehouse, loading, forge]
const plans: Record<string, Plans> = {
  農家: homes,
  家屋: homes,
  坑夫宅: homes,
  小屋: huts,
  猟師宅: huts,
  漁師宅: huts,
  渡守小屋: huts,
  塔: guard,
  門楼: guard,
  詰所: guard,
  工房: workshops,
  炉屋: workshops,
  作業場: workshops,
  粉屋: shops,
  店: shops,
  舟小屋: barns,
  倉庫: barns,
  納屋: barns,
  製材所: barns,
}
export function layout(home: House, store: boolean, roll: number): Layout {
  const { id, name, history, w } = home
  // 初動の台所、住民の内室、坑口と荷車・舟の積替え場は専用の作業動線。
  if (
    ['D-h0', 'D-h1', 'C-h1', 'C-h2', 'E-h2'].includes(id) ||
    lodging.some(([, house]) => house === id)
  )
    return store ? stock : common
  if (name === '兵舎') return roll < (w >= 8 ? 0.74 : 0.26) ? barracks : row
  const choices = plans[name]!
  const index = history === 'raid' ? 2 : history === 'moved' ? 1 : 0
  const offset = roll < 0.67 ? 0 : roll < 0.89 ? 1 : 2
  return choices[(index + offset) % 3]!
}
