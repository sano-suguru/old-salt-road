import { clamp, ease as smooth } from '../../../core/math.ts'
import { between } from '../../core/figure.ts'
import { add, blend, norm, pointing, type Frame, type Vec } from '../../core/rig.ts'
import type { Placed } from '../../core/figure.ts'
import { shiver } from '../../dead/gait.ts'
import type { Posed } from '../../dead/risen.ts'
import type { Act, Subject } from '../../subject.ts'

// 人型の敵の動作。溜め、命中、流れた後、の形を渡し、渡された秒数に合わせて伸縮する。
export type Key = Partial<Posed>
export type Strike = {
  coil: Key
  hit: Key
  // 振った勢いで行き過ぎた形。省くと hit のまま止まる。
  follow?: Key
  // 途中で通る形。腕を体の外側へ回して振るときに使う。
  through?: Key
  // 溜めのうち振り下ろしに使う秒数。最初の当たりまでに届かせる。
  lead?: number
  // 硬直のうち、振り切った形のまま動けない割合。
  stuck?: number
}
export function mixed(a: Posed, b: Posed, t: number): Posed {
  if (t <= 0) return a
  if (t >= 1) return b
  const out: Posed = between(a, b, t)
  const turn = (p: Vec | undefined, q: Vec | undefined) =>
    p && q ? norm(blend(p, q, t)) : (q ?? p)
  const aim = turn(a.aim, b.aim),
    aim2 = turn(a.aim2, b.aim2)
  if (aim) out.aim = aim
  if (aim2) out.aim2 = aim2
  return out
}
export function strike(calm: Posed, act: Act, k: Strike, time: number): Posed {
  const { t, wind, hit, rest } = act
  const coil: Posed = { ...calm, ...k.coil }
  const lead = k.lead ?? 0
  const start = wind - lead
  if (t < start) {
    // 溜めの形へ先に着き、放つ直前まで震えて止まる。
    const p = mixed(calm, coil, smooth(clamp(t / (wind * 0.72))))
    const s = 0.018 * shiver(time, 3) * clamp((t / wind - 0.5) * 3)
    return { ...p, spine: add(p.spine, [s, 0, s]) }
  }
  const land: Posed = { ...calm, ...k.hit },
    over: Posed = { ...land, ...k.follow }
  // 当たりの開始時には前のコマから補間しても武器が届いている。
  const swing = Math.max(0.05, lead ? lead - 1 / 30 : hit * 0.7)
  const q = clamp((t - start) / swing)
  if (q < 1) {
    if (!k.through) return mixed(coil, land, q * q)
    const mid: Posed = { ...calm, ...k.through }
    return q < 0.5 ? mixed(coil, mid, (q * 2) ** 2) : mixed(mid, land, q * 2 - 1)
  }
  const after = t - start - swing
  const follow = lead ? smooth(clamp(after / hit)) : 1 - (1 - clamp(after / 0.16)) ** 2
  const spent = mixed(land, over, follow)
  const stuck = k.stuck ?? 0.4
  const from = hit + lead - swing + rest * stuck
  return mixed(spent, calm, smooth(clamp((after - from) / Math.max(0.05, rest * (1 - stuck)))))
}
// 続ける動作。入りと抜けだけを混ぜ、間は keep の形を保つ。
export function held(calm: Posed, act: Act, keep: Posed): Posed {
  const { t, wind, hit, rest } = act
  const inside = smooth(clamp(t / Math.max(0.05, wind)))
  const out = smooth(clamp((t - wind - hit) / Math.max(0.05, rest)))
  return mixed(calm, keep, inside * (1 - out))
}
// 動作の中の時刻。wind, hit, rest のそれぞれを0〜1で返す。
export const phases = ({ t, wind, hit, rest }: Act) =>
  [
    clamp(t / Math.max(0.01, wind)),
    clamp((t - wind) / Math.max(0.01, hit)),
    clamp((t - wind - hit) / Math.max(0.01, rest)),
  ] as const
// 体の座標の向きへ、握った所から伸びる道具を置く。
export function gripped(p: Placed, from: Vec, dir: Vec, up: Vec = [0, 0, 1]): Frame {
  const r = p.root
  const turn = (v: Vec): Vec => [
    r[0]! * v[0] + r[3]! * v[1] + r[6]! * v[2],
    r[1]! * v[0] + r[4]! * v[1] + r[7]! * v[2],
    r[2]! * v[0] + r[5]! * v[1] + r[8]! * v[2],
  ]
  return pointing(from, turn(dir), turn(up), p.size)
}
// 長い物を持つときの上の向き。真上へ立てても、横木が左右を向いたまま回らない。
export const above = (dir: Vec): Vec => [-dir[2], 0, Math.hypot(dir[0], dir[1]) + 0.05]
// 倒れて武器が手を離れた度合い。起き上がる途中で拾い直す。
export const letGo = (s: Subject) =>
  s.dead !== undefined
    ? clamp(s.dead / 0.45) ** 2
    : s.rise !== undefined
      ? 1 - smooth(clamp((s.rise - 0.65) / 0.35))
      : 0
