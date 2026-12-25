import type { Puppet } from '../../core/puppet.ts'
import { blend, type Vec } from '../../core/rig.ts'

// 地面に着いた足を世界の位置で覚え、体が離れたときだけ次の置き場所へ運ぶ。
// 体の曲がる獣や、一歩の長い建物でも足が滑らない。
export type Foot = { at: Vec; from: Vec; u: number; time: number }
export type Gait = {
  // 置き場所からどれだけ離れたら踏み出すか、足を上げる高さ、一歩の秒数。
  reach: number
  lift: number
  time: number
}
export const planted = (at: Vec): Foot => ({ at, from: at, u: 1, time: 1 })
const far = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1])
// 踏み出す前に溜め、最後に速く落とす。
const swing = (u: number) => (u < 0.2 ? 0 : ((u - 0.2) / 0.8) ** 1.5)
export function tread(f: Foot, home: Vec, m: Puppet, g: Gait, free: boolean): Vec {
  const gap = far(f.at, home)
  if (gap > g.reach * 5) Object.assign(f, planted(home))
  if (f.u >= 1) {
    f.at = [f.at[0], f.at[1], home[2]]
    // 止まっている間は、ずれが小さくても足を戻す。
    const near = m.speed > 0.08 ? g.reach : g.reach * 0.55
    if (!free || gap < near) return f.at
    f.from = f.at
    f.u = 0
    f.time = Math.min(g.time, m.speed > 0.05 ? (g.reach * 1.1) / m.speed : g.time)
  }
  f.u = Math.min(1, f.u + m.dt / f.time)
  // 着く頃の体の位置へ、進む分だけ先に置く。
  const ahead = (1 - f.u) * f.time + (g.reach * 0.75) / Math.max(0.3, m.speed)
  const to: Vec = [
    home[0] + m.vx * Math.min(ahead, 1.2),
    home[1] + m.vy * Math.min(ahead, 1.2),
    home[2],
  ]
  const k = swing(f.u)
  const [x, y, z] = blend(f.from, to, k)
  f.at = [x, y, z]
  if (f.u >= 1) return f.at
  return [x, y, z + Math.sin(Math.PI * Math.min(1, f.u * 1.05)) * g.lift]
}
// 個体ごとに持つ、描画だけの記憶。
export function memory<T>(make: () => T) {
  const kept = new WeakMap<Puppet, T>()
  return (m: Puppet): T => {
    let v = kept.get(m)
    if (!v) kept.set(m, (v = make()))
    return v
  }
}

// 左右の部位を順に並べ、組にして返す。
export const both = <T>(make: (i: 0 | 1) => T): [T, T] => [make(0), make(1)]
