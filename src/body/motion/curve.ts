import { clamp } from '../../core/math.ts'
import { norm, type Vec } from '../core/rig.ts'

// 動きの表。先頭が時刻（1/30秒）で、残りがその時の値。時刻だけの行は、構えの値で埋める。
export type Row = readonly [t: number, ...values: number[]]
export type Rows = readonly Row[]
// 時刻だけを伸ばした表。
export const stretched = (rows: Rows, by: number) =>
  rows.map((r): Row => {
    const [t, ...v] = r
    v.unshift(t * by)
    return [v[0]!, ...v.slice(1)]
  })

const slope = (p: Row | undefined, q: Row, r: Row | undefined, k: number) => {
  if (!p || !r) return 0
  const before = (q[k]! - p[k]!) / (q[0] - p[0]),
    after = (r[k]! - q[k]!) / (r[0] - q[0])
  return before * after > 0 ? (2 * before * after) / (before + after) : 0
}
// 姿勢の間で動きを止めずにつなぐ。行き過ぎて戻る余計な動きは出さない。
export function curve(rows: Rows, t: number): number[] {
  let i = 0
  while (i < rows.length - 2 && rows[i + 1]![0] < t) i++
  const a = rows[i]!,
    b = rows[i + 1]!
  const h = b[0] - a[0],
    u = clamp((t - a[0]) / h)
  const out: number[] = []
  for (let k = 1; k < a.length; k++)
    out.push(
      a[k]! * (1 + 2 * u) * (1 - u) ** 2 +
        b[k]! * u * u * (3 - 2 * u) +
        h * u * (1 - u) * (slope(rows[i - 1], a, b, k) * (1 - u) - slope(a, b, rows[i + 2], k) * u),
    )
  return out
}
export const vec = (v: readonly number[]): Vec => [v[0]!, v[1]!, v[2]!]
export const path = (rows: Rows, t: number, from: Vec): Vec =>
  vec(
    curve(
      rows.map((r): Row => (r.length === 1 ? [r[0], ...from] : r)),
      t,
    ),
  )
export const aim = (rows: Rows, t: number, from: Vec): Vec => norm(path(rows, t, from))
