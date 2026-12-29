import type { Spot } from '../../core/coil.ts'
import { foeOf } from '../data/foes.ts'
import type { Space } from '../../world/space.ts'
import type { Foe } from '../state.ts'

// 当たりの円は一つの中心にしかない。大きな体や長い体は、見えている所の全体に円を並べる。
export function spots(f: Foe): readonly Spot[] {
  const { parts } = foeOf(f.kind)
  if (!parts || f.form['hidden']) return [f]
  const c = Math.cos(f.facing),
    s = Math.sin(f.facing),
    fixed = parts.map(([u, v]) => ({ x: f.x + c * u - s * v, y: f.y + s * u + c * v }))
  return [f, ...fixed, ...(f.coil?.slice(0, Math.floor((f.form['out'] ?? 0) / 0.3)) ?? [])]
}

// 体の中心との間に壁がある部分には、壁のこちら側から当たらない。
export function bared(space: Space, f: Foe): readonly Spot[] {
  const list = spots(f)
  if (list.length < 2) return list
  const z = f.z + (f.aloft ?? 0) + 1.2
  return list.filter(
    (p, i) => !i || space.ray(f.layer, { x: f.x, y: f.y, z }, { x: p.x, y: p.y, z }, 'fly') >= 1,
  )
}
