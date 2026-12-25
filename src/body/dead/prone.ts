import { clamp } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Pair, Pose } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { add, blend, type Vec } from '../core/rig.ts'
import { stride } from '../motion/step.ts'
import type { Subject } from '../subject.ts'
import { shiver, twitch } from './gait.ts'

// 脚のない体が両肘で這う姿。脚を断たれた死者も同じ動きになる。crawling は一周で進む距離（m）。
export const crawling = 0.72
const elbows: Pair<Vec> = [
  [-0.3, -1, 0.45],
  [-0.3, 1, 0.45],
]
export function crawl(s: Subject, m: Puppet, turn: number, wind: number, fall: number): Pose {
  const { time: t, seed, phase, go } = m
  const u = Math.sin(phase)
  const low = clamp(s.form?.['hide'] ?? 0)
  const jerk = twitch(t, seed, 5)
  // 肘が着いた側へ体を引き寄せてから、反対の肘を放り出す。
  const pose: Pose = {
    hips: [-0.42, 0.03 * u * go, 0.14 - 0.03 * low],
    hipTurn: [1.42, 0.14 * u * go, 0.12 * u * go],
    spine: [
      -0.2 - 0.12 * Math.abs(Math.cos(phase)) * go - wind * 0.55 + 0.1 * low,
      0,
      0.24 * Math.sin(phase + 1) * go,
    ],
    neck: [
      -0.92 + 0.03 * shiver(t, 4) * (1 - wind) + 0.7 * low * (1 - m.hunt) - 0.2 * wind,
      (trait(seed, 7) - 0.5) * 0.9 + jerk * 0.7,
      turn * 0.8,
    ],
    feet: [
      [-1, -0.1, 0.05],
      [-1, 0.1, 0.05],
    ],
    toes: [
      [1.5, 0, 0],
      [1.4, 0, 0],
    ],
    hands: [
      [0, 0, 0],
      [0, 0, 0],
    ],
    elbows: [...elbows],
    knees: [
      [0.2, 0, -1],
      [0.2, 0, -1],
    ],
    grip: [false, false],
    skirt: 0,
    lock: 0,
    face: 0,
  }
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1
    const [x, z] = stride(phase + (i ? 0 : Math.PI), crawling * 0.6, 0.12, 0.6)
    const placed = blend([0.4, side * 0.24, 0.045], [x + 0.36, side * 0.23, 0.045 + z], go)
    // 片手で体を支え、もう片方で足首を狙って伸び上がる。
    const lead = i === (seed & 1)
    const raised = blend(placed, [0.42, side * 0.2, lead ? 0.62 : 0.1], wind)
    pose.hands[i] = blend(raised, [lead ? 0.82 : 0.62, side * 0.1, lead ? 0.16 : 0.06], fall)
  }
  pose.hips = add(pose.hips, [0.16 * fall - 0.06 * wind, 0, 0.02 * wind])
  return pose
}
