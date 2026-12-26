import { clamp } from '../../core/math.ts'
import { add, blend, type Vec } from '../core/rig.ts'
import type { Pose } from '../core/figure.ts'
import { approach, type Puppet } from '../core/puppet.ts'
import type { Subject } from '../subject.ts'

// 急な斜面では、登る時は前の土へ手をつき、下りる時は腰を落として後ろの土へ手をつく。
// busy は、物を持っていて地面につけない手。
export function scramble(p: Pose, s: Subject, m: Puppet, busy: readonly [boolean, boolean]) {
  m.steep = approach(m.steep, clamp(s.pitch ?? 0, -1.7, 1.7), 9, m.dt)
  const tilt = m.steep,
    k = clamp((Math.abs(tilt) - 0.4) / 0.4)
  if (k <= 0) return
  const up = tilt > 0,
    step = Math.sin(m.phase) * m.go
  p.hips = add(p.hips, [(up ? 0.06 : -0.08) * k, 0, (up ? -0.13 : -0.24) * k])
  p.hipTurn = add(p.hipTurn, [(up ? 0.2 : -0.1) * k, 0, 0.12 * step * k])
  p.spine = add(p.spine, [(up ? 0.5 : -0.02) * k, 0, (up ? 0.1 * step : -0.45) * k])
  p.neck = add(p.neck, [(up ? -0.45 : 0.1) * k, 0, up ? 0 : 0.4 * k])
  // 足は、体の前後で違う高さの土を踏む。
  p.feet = [
    add(p.feet[0], [0, -0.03 * k, clamp(p.feet[0][0] * tilt, -0.22, 0.42) * k]),
    add(p.feet[1], [0, 0.03 * k, clamp(p.feet[1][0] * tilt, -0.22, 0.42) * k]),
  ]
  for (const i of [0, 1] as const) {
    if (busy[i] || (!up && i)) continue
    const side = i ? 1 : -1,
      reach = 0.09 * step * side
    const x = up ? 0.5 + reach : -0.36 + reach
    const spot: Vec = [x, side * (up ? 0.2 : 0.3), clamp(x * tilt + 0.08, 0.25, 0.98)]
    p.hands[i] = blend(p.hands[i], spot, k)
    p.elbows[i] = blend(p.elbows[i], [-0.6, side * 0.9, up ? -0.2 : 0.3], k)
  }
}
