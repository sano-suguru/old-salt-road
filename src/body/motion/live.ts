import { clamp, ease, mix, wrap } from '../../core/math.ts'
import type { Pose } from '../core/figure.ts'
import { approach, type Puppet } from '../core/puppet.ts'
import { add, blend, type Vec } from '../core/rig.ts'
import type { Subject } from '../subject.ts'
import { footfall } from './step.ts'

// 生きた人の立ち姿、歩き、呼吸。高さは腰が 0.92 m の体で書き、伸びた脚の分は後から足す。
export const waistline = 0.92
export const stand = (): Pose => ({
  hips: [0, 0, waistline - 0.012],
  hipTurn: [0, 0, 0],
  spine: [0.035, 0, 0],
  neck: [-0.026, 0, 0],
  feet: [
    [0.02, -0.1, 0.07],
    [-0.02, 0.1, 0.07],
  ],
  toes: [
    [0, 0, -0.1],
    [0, 0, 0.1],
  ],
  hands: [
    [0.06, -0.212, 0.822],
    [0.06, 0.212, 0.822],
  ],
  elbows: [
    [-0.9, -0.35, -0.3],
    [-0.9, 0.35, -0.3],
  ],
  knees: [
    [1, 0, 0],
    [1, 0, 0],
  ],
  grip: [false, false],
  skirt: 0,
  lock: 0,
  face: 0,
})
// 一歩の長さ（秒）と、足が地面に着いている割合。
const gait = (s: Subject, quick: boolean) =>
  s.crouch
    ? { beat: 14 / 30, duty: 0.62 }
    : quick
      ? { beat: 8 / 30, duty: 0.36 }
      : { beat: 10 / 30, duty: 0.58 }
export const running = (s: Subject, m: Puppet) => !!s.running && !s.crouch && m.go > 0.3
// 位相が一周する間に進む距離。歩幅に限りを設け、速いときは足の運びを速める。
export const cycleOf = (s: Subject) => (speed: number) => {
  const { beat, duty } = gait(s, !!s.running)
  return Math.max(0.24, Math.min(speed * beat * 2, 0.95 / duty))
}
// 傷と疲れの重さ。背の丸みと足取りに出す。
const weariness = (s: Subject) => clamp(Math.max(s.worn ?? 0, ((s.gore ?? 0) - 0.35) * 0.9))

export function living(s: Subject, m: Puppet): Pose {
  const pose = stand()
  const low = !!s.crouch,
    run = running(s, m)
  const weary = weariness(s),
    spent = clamp(((s.breath ?? 0) - 0.45) / 0.55)
  const go = m.go
  const drop = low ? 0.25 : run ? 0.045 : 0
  const bob = Math.cos(m.phase * 2 + 0.6) * (run ? 0.03 : 0.014) * go
  pose.hips = [
    low ? -0.05 : 0,
    Math.sin(m.phase) * 0.026 * go,
    waistline - 0.012 - drop + bob - weary * 0.02,
  ]
  walk(pose, s, m, run, low, weary)
  const swing = Math.sin(m.phase + Math.PI / 2) * go * (run ? 0.3 : 0.25)
  pose.hipTurn = [low ? 0.12 : 0, -Math.sin(m.phase) * 0.075 * go, swing * 0.28]
  pose.spine = [
    (low ? 0.42 : run ? 0.24 : 0.035) + weary * 0.24 + spent * (1 - go) * 0.26,
    Math.sin(m.phase) * 0.03 * go + weary * 0.05,
    -swing * 0.5 + clamp(m.turn * 0.5, -0.4, 0.4),
  ]
  pose.neck = [
    -pose.spine[0] * 0.75 - (low ? 0.1 : 0) + weary * 0.12,
    0,
    swing * 0.2 + clamp(m.turn, -0.5, 0.5),
  ]
  for (const i of [0, 1] as const) {
    const sign = i ? 1 : -1,
      sw = -sign * swing
    const relaxed: Vec = [
      0.06 + sw * (run ? 0.75 : 1) + pose.spine[0] * 0.35,
      sign * (0.212 - (run ? 0.03 : 0)),
      0.822 - drop + Math.abs(sw) * 0.22 + (run ? 0.17 : 0),
    ]
    // 傷が深いと、左手で脇腹を押さえる。
    pose.hands[i] = i ? relaxed : blend(relaxed, [0.15, 0.07, 1.06 - drop], weary * 0.9)
  }
  pose.skirt = Math.abs(swing) * 0.12 * go
  return pose
}
// 足が地面に着いている間は、体が進んだ距離と同じだけ後ろへ送る。
// 向いている方と違う方へ歩くときも、足は実際に進む向きへ運ぶ。
function walk(pose: Pose, s: Subject, m: Puppet, run: boolean, low: boolean, weary: number) {
  const { duty } = gait(s, run)
  const speed = Math.hypot(m.vx, m.vy)
  const way = Math.atan2(m.vy, m.vx) - m.angle
  const c = Math.cos(way),
    d = Math.sin(way)
  const long = cycleOf(s)(m.speed / m.size) * duty * Math.min(1, speed / Math.max(0.05, m.speed))
  for (const i of [0, 1] as const) {
    const lame = i === 1 && weary > 0.5
    const [u, z, toe] = footfall(
      m.phase + (i ? 0 : Math.PI),
      long,
      (run ? 0.24 : low ? 0.08 : 0.1) * (lame ? 0.45 : 1),
      duty,
      low ? 0 : -0.085,
    )
    const stood: Vec = low
      ? [i ? -0.16 : 0.15, i ? 0.13 : -0.12, i ? 0.1 : 0.07]
      : [i ? -0.02 : 0.02, i ? 0.1 : -0.1, 0.07]
    pose.feet[i] = blend(stood, [u * c, (i ? 0.075 : -0.075) + u * d, 0.07 + z], m.go)
    pose.toes[i] = [toe * c * m.go + (low && i ? 0.4 * (1 - m.go) : 0), 0, i ? 0.1 : -0.1]
  }
}
// 片脚に重みを乗せ、反対の脚を前へ流して立つ。
export function lean(pose: Pose, still: number) {
  pose.hips = add(pose.hips, [0, 0.035 * still, -0.012 * still])
  pose.hipTurn = add(pose.hipTurn, [0, 0.12 * still, 0.18 * still])
  pose.spine = add(pose.spine, [-0.05 * still, -0.17 * still, -0.32 * still])
  pose.neck = add(pose.neck, [0, 0.04 * still, 0.18 * still])
  pose.feet = [
    blend(pose.feet[0], [0.13, -0.13, pose.feet[0][2]], still),
    blend(pose.feet[1], [-0.05, 0.09, pose.feet[1][2]], still),
  ]
}

