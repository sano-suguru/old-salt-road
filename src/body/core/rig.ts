// 関節のつながり。体の向きは x が前、y が右、z が上。行列は列ベクトル3本と原点。
export type Frame = number[]
export type Vec = readonly [number, number, number]

export function frame(
  x: number,
  y: number,
  z: number,
  yaw = 0,
  pitch = 0,
  roll = 0,
  size = 1,
): Frame {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(roll),
    sr = Math.sin(roll)
  // pitch は前へ倒す向き、roll は右へ傾ける向きを正にする。
  const s = size
  return [
    s * cy * cp,
    s * sy * cp,
    -s * sp,
    s * (cy * sp * -sr - sy * cr),
    s * (sy * sp * -sr + cy * cr),
    -s * cp * sr,
    s * (cy * sp * cr - sy * sr),
    s * (sy * sp * cr + cy * sr),
    s * cp * cr,
    x,
    y,
    z,
  ]
}
export function chain(a: Frame, b: Frame): Frame {
  const out: Frame = []
  for (let i = 0; i < 12; i += 3) {
    const x = b[i]!,
      y = b[i + 1]!,
      z = b[i + 2]!
    out.push(
      a[0]! * x + a[3]! * y + a[6]! * z + (i === 9 ? a[9]! : 0),
      a[1]! * x + a[4]! * y + a[7]! * z + (i === 9 ? a[10]! : 0),
      a[2]! * x + a[5]! * y + a[8]! * z + (i === 9 ? a[11]! : 0),
    )
  }
  return out
}
export const at = (m: Frame, v: Vec): Vec => [
  m[0]! * v[0] + m[3]! * v[1] + m[6]! * v[2] + m[9]!,
  m[1]! * v[0] + m[4]! * v[1] + m[7]! * v[2] + m[10]!,
  m[2]! * v[0] + m[5]! * v[1] + m[8]! * v[2] + m[11]!,
]
export const norm = (v: Vec): Vec => {
  const n = Math.hypot(...v) || 1
  return [v[0] / n, v[1] / n, v[2] / n]
}
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
// 3軸だけを拡大し、原点はそのまま置く。
function axes(x: Vec, y: Vec, z: Vec, from: Vec, size: number): Frame {
  return [
    x[0] * size,
    x[1] * size,
    x[2] * size,
    y[0] * size,
    y[1] * size,
    y[2] * size,
    z[0] * size,
    z[1] * size,
    z[2] * size,
    from[0],
    from[1],
    from[2],
  ]
}
// z軸を from から to の逆向きへ合わせる。骨は原点から下へ伸びる形に彫る。
export function bone(from: Vec, to: Vec, forward: Vec, size = 1): Frame {
  const z = norm([from[0] - to[0], from[1] - to[1], from[2] - to[2]])
  let y = cross(z, forward)
  if (Math.hypot(...y) < 1e-4) y = [0, 1, 0]
  y = norm(y)
  const x = cross(y, z)
  return axes(x, y, z, from, size)
}
// 刃先へ向かって x軸が伸びる道具。
export function pointing(from: Vec, dir: Vec, up: Vec = [0, 0, 1], size = 1): Frame {
  const x = norm(dir)
  let y = cross(up, x)
  if (Math.hypot(...y) < 1e-4) y = [0, 1, 0]
  y = norm(y)
  const z = cross(x, y)
  return axes(x, y, z, from, size)
}
// 二つの骨の先を目標へ届かせる。bend の側へ膝や肘を出す。
export function reach(from: Vec, to: Vec, a: number, b: number, bend: Vec): [Vec, Vec] {
  const d: Vec = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const full = Math.hypot(...d) || 1e-6
  const length = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-3, full))
  const u: Vec = [d[0] / full, d[1] / full, d[2] / full]
  const along = (a * a - b * b + length * length) / (2 * length)
  const out = Math.sqrt(Math.max(0, a * a - along * along))
  const dot = bend[0] * u[0] + bend[1] * u[1] + bend[2] * u[2]
  const side = norm([bend[0] - u[0] * dot, bend[1] - u[1] * dot, bend[2] - u[2] * dot])
  return [
    [
      from[0] + u[0] * along + side[0] * out,
      from[1] + u[1] * along + side[1] * out,
      from[2] + u[2] * along + side[2] * out,
    ],
    [from[0] + u[0] * length, from[1] + u[1] * length, from[2] + u[2] * length],
  ]
}

// 向きだけを移す。原点は足さない。
export const along = (m: Frame, v: Vec): Vec => [
  m[0]! * v[0] + m[3]! * v[1] + m[6]! * v[2],
  m[1]! * v[0] + m[4]! * v[1] + m[7]! * v[2],
  m[2]! * v[0] + m[5]! * v[1] + m[8]! * v[2],
]
export const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const blend = (a: Vec, b: Vec, t: number): Vec => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
export const scaleOf = (m: Frame) => Math.hypot(m[0]!, m[1]!, m[2]!)
// 二つの向きを混ぜて崩れた行列を、直交へ戻す。
export function square(m: Frame, size: number): Frame {
  const x = norm([m[0]!, m[1]!, m[2]!])
  const y = norm(cross([m[6]!, m[7]!, m[8]!], x))
  return [...x, ...y, ...cross(x, y)].map((v) => v * size).concat(m.slice(9))
}
