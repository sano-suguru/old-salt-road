import { clamp } from '../../core/math.ts'
import { type Vec } from '../core/rig.ts'
import { beat } from '../core/puppet.ts'
import type { Act } from '../subject.ts'
import { aim, curve, path, vec, type Rows } from './curve.ts'

// 武器を持つ手と、その時の体。座標は足元が原点で、前が x、右が y、上が z。
export type Stance = {
  hand: Vec
  // 穂先や刃先の向きと、刃の向き。edge がない武器は、刃を縦に立てて持つ。
  blade: Vec
  edge?: Vec
}
export type Foot = readonly [x: number, z: number, toe: number]
export type Effort = {
  // ふだんの姿勢と混ぜる度合い。
  weight: number
  // ひねり、前への傾き、横への傾き、腰の前後、腰の沈み。
  turn: number
  lean: number
  side: number
  ahead: number
  dip: number
  left: Foot
  right: Foot
  // 空いた左手や盾を、ふだんの位置からずらす量。
  off: Vec
}
export type Stroke = Stance & {
  sheathed?: boolean
  // 左手の位置と、左手が柄を握っている度合い。
  left?: Vec
  both?: number
  // 弓を引く深さ、つがえた矢の有無、上端の向き。pinch は右の指で弦をつまむ度合い。
  bow?: { draw: number; arrow: boolean; up: Vec }
  pinch?: number
  body?: Effort | undefined
}
// 予備動作、当たる間、戻りの長さは表の中の時刻で、実際の長さへ区間ごとに引き伸ばす。
export type Motion = {
  beat: readonly [wind: number, hit: number, rest: number]
  hand: Rows
  blade: Rows
  edge?: Rows
  // ひねり、前、横、腰の前後、腰の沈み。腕より先に動き始め、振った後に遅れて戻る。
  body: Rows
  left: Rows
  right: Rows
  off?: Rows
  // 左手が柄から離れて別に動くときの位置。
  claw?: Rows
  // 体の動きへ入る長さと、抜ける長さ。
  blend?: readonly [number, number]
}
const foot = (rows: Rows, t: number): Foot => {
  const [x, z, toe] = curve(rows, t)
  return [x!, z!, toe!]
}
export const whole = (m: Motion) => m.beat[0] + m.beat[1] + m.beat[2]
export function effort(m: Motion, t: number): Effort {
  const all = whole(m)
  const [turn, lean, side, ahead, dip] = curve(m.body, t)
  const [enter, leave] = m.blend ?? [2.5, 4]
  return {
    weight: clamp(Math.min(t / enter, (all - t) / leave)),
    turn: turn!,
    lean: lean!,
    side: side!,
    ahead: ahead!,
    dip: dip!,
    left: foot(m.left, t),
    right: foot(m.right, t),
    off: m.off ? vec(curve(m.off, t)) : [0, 0, 0],
  }
}
export function play(m: Motion, from: Stance, act: Act): Stroke & { t: number } {
  const t = beat(act, m.beat)
  return {
    t,
    hand: path(m.hand, t, from.hand),
    blade: aim(m.blade, t, from.blade),
    ...((m.edge ?? from.edge) && {
      edge: m.edge ? aim(m.edge, t, from.edge ?? [0, 0, 1]) : from.edge!,
    }),
    body: effort(m, t),
  }
}
// 攻撃の段。power で一撃目、返し、締めを分ける。
export const stage = (act: Act, count: number) =>
  Math.min(count - 1, Math.floor(clamp(act.power ?? 0) * count))
export const hold = (body: Partial<Effort>): Effort => ({
  weight: 1,
  turn: 0,
  lean: 0,
  side: 0,
  ahead: 0,
  dip: 0,
  left: [0.13, 0, 0],
  right: [-0.05, 0, 0],
  off: [0, 0, 0],
  ...body,
})
