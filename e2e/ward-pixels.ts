import { H, W } from '../src/view/pixels'

// 右へ x、上へ y 画素動いた視点。WebGLの読み出し順で重なりだけを比べる。
export function differences(a: Uint32Array, b: Uint32Array, x = 0, y = 0) {
  let n = 0,
    peak = 0
  for (let v = 0; v < H - y; v++)
    for (let u = 0; u < W - x; u++) {
      const left = a[(v + y) * W + u + x]!,
        right = b[v * W + u]!
      if (left !== right) {
        n++
        for (const s of [0, 8, 16])
          peak = Math.max(peak, Math.abs(((left >> s) & 255) - ((right >> s) & 255)))
      }
    }
  return { n, peak }
}
