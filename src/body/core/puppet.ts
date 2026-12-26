import { TAU, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Act, Subject } from '../subject.ts'
import type { Vec } from './rig.ts'
import { between, type Bobs, type Pose } from './figure.ts'

// 表示だけに使う、一体ごとの動きの続き。シミュレーションへは戻さない。
export type Puppet = {
  seed: number
  // 体の縮尺。足は体の座標で送るので、歩幅をこれで割って実際の距離に合わせる。
  size: number
  x: number
  y: number
  time: number
  // 前に描いてからの秒数。同じ時刻を描き直すときは0。
  dt: number
  // 歩みの位相。左右の一歩ずつで2π進む。
  phase: number
  angle: number
  turn: number
  speed: number
  // 地面に対する速度。横や後ろへ歩くときも、足をこの向きへ運ぶ。
  vx: number
  vy: number
  // 歩行中かどうかの滑らかな値。
  go: number
  // 足元の傾き。
  steep: number
  // 構えの深さ、動いた後の息の荒さ、呼吸の位相（1で1回）。
  ward: number
  heat: number
  air: number
  // 剣を抜いた度合い。0で鞘の中、1で手の中。used は最後に使った時刻。
  bare: number
  used: number
  // 相手へ首を向けた角度と、追っている度合い。
  look: number
  hunt: number
  // 進行中の動作を始めた時刻と、そのとき決めた動きの型。
  act: { name: string; t: number; from: number; count: number }
  // 姿勢の種類と、種類が変わった時刻。変わった直後は前の姿勢から混ぜる。
  mode: string
  since: number
  span: number
  heading: number
  last: Pose | undefined
  from: Pose | undefined
  // 武器の向き。姿勢と同じ時刻で混ぜる。
  // shown は、前の描画で武器を手に持っていたかどうか。
  tool: { last?: Aim; from?: Aim; shown?: boolean }
  // 遅れて揺れる髪と布の先。
  bobs: Bobs
  // 二体目の体（つながった死者の片割れ、投げられる遺体）の揺れ。
  mate: Bobs
}
export type Aim = { blade: Vec; edge: Vec | undefined }
export const birth = (s: Subject, seconds: number): Puppet => ({
  seed: s.seed,
  size: 1,
  x: s.x,
  y: s.y,
  time: seconds,
  dt: 0,
  phase: trait(s.seed, 1) * TAU,
  angle: s.facing,
  turn: 0,
  speed: 0,
  vx: 0,
  vy: 0,
  go: 0,
  steep: 0,
  ward: s.guard ? 1 : 0,
  heat: 0,
  air: trait(s.seed, 3),
  bare: 0,
  used: -99,
  look: 0,
  hunt: s.mind === 'chase' ? 1 : 0,
  act: { name: '', t: 0, from: 0, count: 0 },
  mode: '',
  since: -99,
  span: 0.2,
  heading: s.facing,
  last: undefined,
  from: undefined,
  tool: {},
  bobs: {},
  mate: {},
})
export const approach = (v: number, to: number, rate: number, dt: number) =>
  v + (to - v) * (1 - Math.exp(-dt * rate))

// cycle は位相が一周する間に進む距離（m）。速さから決めるときは関数で渡す。
export function advance(
  m: Puppet,
  s: Subject,
  seconds: number,
  cycle: number | ((speed: number) => number),
  { turning = 18, signed = false } = {},
) {
  const dt = seconds - m.time
  m.dt = Math.min(0.1, Math.max(0, dt))
  m.time = seconds
  if (dt <= 0) return
  const dx = s.x - m.x,
    dy = s.y - m.y,
    moved = Math.hypot(dx, dy)
  m.x = s.x
  m.y = s.y
  // 地域の移動や復帰での飛びは、歩いた距離に数えない。
  const real = moved < 1.2 && dt < 1 ? moved : 0
  m.speed = approach(m.speed, real / dt, 12, dt)
  m.vx = approach(m.vx, real ? dx / dt : 0, 14, dt)
  m.vy = approach(m.vy, real ? dy / dt : 0, 14, dt)
  const back = signed && dx * Math.cos(s.facing) + dy * Math.sin(s.facing) < -0.3 * moved ? -1 : 1
  m.phase += (back * real * TAU) / (typeof cycle === 'number' ? cycle : cycle(m.speed))
  m.go = approach(m.go, real / dt > 0.12 ? 1 : 0, 9, dt)
  const delta = wrap(s.facing - m.angle)
  m.turn = approach(m.turn, delta, 8, dt)
  m.angle += delta * (1 - Math.exp(-dt * turning))
}
// 動作の始まりを見つける。同じ名前の動作が続いても、時刻が戻ったら次の一回と数える。
export function enter(m: Puppet, act: Act | undefined) {
  const now = m.act
  if (act && (now.name !== act.name || act.t < now.t - 1e-6)) {
    now.from = m.bare
    now.count++
  }
  now.name = act?.name ?? ''
  now.t = act?.t ?? 0
  return now
}
// 姿勢の種類が変わったら、前の姿勢から混ぜ始める。time は混ぜる秒数。
export function change(m: Puppet, mode: string, time: number) {
  if (m.mode === mode) return
  // 初めて見た時から取っている姿勢には、混ぜる前の姿勢がない。
  m.since = m.mode ? m.time : -99
  m.mode = mode
  m.from = m.last
  if (m.tool.last) m.tool.from = m.tool.last
  else delete m.tool.from
  m.span = time
}
export const settled = (m: Puppet) => {
  const e = Math.max(0, Math.min(1, (m.time - m.since) / m.span))
  return m.from ? e * e * (3 - 2 * e) : 1
}
export function ease(m: Puppet, pose: Pose): Pose {
  const e = settled(m)
  const out = m.from && e < 1 ? between(m.from, pose, e) : pose
  m.last = out
  return out
}
// 首だけを相手へ向ける。滑らかに追わせず、個体ごとに違う遅れで引っかかりながら向く。
export function gaze(m: Puppet, s: Subject, notch = 5, most = 1.35) {
  const want = s.look ? wrap(Math.atan2(s.look.y - s.y, s.look.x - s.x) - m.angle) : 0
  const goal = Math.abs(want) > 2.2 ? 0 : Math.max(-most, Math.min(most, want))
  m.look = approach(
    m.look,
    notch ? Math.round(goal * notch) / notch : goal,
    3 + 9 * trait(m.seed, 5),
    m.dt,
  )
  return m.look
}
// 進行中の動作を、表の時刻 [予備, 有効, 硬直] へ区間ごとに写す。
const part = (t: number, whole: number) => (whole > 0 ? Math.max(0, Math.min(1, t / whole)) : 1)
export function beat(act: Act, [wind, hit, rest]: readonly [number, number, number]) {
  if (act.t < act.wind) return part(act.t, act.wind) * wind
  if (act.t < act.wind + act.hit) return wind + part(act.t - act.wind, act.hit) * hit
  return wind + hit + part(act.t - act.wind - act.hit, act.rest) * rest
}
