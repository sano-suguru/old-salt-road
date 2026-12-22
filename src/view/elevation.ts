import { vertexHeight as height } from '../world/elevation'
import type { Paint } from './paint'

// 不動の背景では組み直した時だけ変換する。動くものは補間・接地後の座標。
// 断面は足元、平面の小物は中心を一度だけ上げ、姿勢や寸法を保つ。
function raise(a: Float32Array, stride: number, count: number, start = 0) {
  const end = start + stride * count
  for (let i = start; i < end; i += stride) a[i + 2] = a[i + 2]! + height(a[i]!, a[i + 1]!)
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
  for (const group of [p.people, p.player, p.distant]) raise(group.data, 16, group.count)
  if (p.planes) raise(p.planes.data, 12, p.planes.count, 4)
  raise(p.lamps, 4, p.used)
}

// 飛翔する道具は足元に沿わせない。直前に描いた穂先から矢羽まで、同じ平行移動を使う。
export function rigid(p: Paint, start: number, base: number) {
  for (let i = start * 28; i < p.count * 28; i += 7) {
    const a = p.data
    a[i + 2] = a[i + 2]! + (base - height(a[i]!, a[i + 1]!))
  }
}
