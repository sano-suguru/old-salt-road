import { chance, clamp, cloud, grain, step } from '../grain.ts'
import { put, rod, stuff } from '../shapes.ts'
import { tone } from '../tones.ts'
import { Mason } from './fortress-kit.ts'
import { mix, type P } from './fortress-skin.ts'
import { crust } from './rocks.ts'

const bump = (v: number) => Math.sqrt(Math.max(0, 1 - 3.8 * v * v))
// 筋の束。along は筋の向き、across は束の並ぶ向き。脂の膜と黒ずみは大きな塊で付ける。
export function sinew(
  d: number,
  along: number,
  across: number,
  seed: number,
  wide = 0.42,
  pale = true,
) {
  if (d > 0.35) {
    put(d, stuff.flesh)
    return
  }
  const n = Math.floor(across / wide),
    f = across / wide - n - 0.5,
    id = chance(n, seed, 5),
    film = cloud(along * 0.34 + seed, across * 0.4, seed),
    line = grain(along * 1.1, across * 9, id * 9)
  const t = film > 0.63 && pale ? tone.bone : film < 0.36 ? tone.gore : tone.flesh
  crust(
    (d - wide * 0.2 * bump(f)) * 0.85,
    stuff.tint,
    t,
    (film > 0.63 && pale ? 0.3 : film < 0.36 ? 0.5 : 0.24) +
      0.3 * step(0.25, 0.75, line) +
      (id - 0.5) * 0.12 -
      (Math.abs(f) > 0.44 ? 0.14 : 0),
    1,
  )
}
// 金色の血の通う細い管。near は管の中心からの距離、中央ほど明るい。
export const gold = (d: number, near = 0, wide = 0.1) =>
  put(d, stuff.amber, 0, 0, 0.95 - clamp(near / wide) * 0.6)
// 曲がった管。通る点の間を滑らかにつないだ物を渡す。
export function pipe(x: number, y: number, z: number, path: readonly P[], r: number, end = r) {
  let d = 1e9,
    run = 0
  const n = path.length - 1
  for (let i = 0; i < n; i++) {
    const e = rod(x, y, z, path[i]!, path[i + 1]!, mix(r, end, i / n), mix(r, end, (i + 1) / n))
    if (e < d) {
      d = e
      run = i
    }
  }
  return [d, run / n] as const
}
export const tubeAt = (
  m: Mason,
  path: readonly P[],
  r: number,
  end: number,
  kind: 'vein' | 'gold',
  seed: number,
) => {
  const e = Math.max(r, end) + 0.1,
    at = (q: 0 | 1 | 2) => path.map((p) => p[q])
  return m.add(
    [Math.min(...at(0)) - e, Math.min(...at(1)) - e, Math.min(...at(2)) - e],
    [Math.max(...at(0)) + e, Math.max(...at(1)) + e, Math.max(...at(2)) + e],
    (x, y, z) => {
      const [d, k] = pipe(x, y, z, path, r, end)
      if (d > 0.6) return
      if (kind === 'gold') gold(d, 0.4 * grain(x * 3, y * 3, z * 3), 0.5)
      else
        sinew(
          d + 0.05,
          k * 6 + z * 0.6 + x * 0.3,
          Math.atan2(y - path[0]![1], x - path[0]![0]) * r * 1.4 + z * 0.2,
          seed,
          Math.max(0.16, r * 0.6),
        )
    },
  )
}
