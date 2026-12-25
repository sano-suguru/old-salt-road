import { clamp, mix } from '../../../core/math.ts'
import type { Pose } from '../../core/figure.ts'
import type { Puppet } from '../../core/puppet.ts'
import type { Vec } from '../../core/rig.ts'
import { stride } from '../../motion/step.ts'
import { mirrored, type Key } from './pose.ts'
import { wardenBuild } from './warden.ts'

// 心臓を守るものの立ち方と動作。
const { hip } = wardenBuild(false).bones
export const cycle = 2.0
export const stance =
  (stage: number) =>
  (m: Puppet, turn: number): Pose => {
    const { phase, go, time: t } = m
    const bow = clamp(stage - 1),
      wild = clamp(stage - 2)
    const u = Math.sin(phase),
      w = Math.cos(phase)
    const since = phase / Math.PI - Math.floor(phase / Math.PI)
    const thud = Math.exp(-since * 6) * go
    const l = stride(phase + Math.PI, cycle * 0.6, 0.16, 0.62),
      r = stride(phase, cycle * 0.6, 0.16, 0.62)
    const breath = Math.sin(t * 1.1 + m.seed)
    // 段階が進むほど、体の内側から引かれるように細かく揺れる。
    const jerk = Math.max(0, Math.sin(t * 2.3 + m.seed) - 0.93) * 6 * wild
    const wide = 0.42 + 0.12 * bow + 0.1 * wild
    return {
      hips: [-0.03, 0.05 * u * go, hip - 0.04 - 0.1 * bow - 0.1 * wild - 0.05 * thud],
      hipTurn: [0.03 + 0.12 * bow, -0.08 * u * go, 0.16 * w * go],
      face: 0.16 * w * go,
      spine: [
        -0.05 + 0.3 * bow + 0.2 * wild + 0.02 * breath + 0.08 * thud,
        0.08 * u * go + 0.2 * jerk,
        -0.2 * w * go,
      ],
      neck: [0.1 - 0.42 * bow - 0.2 * wild - 0.06 * thud, 0.06 + 0.3 * jerk, turn * 0.8],
      feet: [
        [mix(0.1 + 0.1 * bow, l[0], go), -0.17 - 0.06 * wild, 0.07 + l[1] * go],
        [mix(-0.1 - 0.1 * bow, r[0], go), 0.17 + 0.06 * wild, 0.07 + r[1] * go],
      ],
      toes: [
        [l[2] * 0.6 * go, 0, -0.2],
        [r[2] * 0.6 * go, 0, 0.2],
      ],
      hands: [
        [0.16 + 0.2 * bow - 0.24 * u * go, -wide, 0.9 - 0.1 * bow + 0.015 * breath],
        [0.16 + 0.2 * bow + 0.24 * u * go, wide, 0.9 - 0.1 * bow - 0.015 * breath],
      ],
      elbows: [
        [-0.8, -1, 0.1],
        [-0.8, 1, 0.1],
      ],
      knees: [
        [1, -0.25, 0],
        [1, 0.25, 0],
      ],
      grip: [false, false],
      skirt: 0.05 * Math.sin(t * 0.9) - 0.12 * go,
      lock: 0,
    }
  }
