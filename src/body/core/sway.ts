import { at, cross, sub, type Frame, type Vec } from './rig.ts'

// 髪や布の先を、付け根の動きに遅れて付いてくる重りとして動かす。表示だけに使う。
export type Bob = { p: Vec; v: Vec }
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// m の中の根元 from と先 to を結ぶ部品を、遅れの分だけ根元の周りに回した行列を返す。
export function trail(
  bobs: Record<string, Bob>,
  key: string,
  m: Frame,
  from: Vec,
  to: Vec,
  dt: number,
  pull: number,
  drag: number,
  most: number,
): Frame {
  const root = at(m, from),
    rest = at(m, to)
  const arm = sub(rest, root),
    length = Math.hypot(...arm)
  const known = bobs[key]
  const b =
    known && Math.hypot(...sub(known.p, rest)) <= 1.5
      ? known
      : (bobs[key] = { p: rest, v: [0, 0, 0] })
  const n = Math.ceil(dt / 0.006)
  for (let i = 0; i < n; i++) {
    const h = dt / n
    const push = (j: 0 | 1 | 2) => b.v[j] + ((rest[j] - b.p[j]) * pull - b.v[j] * drag) * h
    const v: Vec = [push(0), push(1), push(2)]
    b.v = v
    b.p = [b.p[0] + v[0] * h, b.p[1] + v[1] * h, b.p[2] + v[2] * h]
  }
  const u: Vec = [arm[0] / length, arm[1] / length, arm[2] / length]
  let d = sub(b.p, root)
  const far = Math.hypot(...d) || 1
  d = [d[0] / far, d[1] / far, d[2] / far]
  let axis = cross(u, d)
  const sine = Math.hypot(...axis)
  if (sine < 1e-5) return m
  axis = [axis[0] / sine, axis[1] / sine, axis[2] / sine]
  const angle = Math.min(most, Math.atan2(sine, dot(u, d)))
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const turn = (v: Vec): Vec => {
    const w = cross(axis, v),
      k = dot(axis, v) * (1 - c)
    return [
      v[0] * c + w[0] * s + axis[0] * k,
      v[1] * c + w[1] * s + axis[1] * k,
      v[2] * c + w[2] * s + axis[2] * k,
    ]
  }
  const column = (i: number): Vec => [m[i]!, m[i + 1]!, m[i + 2]!]
  const o = turn(sub(column(9), root))
  return [
    ...turn(column(0)),
    ...turn(column(3)),
    ...turn(column(6)),
    root[0] + o[0],
    root[1] + o[1],
    root[2] + o[2],
  ]
}
