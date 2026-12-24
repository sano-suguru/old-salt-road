import { vertexHeight as height } from '../world/elevation'
import type { Paint } from './paint'

// 16 mの区画のうち、起伏のない所の標高。平場の多い集落で一頂点ずつの計算を省く。
// 四隅と中央がそろえば、双一次補間の谷も、区画より広い段も、その中では平ら。
const across = 192,
  down = 128
const plains = new Float64Array(across * down).fill(-1)
function survey(i: number, j: number) {
  const x = i * 16,
    y = j * 16,
    far = 15.999
  const level = height(x, y)
  const flat =
    height(x + far, y) === level &&
    height(x, y + far) === level &&
    height(x + far, y + far) === level &&
    height(x + 8, y + 8) === level
  return (plains[j * across + i] = flat ? level : NaN)
}

// 不動の背景では組み直した時だけ変換する。動くものは補間・接地後の座標。
// 立体の断面は、置くときに足元の標高を加える。
function raise(a: Float32Array, stride: number, count: number, start = 0) {
  const end = start + stride * count
  for (let k = start; k < end; k += stride) {
    const x = a[k]!,
      y = a[k + 1]!
    const i = x >> 4,
      j = y >> 4
    let level = NaN
    if (i >= 0 && i < across && j >= 0 && j < down) {
      level = plains[j * across + i]!
      if (level === -1) level = survey(i, j)
    }
    a[k + 2] = a[k + 2]! + (level === level ? level : height(x, y))
  }
}
// 手や目の面を前回から再利用できるよう、一体分ずつ先に補正する。
export function raiseFaces(p: Paint, start: number) {
  raise(p.data, 7, (p.count - start) * 4, start * 28)
}
// 地形補正済みの人物と川面を飛ばす。舟や井戸の水はその後ろに並ぶ。
export function raiseLand(p: Paint, fixedStart = 0, fixedCount = 0) {
  const end = fixedStart + fixedCount
  if (fixedStart) raise(p.data, 7, fixedStart * 4)
  raise(p.data, 7, (p.count - end) * 4, end * 28)
  raise(p.lamps, 4, p.used)
}

// 飛翔する道具は足元に沿わせない。直前に描いた穂先から矢羽まで、同じ平行移動を使う。
export function rigid(p: Paint, start: number, base: number) {
  for (let i = start * 28; i < p.count * 28; i += 7) {
    const a = p.data
    a[i + 2] = a[i + 2]! + (base - height(a[i]!, a[i + 1]!))
  }
}
