import { hit, type Form } from '../bake.ts'
import { clamp, cloud, fract, grain } from '../grain.ts'
import { put, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'

type P = readonly [number, number, number]
const TAU = Math.PI * 2

// 腱を撚った綱の表面。d は綱までの距離、s は綱に沿う位置、a は周りの角度。
export function strand(d: number, s: number, a: number, seed: number) {
  if (d >= hit.d) return
  const lay = fract((a / TAU) * 3 + s * 2.6),
    dry = cloud(s * 1.1, seed, 5),
    fray = grain(s * 7, lay * 5, seed)
  put(
    d,
    stuff.tint,
    dry > 0.7 && fray > 0.35 ? tone.flesh : tone.bone,
    (dry > 0.7 && fray > 0.35 ? 0.24 : 0.38) + 0.3 * fray - (lay < 0.2 ? 0.22 : 0),
    1,
  )
}
// 点を結ぶ腱の綱。
export function sinew(path: readonly P[], r: number, seed = 1): Form {
  let run = 0
  const all = path.slice(1).map((b, i) => {
    const a = path[i]!,
      v: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      l = Math.hypot(...v),
      q = { a, v, l, from: run }
    run += l
    return q
  })
  return (x, y, z) => {
    let best = 1e9,
      s = 0,
      turn = 0
    for (const { a, v, l, from } of all) {
      const p = x - a[0],
        q = y - a[1],
        k = z - a[2],
        t = clamp((p * v[0] + q * v[1] + k * v[2]) / (l * l)),
        e = p - v[0] * t,
        f = q - v[1] * t,
        g = k - v[2] * t,
        d = Math.hypot(e, f, g)
      if (d >= best) continue
      best = d
      s = from + l * t
      turn =
        Math.abs(v[2]) > l * 0.7
          ? Math.atan2(f, e)
          : Math.atan2(g, Math.abs(v[1]) > Math.abs(v[0]) ? e : f)
    }
    strand(best - r, s, turn, seed)
  }
}
