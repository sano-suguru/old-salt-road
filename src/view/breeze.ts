import { clamp } from '../core/math.ts'
import type { Pos } from '../world/site.ts'

// 風の強さと、踏み分けた草。見た目だけで、足音や見つかりやすさは変えない。
// 風は世界の +x へ吹き、強まった所が波になって渡る。
const pace = 7
export const heading = [0.94, 0.34] as const
const wave = (v: number) => 0.5 + 0.5 * Math.sin(v)
// 普段は静かで、時々強まる（0〜1）。
export const surge = (t: number) => {
  const v = 0.5 * wave(t * 0.37) + 0.3 * wave(t * 0.83 + 1.7) + 0.2 * wave(t * 0.19 + 4)
  return clamp((v - 0.52) / 0.34) ** 1.5
}
// その場に届いている強まり。
export const gust = (t: number, x: number, y: number) =>
  surge(t - (x * heading[0] + y * heading[1]) / pace)
// 吊った物の振れの大きさ。強まる時と嵐に、大きく振れる。
export const heave = (t: number, wind: number, x: number, y: number) =>
  0.45 + (0.35 + 0.5 * wind) * gust(t, x, y) + 0.7 * wind
// その場の、今の風の強さ。穏やかな日は0.1ほどで、強まると0.6、嵐では1を超える。
export function gale(t: number, wind: number, x: number, y: number) {
  const along = x * heading[0] + y * heading[1],
    side = y * heading[0] - x * heading[1],
    late = t - (along + 2.4 * Math.sin(side * 0.21)) / pace,
    ripple = wave(late * 3.1 + Math.sin(side * 0.4 + t * 0.3)) * wave(late * 1.7 + side * 0.13 + 2)
  return (
    (0.16 + 1.15 * wind) * (0.2 + 0.55 * ripple) +
    surge(late) * (0.42 + 0.3 * wind) * (0.65 + 0.35 * ripple)
  )
}

export const cells = 112
const cell = 0.34,
  // 風は大きな波なので、粗く求めてつなぐ。
  coarse = 8,
  knots = cells / coarse + 1
export const metres = cells * cell
const wrap = (i: number) => ((i % cells) + cells) % cells
type Walker = Pos & { r: number }

export class Breeze {
  // 1升4バイト: 押される向き（x、y）と、風の強さ。
  readonly data = new Uint8Array(cells * cells * 4)
  private bent = new Float32Array(cells * cells * 2)
  private owner = new Int32Array(cells * cells).fill(-1 << 30)
  // 横の補間を同じ8行で使い回す。縦を補間する前に丸めない。
  private rows = new Float64Array(cells * knots)
  // 体の周りの草を外へ押し、離れた後は少しずつ起こす。
  private tread(dt: number, list: readonly Walker[]) {
    const { bent } = this,
      keep = Math.exp(-dt / 1.3)
    for (let i = 0; i < bent.length; i++) {
      const v = bent[i]! * keep
      bent[i] = Math.abs(v) < 0.02 ? 0 : v
    }
    for (const w of list) {
      const far = w.r + 0.45,
        n = Math.ceil(far / cell),
        ci = Math.floor(w.x / cell),
        cj = Math.floor(w.y / cell)
      for (let j = cj - n; j <= cj + n; j++)
        for (let i = ci - n; i <= ci + n; i++) {
          const dx = (i + 0.5) * cell - w.x,
            dy = (j + 0.5) * cell - w.y,
            d = Math.hypot(dx, dy)
          if (d >= far) continue
          const at = this.claim(i, j) * 2,
            push = 1.15 * Math.min(1, ((far - d) / far) * 1.8),
            old = Math.hypot(bent[at]!, bent[at + 1]!)
          if (push <= old) continue
          bent[at] = (dx / (d || 1)) * push
          bent[at + 1] = (dy / (d || 1)) * push
        }
    }
  }
  // 歩いて図がずれた時に、前の場所の跡を残さない。
  private claim(i: number, j: number, at = wrap(i) + wrap(j) * cells) {
    const own = i * 8191 + j
    if (this.owner[at] !== own) {
      this.owner[at] = own
      this.bent[at * 2] = this.bent[at * 2 + 1] = 0
    }
    return at
  }
  // 屋根の下や地下では、吹かせずに踏み分けだけを残す。
  update(
    c: { x: number; y: number },
    t: number,
    dt: number,
    wind: number | undefined,
    walkers: readonly Walker[],
  ) {
    this.tread(dt, walkers)
    const { data, bent } = this,
      i0 = Math.floor(c.x / cell) - cells / 2,
      j0 = Math.floor(c.y / cell) - cells / 2
    const { rows } = this
    for (let j = 0; j < knots; j++) {
      const y = (j0 + j * coarse) * cell
      let left = 0
      for (let i = 0; i < knots; i++) {
        const right =
          wind === undefined ? 0 : Math.fround(gale(t, wind, (i0 + i * coarse) * cell, y))
        if (i) {
          const start = j * cells + (i - 1) * coarse
          for (let k = 0; k < coarse; k++) {
            const u = k / coarse
            rows[start + k] = left * (1 - u) + right * u
          }
        }
        left = right
      }
    }
    const start = wrap(i0)
    for (let j = 0; j < cells; j++) {
      const v = j / coarse,
        q = Math.floor(v),
        fv = v - q,
        row = wrap(j0 + j) * cells
      let col = start
      for (let i = 0; i < cells; i++) {
        const k = i + q * cells,
          s = rows[k]! * (1 - fv) + rows[k + cells]! * fv
        const at = this.claim(i0 + i, j0 + j, row + col),
          bx = bent[at * 2]!,
          by = bent[at * 2 + 1]!,
          // 押さえられた草は、風では揺れにくい。
          free = bx || by ? 1 - 0.7 * Math.min(1, Math.hypot(bx, by)) : 1
        if (++col === cells) col = 0
        data[at * 4] = clamp(128 + 100 * (bx + s * free * heading[0]), 0, 255)
        data[at * 4 + 1] = clamp(128 + 100 * (by + s * free * heading[1]), 0, 255)
        data[at * 4 + 2] = clamp(255 * s * free, 0, 255)
      }
    }
    return this
  }
}