const apart: readonly [Vec, Vec] = [
  [0.2, -1, 0.3],
  [0.2, 1, 0.3],
]
// 両手を頭上で組み、爪先立ちになるまで伸びてから落とす。
const slam: Key[] = [
  { t: 0 },
  {
    t: 0.3,
    hips: [0, 0, -0.14],
    spine: [0.2, 0, 0],
    neck: [0.2, 0, 0],
    left: [0.5, -0.3, 0.9],
    right: [0.5, 0.3, 0.9],
  },
  {
    t: 0.7,
    hips: [-0.1, 0, 0.0],
    turn: [-0.18, 0, 0],
    spine: [-0.5, 0, 0],
    neck: [-0.05, 0, 0],
    left: [-0.12, -0.09, 2.62],
    right: [-0.12, 0.09, 2.62],
    footL: [0.28, -0.2, 0.07],
    footR: [-0.3, 0.2, 0.1],
    elbows: apart,
  },
  {
    t: 0.9,
    hips: [-0.13, 0, 0.02],
    turn: [-0.22, 0, 0],
    spine: [-0.62, 0, 0],
    neck: [-0.05, 0, 0],
    left: [-0.34, -0.09, 2.6],
    right: [-0.34, 0.09, 2.6],
    footL: [0.3, -0.2, 0.18],
    footR: [-0.3, 0.2, 0.1],
    elbows: apart,
  },
  {
    t: 1.12,
    hips: [0.26, 0, -0.42],
    turn: [0.45, 0, 0],
    spine: [0.55, 0, 0],
    neck: [-0.5, 0, 0],
    left: [1.3, -0.12, 0.16],
    right: [1.3, 0.12, 0.16],
    footL: [0.56, -0.2, 0.07],
    footR: [-0.36, 0.2, 0.14],
    elbows: apart,
  },
  {
    t: 2.05,
    hips: [0.26, 0, -0.46],
    turn: [0.45, 0, 0],
    spine: [0.6, 0, 0],
    neck: [-0.35, 0.1, 0],
    left: [1.28, -0.14, 0.15],
    right: [1.28, 0.14, 0.15],
    footL: [0.56, -0.2, 0.07],
    footR: [-0.36, 0.2, 0.14],
    elbows: apart,
  },
  {
    t: 2.5,
    hips: [0.12, 0, -0.22],
    turn: [0.2, 0, 0],
    spine: [0.35, 0, 0],
    left: [0.8, -0.4, 0.5],
    right: [0.8, 0.4, 0.5],
    footL: [0.36, -0.2, 0.07],
    footR: [-0.24, 0.2, 0.1],
  },
  { t: 3 },
]
// 片腕を肩の後ろまで引き、刈るように横へ払う。
const sweep: Key[] = [
  { t: 0 },
  {
    t: 0.6,
    hips: [-0.05, 0.05, -0.1],
    turn: [0.05, 0, 0.35],
    spine: [0.05, 0.14, 0.75],
    neck: [0, -0.1, -0.85],
    left: [0.6, -0.1, 1.3],
    right: [-0.75, 0.75, 1.45],
    footL: [0.34, -0.18, 0.07],
    footR: [-0.3, 0.24, 0.07],
  },
  {
    t: 0.88,
    hips: [-0.08, 0.07, -0.16],
    turn: [0.05, 0, 0.42],
    spine: [0.05, 0.18, 0.95],
    neck: [0, -0.1, -1.05],
    left: [0.62, -0.02, 1.35],
    right: [-0.92, 0.55, 1.5],
    footL: [0.36, -0.18, 0.07],
    footR: [-0.3, 0.24, 0.07],
  },
  {
    t: 1.3,
    hips: [0.14, 0, -0.26],
    turn: [0.25, 0, -0.1],
    spine: [0.35, 0, -0.1],
    neck: [-0.35, 0, 0.1],
    left: [-0.1, -0.7, 1.2],
    right: [1.2, 0.35, 0.6],
    footL: [0.42, -0.2, 0.07],
    footR: [-0.26, 0.24, 0.07],
  },
  {
    t: 1.75,
    hips: [0.12, -0.05, -0.24],
    turn: [0.25, 0, -0.45],
    spine: [0.3, -0.1, -0.9],
    neck: [-0.35, 0, 0.8],
    left: [-0.45, -0.6, 1.3],
    right: [0.75, -0.8, 0.75],
    footL: [0.42, -0.2, 0.07],
    footR: [-0.18, 0.24, 0.07],
  },
  {
    t: 2.3,
    hips: [0.08, -0.05, -0.18],
    turn: [0.2, 0, -0.35],
    spine: [0.3, -0.1, -0.75],
    neck: [-0.3, 0, 0.6],
    left: [-0.2, -0.6, 1.1],
    right: [0.6, -0.6, 0.7],
    footL: [0.36, -0.2, 0.07],
    footR: [-0.14, 0.22, 0.07],
  },
  { t: 3 },
]
// 手を胸の前へ引き寄せ、腕を長く伸ばしてつかみ、引き戻す。
const grasp: Key[] = [
  { t: 0 },
  {
    t: 0.6,
    hips: [-0.14, 0, -0.08],
    turn: [-0.05, 0, 0.3],
    spine: [-0.15, 0, 0.55],
    neck: [0.05, 0, -0.7],
    left: [0.75, -0.3, 1.5],
    right: [-0.3, 0.55, 1.65],
    footL: [0.26, -0.18, 0.07],
    footR: [-0.34, 0.2, 0.07],
  },
  {
    t: 0.9,
    hips: [-0.2, 0, -0.12],
    turn: [-0.08, 0, 0.36],
    spine: [-0.2, 0, 0.7],
    neck: [0.05, 0, -0.9],
    left: [0.85, -0.25, 1.5],
    right: [-0.45, 0.5, 1.7],
    footL: [0.26, -0.18, 0.07],
    footR: [-0.34, 0.2, 0.07],
  },
  {
    t: 1.15,
    hips: [0.26, 0, -0.26],
    turn: [0.35, 0, -0.2],
    spine: [0.35, 0, -0.35],
    neck: [-0.4, 0, 0.4],
    left: [-0.35, -0.6, 1.2],
    right: [2.0, 0.12, 0.55],
    footL: [0.5, -0.18, 0.07],
    footR: [-0.4, 0.2, 0.12],
  },
  {
    t: 1.75,
    hips: [0.26, 0, -0.28],
    turn: [0.35, 0, -0.2],
    spine: [0.38, 0, -0.35],
    neck: [-0.4, 0, 0.4],
    left: [-0.35, -0.6, 1.2],
    right: [1.9, 0.08, 0.45],
    footL: [0.5, -0.18, 0.07],
    footR: [-0.4, 0.2, 0.12],
  },
  {
    t: 2.4,
    hips: [0, 0, -0.12],
    turn: [0.1, 0, 0.1],
    spine: [0.1, 0, 0.2],
    left: [0.3, -0.5, 1.1],
    right: [0.5, 0.2, 1.3],
    footL: [0.3, -0.18, 0.07],
    footR: [-0.2, 0.2, 0.07],
  },
  { t: 3 },
]
// 胸を抱え込んでから反り、腕を広げて鼓動を打ち出す。
const pulse: Key[] = [
  { t: 0 },
  {
    t: 0.6,
    hips: [0.02, 0, -0.26],
    turn: [0.2, 0, 0],
    spine: [0.55, 0, 0],
    neck: [0.45, 0, 0],
    left: [0.42, 0.12, 1.3],
    right: [0.42, -0.12, 1.42],
    footL: [0.2, -0.22, 0.07],
    footR: [-0.2, 0.22, 0.07],
  },
  {
    t: 0.92,
    hips: [0.04, 0, -0.34],
    turn: [0.24, 0, 0],
    spine: [0.7, 0, 0],
    neck: [0.6, 0, 0],
    left: [0.4, 0.16, 1.18],
    right: [0.4, -0.16, 1.3],
    footL: [0.2, -0.22, 0.07],
    footR: [-0.2, 0.22, 0.07],
  },
  {
    t: 1.08,
    hips: [0.05, 0, 0.0],
    turn: [-0.12, 0, 0],
    spine: [-0.6, 0, 0],
    neck: [-0.5, 0, 0],
    left: [-0.25, -1.2, 2.0],
    right: [-0.25, 1.2, 2.0],
    footL: [0.2, -0.22, 0.07],
    footR: [-0.2, 0.22, 0.07],
    elbows: [
      [-0.4, -0.3, -1],
      [-0.4, 0.3, -1],
    ],
  },
  {
    t: 2,
    hips: [0.05, 0, -0.03],
    turn: [-0.12, 0, 0],
    spine: [-0.52, 0, 0],
    neck: [-0.4, 0, 0],
    left: [-0.2, -1.2, 1.9],
    right: [-0.2, 1.2, 1.9],
    footL: [0.2, -0.22, 0.07],
    footR: [-0.2, 0.22, 0.07],
    elbows: [
      [-0.4, -0.3, -1],
      [-0.4, 0.3, -1],
    ],
  },
  {
    t: 2.5,
    hips: [0, 0, -0.2],
    turn: [0.1, 0, 0],
    spine: [0.3, 0, 0],
    neck: [0.3, 0, 0],
    left: [0.3, -0.6, 0.9],
    right: [0.3, 0.6, 0.9],
    footL: [0.2, -0.22, 0.07],
    footR: [-0.2, 0.22, 0.07],
  },
  { t: 3 },
]
const down: Omit<Key, 't'> = {
  hips: [0.02, 0, -0.52],
  turn: [0.12, 0, 0],
  spine: [0.4, 0.06, 0],
  neck: [0.3, 0.1, 0],
  left: [0.66, -0.34, 0.2],
  right: [0.38, 0.4, 0.62],
  footL: [-0.5, -0.17, 0.09],
  footR: [0.34, 0.2, 0.07],
}
// 片膝を落とし、手を突いて胸の弱点をさらす。
const kneel: Key[] = [
  { t: 0 },
  {
    t: 0.55,
    hips: [-0.06, 0.04, -0.1],
    spine: [-0.25, 0.1, 0.2],
    neck: [-0.3, 0.2, 0],
    left: [0.3, -0.6, 1.3],
    right: [0.2, 0.7, 1.2],
  },
  { t: 1, ...down },
  { t: 1.2, ...down, hips: [0.02, 0, -0.47] },
  { t: 2.3, ...down, spine: [0.3, 0.06, 0] },
  { t: 3 },
]
export const acts = { slam, sweep, reach: grasp, pulse, kneel }
export const turned = Object.fromEntries(Object.entries(acts).map(([k, v]) => [k, mirrored(v)]))
export const reeling: Omit<Key, 't'> = {
  hips: [-0.12, 0.05, -0.2],
  turn: [-0.1, 0.05, 0.2],
  spine: [-0.35, 0.2, 0.3],
  neck: [-0.4, 0.3, 0],
  left: [0.1, -0.9, 1.5],
  right: [-0.3, 0.8, 1.1],
  footL: [0.36, -0.22, 0.07],
  footR: [-0.4, 0.22, 0.09],
}
// 反って止まり、両膝を突き、祈るように前へ折れて固まる。
export const fall: Key[] = [
  { t: 0 },
  {
    t: 0.35,
    hips: [-0.04, 0, -0.04],
    spine: [-0.55, 0, 0],
    neck: [-0.6, 0, 0],
    left: [-0.2, -1, 1.5],
    right: [-0.2, 1, 1.5],
  },
  {
    t: 0.8,
    hips: [-0.02, 0, -0.55],
    turn: [-0.05, 0, 0],
    spine: [-0.3, 0, 0],
    neck: [-0.3, 0.1, 0],
    left: [0.1, -0.6, 0.5],
    right: [0.1, 0.6, 0.5],
    footL: [-0.5, -0.2, 0.09],
    footR: [-0.46, 0.2, 0.09],
  },
  {
    t: 0.9,
    hips: [-0.02, 0, -0.51],
    turn: [-0.05, 0, 0],
    spine: [-0.2, 0, 0],
    neck: [-0.1, 0.1, 0],
    left: [0.1, -0.6, 0.45],
    right: [0.1, 0.6, 0.45],
    footL: [-0.5, -0.2, 0.09],
    footR: [-0.46, 0.2, 0.09],
  },
  {
    t: 1.6,
    hips: [-0.1, 0, -0.68],
    turn: [0.35, 0.03, 0.05],
    spine: [0.85, 0.06, 0.05],
    neck: [0.55, 0.3, 0.2],
    left: [0.8, -0.42, 0.08],
    right: [0.66, 0.5, 0.08],
    footL: [-0.5, -0.2, 0.09],
    footR: [-0.46, 0.2, 0.09],
  },
  {
    t: 1.75,
    hips: [-0.1, 0, -0.67],
    turn: [0.35, 0.03, 0.05],
    spine: [0.8, 0.06, 0.05],
    neck: [0.5, 0.3, 0.2],
    left: [0.8, -0.42, 0.08],
    right: [0.66, 0.5, 0.08],
    footL: [-0.5, -0.2, 0.09],
    footR: [-0.46, 0.2, 0.09],
  },
  {
    t: 2,
    hips: [-0.1, 0, -0.68],
    turn: [0.35, 0.03, 0.05],
    spine: [0.86, 0.06, 0.05],
    neck: [0.58, 0.3, 0.2],
    left: [0.8, -0.42, 0.08],
    right: [0.66, 0.5, 0.08],
    footL: [-0.5, -0.2, 0.09],
    footR: [-0.46, 0.2, 0.09],
  },
]
