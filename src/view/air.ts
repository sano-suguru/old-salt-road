import type { Game, Pos } from '../game/model'
import { barrier, nearby } from '../world/space'
import { rainHeight } from '../world/rain'
import type { Paint } from './paint'
import { cosB, sinB } from './projection'

// 20B。粒の中心で手前度を求める。発生順を同じ深度の識別子に使い、描画回数には依存させない。
// 通常の雨の範囲では一度用意した一時領域を毎フレーム使い回す。
export class AirOrder {
  private order: number[] = []
  private depths = new Float64Array(1024)
  private sorted = new Float32Array(this.depths.length * 28)
  private compare = (a: number, b: number) => this.depths[a]! - this.depths[b]! || a - b
  arrange(p: Paint) {
    const { count, data, cos, sin } = p
    if (count < 2) return
    if (count > this.depths.length) {
      this.depths = new Float64Array(count * 2)
      this.sorted = new Float32Array(this.depths.length * 28)
    }
    this.order.length = count
    for (let j = 0; j < count; j++) {
      const i = j * 28
      const x = data[i]! + data[i + 21]!,
        y = data[i + 1]! + data[i + 22]!,
        z = data[i + 2]! + data[i + 23]!
      this.depths[j] = ((x * sin + y * cos) * cosB + z * sinB) * 0.5
      this.order[j] = j
    }
    this.order.sort(this.compare)
    for (let j = 0; j < count; j++) {
      const i = this.order[j]! * 28
      for (let k = 0; k < 28; k++) this.sorted[j * 28 + k] = data[i + k]!
    }
    data.set(this.sorted.subarray(0, count * 28))
  }
}

// 表示のために切った壁も、そこから向こうへ煙や砂埃を通さない。
export function clearAir(g: Game, source: Pos, x: number, y: number, top: number) {
  const at = { x, y, floor: source.floor }
  // 煙から起点へ辿り、起点の岩そのものより手前の壁だけで遮る。
  const hit = barrier(g, at, source, 'sight')
  if (hit && hit !== source) return false
  const roof = at.floor < 0 ? 3 : rainHeight(x, y, g.houses, nearby(g, at, 0))
  return !roof || top < roof
}
