import { apart } from './frames'
import { H, W } from '../src/view/pixels'

// 周辺減光は画面に付くので、色の一段（255の40分の1）までの差は数えない。
// 右へ x、上へ y 画素動いた視点。WebGLの読み出し順で重なりだけを比べる。
export function differences(a: Uint32Array, b: Uint32Array, x = 0, y = 0, step = 7) {
  let n = 0,
    peak = 0
  for (let v = 0; v < H - y; v++)
    for (let u = 0; u < W - x; u++) {
      const left = a[(v + y) * W + u + x]!,
        right = b[v * W + u]!
      if (left === right) continue
      const gap = apart(left, right)
      if (gap <= step) continue
      n++
      peak = Math.max(peak, gap)
    }
  return { n, peak }
}
