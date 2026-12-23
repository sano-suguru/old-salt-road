import { poseTick } from './motion'
import { ticks } from '../game/strikes'
import { giantSweep } from '../game/ecology'
import type { Actor } from '../game/model'

// 右腕が正面を通過するタイミングを攻撃判定の tick に合わせる。
// 足元を原点に前方、右、高さの順で指定し、姿勢が変わっても上腕と前腕の長さを保つ。
export function giantArm(a: Pick<Actor, 'windup' | 'cooldown'>) {
  const lead = ticks(giantSweep.windup),
    recovery = ticks(giantSweep.recovery)
  const elapsed = a.windup ? lead - a.windup : recovery - (a.cooldown ?? 0) + lead
  const t = poseTick(elapsed)
  const pull = Math.min(1, t / (lead - 4))
  const strike = Math.max(0, Math.min(1, (t - lead + 4) / 8))
  const settle = Math.min(1, Math.max(0, (t - lead - 4) / (recovery - 4)))
  const turn = (1 - Math.cos(strike * Math.PI)) / 2
  const drawn = pull * (1 - turn)
  const forward = turn * (1 - settle)
  const raised = drawn + forward
  const across = strike === 1 ? 0 : Math.sin(Math.PI * strike)
  const twist = drawn - forward
  const x = 0.12 - 0.18 * drawn + 0.164 * forward + 0.166 * across
  const y = 0.305 + 0.034 * drawn - 0.172 * forward
  const z = 1.22 + 0.144 * drawn - 0.032 * forward
  const angle = (giantSweep.arc * Math.PI) / 360
  const yaw = 0.4 * (1 - raised) + angle * twist
  const upper = yaw + 0.86 * (1 - raised) + 0.51 * drawn - 0.24 * forward
  const pitch = -1.397 + 1.46 * drawn + 0.986 * forward + 0.248 * across
  const elbowX = x + 0.325 * Math.cos(pitch) * Math.cos(upper)
  const elbowY = y + 0.325 * Math.cos(pitch) * Math.sin(upper)
  const elbowZ = z + ((0.65 * Math.sin(pitch)) / giantSweep.height) * 1.75
  const bend = 0.32 + 0.19 * drawn - 0.45 * forward - 0.19 * across
  const wristX = elbowX + 0.35 * Math.cos(bend) * Math.cos(yaw)
  const wristY = elbowY + 0.35 * Math.cos(bend) * Math.sin(yaw)
  const wristZ = elbowZ + ((0.7 * Math.sin(bend)) / giantSweep.height) * 1.75
  return { x, y, z, elbowX, elbowY, elbowZ, wristX, wristY, wristZ, yaw, twist, raised }
}
