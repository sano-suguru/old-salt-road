import { clamp, mix } from '../../core/math.ts'
import type { Pose } from '../core/figure.ts'
import { approach, type Puppet } from '../core/puppet.ts'
import { add, along, at, bone, chain, frame, scaleOf, sub, type Vec } from '../core/rig.ts'
import type { Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import { stride } from '../motion/step.ts'
import type { Subject } from '../subject.ts'
import { bailerBuild, depth, gear, mouth, sac, seat } from './giant/bailer.ts'
import { brute, lamps, type Shown } from './giant/brute.ts'
import { line, type Key } from './giant/pose.ts'
import { memory } from './giant/step.ts'

// 汲み手。背の桶が重いほど腰が沈む。汲む時と注ぐ時は、右腕の汲み口を下へ向けて膝をつく。
const cycle = 1.35
const { hip } = bailerBuild.bones
const recall = memory(() => ({ fill: -1, low: 0, tilt: 0 }))
const stance =
  (fill: number, low: number) =>
  (m: Puppet, turn: number): Pose => {
    const { phase, go, time: t } = m,
      u = Math.sin(phase),
      w = Math.cos(phase),
      l = stride(phase + Math.PI, cycle * 0.62, 0.1, 0.66),
      r = stride(phase, cycle * 0.55, 0.07, 0.72),
      breath = Math.sin(t * 1.5 + m.seed),
      // 汲む間は、左手で胸の袋を押し続ける。
      push = low * Math.max(0, Math.sin(t * 2.7)) ** 2,
      load = 0.1 * fill
    return {
      hips: [
        -0.04 + 0.05 * low,
        0.08 * u * go - 0.03,
        hip - 0.07 - load * 0.7 - 0.38 * low - 0.04 * Math.abs(w) * go - 0.03 * push,
      ],
      hipTurn: [0.14 + 0.1 * low, -0.12 * u * go + 0.05, 0.16 * w * go],
      face: 0.16 * w * go,
      spine: [
        0.26 + load + 0.22 * low + 0.03 * breath + 0.08 * push,
        0.08 + 0.12 * u * go,
        -0.2 * w * go - 0.12 * low,
      ],
      neck: [-0.42 - load - 0.1 * low, -0.12, turn * 0.7],
      feet: [
        [mix(0.14, mix(l[0], 0.42, low), Math.max(go, low)), -0.25, 0.11 + l[1] * go],
        [mix(-0.12, mix(r[0], -0.42, low), Math.max(go, low)), 0.26, 0.11 + r[1] * go],
      ],
      toes: [
        [l[2] * 0.6 * go, 0, -0.35],
        [r[2] * 0.6 * go + 0.9 * low, 0, 0.35],
      ],
      hands: [
        [mix(0.36, 0.44, low), -0.42 + 0.14 * push, mix(0.98, 0.78, low) + 0.02 * breath],
        [mix(0.3 + 0.1 * w * go, 0.42, low), mix(0.52, 0.28, low), mix(0.74, 0.62, low)],
      ],
      elbows: [
        [-0.5, -1, 0.1],
        [-0.8, 1, 0.1],
      ],
      knees: [
        [1, -0.5, 0],
        [1, 0.5 - 0.4 * low, 0],
      ],
      grip: [low > 0.5, true],
      skirt: 0.03 * Math.sin(t * 0.8) - 0.08 * go,
      lock: 0,
    }
  }
// 右肩を後ろへ引き、汲み口ごと体を前へ投げ出す。
const stab: Key[] = [
  { t: 0 },
  {
    t: 0.6,
    hips: [-0.14, 0.04, -0.12],
    turn: [0, 0.05, 0.4],
    spine: [0.08, 0.1, 0.55],
    neck: [-0.05, 0, -0.75],
    left: [0.42, -0.3, 1.05],
    right: [-0.28, 0.55, 1.02],
    footL: [0.3, -0.28, 0.11],
    footR: [-0.42, 0.3, 0.11],
  },
  {
    t: 0.94,
    hips: [-0.2, 0.05, -0.15],
    turn: [0, 0.05, 0.5],
    spine: [0.06, 0.12, 0.68],
    neck: [-0.05, 0, -0.95],
    left: [0.45, -0.28, 1.08],
    right: [-0.42, 0.52, 1.04],
    footL: [0.32, -0.28, 0.17],
    footR: [-0.42, 0.3, 0.11],
  },
  {
    t: 1.35,
    hips: [0.32, 0, -0.24],
    turn: [0.16, 0, -0.3],
    spine: [0.2, 0, -0.5],
    neck: [-0.15, 0, 0.6],
    left: [-0.12, -0.6, 0.9],
    right: [1.02, 0.14, 0.92],
    footL: [0.68, -0.26, 0.11],
    footR: [-0.4, 0.3, 0.13],
  },
  {
    t: 2.3,
    hips: [0.3, 0, -0.26],
    turn: [0.18, 0, -0.28],
    spine: [0.26, 0, -0.45],
    neck: [-0.15, 0, 0.5],
    left: [-0.05, -0.6, 0.85],
    right: [0.96, 0.14, 0.8],
    footL: [0.68, -0.26, 0.11],
    footR: [-0.4, 0.3, 0.13],
  },
  { t: 3 },
]
// 太い左腕を後ろまで回し、桶の重さごと横へ振り抜く。
const swing: Key[] = [
  { t: 0 },
  {
    t: 0.65,
    hips: [-0.1, -0.06, -0.14],
    turn: [0.05, -0.08, -0.5],
    spine: [0.1, -0.16, -0.6],
    neck: [-0.05, 0, 0.95],
    left: [-0.4, -0.68, 1.35],
    right: [0.25, 0.34, 0.9],
    footL: [-0.34, -0.3, 0.11],
    footR: [0.32, 0.3, 0.11],
  },
  {
    t: 0.95,
    hips: [-0.12, -0.08, -0.17],
    turn: [0.05, -0.1, -0.58],
    spine: [0.08, -0.2, -0.72],
    neck: [-0.05, 0, 1.1],
    left: [-0.52, -0.6, 1.42],
    right: [0.3, 0.3, 0.9],
    footL: [-0.34, -0.3, 0.11],
    footR: [0.32, 0.3, 0.11],
  },
  {
    t: 1.45,
    hips: [0.14, 0, -0.18],
    turn: [0.14, 0, 0.1],
    spine: [0.16, 0, 0.1],
    neck: [-0.2, 0, 0],
    left: [0.95, -0.2, 1],
    right: [-0.2, 0.62, 0.9],
    footL: [-0.3, -0.3, 0.14],
    footR: [0.34, 0.3, 0.11],
  },
  {
    t: 1.95,
    hips: [0.12, 0.08, -0.18],
    turn: [0.12, 0.12, 0.5],
    spine: [0.18, 0.2, 0.6],
    neck: [-0.2, 0, -0.7],
    left: [0.5, 0.55, 0.85],
    right: [-0.45, 0.5, 0.85],
    footL: [-0.24, -0.3, 0.14],
    footR: [0.34, 0.3, 0.11],
  },
  { t: 3 },
]
// 袋を膨らませ、汲み口を腰に構えてから、左腕で押し潰す。
const spray: Key[] = [
  { t: 0 },
  {
    t: 0.45,
    hips: [-0.1, 0, -0.06],
    turn: [-0.1, 0, 0.15],
    spine: [-0.34, 0, 0.2],
    neck: [-0.05, 0, -0.35],
    left: [0.3, -0.85, 1.25],
    right: [0.4, 0.4, 0.95],
    footL: [0.36, -0.3, 0.11],
    footR: [-0.32, 0.32, 0.11],
  },
  {
    t: 0.95,
    hips: [-0.14, 0, -0.08],
    turn: [-0.12, 0, 0.18],
    spine: [-0.4, 0, 0.22],
    neck: [-0.02, 0, -0.4],
    left: [0.22, -0.92, 1.32],
    right: [0.46, 0.36, 0.98],
    footL: [0.36, -0.3, 0.11],
    footR: [-0.32, 0.32, 0.11],
  },
  {
    t: 1.2,
    hips: [0.06, 0, -0.2],
    turn: [0.1, 0, 0.1],
    spine: [0.26, 0, 0.05],
    neck: [-0.3, 0, -0.15],
    left: [0.36, -0.12, 0.98],
    right: [1.08, 0.26, 0.88],
    footL: [0.38, -0.3, 0.11],
    footR: [-0.34, 0.32, 0.11],
  },
  {
    t: 2.1,
    hips: [0.05, 0, -0.24],
    turn: [0.12, 0, 0.1],
    spine: [0.34, 0, 0],
    neck: [-0.35, 0, -0.1],
    left: [0.36, -0.1, 0.92],
    right: [1.05, 0.26, 0.82],
    footL: [0.38, -0.3, 0.11],
    footR: [-0.34, 0.32, 0.11],
  },
  { t: 3 },
]
const reeling: Omit<Key, 't'> = {
  hips: [-0.2, 0.05, -0.18],
  turn: [-0.18, 0.1, 0],
  spine: [-0.42, 0.18, 0.2],
  neck: [-0.2, 0.1, 0],
  left: [-0.1, -0.85, 1.2],
  right: [0, 0.75, 0.9],
  footL: [0.36, -0.3, 0.11],
  footR: [-0.42, 0.32, 0.11],
}
// 桶の重さに引かれ、後ろへ尻をついてから横へ崩れる。
const fall: Key[] = [
  { t: 0 },
  {
    t: 0.4,
    hips: [-0.2, 0.02, -0.42],
    turn: [-0.2, 0.1, 0],
    spine: [0.1, 0.12, 0.1],
    neck: [0.35, 0, 0],
    left: [0.1, -0.7, 0.6],
    right: [0.1, 0.7, 0.7],
    footL: [0.42, -0.3, 0.11],
    footR: [0.2, 0.34, 0.11],
  },
  {
    t: 0.95,
    hips: [-0.3, 0.12, -0.66],
    turn: [0.2, 0.75, 0.1],
    spine: [0.3, 0.45, 0.1],
    neck: [0.45, 0.35, 0],
    left: [0.45, -0.1, 0.3],
    right: [0.2, 0.95, 0.12],
    footL: [0.55, -0.1, 0.12],
    footR: [0.42, 0.5, 0.1],
  },
  {
    t: 1.3,
    hips: [-0.3, 0.16, -0.68],
    turn: [0.25, 0.98, 0.1],
    spine: [0.35, 0.5, 0.1],
    neck: [0.5, 0.4, 0],
    left: [0.5, 0.12, 0.2],
    right: [0.22, 1.02, 0.1],
    footL: [0.6, 0.02, 0.12],
    footR: [0.46, 0.54, 0.1],
  },
]
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const k = recall(m),
    live = s.dead === undefined,
    fill = clamp(s.form?.['fill'] ?? 1),
    burst = !!s.form?.['crack'],
    low = live && !s.act && !(s.stagger ?? 0) ? clamp(s.form?.['bail'] ?? 0) : 0
  k.fill = k.fill < 0 ? fill : approach(k.fill, burst ? 0 : fill, 3, m.dt)
  k.low = approach(k.low, low, 3.2, m.dt)
  const shown = brute(out, s, seconds, m, {
    build: bailerBuild,
    size: 1.22 * (s.size ?? 1),
    dress: { wet: 0.25 },
    cycle,
    turning: 3,
    stance: stance(k.fill, k.low),
    acts: { stab, swing, spray },
    stagger: reeling,
    fall,
    lost: s.lost,
  })
  const spot = tub(out, m, k, burst, shown)
  press(out, s, m, k, shown)
  if (s.act?.name === 'spray') spurt(out, m, shown)
  return lamps(shown.spots, live && k.fill > 0.12, [spot])
}
function tub(
  out: Volumes,
  m: Puppet,
  k: { fill: number; tilt: number },
  burst: boolean,
  { p, dress, live }: Shown,
): Vec {
  // 歩みに少し遅れて、桶が左右へ傾く。
  k.tilt = approach(k.tilt, 0.09 * Math.sin(m.phase - 0.7) * m.go, 7, m.dt)
  const f = chain(p.torso, frame(...seat, 0, -0.42, k.tilt + 0.06))
  out.put(gear(burst ? 'burst' : 'tub'), f, dress)
  const top = at(f, [0, 0, depth + 0.1])
  if (k.fill < 0.06 || !live) return top
  // 血の面は、傾いた桶の中でも水平に近い。
  const h = 0.12 + (depth - 0.16) * k.fill,
    c = at(f, [0, 0, h]),
    level = chain(p.torso, frame(0, 0, 0, 0, -0.42 - 0.12 * k.fill, 0.5 * k.tilt)),
    r = 0.92 + 0.22 * k.fill
  out.put(
    gear('pool'),
    level.map((v, i) => (i < 6 ? v * r : i < 9 ? v : c[i - 9]!)),
    dress,
  )
  return top
}
function press(out: Volumes, s: Subject, m: Puppet, k: { low: number }, { p, dress, u }: Shown) {
  const full =
    s.act?.name === 'spray'
      ? line(u, [0, 0], [0.5, 0.7], [0.95, 1], [1.2, -0.5], [2.4, -0.6], [3, 0])
      : k.low * (0.35 - 0.7 * Math.max(0, Math.sin(m.time * 2.7)) ** 2)
  const f = chain(p.torso, frame(...sac, -0.35, 0.1, 0.12))
  // 膨らむ時は横へ、潰れる時は板の間が狭くなる。
  out.put(
    gear('press'),
    f.map((v, i) => (i < 3 ? v * (1 + 0.12 * full) : i < 6 ? v * (1 + 0.38 * full) : v)),
    dress,
  )
}
// 汲み口から放物線を描いて飛ぶ血。
function spurt(out: Volumes, m: Puppet, { p, root, dress, u }: Shown) {
  if (u < 1 || u > 2.25) return
  const from = at(p.hands[1], mouth),
    size = scaleOf(p.hands[1]),
    head = clamp((u - 1) / 0.3),
    tail = clamp((u - 1.95) / 0.3),
    n = 9
  const spot = (t: number): Vec => {
    const far = 6.4 * t,
      wave = 0.12 * Math.sin(t * 9 - m.time * 22) * t
    const q = add(from, along(root, [far / scaleOf(root), wave, 0]))
    return [
      q[0],
      q[1],
      Math.max(root[11]! + 0.06, q[2] + 0.35 * t - (q[2] - root[11]! + 0.3) * t * t),
    ]
  }
  let last = spot(tail)
  for (let i = 1; i <= n; i++) {
    const t = tail + (head - tail) * (i / n),
      next = spot(t),
      way = sub(next, last),
      long = Math.hypot(...way) * 1.1
    if (long < 0.02) return
    const thick = size * (0.7 + 1.1 * t) * (0.85 + 0.25 * Math.sin(i * 2.4 + m.time * 30))
    const f = bone(last, sub(last, way), [0.3, 0.2, 0.9], 1)
    out.put(
      gear('jet'),
      f.map((v, j) => (j < 6 ? v * thick : j < 9 ? v * long : v)),
      dress,
    )
    last = next
  }
}
export const bailer: Body = {
  draw,
  models: () => [
    {},
    { form: { crack: 1 } },
    { act: { name: 'spray', t: 1.1, wind: 1, hit: 0.3, rest: 1 } },
  ],
}
