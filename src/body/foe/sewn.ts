import { clamp, mix } from '../../core/math.ts'
import type { Pose } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { chain, frame } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import { stride } from '../motion/step.ts'
import type { Subject } from '../subject.ts'
import { brute } from './giant/brute.ts'
import type { Key } from './giant/pose.ts'
import { sewnBuild, stub } from './giant/sewn.ts'
import { memory } from './giant/step.ts'

// 縫い合わせた遺体。左右の脚の長さが違い、束ねた右腕を引きずって、体を振りながら歩く。
const cycle = 1.15
const whole = sewnBuild(false)
const { hip, shoulders } = whole.bones
const stance = (m: Puppet, turn: number): Pose => {
  const { phase, go, time: t } = m,
    u = Math.sin(phase),
    w = Math.cos(phase),
    l = stride(phase + Math.PI, cycle * 0.62, 0.12, 0.64),
    r = stride(phase, cycle * 0.44, 0.05, 0.74),
    breath = Math.sin(t * 1.1 + m.seed),
    // 頭ごとに別の方を向こうとして、胴が時々引きつる。
    jerk = Math.max(0, Math.sin(t * 0.7 + m.seed) * Math.sin(t * 2.3)) ** 3
  return {
    hips: [-0.03, 0.09 * u * go - 0.02, hip - 0.08 - 0.06 * Math.abs(w) * go],
    hipTurn: [0.14, -0.14 * u * go + 0.05, 0.2 * w * go],
    face: 0.2 * w * go,
    spine: [0.3 + 0.03 * breath, 0.16 * u * go + 0.08 + 0.1 * jerk, -0.24 * w * go - 0.1 * jerk],
    neck: [-0.72, -0.2 + 0.25 * jerk, turn * 0.7 + 0.3 * jerk],
    feet: [
      [mix(0.16, l[0], go), -0.24, 0.12 + l[1] * go],
      [mix(-0.12, r[0], go), 0.25, 0.12 + r[1] * go],
    ],
    toes: [
      [l[2] * 0.6 * go, 0, -0.3],
      [r[2] * 0.6 * go, 0, 0.45],
    ],
    hands: [
      [0.4 + 0.12 * w * go, -0.46, 0.84 + 0.02 * breath],
      [0.12 - 0.1 * w * go, 0.62, 0.48 + 0.02 * breath],
    ],
    elbows: [
      [-0.5, -1, 0.1],
      [-0.7, 1, 0.1],
    ],
    knees: [
      [1, -0.4, 0],
      [1, 0.6, 0],
    ],
    grip: [false, false],
    skirt: 0.03 * Math.sin(t * 0.8) - 0.08 * go,
    lock: 0,
  }
}
// 束ねた腕を後ろまで引き、体ごと横へ振る。
const sweep: Key[] = [
  { t: 0 },
  {
    t: 0.6,
    hips: [-0.1, 0.05, -0.1],
    turn: [0, 0.1, 0.5],
    spine: [0, 0.16, 0.6],
    neck: [0, 0, -0.95],
    left: [0.55, -0.12, 0.95],
    right: [-0.55, 0.62, 1.1],
    footL: [0.34, -0.28, 0.12],
    footR: [-0.34, 0.32, 0.12],
  },
  {
    t: 0.95,
    hips: [-0.12, 0.06, -0.14],
    turn: [0, 0.12, 0.58],
    spine: [-0.02, 0.2, 0.74],
    neck: [0, 0, -1.1],
    left: [0.6, -0.08, 1],
    right: [-0.68, 0.5, 1.25],
    footL: [0.34, -0.28, 0.12],
    footR: [-0.34, 0.32, 0.12],
  },
  {
    t: 1.45,
    hips: [0.14, 0, -0.16],
    turn: [0.14, 0, -0.1],
    spine: [0.16, 0, -0.1],
    neck: [-0.1, 0, 0.1],
    left: [-0.1, -0.66, 0.85],
    right: [0.98, 0.2, 0.9],
    footL: [0.36, -0.28, 0.12],
    footR: [-0.28, 0.32, 0.14],
  },
  {
    t: 1.95,
    hips: [0.12, -0.08, -0.18],
    turn: [0.14, -0.12, -0.5],
    spine: [0.22, -0.18, -0.6],
    neck: [-0.1, 0, 0.7],
    left: [-0.35, -0.6, 0.8],
    right: [0.55, -0.55, 0.7],
    footL: [0.36, -0.28, 0.12],
    footR: [-0.22, 0.32, 0.14],
  },
  { t: 3 },
]
// 両腕を頭の上へ持ち上げ、前へ倒れ込みながら叩きつける。
const slam: Key[] = [
  { t: 0 },
  {
    t: 0.6,
    hips: [-0.16, 0, 0],
    turn: [-0.14, 0, 0.1],
    spine: [-0.42, 0, 0.1],
    neck: [0.05, 0, 0],
    left: [0.2, -0.3, 2],
    right: [0.02, 0.36, 2.02],
    footL: [0.24, -0.28, 0.12],
    footR: [-0.34, 0.3, 0.12],
  },
  {
    t: 0.95,
    hips: [-0.22, 0, 0.02],
    turn: [-0.16, 0, 0.1],
    spine: [-0.52, 0, 0.1],
    neck: [0.1, 0, 0],
    left: [0.02, -0.24, 2.1],
    right: [-0.16, 0.3, 2.1],
    footL: [0.24, -0.28, 0.12],
    footR: [-0.36, 0.3, 0.12],
  },
  {
    t: 1.5,
    hips: [0.24, 0, -0.32],
    turn: [0.34, 0, 0],
    spine: [0.52, 0, 0],
    neck: [-0.35, 0, 0],
    left: [1, -0.24, 0.2],
    right: [1.06, 0.2, 0.18],
    footL: [0.46, -0.3, 0.12],
    footR: [-0.4, 0.3, 0.14],
  },
  {
    t: 2.4,
    hips: [0.2, 0, -0.34],
    turn: [0.32, 0, 0],
    spine: [0.5, 0, 0],
    neck: [-0.3, 0, 0],
    left: [0.95, -0.26, 0.18],
    right: [1, 0.22, 0.16],
    footL: [0.46, -0.3, 0.12],
    footR: [-0.4, 0.3, 0.14],
  },
  { t: 3 },
]
const reeling: Omit<Key, 't'> = {
  hips: [-0.16, -0.05, -0.16],
  turn: [-0.16, -0.12, 0],
  spine: [-0.45, -0.25, 0.2],
  neck: [0.1, 0.35, 0],
  left: [0.1, -0.85, 1.1],
  right: [-0.1, 0.85, 0.8],
  footL: [0.36, -0.3, 0.12],
  footR: [-0.4, 0.32, 0.12],
}
// 膝から落ち、仰向けに崩れて手足を投げ出す。
const fall: Key[] = [
  { t: 0 },
  {
    t: 0.45,
    hips: [-0.12, 0.04, -0.42],
    turn: [-0.2, 0.1, 0],
    spine: [-0.2, 0.15, 0.2],
    neck: [0.3, 0.2, 0],
    left: [0.3, -0.75, 0.7],
    right: [-0.1, 0.8, 0.6],
    footL: [0.3, -0.3, 0.12],
    footR: [-0.1, 0.34, 0.12],
  },
  {
    t: 1,
    hips: [-0.2, 0.06, -0.58],
    turn: [-1.1, 0.15, 0.1],
    spine: [-0.4, 0.12, 0.2],
    neck: [0.2, 0.5, 0.3],
    left: [-0.3, -1, 0.3],
    right: [-0.7, 0.95, 0.2],
    footL: [0.52, -0.34, 0.16],
    footR: [0.4, 0.42, 0.14],
  },
  {
    t: 1.35,
    hips: [-0.22, 0.06, -0.6],
    turn: [-1.24, 0.15, 0.1],
    spine: [-0.45, 0.12, 0.2],
    neck: [0.15, 0.6, 0.4],
    left: [-0.4, -1.02, 0.14],
    right: [-0.8, 0.95, 0.14],
    footL: [0.54, -0.36, 0.16],
    footR: [0.42, 0.46, 0.14],
  },
]
const recall = memory(() => ({ seen: false, since: 0 }))
// 落ちた腕。肩の高さから倒れ、指を開いたまま横たわる。
function severed(out: Volumes, s: Subject, form: Record<string, number>, t: number, dress: Dress) {
  const k = t * t,
    size = 1.42 * (s.size ?? 1),
    { arms, open } = whole.parts,
    arm = frame(
      form['armX']!,
      form['armY']!,
      form['armZ']! + mix(1.7, 0.24, k),
      form['armA'],
      -1.55 * k,
      0.3 * k,
      size,
    )
  out.put(arms[1], arm, dress)
  out.put(open[1], chain(arm, frame(0, 0, -whole.bones.upper, 0, 0.25)), dress)
}
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const open = (s.stagger ?? 0) > 0 || !!s.form?.['torn'],
    shown = brute(out, s, seconds, m, {
      build: sewnBuild(open),
      size: 1.42 * (s.size ?? 1),
      dress: { wet: 0.12 },
      cycle,
      turning: 2.4,
      stance,
      acts: { sweep, slam },
      stagger: reeling,
      fall,
      lost: s.lost,
    })
  if (s.lost?.includes('armR'))
    out.put(stub(), chain(shown.p.torso, frame(...shoulders[1])), shown.dress)
  const form = s.form ?? {}
  if (form['armX'] !== undefined) {
    const k = recall(m)
    if (!k.seen) k.since = m.time - (m.time > 0.5 ? 0 : 9)
    k.seen = true
    severed(out, s, form, clamp((m.time - k.since) / 0.4), shown.dress)
  }
  return shown.spots
}
export const sewn: Body = {
  draw,
  models: () => [{}, { stagger: 1 }, { lost: ['armR'] }],
}
