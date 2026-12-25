import { clamp, ease, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { between, type Pose } from '../core/figure.ts'
import type { Subject } from '../subject.ts'
import { stand } from './live.ts'

type Lie = 'back' | 'side' | 'face'
// 倒れた体。個体ごとに手足の投げ出し方を変え、同じ形の列を作らない。
export function corpse(seed: number, lie: Lie): Pose {
  const pose = stand()
  const bend = trait(seed, 12),
    far = trait(seed, 13)
  const side = lie === 'side'
  pose.hips = [-0.05, 0, side ? 0.16 : 0.115]
  pose.hipTurn = [1.5, side ? 0.9 : 0.08, (bend - 0.5) * 0.3]
  pose.spine = [side ? 0.2 : -0.02, 0.1 * (bend - 0.5), (far - 0.5) * 0.35]
  pose.neck = [side ? 0.35 : -0.12, (bend - 0.5) * 0.9, (far - 0.5) * 1.3]
  pose.feet = [
    [-0.88 + bend * 0.3, -0.13 - bend * 0.16, 0.06],
    [-0.9 + far * 0.12, 0.13 + far * 0.1, 0.06],
  ]
  pose.toes = [
    [1.3, 0, -0.1],
    [1.45, 0, 0.1],
  ]
  const knee: Pose['knees'][0] = side ? [0.7, -1, 0.1] : [0, bend > 0.5 ? 1 : -1, 0.25]
  pose.knees = [knee, knee]
  pose.hands = [
    [0.42 + far * 0.45, -0.32 - 0.2 * bend, 0.05],
    [0.16 + bend * 0.3, 0.34 + 0.16 * far, 0.05],
  ]
  pose.elbows = [
    [-0.2, -1, 0.2],
    [-0.2, 1, 0.2],
  ]
  if (lie === 'back') {
    // 頭を後ろにして倒れ、膝は上へ折れる。
    pose.hipTurn = [-1.5, 0.05, pose.hipTurn[2]]
    pose.toes = [
      [-1.2, 0, -0.1],
      [-1.3, 0, 0.1],
    ]
    pose.knees = [
      [0.2, 0.5, 0.9],
      [0.2, 0.5, 0.9],
    ]
    for (const v of [pose.hands, pose.feet])
      for (const i of [0, 1] as const) v[i] = [-v[i][0], v[i][1], v[i][2]]
  }
  // 寝た裾は腰と同じ向きに広がり、床の下へは垂れない。
  pose.skirt = pose.hipTurn[0] * 0.6
  return pose
}
// 倒れた向きに合う寝方と、体全体を回す角度。
export function lying(s: Subject): { lie: Lie; turn: number } {
  if (s.fell === undefined)
    return { lie: (['back', 'side', 'face'] as const)[s.seed % 3]!, turn: 0 }
  const way = wrap(s.fell - s.facing)
  if (Math.abs(way) > 1.9) return { lie: 'back', turn: wrap(way + Math.PI) * 0.8 }
  if (Math.abs(way) > 0.8) return { lie: 'side', turn: way * 0.8 }
  return { lie: 'face', turn: way * 0.8 }
}
// 糸が切れたように膝が抜け、膝を突いてから上体が落ち、床でわずかに弾む。
export function collapse(from: Pose, down: Pose, since: number, lie: Lie): Pose {
  const buckle = ease(clamp(since / 0.34)),
    drop = clamp((since - 0.24) / 0.46)
  const knelt = stand()
  const back = lie === 'back'
  knelt.hips = [back ? -0.26 : -0.02, 0.03, back ? 0.3 : 0.46]
  knelt.hipTurn = [back ? -0.35 : 0.15, 0.1, 0]
  knelt.spine = [back ? -0.25 : 0.42, lie === 'side' ? 0.35 : 0.08, 0.1]
  knelt.neck = [back ? -0.3 : 0.55, 0.15, 0.1]
  knelt.feet = back
    ? [
        [0.24, -0.15, 0.07],
        [0.34, 0.16, 0.07],
      ]
    : [
        [-0.42, -0.14, 0.09],
        [-0.36, 0.15, 0.09],
      ]
  if (!back)
    knelt.toes = [
      [1.2, 0, -0.1],
      [1.1, 0, 0.1],
    ]
  knelt.hands = [
    [0.12, -0.26, 0.42],
    [0.05, 0.27, 0.38],
  ]
  knelt.elbows = [
    [-0.5, -1, 0],
    [-0.5, 1, 0],
  ]
  const first = between(from, knelt, buckle)
  if (drop <= 0) return first
  const bounce = drop < 1 ? drop * drop : 1 - 0.05 * Math.sin(clamp((since - 0.7) / 0.2) * Math.PI)
  const pose = between(first, down, bounce)
  pose.grip = down.grip
  pose.hips = [pose.hips[0], pose.hips[1], Math.max(0.1, pose.hips[2])]
  return pose
}
