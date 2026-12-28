import { clamp, ease as smooth } from '../../../core/math.ts'
import { assemble, between, type Build, type Placed, type Pose } from '../../core/figure.ts'
import { advance, change, ease, gaze, type Puppet } from '../../core/puppet.ts'
import { add, frame, type Frame } from '../../core/rig.ts'
import type { Dress, Volumes } from '../../core/volume.ts'
import { drawn, type Drawn } from '../../motion/human.ts'
import type { Subject } from '../../subject.ts'
import { phased, play, type Key } from './pose.ts'

// 二本の腕と二本の脚を持つ大型の一体。歩み、動作、被弾、よろめき、崩れる順序を共通にする。
type Brute = {
  build: Build
  size: number
  dress: Dress
  // 位相が一周する間に進む距離（体の座標）。
  cycle: number
  turning?: number
  stance: (m: Puppet, turn: number) => Pose
  acts: Readonly<Record<string, readonly Key[]>>
  stagger: Omit<Key, 't'>
  // 倒れてからの秒数で並べた姿勢。
  fall: readonly Key[]
  // 打たれたときの跳ね方の深さ。
  give?: number
  lost?: readonly string[] | undefined
  // 腕を伸ばす割合。左、右の順。
  long?: readonly [number, number]
  // 動作と被弾を重ねた後の姿勢への手直し。
  adjust?: (pose: Pose) => void
}
export type Shown = { p: Placed; root: Frame; dress: Dress; u: number; live: boolean }
export const dressed = (own: Dress, s: Subject): Dress => ({
  ...own,
  fade: s.fade ?? 1,
  seed: s.seed % 97,
  flash: (s.hurt ?? 9) < 0.09 ? 0.55 : 0,
  gore: 0.02 + clamp(s.gore ?? 0) * 0.35,
  wet: Math.max(own.wet ?? 0, clamp(s.wet ?? 0)),
})
export const struck = (s: Subject, time = 0.45) => clamp(1 - (s.hurt ?? 9) / time) ** 1.6
// 鼓動の瞬間にだけ体がこわばる度合い。
export const pulsing = (s: Subject) => smooth(clamp(((s.beat ?? 0) - 0.35) / 0.4))
export const lamps = (d: Drawn, live: boolean, glow: Drawn['glow']): Drawn =>
  live && glow ? { ...d, glow } : d

const lying = (b: Brute, m: Puppet) =>
  play(b.stance({ ...m, go: 0, phase: 0, time: 0 }, 0), b.fall, 99)
export function brute(
  out: Volumes,
  s: Subject,
  seconds: number,
  m: Puppet,
  b: Brute,
): Shown & { spots: Drawn } {
  advance(m, s, seconds, b.cycle * b.size, { turning: b.turning ?? 3.5 })
  const live = s.dead === undefined
  let pose = b.stance(m, live ? gaze(m, s, 4, 1.1) : 0)
  const keys = s.act && b.acts[s.act.name]
  const u = s.act ? phased(s.act) : 0
  if (live) {
    const reeling = (s.stagger ?? 0) > 0
    change(m, reeling ? 'reel' : keys ? s.act!.name : 'live', reeling ? 0.16 : keys ? 0.14 : 0.35)
    if (reeling) {
      const sway = Math.sin(m.time * 5 + m.seed)
      pose = play(pose, [{ ...b.stagger, t: 0 }], 0)
      pose.spine = add(pose.spine, [0.05 * sway, 0.09 * sway, 0])
      pose.neck = add(pose.neck, [0.1 * sway, 0.12 * sway, 0])
    } else if (keys) pose = play(pose, keys, u)
    const h = struck(s) * (b.give ?? 1),
      side = (m.act.count + m.seed) % 2 ? 1 : -1
    pose.spine = add(pose.spine, [-0.2 * h, 0.1 * h * side, 0.22 * h * side])
    pose.neck = add(pose.neck, [-0.3 * h, 0.2 * h * side, 0])
    pose.hips = add(pose.hips, [-0.05 * h, 0, -0.03 * h])
    const k = s.act ? 0 : pulsing(s)
    pose.spine = add(pose.spine, [-0.22 * k, 0, 0])
    pose.neck = add(pose.neck, [-0.4 * k, 0.1 * k * side, 0])
    b.adjust?.(pose)
    // 起き上がる途中は、倒れた姿から立ち姿へ戻る。
    if (s.rise !== undefined) pose = between(lying(b, m), pose, smooth(clamp(s.rise)))
    pose = ease(m, pose)
  } else {
    if (m.mode !== 'dead') {
      m.mode = 'dead'
      m.from = m.last
    }
    const base = m.from ?? pose
    const last = play(base, b.fall, s.dead!)
    // 倒れた後の姿は、倒れる前の姿勢に左右されないようにする。
    pose = between(last, lying(b, m), smooth(clamp(s.dead! / 1.2)))
    b.adjust?.(pose)
    m.last = pose
  }
  const dress = dressed(b.dress, s)
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, b.size)
  const p = assemble(out, b.build, dress, root, pose, m.bobs, m.dt, b.lost, b.long)
  return { p, root, dress, u: keys ? u : 0, live, spots: drawn(p) }
}
