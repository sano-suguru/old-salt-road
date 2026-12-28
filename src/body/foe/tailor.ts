import { clamp, mix } from '../../core/math.ts'
import type { Pose } from '../core/figure.ts'
import { approach, type Puppet } from '../core/puppet.ts'
import { add, along, at, blend, bone, chain, frame, scaleOf, sub, type Vec } from '../core/rig.ts'
import type { Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import { stride } from '../motion/step.ts'
import type { Subject } from '../subject.ts'
import { brute, type Shown } from './giant/brute.ts'
import type { Key } from './giant/pose.ts'
import { memory } from './giant/step.ts'
import { hump, kit, point, tailorBuild } from './giant/tailor.ts'

// 仕立屋。普段は背を丸め、膝を折ったまま小股で進む。縫う間は片膝をつき、針を大きく引き上げる。
const cycle = 1.2
const { hip } = tailorBuild.bones
const loads = [undefined, 'load1', 'load2', 'load3'] as const
const recall = memory(() => ({ low: 0, load: 0 }))
const stance =
  (low: number, load: number) =>
  (m: Puppet, turn: number): Pose => {
    const { phase, go, time: t } = m,
      u = Math.sin(phase),
      w = Math.cos(phase),
      l = stride(phase + Math.PI, cycle * 0.6, 0.12, 0.6),
      r = stride(phase, cycle * 0.52, 0.12, 0.62),
      breath = Math.sin(t * 1.3 + m.seed),
      // 一針ごとに、刺して、糸を引き上げる。
      beat = (t * 0.55 + m.seed) % 1,
      pull = low * Math.sin(clamp((beat - 0.25) / 0.6) * Math.PI) ** 2
    return {
      hips: [
        -0.06 + 0.02 * low,
        0.05 * u * go,
        hip - 0.16 - 0.06 * load - 0.42 * low - 0.05 * Math.abs(w) * go,
      ],
      hipTurn: [0.2 + 0.15 * low, 0.07 * u * go, 0.12 * w * go],
      face: 0.12 * w * go,
      spine: [
        0.52 + 0.12 * load + 0.16 * low + 0.03 * breath - 0.12 * pull,
        0.05 * u * go - 0.05,
        -0.14 * w * go + 0.15 * pull,
      ],
      neck: [-0.62 - 0.06 * load + 0.22 * low, 0.1 * Math.sin(t * 0.5), turn * 0.75],
      feet: [
        [mix(0.08, mix(l[0], 0.42, low), Math.max(go, low)), -0.16, 0.1 + l[1] * go],
        [mix(-0.1, mix(r[0], -0.46, low), Math.max(go, low)), 0.17, 0.1 + r[1] * go],
      ],
      toes: [
        [l[2] * 0.7 * go, 0, -0.25],
        [r[2] * 0.7 * go + 0.9 * low, 0, 0.3],
      ],
      hands: [
        [
          mix(0.42, 0.62, low) + 0.04 * w * go,
          mix(-0.3, -0.12, low),
          mix(0.86, 0.36, low) + 0.02 * breath + 0.05 * load,
        ],
        [
          mix(0.4, 0.5, low) - 0.05 * w * go - 0.1 * pull,
          mix(0.3, 0.14 + 0.35 * pull, low),
          mix(1.02, 0.62 + 0.85 * pull, low),
        ],
      ],
      elbows: [
        [-0.6, -1, 0.3],
        [-0.6, 1, 0.3],
      ],
      knees: [
        [1, -0.6, 0],
        [1, 0.6 - 0.4 * low, 0],
      ],
      grip: [false, true],
      skirt: 0.04 * Math.sin(t * 0.9) - 0.12 * go,
      lock: 0,
    }
  }
// 針を肩の後ろへ高く引き、片足で踏み込んで刺す。
const needle: Key[] = [
  { t: 0 },
  {
    t: 0.55,
    hips: [-0.14, 0, 0.02],
    turn: [-0.1, 0, 0.35],
    spine: [-0.4, 0.05, 0.5],
    neck: [0.25, 0, -0.75],
    left: [0.62, -0.18, 1.25],
    right: [-0.35, 0.42, 1.72],
    footL: [0.24, -0.16, 0.1],
    footR: [-0.4, 0.2, 0.1],
  },
  {
    t: 0.93,
    hips: [-0.2, 0, 0.04],
    turn: [-0.12, 0, 0.42],
    spine: [-0.46, 0.06, 0.58],
    neck: [0.3, 0, -0.9],
    left: [0.68, -0.14, 1.3],
    right: [-0.45, 0.4, 1.85],
    footL: [0.26, -0.16, 0.18],
    footR: [-0.42, 0.2, 0.1],
  },
  {
    t: 1.4,
    hips: [0.34, 0, -0.26],
    turn: [0.2, 0, -0.35],
    spine: [0.1, 0, -0.5],
    neck: [0, 0, 0.7],
    left: [-0.3, -0.5, 1],
    right: [1.1, 0.06, 0.85],
    footL: [0.72, -0.16, 0.1],
    footR: [-0.44, 0.2, 0.13],
  },
  {
    t: 2.3,
    hips: [0.32, 0, -0.28],
    turn: [0.22, 0, -0.32],
    spine: [0.16, 0, -0.45],
    neck: [0, 0, 0.6],
    left: [-0.25, -0.48, 0.95],
    right: [1.02, 0.08, 0.72],
    footL: [0.72, -0.16, 0.1],
    footR: [-0.44, 0.2, 0.13],
  },
  { t: 3 },
]
// 左手の糸を頭の上で回し、前へ投げる。硬直の間に、体ごと後ろへ引き寄せる。
const cast: Key[] = [
  { t: 0 },
  {
    t: 0.35,
    hips: [-0.08, 0, 0.05],
    spine: [-0.5, -0.1, -0.4],
    neck: [0.35, 0, 0.35],
    left: [0.05, -0.42, 2.02],
    right: [0.42, 0.34, 1.1],
    footL: [-0.34, -0.2, 0.1],
    footR: [0.26, 0.2, 0.1],
  },
  {
    t: 0.65,
    hips: [-0.1, 0, 0.05],
    spine: [-0.54, 0.1, -0.3],
    neck: [0.38, 0, 0.25],
    left: [0.24, -0.1, 2.1],
    right: [0.42, 0.34, 1.1],
    footL: [-0.34, -0.2, 0.1],
    footR: [0.26, 0.2, 0.1],
  },
  {
    t: 0.95,
    hips: [-0.16, 0, 0.02],
    spine: [-0.56, -0.12, -0.6],
    neck: [0.4, 0, 0.6],
    left: [-0.42, -0.4, 1.85],
    right: [0.5, 0.26, 1.15],
    footL: [-0.36, -0.2, 0.1],
    footR: [0.28, 0.2, 0.1],
  },
  {
    t: 1.35,
    hips: [0.2, 0, -0.14],
    turn: [0.1, 0, 0.3],
    spine: [0, 0, 0.4],
    neck: [0, 0, -0.5],
    left: [1.02, -0.1, 1.2],
    right: [-0.3, 0.5, 0.95],
    footL: [-0.36, -0.2, 0.13],
    footR: [0.5, 0.2, 0.1],
  },
  {
    t: 2.05,
    hips: [-0.22, 0, -0.18],
    turn: [-0.18, 0, -0.1],
    spine: [-0.4, 0, -0.1],
    neck: [0.25, 0, 0],
    left: [0.36, -0.16, 1.02],
    right: [0.42, 0.1, 1.12],
    footL: [-0.36, -0.2, 0.1],
    footR: [0.46, 0.2, 0.1],
  },
  { t: 3 },
]
const reeling: Omit<Key, 't'> = {
  hips: [-0.18, 0.04, -0.1],
  turn: [-0.15, 0.1, 0],
  spine: [-0.75, 0.2, 0.2],
  neck: [0.1, 0.2, 0],
  left: [0.2, -0.75, 1.5],
  right: [0.1, 0.72, 1.35],
  footL: [0.3, -0.22, 0.1],
  footR: [-0.4, 0.22, 0.1],
}
// 膝が抜け、背の瘤から横へ崩れる。
const fall: Key[] = [
  { t: 0 },
  {
    t: 0.45,
    hips: [-0.1, 0.04, -0.52],
    turn: [0, 0.12, 0],
    spine: [-0.1, 0.15, 0.15],
    neck: [0.4, 0, 0],
    left: [0.42, -0.42, 0.5],
    right: [0.36, 0.5, 0.55],
    footL: [0.24, -0.24, 0.1],
    footR: [-0.52, 0.22, 0.12],
  },
  {
    t: 1.0,
    hips: [-0.1, 0.2, -0.84],
    turn: [0.1, 0.95, 0.1],
    spine: [-0.15, 0.4, 0.15],
    neck: [0.5, 0.3, 0],
    left: [0.62, 0.1, 0.3],
    right: [0.55, 0.75, 0.1],
    footL: [0.5, 0.05, 0.12],
    footR: [-0.35, 0.5, 0.08],
  },
  {
    t: 1.35,
    hips: [-0.1, 0.24, -0.88],
    turn: [0.12, 1.2, 0.1],
    spine: [-0.12, 0.42, 0.15],
    neck: [0.55, 0.35, 0],
    left: [0.66, 0.25, 0.14],
    right: [0.58, 0.82, 0.08],
    footL: [0.54, 0.12, 0.14],
    footR: [-0.32, 0.54, 0.08],
  },
]
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const k = recall(m),
    live = s.dead === undefined,
    n = Math.min(3, Math.round(s.form?.['load'] ?? 0)),
    low = live && !s.act && !(s.stagger ?? 0) ? clamp(s.form?.['sew'] ?? 0) : 0
  k.low = approach(k.low, low, 3, m.dt)
  k.load = approach(k.load, n / 3, 2, m.dt)
  const shown = brute(out, s, seconds, m, {
    build: tailorBuild,
    size: 1.2 * (s.size ?? 1),
    dress: { wet: 0.1 },
    cycle,
    turning: 4,
    stance: stance(k.low, k.load),
    acts: { needle, cast },
    stagger: reeling,
    fall,
    lost: s.lost,
  })
  const { p, dress } = shown
  // 余分な腕は、手元の仕事に合わせて別々に動く。
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1,
      idle = live ? Math.sin(m.time * (1.7 + i * 0.5) + i * 2) : 0
    out.put(
      kit(i ? 'spare1' : 'spare0'),
      chain(
        p.torso,
        frame(
          0.08,
          0.19 * side,
          0.24,
          side * (0.35 - 0.3 * k.low) + 0.1 * idle,
          -0.25 + 0.5 * k.low + 0.1 * idle + (live ? 0 : 0.7),
          0.2 * side,
        ),
      ),
      dress,
    )
  }
  const pack = loads[n]
  if (pack) {
    const [x, y, z] = hump
    out.put(
      kit(pack),
      chain(p.torso, frame(x + 0.04, y, z - 0.28, 0, -0.3, 0.07 * Math.sin(m.phase - 0.7) * m.go)),
      dress,
    )
  }
  threads(out, s, m, k.low, shown)
  return shown.spots
}
// 針と左手を結ぶ糸。投げる間は、左手から前へ伸びる。
function threads(
  out: Volumes,
  s: Subject,
  m: Puppet,
  low: number,
  { p, root, dress, u, live }: Shown,
) {
  const palm = at(p.hands[0], [0.02, 0, -0.08]),
    size = scaleOf(root)
  if (s.act?.name === 'cast' && u > 0.1) {
    const over = clamp((u - 0.95) / 0.25),
      back = clamp((u - 1.7) / 0.6),
      a = u * 14,
      spun = add(palm, along(root, [0.55 * Math.cos(a), 0.55 * Math.sin(a), 0.12])),
      far = add(
        [root[9]!, root[10]!, root[11]! + 0.95],
        along(root, [(6.2 / size) * (1 - 0.7 * back), 0, 0]),
      )
    strand(out, palm, blend(spun, far, over), 0.5 * (1 - over), size, dress)
    return
  }
  if (!live) return
  const eye = at(p.hands[1], [point[0] * 0.35, 0, -0.2])
  strand(out, palm, eye, low > 0.5 ? 0.04 : 0.28 + 0.03 * Math.sin(m.time * 2), size, dress)
}
function strand(
  out: Volumes,
  from: Vec,
  to: Vec,
  sag: number,
  size: number,
  dress: Shown['dress'],
) {
  const n = 6
  let last = from
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      [x, y, z] = blend(from, to, t),
      next: Vec = [x, y, z - sag * size * 4 * t * (1 - t)],
      long = Math.hypot(...sub(next, last))
    if (long < 0.01) continue
    out.put(
      kit('strand'),
      bone(last, next, [0.3, 0.2, 0.9], 1).map((v, j) => (j < 6 ? v * size : j < 9 ? v * long : v)),
      dress,
    )
    last = next
  }
}
export const tailor: Body = {
  draw,
  models: () => [{ form: { load: 1 } }, { form: { load: 2 } }, { form: { load: 3 } }],
}