// 構えの深さと息の荒さ。戦った後の息は、数秒かけて落ち着く。
export function vigour(s: Subject, m: Puppet, guarding: boolean) {
  m.ward = approach(m.ward, guarding ? 1 : 0, 16, m.dt)
  const busy = !!s.running || (!!s.act && s.act.t < s.act.wind + s.act.hit + s.act.rest)
  m.heat = approach(m.heat, busy ? 1 : 0, busy ? 1.4 : 0.3, m.dt)
  m.air += m.dt / mix(mix(3.5, 2.5, m.ward), 1.1, exertion(s, m))
}
const exertion = (s: Subject, m: Puppet) => Math.max(m.heat * 0.75, s.breath ?? 0)
// 吸う、吐く、少し止まる、の順に進む呼吸。0が吐き切り、1が吸い切り。
export function breathe(air: number) {
  const u = air - Math.floor(air)
  return u < 0.38 ? ease(u / 0.38) : u < 0.8 ? 1 - ease((u - 0.38) / 0.42) : 0
}
export type Blade = { blade: Vec }
// 呼吸は、画面で1〜2画素動く幅にする。胸、肩と腕、剣先の順に遅れて動かす。
// fixed は灯りを持つ手。灯りが揺れて見えないよう動かさない。
export function breathing(
  s: Subject,
  m: Puppet,
  pose: Pose,
  tool: Blade | undefined,
  still: number,
  fixed: boolean,
) {
  const size = (mix(1.7, 1, m.ward) + exertion(s, m) * 0.9) * still * (1 - m.go * 0.7)
  const chest = (breathe(m.air) - 0.4) * size,
    arms = (breathe(m.air - 0.07) - 0.4) * size,
    tip = (breathe(m.air - 0.16) - 0.4) * size
  pose.hips = add(pose.hips, [0, 0, 0.022 * chest])
  pose.spine = add(pose.spine, [-0.075 * chest, 0, 0])
  pose.neck = add(pose.neck, [0.04 * chest, 0, 0])
  // 歩く間は、手に持った剣と盾も足に合わせて振れる。
  const beat = Math.sin(m.phase + Math.PI / 2) * m.go * still,
    jolt = Math.cos(m.phase * 2 + 0.2) * m.go * still
  if (!fixed)
    pose.hands[0] = add(pose.hands[0], [0.07 * beat, -0.014 * arms, 0.042 * arms + 0.02 * jolt])
  pose.hands[1] = add(pose.hands[1], [
    tool ? -0.08 * beat : 0,
    0.014 * arms,
    0.042 * arms + (tool ? 0.02 * jolt : 0),
  ])
  if (tool) tool.blade = add(tool.blade, [0, 0, 0.09 * tip + 0.05 * jolt])
  if (m.go > 0.3 || s.crouch) return
  // 立つ間は左右の脚へゆっくり重みを移し、構える間は膝を曲げて前後へ細かく移す。
  const ward = m.ward * still,
    calm = (1 - m.ward) * still
  const drift = Math.sin(m.time * 0.8 + m.seed),
    rock = Math.sin(m.air * Math.PI),
    roll = Math.cos(m.air * Math.PI * 0.73)
  pose.hips = add(pose.hips, [
    0.035 * rock * ward,
    0.02 * drift * calm + 0.014 * roll * ward,
    -0.085 * ward,
  ])
  pose.hipTurn = add(pose.hipTurn, [0, 0.03 * drift * calm, 0.05 * roll * ward])
  pose.spine = add(pose.spine, [0.1 * ward, -0.045 * drift * calm, 0.02 * roll * ward])
  if (ward <= 0) return
  pose.feet = [
    blend(pose.feet[0], [0.24, -0.13, pose.feet[0][2]], ward),
    blend(pose.feet[1], [-0.2, 0.15, pose.feet[1][2]], ward),
  ]
  const [pitch, tilt, yaw] = pose.toes[1]
  pose.toes[1] = [mix(pitch, 0.2, ward), tilt, yaw]
  if (!fixed) pose.hands[0] = add(pose.hands[0], [0.025 * rock * ward, 0, 0.012 * roll * ward])
  pose.hands[1] = add(pose.hands[1], [0.025 * rock * ward, 0.012 * roll * ward, 0])
  if (tool) tool.blade = add(tool.blade, [0.07 * rock * ward, 0.06 * roll * ward, 0])
}
// 寒さ。肩をすぼめて背を丸め、手と顎が細かく震える。震えは続けず、波のように来る。
export function shiver(s: Subject, m: Puppet, pose: Pose, fixed: boolean) {
  const k = clamp(s.chill ?? 0),
    wave = 0.35 + 0.65 * clamp(Math.sin(m.time * 1.7 + m.seed) * 1.6 + 0.5),
    shake = Math.sin(m.time * 62) * wave * k
  pose.spine = add(pose.spine, [0.2 * k, 0.02 * shake, 0.03 * shake])
  pose.neck = add(pose.neck, [0.16 * k, 0.05 * shake, 0])
  for (const i of [0, 1] as const) {
    if (!i && fixed) continue
    const [x, y, z] = pose.hands[i]
    pose.hands[i] = [x + 0.06 * k, y * (1 - 0.3 * k) + 0.02 * shake, z + 0.07 * k + 0.014 * shake]
  }
}
// 打たれた反動。上体を折り、よろめく間は足を送って踏みとどまる。
export function reel(s: Subject, m: Puppet, pose: Pose) {
  const since = s.hurt ?? 99,
    // 重い傷ほど深く折れ、長く引きずる。体力の減りは、体の反応で伝える。
    pain = s.pain ?? 0.35,
    long = 0.55 + 0.5 * pain
  const blow =
    since < long ? Math.min(1, since / 0.05) * (1 - since / long) ** 1.6 * (0.7 + 0.9 * pain) : 0
  const side = m.seed & 1 ? 1 : -1,
    // 押された向きへ体が流れる。向きが分からない時は、後ろへのけぞる。
    way = s.shoved === undefined ? Math.PI : wrap(s.shoved - m.angle),
    fore = Math.cos(way),
    left = Math.sin(way),
    turned = s.shoved === undefined ? side * 0.45 : left
  if (blow > 0.02) {
    pose.spine = add(pose.spine, [0.46 * fore * blow, 0.44 * turned * blow, 0.3 * turned * blow])
    pose.neck = add(pose.neck, [-0.5 * fore * blow, -0.24 * turned * blow, 0])
    pose.hips = add(pose.hips, [0.09 * fore * blow, 0.09 * left * blow, -0.05 * blow])
    // 空いた手が、釣り合いを取ろうと跳ねる。
    for (const i of [0, 1] as const)
      pose.hands[i] = add(pose.hands[i], [0.12 * blow, (i ? 0.1 : -0.1) * blow, 0.16 * blow])
  }
  const loose = clamp((s.stagger ?? 0) / 0.3)
  if (loose <= 0) return
  const sway = Math.sin(m.time * 9 + m.seed)
  pose.hips = add(pose.hips, [-0.05 * loose, 0.05 * sway * loose, -0.1 * loose])
  pose.spine = add(pose.spine, [0.3 * loose, 0.16 * sway * loose, 0.1 * sway * loose])
  pose.neck = add(pose.neck, [0.2 * loose, 0.1 * sway * loose, 0])
  if (m.go < 0.4)
    pose.feet = [
      blend(pose.feet[0], [0.2, -0.19, pose.feet[0][2]], loose),
      blend(pose.feet[1], [-0.3, 0.14, pose.feet[1][2]], loose),
    ]
}
// 見ている先へ顔を向ける。生きた人は滑らかに追い、首の回る範囲を超えたら前へ戻す。
export function glance(s: Subject, m: Puppet, pose: Pose) {
  const goal = s.look ? wrap(Math.atan2(s.look.y - s.y, s.look.x - s.x) - m.angle) : 0
  const want = Math.abs(goal) > 2 && s.act?.name !== 'drive' ? 0 : clamp(goal, -1.1, 1.1)
  m.look = approach(m.look, want, 7, m.dt)
  pose.neck = add(pose.neck, [0, 0, m.look * 0.75])
  pose.spine = add(pose.spine, [0, 0, m.look * 0.2])
}
