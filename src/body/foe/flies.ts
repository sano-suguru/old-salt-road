import { clamp, mix, smooth, TAU } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { tint } from '../core/ink.ts'
import { advance, type Puppet } from '../core/puppet.ts'
import { at, frame, type Vec } from '../core/rig.ts'
import { mottle, type Field } from '../core/sculpt.ts'
import type { Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { drift, memoOf, worn } from './beast-pose.ts'
import { part } from './beast-shape.ts'

// 肉蝿の群れ。一匹を一画素ほどの粒にし、粒の塊を違う速さで回して渦に見せる。
const unit = 1 / 28
const black = (x: number, y: number, z: number) => {
  const v = mottle(x, y, z, 26, 3)
  return v > 0.72 ? tint(0x3d4a50, 1.1, 7) : tint(0x17151a, 0.8 + v * 0.8, 3)
}
const cell = (v: number) => Math.floor(v / unit)
// 塊の中の粒。中心ほど濃い。
const grainy =
  (seed: number, r: number, dense: number): Field =>
  (x, y, z) => {
    const d = Math.hypot(x, y, z * 1.25) / r
    if (d > 1) return 0.05
    return trait(cell(x) * 7919 + cell(y) * 104729 + cell(z) * 1299709 + seed, 5) <
      dense * (1.05 - d) ** 1.6
      ? -0.01
      : 0.05
  }
const cloud = (n: number, r: number, dense: number) =>
  part(
    `flies/cloud${n}`,
    unit,
    [
      [-r, -r, -r],
      [r, r, r],
    ],
    () => [{ field: grainy(n * 31, r, dense), ink: black }],
  )
const thick = [0, 1, 2].map((n) => cloud(n, 0.26, 0.3)),
  thin = [3, 4, 5].map((n) => cloud(n, 0.36, 0.07))
// 張り付いた塊。重なった虫の背で、縁は粒になって散る。
const crusts = [0, 1, 2].map((n) =>
  part(
    `flies/crust${n}`,
    unit,
    [
      [-0.34, -0.28, -0.04],
      [0.34, 0.28, 0.18],
    ],
    () => [
      {
        field: (x, y, z) => {
          const r = Math.hypot(x / 0.32, y / 0.26) + (mottle(x, y, 0, 9, n) - 0.5) * 0.5
          const rough = trait(cell(x) * 7919 + cell(y) * 104729 + n, 7)
          if (r > 0.72 && rough > 1.5 - r) return 0.05
          return z - 0.12 * Math.sqrt(Math.max(0, 1.05 - r)) - rough * 0.05
        },
        ink: black,
      },
    ],
  ),
)
// 倒れた後に床へ散る粒。
const litter = part(
  'flies/litter',
  unit,
  [
    [-0.5, -0.5, 0],
    [0.5, 0.5, 0.05],
  ],
  () => [
    {
      field: (x, y, z) =>
        z < unit &&
        trait(cell(x) * 7919 + cell(y) * 104729, 8) < 0.16 * (1 - Math.hypot(x, y) * 1.9)
          ? -0.01
          : 0.05,
      ink: black,
    },
  ],
)
export function flies(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const k = memoOf(m)
  advance(m, s, seconds, () => 1, { turning: 6 })
  const dress = worn({}, s)
  const settled = drift(k, 'settled', clamp(s.form?.['settled'] ?? 0), 2.6, m.dt)
  const spread = s.form?.['spread'] ?? 0.6
  const gone = s.dead === undefined ? 0 : smooth(0, 0.7, s.dead)
  // 打たれると一瞬散り、また集まる。
  const burst = clamp(1 - (s.hurt ?? 9) / 0.5) * 0.7
  const wide = spread * (1 + burst) * mix(1, 0.8, settled)
  const t = m.time,
    root = frame(s.x, s.y, s.z, m.angle)
  const vx = drift(k, 'vx', m.vx, 3, m.dt),
    vy = drift(k, 'vy', m.vy, 3, m.dt)
  const lift = (s.aloft ?? 0) + mix(0.95, 0.35, settled)
  const cloudAt = (i: number, n: number, dense: boolean) => {
    const q = (a: number) => trait(s.seed * 29 + i + (dense ? 0 : 50), a)
    const up = (i + q(1)) / n,
      turn = up * TAU * 1.1 + (i % 2) * Math.PI
    // 二本の腕が捩れて昇る。上へ行くほど広く、遅く回る。
    const rate = (dense ? 3.4 : 2.3) * (1.25 - up * 0.6) * (0.85 + q(2) * 0.3)
    const a = t * rate + turn + q(3) * 0.5
    const r =
      wide * (dense ? 0.25 + 0.5 * up : 0.5 + 0.75 * up) * (1 + 0.22 * Math.sin(t * 2.3 + q(4) * 9))
    const z =
      lift +
      (up - 0.5) * (dense ? 1.25 : 1.7) * mix(1, 0.35, settled) * (0.7 + 0.5 * spread) +
      0.1 * Math.sin(t * 3.1 + q(5) * 9)
    // 進むと、上の粒ほど遅れて尾を引く。
    const late = 0.16 + 0.2 * up
    const size = (s.size ?? 1) * (0.85 + 0.3 * q(6)) * mix(1, 0.75, settled)
    return frame(
      s.x + Math.cos(a) * r - vx * late + 0.04 * Math.sin(t * 17 + i),
      s.y + Math.sin(a) * r - vy * late + 0.04 * Math.cos(t * 19 + i * 2),
      s.z + Math.max(0.06, mix(z, 0.03, gone * gone)),
      a * 1.3 + i,
      0.4 * Math.sin(t * 1.7 + i),
      0,
      size * (1 - 0.65 * gone),
    )
  }
  const many = gone >= 1 ? 0 : Math.round(mix(13, 3, settled) * (1 - gone * 0.6)),
    few = gone >= 1 ? 0 : Math.round(mix(10, 7, settled) * (1 - gone * 0.6))
  for (let i = 0; i < many; i++) out.put(thick[i % 3]!(), cloudAt(i, 13, true), dress)
  for (let i = 0; i < few; i++) out.put(thin[i % 3]!(), cloudAt(i, 10, false), dress)
  if (settled > 0.05 && !gone)
    for (let i = 0; i < 8; i++) {
      const q = (a: number) => trait(s.seed * 17 + i, a)
      const x = ((i % 4) / 3 - 0.5) * 1.9 * spread + (q(1) - 0.5) * 0.2,
        y = ((i >> 2) - 0.5) * 0.7 * spread + (q(2) - 0.5) * 0.2
      // 表面が絶えず蠢く。
      const [ax, ay] = [Math.sin(t * 2.1 + i * 2) * 0.02, Math.cos(t * 1.7 + i) * 0.02]
      const grow = clamp(settled * 1.6 - q(3) * 0.6)
      if (grow > 0.05)
        out.put(
          crusts[i % 3]!(),
          frame(
            ...at(root, [x + ax, y + ay, 0.05 + 0.1 * q(4)]),
            q(5) * 6 + 0.05 * Math.sin(t * 5 + i),
            0.12 * Math.sin(t * 1.3 + i),
            0,
            grow * (0.8 + 0.35 * q(6)),
          ),
          dress,
        )
    }
  if (gone > 0.4)
    for (const i of [0, 1])
      out.put(
        litter(),
        frame(
          s.x + 0.2 * i,
          s.y - 0.1 * i,
          s.z,
          i * 2 + s.seed,
          0,
          0,
          gone * (1 + 0.6 * i) * (0.5 + spread * 0.7),
        ),
        dress,
      )
  const mid: Vec = [s.x, s.y, s.z + mix(lift, 0.05, gone)]
  return { head: mid, chest: mid, hands: [mid, mid], feet: [mid, mid] }
}
