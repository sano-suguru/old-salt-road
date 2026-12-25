import { clamp } from '../../../core/math.ts'
import type { Pose } from '../../core/figure.ts'
import { add, type Vec } from '../../core/rig.ts'
import { curve, type Row } from '../../motion/curve.ts'
import type { Act } from '../../subject.ts'

// 動作の進み。0〜1が予備、1〜2が当たり、2〜3が硬直。渡された秒数に合わせて伸び縮みする。
export function phased({ t, wind, hit, rest }: Act) {
  if (t < wind) return Math.max(0, t / wind)
  if (t < wind + hit) return 1 + (t - wind) / hit
  return 2 + (rest > 0 ? clamp((t - wind - hit) / rest) : 1)
}
export const rung = (u: number, rows: readonly Row[]) => curve(rows, u)
// 一つの値の動き。[時刻, 値] を並べる。
export const line = (u: number, ...rows: readonly (readonly [number, number])[]) =>
  curve(rows, clamp(u, rows[0]![0], rows.at(-1)![0]))[0]!

// 大型の姿勢の節目。腰、背、首は元の姿勢への差、手足は体の座標の位置で書く。省くと元のまま。
export type Key = {
  t: number
  hips?: Vec
  turn?: Vec
  spine?: Vec
  neck?: Vec
  left?: Vec
  right?: Vec
  footL?: Vec
  footR?: Vec
  // 肘を張り出す向き。
  elbows?: readonly [Vec, Vec]
}
const flat = (p: Pose): number[] => [
  ...p.hips,
  ...p.hipTurn,
  ...p.spine,
  ...p.neck,
  ...p.hands[0],
  ...p.hands[1],
  ...p.feet[0],
  ...p.feet[1],
  ...p.elbows[0],
  ...p.elbows[1],
  ...p.toes[0],
  ...p.toes[1],
]
const full = (v: readonly number[], like: Pose): Pose => {
  const at = (i: number): Vec => [v[i * 3]!, v[i * 3 + 1]!, v[i * 3 + 2]!]
  return {
    ...like,
    hips: at(0),
    hipTurn: at(1),
    spine: at(2),
    neck: at(3),
    hands: [at(4), at(5)],
    feet: [at(6), at(7)],
    elbows: [at(8), at(9)],
    toes: [at(10), at(11)],
  }
}
const none: Vec = [0, 0, 0]
const posed = (base: Pose, k: Key): Pose => ({
  ...base,
  hips: add(base.hips, k.hips ?? none),
  hipTurn: add(base.hipTurn, k.turn ?? none),
  spine: add(base.spine, k.spine ?? none),
  neck: add(base.neck, k.neck ?? none),
  hands: [k.left ?? base.hands[0], k.right ?? base.hands[1]],
  feet: [k.footL ?? base.feet[0], k.footR ?? base.feet[1]],
  elbows: k.elbows ? [...k.elbows] : base.elbows,
})
// 節目の間を滑らかにつなぐ。
export function play(base: Pose, keys: readonly Key[], u: number): Pose {
  if (keys.length === 1) return posed(base, keys[0]!)
  const t = clamp(u, keys[0]!.t, keys.at(-1)!.t)
  const rows = keys.map((k): Row => [k.t, ...flat(posed(base, k))])
  return full(curve(rows, t), base)
}
const over = (v: Vec): Vec => [v[0], -v[1], v[2]]
const back = (v: Vec): Vec => [v[0], -v[1], -v[2]]
// 左右を入れ替えた動き。個体と回数で使い分ける。
export const mirrored = (keys: readonly Key[]): Key[] => {
  return keys.map((k) => ({
    t: k.t,
    ...(k.hips && { hips: over(k.hips) }),
    ...(k.turn && { turn: back(k.turn) }),
    ...(k.spine && { spine: back(k.spine) }),
    ...(k.neck && { neck: back(k.neck) }),
    ...(k.right && { left: over(k.right) }),
    ...(k.left && { right: over(k.left) }),
    ...(k.footR && { footL: over(k.footR) }),
    ...(k.footL && { footR: over(k.footL) }),
    ...(k.elbows && { elbows: [over(k.elbows[1]), over(k.elbows[0])] as const }),
  }))
}
