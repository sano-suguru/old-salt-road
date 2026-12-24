import { chore, roused, type Habit } from '../game/habits'
import { hourOf } from '../game/hours'
import type { Actor, Game, Player } from '../game/model'
import { remains } from '../game/model'
import { human as dead } from '../game/strikes'
import { torchGrip } from '../game/torch'
import { height } from '../world/elevation'
import { joints } from './anatomy'
import { grip, elevate } from './arms'
import {
  arrow,
  furnaceHook,
  packModel,
  quiverModel,
  shieldModel,
  string,
  torchModel,
  weapon,
  wristband,
} from './arsenal'
import { beast, lurking, winged } from './beasts'
import { breastplate, tumble } from './clatter'
import { giantArm } from './giant'
import type { Rider } from './freight'
import { cargo } from './goods'
import { mat } from './palette'
import type { Paint } from './paint'
import { deckAt } from './surfaces'
import {
  assemble,
  gaze,
  footing,
  groundAt,
  puppet,
  seedOf,
  stand,
  stride,
  trait,
  type Placed,
  type Pose,
  type Puppet,
} from './people'
import { anchorDelta } from './pixels'
import { sinB, cosB } from './projection'
import { at, chain, frame, pointing, type Frame, type Vec } from './rig'
import { corpseLook, likeness, type Look } from './likeness'
import { telegraph } from './threat'
import type { Dress } from './volume'
import { fire, taper } from './weather'
import { plume } from './landmarks'
import { inside } from '../world/space'

const named = (a: Actor | Player, name: string) => 'name' in a && a.name === name

export function feet(p: Paint, x: number, y: number) {
  const u = anchorDelta((x * p.cos - y * p.sin) * p.k) / p.k,
    v =
      anchorDelta(((x * p.sin + y * p.cos) * sinB - (p.hills ? height(x, y) : 0) * cosB) * p.k) /
      (p.k * sinB)
  return { x: x + u * p.cos + v * p.sin, y: y - u * p.sin + v * p.cos }
}

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blend = (a: Vec, b: Vec, t: number): Vec => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
]

const isPlayer = (a: Actor | Player): a is Player => 'job' in a

// 生きた人の立ち姿と歩き。体力の減りと寒さは、背の丸みと足取りに出す。
function living(p: Paint, a: Actor | Player, s: Puppet, hero: boolean): Pose {
  const pose = stand()
  const t = p.seconds
  const player = hero && isPlayer(a) ? a : undefined
  const low = !!player?.crouch
  const run = !!player?.running && s.go > 0.3
  // 傷と寝不足は、どちらも背を丸めさせる。
  const weary = player ? clamp(Math.max((58 - player.hp) / 50, ((player.tired ?? 0) - 55) / 60)) : 0
  const cold = player ? clamp((player.cold - 35) / 50) : 0
  // 息が切れると肩で息をし、膝に手を置きかける。
  const spent = player ? clamp((45 - player.stamina) / 35) : 0
  const breath = Math.sin(t * (1.6 + weary * 1.7 + spent * 5) + s.seed) * (1 + spent * 4)
  const long = run ? 1.42 : low ? 0.72 : 0.98
  const duty = run ? 0.4 : 0.62
  const go = s.go
  const drop = low ? 0.25 : run ? 0.045 : 0
  const bob = Math.cos(s.phase * 2 + 0.6) * (run ? 0.03 : 0.014) * go
  pose.hips = [
    low ? -0.05 : 0,
    Math.sin(s.phase) * 0.018 * go,
    joints.hip - 0.012 - drop + bob - weary * 0.02,
  ]
  for (const side of [0, 1] as const) {
    const y = side ? 0.085 : -0.085
    const [x, z, toe] = stride(
      s.phase + (side ? 0 : Math.PI),
      long * duty,
      run ? 0.2 : low ? 0.09 : 0.115,
      duty,
      side && weary > 0.5 ? 0.6 : 0,
    )
    const rest: Vec = low
      ? [side ? -0.16 : 0.15, side ? 0.13 : -0.12, joints.ankle + (side ? 0.03 : 0)]
      : pose.feet[side]
    pose.feet[side] = blend(rest, [x, y, joints.ankle + z], go)
    pose.toes[side] = toe * go + (low && side ? 0.4 * (1 - go) : 0)
  }
  const swing = Math.sin(s.phase + Math.PI / 2) * go * (run ? 0.3 : 0.17)
  pose.hipTurn = [low ? 0.12 : 0, -Math.sin(s.phase) * 0.04 * go, swing * 0.28]
  pose.spine = [
    (low ? 0.42 : run ? 0.24 : 0.035) +
      weary * 0.24 +
      cold * 0.13 +
      spent * (1 - go) * 0.2 +
      breath * 0.008,
    Math.sin(s.phase) * 0.03 * go + weary * 0.05,
    -swing * 0.5 + Math.max(-0.4, Math.min(0.4, s.turn * 0.5)),
  ]
  pose.neck = [
    -pose.spine[0] * 0.75 - (low ? 0.1 : 0) + weary * 0.12,
    0,
    swing * 0.2 + Math.max(-0.5, Math.min(0.5, s.turn)),
  ]
  const shiver = cold * Math.sin(t * 47) * 0.006
  for (const side of [0, 1] as const) {
    const sign = side ? 1 : -1
    const sw = -sign * swing
    const relaxed: Vec = [
      0.06 + sw * (run ? 0.75 : 1) + pose.spine[0] * 0.35,
      sign * (0.212 - (run ? 0.03 : 0)) + shiver,
      0.822 - drop + Math.abs(sw) * 0.22 + (run ? 0.17 : 0) + breath * 0.004,
    ]
    // 寒いと腕を抱え、傷が深いと脇腹を押さえる。
    const hug: Vec = [0.17, sign * -0.03, 1.13 - drop]
    pose.hands[side] = blend(relaxed, hug, Math.max(cold * 0.85, side ? 0 : weary * 0.9))
  }
  pose.skirt = Math.abs(swing) * 0.12 * go
  if (player) ailing(pose, player, s, t)
  return pose
}
// 折れた脚は曲げずに引き、折れた腕は胸の前で抱える。膿んだ傷の熱で、背が丸まり震える。
function ailing(pose: Pose, a: Player, s: Puppet, t: number) {
  if (a.leg) {
    const set = a.splint === 'leg' ? 0.55 : 1
    const load = Math.max(0, -Math.sin(s.phase)) * s.go
    pose.feet[0] = [
      pose.feet[0][0] * (1 - 0.45 * set) - 0.05,
      -0.13,
      joints.ankle + (pose.feet[0][2] - joints.ankle) * (1 - 0.85 * set),
    ]
    pose.toes[0] = -0.12 * set
    pose.hips = [pose.hips[0], pose.hips[1] + 0.035 * set, pose.hips[2] - 0.05 * load * set]
    pose.hipTurn = [pose.hipTurn[0], pose.hipTurn[1] - 0.1 * set, pose.hipTurn[2]]
    pose.spine = [
      pose.spine[0] + 0.1 + 0.16 * load * set,
      pose.spine[1] + 0.12 * set,
      pose.spine[2],
    ]
  }
  if (a.arm) pose.hands[0] = [0.17, -0.02, pose.hips[2] + 0.2]
  if (a.fester) {
    const heat = Math.sin(t * 41) * 0.006 + Math.sin(t * 2.3) * 0.012
    pose.spine = [pose.spine[0] + 0.2 + heat, pose.spine[1] + heat, pose.spine[2]]
    pose.neck = [pose.neck[0] + 0.16, pose.neck[1] + heat * 2, pose.neck[2]]
  }
}

// 死者の歩き。片足を引き、途中で一拍止まり、首と肩が遅れて付いてくる。
function shambling(p: Paint, a: Actor, s: Puppet, look: Look, turn: number): Pose {
  const pose = stand()
  const t = p.seconds + trait(s.seed, 2) * 60
  const drag = 0.35 + trait(s.seed, 3) * 0.6
  const bad = trait(s.seed, 4) > 0.5 ? 1 : 0
  const fast = clamp((s.speed - 1.6) / 1.4)
  const go = s.go
  const slump = look.slump
  // 立っている間も止まらない細かな震え。攻撃の直前にだけ消える。
  const still = 1 - clamp(s.strike * 1.6)
  const jitter = (k: number, rate: number) =>
    (Math.sin(t * rate + k * 2.1) * 0.6 + Math.sin(t * rate * 2.37 + k) * 0.4) * still
  const spasm = Math.max(0, Math.sin(t * 0.73) - 0.93) * 13 * still
  const breath = Math.sin(t * 1.1)
  pose.hips = [
    0.02 * Math.sin(s.phase) * go,
    (bad ? 0.045 : -0.045) * (1 - fast) + Math.sin(s.phase) * 0.03 * go,
    joints.hip - 0.05 - slump * 0.05 - Math.abs(Math.sin(s.phase)) * 0.025 * go,
  ]
  const length = 0.42 + fast * 0.42
  for (const side of [0, 1] as const) {
    const lame = side === bad
    const [x, z, toe] = stride(
      s.phase + (side ? 0 : Math.PI) + (lame ? 0.5 : 0),
      length * (lame ? 0.75 : 1),
      0.06 + fast * 0.12,
      0.6 - fast * 0.14,
      lame ? drag : 0.15,
    )
    const y = side ? 0.1 : -0.1
    const rest: Vec = [lame ? -0.07 : 0.04, y * 1.1, joints.ankle]
    pose.feet[side] = blend(rest, [x - (lame ? 0.06 : 0), y, joints.ankle + z], go)
    pose.toes[side] = toe * go + (lame ? 0.12 : 0)
  }
  const roll = Math.sin(s.phase + 0.5) * 0.09 * go * (1 - fast * 0.5)
  pose.hipTurn = [0.05, roll * 0.6, Math.sin(s.phase + 1.3) * 0.12 * go]
  pose.spine = [
    0.13 + slump * 0.32 + fast * 0.3 + breath * 0.016 + jitter(1, 9) * 0.01 + spasm * 0.12,
    -roll * 1.2 + (trait(s.seed, 6) - 0.5) * 0.46 * (1 - fast),
    Math.sin(s.phase + 2.1) * 0.13 * go + jitter(2, 7) * 0.02,
  ]
  pose.neck = [
    0.24 - slump * 0.4 - fast * 0.4 + jitter(3, 13) * 0.045 - spasm * 0.5,
    (trait(s.seed, 7) - 0.5) * 1.25 * (1 - fast * 0.6) + jitter(4, 11) * 0.05 + spasm * 0.4,
    turn - pose.spine[2] + jitter(5, 17) * 0.035,
  ]
  const lift = trait(s.seed, 8)
  for (const side of [0, 1] as const) {
    const sign = side ? 1 : -1
    // 片腕だけ前へ伸ばす者、両腕を垂らす者がいる。
    const wants = a.search || a.target || a.combat?.victim ? 1 : 0
    const extend = wants * (lift > 0.66 ? 1 : lift > 0.33 === !!side ? 1 : 0.25) * (1 - fast * 0.3)
    const hang: Vec = [
      0.13 +
        pose.spine[0] * 0.45 +
        Math.sin(s.phase + sign) * 0.05 * go +
        jitter(6 + side, 10) * 0.008,
      sign * (0.2 + trait(s.seed, 9 + side) * 0.05),
      // 片方の肩だけが抜けたように下がり、その腕は前へ流れる。
      0.82 - slump * 0.12 - (side === bad ? 0.07 : 0) + jitter(8 + side, 12) * 0.008 + spasm * 0.12,
    ]
    const claw: Vec = [
      0.47 + jitter(6 + side, 6) * 0.02,
      sign * 0.14 + Math.sin(s.phase + side) * 0.03 * go,
      1.2 + (side === bad ? -0.12 : 0) + jitter(8 + side, 9) * 0.016,
    ]
    pose.hands[side] = blend(hang, claw, extend * 0.9)
    // 肘は後ろへ折る。横へ張ると、腰に手を当てた人に見える。
    pose.elbows[side] = [-1, sign * (0.12 + trait(s.seed, 11 + side) * 0.2), -0.5]
  }
  pose.skirt = 0.04 * Math.sin(s.phase * 2) * go
  return pose
}

// 生前の仕事の続き。道具はもう持っておらず、手だけが同じ所をなぞる。
function toil(p: Paint, s: Puppet, pose: Pose, habit: Habit) {
  const t = p.seconds * 0.8 + trait(s.seed, 14) * 40
  // 途中で手が止まり、しばらくして初めからやり直す。
  const lapse = Math.sin(t * 0.21) > 0.86 ? 0 : 1
  const beat = Math.sin(t * 1.7) * lapse
  pose.elbows = [
    [-0.7, -0.3, -0.9],
    [-0.7, 0.3, -0.9],
  ]
  const crook = (spine: number, neck: number, turn = 0) => {
    pose.spine = [spine, pose.spine[1] * 0.5, turn]
    pose.neck = [neck, pose.neck[1], pose.neck[2]]
  }
  switch (habit) {
    case 'queue':
      crook(0.16, 0.5)
      pose.hands = [
        [0.25, -0.09, 0.76],
        [0.22, 0.05, 0.72],
      ]
      break
    case 'till':
      crook(0.5 + beat * 0.22, 0.12)
      pose.hands = [
        [0.44 + beat * 0.1, -0.05, 0.86 - beat * 0.26],
        [0.34 + beat * 0.08, 0.13, 1.0 - beat * 0.22],
      ]
      break
    case 'pray':
      pose.hips = [-0.12, 0, 0.47]
      pose.feet = [
        [-0.5, -0.12, 0.08],
        [-0.48, 0.12, 0.08],
      ]
      pose.toes = [1.2, 1.2]
      crook(0.3 + Math.sin(t * 0.6) * 0.1 * lapse, 0.42)
      pose.hands = [
        [0.3, -0.03, 0.84],
        [0.3, 0.03, 0.84],
      ]
      break
    case 'sweep':
      crook(0.3, 0.3, beat * 0.35)
      pose.hands = [
        [0.34, -0.2 + beat * 0.22, 0.9],
        [0.26, 0.02 + beat * 0.2, 1.12],
      ]
      break
    case 'watch':
      crook(0.02, -0.02)
      pose.neck = [0, pose.neck[1] * 0.4, Math.sin(t * 0.23) * 0.7]
      break
    case 'haul':
      crook(0.55, -0.2)
      pose.hands = [
        [0.17, -0.02, 1.08],
        [0.12, 0.1, 1.14],
      ]
      break
    case 'weave':
      crook(0.2, 0.36)
      pose.hands = [
        [0.4, -0.18 + beat * 0.16, 1.0],
        [0.4, 0.18 + beat * 0.16, 1.02],
      ]
      break
    case 'tend':
      pose.hips = [-0.14, 0, 0.42]
      pose.feet = [
        [0.12, -0.14, joints.ankle],
        [-0.3, 0.12, joints.ankle + 0.04],
      ]
      pose.toes = [0, 0.7]
      crook(0.42, 0.2)
      pose.hands = [
        [0.44, -0.1, 0.62 + beat * 0.05],
        [0.42, 0.12, 0.6 - beat * 0.05],
      ]
  }
}
// 鐘を聞いた姿。震えも仕事も止み、背が伸び、顔だけが上がる。
function hark(pose: Pose) {
  pose.hips = [0, 0, joints.hip - 0.02]
  pose.spine = [-0.03, 0, 0]
  pose.neck = [-0.22, 0, 0]
  pose.hands = [
    [0.03, -0.22, 0.8],
    [0.03, 0.22, 0.8],
  ]
}

// 掴みかかる動き。息を止めて上体を引き、両手を開いてから倒れ込む。
function lunge(pose: Pose, a: Actor, s: Puppet) {
  const w = s.strike
  const after = !a.windup && a.cooldown ? clamp(a.cooldown / 26) : 0
  if (w > 0.02) {
    pose.spine = [mix(pose.spine[0], -0.16, w), mix(pose.spine[1], 0, w), pose.spine[2] * (1 - w)]
    pose.neck = [mix(pose.neck[0], -0.34, w), pose.neck[1] * (1 - w * 0.6), pose.neck[2]]
    pose.hands = [
      blend(pose.hands[0], [0.34, -0.2, 1.42], w),
      blend(pose.hands[1], [0.2, 0.24, 1.66], w),
    ]
    pose.hips = [pose.hips[0] - 0.08 * w, pose.hips[1], pose.hips[2] - 0.05 * w]
    pose.elbows = [
      [-0.6, -0.45, -0.8],
      [-0.8, 0.5, -0.5],
    ]
  }
  if (after) {
    const h = after * after
    pose.spine = [mix(pose.spine[0], 0.75, h), pose.spine[1], pose.spine[2]]
    pose.neck = [mix(pose.neck[0], -0.4, h), pose.neck[1], pose.neck[2]]
    pose.hands = [
      blend(pose.hands[0], [0.62, -0.09, 0.95], h),
      blend(pose.hands[1], [0.62, 0.09, 1.0], h),
    ]
    pose.hips = [pose.hips[0] + 0.14 * h, pose.hips[1], pose.hips[2] - 0.08 * h]
  }
}

// 腹這いで両肘を交互に送る。動かない脚が後ろへ残る。
function crawling(p: Paint, a: Actor, s: Puppet, turn: number): Pose {
  const pose = stand()
  const t = p.seconds + trait(s.seed, 2) * 60
  const still = 1 - s.strike
  const heave = Math.sin(s.phase * 2) * 0.03 * s.go + Math.sin(t * 1.3) * 0.008
  pose.hips = [-0.28, 0, 0.16 + heave]
  pose.hipTurn = [1.38, Math.sin(s.phase) * 0.12 * s.go, Math.sin(s.phase) * 0.1 * s.go]
  pose.spine = [-0.22 - s.strike * 0.45, 0, Math.sin(s.phase + 1) * 0.16 * s.go]
  pose.neck = [-0.95 + Math.sin(t * 11) * 0.03 * still, (trait(s.seed, 7) - 0.5) * 0.6, turn * 0.8]
  pose.feet = [
    [-1.04, -0.14, 0.05],
    [-0.98 + Math.sin(s.phase) * 0.07 * s.go, 0.19, 0.06],
  ]
  pose.toes = [1.5, 1.4]
  pose.knees = [0.2, 0.3, -1]
  for (const side of [0, 1] as const) {
    const sign = side ? 1 : -1
    const u = Math.sin(s.phase + (side ? 0 : Math.PI))
    pose.hands[side] = blend(
      [
        0.55 + u * 0.15 * s.go,
        sign * 0.24,
        0.05 + Math.max(0, Math.cos(s.phase + (side ? 0 : Math.PI))) * 0.09 * s.go,
      ],
      [0.62, sign * 0.17, 0.5],
      side ? s.strike : s.strike * 0.4,
    )
    pose.elbows[side] = [-0.3, sign, 0.45]
  }
  pose.skirt = 0.1
  return pose
}

// 倒れた体。個体ごとに仰向け、横倒し、うつ伏せを選び、同じ形の列を作らない。
export function corpsePose(seed: number): Pose {
  const pose = stand()
  const kind = Math.floor(trait(seed, 11) * 3)
  const bend = trait(seed, 12),
    reachUp = trait(seed, 13)
  pose.hips = [-0.05, 0, kind === 1 ? 0.16 : 0.115]
  pose.hipTurn = [1.5, kind === 1 ? 0.9 : 0.08, (bend - 0.5) * 0.3]
  pose.spine = [kind === 1 ? 0.2 : -0.02, 0.1 * (bend - 0.5), (reachUp - 0.5) * 0.35]
  pose.neck = [kind === 1 ? 0.35 : -0.12, (bend - 0.5) * 0.9, (reachUp - 0.5) * 1.3]
  pose.feet = [
    [-0.88 + bend * 0.3, -0.13 - bend * 0.16, 0.06],
    [-0.9 + reachUp * 0.12, 0.13 + reachUp * 0.1, 0.06],
  ]
  pose.toes = [1.3, 1.45]
  pose.knees = kind === 1 ? [0.7, -1, 0.1] : [0, bend > 0.5 ? 1 : -1, 0.25]
  pose.hands = [
    [0.42 + reachUp * 0.45, -0.32 - 0.2 * bend, 0.05],
    [0.16 + bend * 0.3, 0.34 + 0.16 * reachUp, 0.05],
  ]
  pose.elbows = [
    [-0.2, -1, 0.2],
    [-0.2, 1, 0.2],
  ]
  if (kind === 0) {
    // 仰向け。頭を後ろにして倒れ、膝は上へ折れる。
    pose.hipTurn = [-1.5, 0.05, pose.hipTurn[2]]
    pose.toes = [-1.2, -1.3]
    pose.knees = [0.2, 0.5, 0.9]
    for (const v of [pose.hands, pose.feet] as const)
      for (const i of [0, 1] as const) v[i] = [-v[i][0], v[i][1], v[i][2]]
  }
  // 寝た裾は腰と同じ向きに広がり、床の下へは垂れない。
  pose.skirt = pose.hipTurn[0] * 0.6
  return pose
}

function held(p: Paint, g: Game, a: Actor | Player, pose: Pose, pitch: number) {
  const item = a.items.find((s) => s.slot === 'hand')
  const id = item?.item ?? (named(a, '黒騎士') ? 'poleaxe' : named(a, 'トロール') ? 'club' : '')
  const load = cargo(id, item?.count ?? 1)
  if (!id) return undefined
  if (load) {
    const wide = id === 'panel' ? 0.52 : 0.36
    pose.hands = [
      [wide, -0.3, 0.86],
      [wide, 0.3, 0.86],
    ]
    pose.grip = [true, true]
    return { load, wide, id }
  }
  const hold = grip(a, id)
  const tilt = hold.guard && pitch && hold.key !== 'sling' ? elevate(hold, pitch) : undefined
  const turn = (v: readonly [number, number, number]): Vec => {
    if (!tilt) return v
    const [x, z] = tilt.at(v[0], v[2])
    return [x, v[1], z]
  }
  pose.hands[1] = [hold.x, hold.y, hold.z]
  pose.grip[1] = true
  if (hold.left) {
    pose.hands[0] = turn(hold.left)
    pose.grip[0] = true
  }
  const c = Math.cos(tilt ? pitch : 0),
    q = Math.sin(tilt ? pitch : 0)
  const dir: Vec = [hold.dx * c - hold.rise * q, hold.dy, hold.dx * q + hold.rise * c]
  return { hold, dir, id, item }
}

const lateral = (m: Frame, v: Vec): Vec => [
  m[0]! * v[0] + m[3]! * v[1] + m[6]! * v[2],
  m[1]! * v[0] + m[4]! * v[1] + m[7]! * v[2],
  m[2]! * v[0] + m[5]! * v[1] + m[8]! * v[2],
]

function equip(
  p: Paint,
  g: Game,
  a: Actor | Player,
  placed: Placed,
  tool: ReturnType<typeof held>,
  size: number,
) {
  const { root } = placed
  const inWorld = (v: Vec) => at(root, v)
  if (tool && 'load' in tool && tool.load) {
    const wheel = tool.id === 'wheel'
    const c = inWorld([tool.wide, 0, wheel ? 0.9 - tool.load.bounds.top / 2 : 0.88])
    const m = pointing(c, lateral(root, wheel ? [1, 0, 0] : [0, 1, 0]))
    p.volumes.put(tool.load.volume, m)
  } else if (tool?.hold && tool.dir) {
    const right = placed.hands[1]
    const palm = at(right, [0.012, 0, -0.05])
    const { hold } = tool
    const up = lateral(root, [0, 0, 1])
    const worn = tool.item?.wear === 0
    const dress: Dress = { gore: worn ? 0.1 : 0 }
    if (hold.key === 'bow' || hold.key === 'longbow') {
      const left = at(placed.hands[0], [0.012, 0, -0.05])
      const m = pointing(
        left,
        lateral(
          root,
          tool.dir[0] || tool.dir[2]
            ? [tool.dir[0], 0, hold.guard ? tool.dir[2] : 0.05]
            : [1, 0, 0],
        ),
        up,
        size,
      )
      p.volumes.put(weapon(hold.key), m)
      const r = hold.key === 'bow' ? 0.53 : 0.78
      const pull = hold.guard ? palm : at(m, [-0.17, 0, 0])
      for (const s of [-1, 1]) {
        const end = at(m, [-0.17, 0, r * s])
        cordage(p, pull, end)
      }
      if (hold.nocked)
        p.volumes.put(
          arrow(),
          pointing(palm, [left[0] - palm[0], left[1] - palm[1], left[2] - palm[2]], up, size),
        )
      return
    }
    if (hold.key === 'sling') {
      const spin = hold.guard ? p.seconds * 14 : Math.PI / 2
      p.volumes.put(
        weapon('sling'),
        pointing(
          palm,
          lateral(root, [Math.cos(spin), 0.1, -Math.sin(spin)]),
          lateral(root, [0, 1, 0]),
          size,
        ),
        dress,
      )
      return
    }
    const m = pointing(palm, lateral(root, tool.dir), up, size)
    p.volumes.put(weapon(hold.key), m, dress)
    if (hold.key === 'crossbow') {
      const nut = at(m, [tool.item?.loaded ? 0.08 : 0.37, 0, 0.03])
      for (const s of [-1, 1]) cordage(p, nut, at(m, [0.37, 0.41 * s, 0.01]))
      if (tool.item?.loaded) p.volumes.put(arrow(), chain(m, frame(0.08, 0, 0.045, 0, 0, 0, 0.62)))
    }
  }
}
function cordage(p: Paint, from: Vec, to: Vec) {
  const d: Vec = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
  const n = Math.hypot(...d)
  const m = pointing(from, d)
  m[0]! *= n
  m[1]! *= n
  m[2]! *= n
  p.volumes.put(string(), m)
}

function offhand(p: Paint, g: Game, a: Actor | Player, pose: Pose) {
  const off = a.items.find((s) => s.slot === 'off')
  if (!off) return undefined
  const raised = 'job' in a && !!a.guard && off.wear !== 0
  pose.grip[0] = true
  if (off.item === 'candle' || off.item === 'tallow') {
    pose.hands[0] = [0.3, -0.2, 1.06]
    pose.elbows[0] = [-0.5, -1, -0.6]
  } else if (off.item === 'torch') {
    // 芯の高さは消火の判定と共通。手はその下の柄を握る。
    const tip = torchGrip.tip * ('job' in a && a.crouch ? 0.78 : 1)
    pose.hands[0] = [torchGrip.u, torchGrip.v, tip - 0.3]
    pose.elbows[0] = [-0.6, -0.8, -0.8]
  } else {
    pose.hands[0] = raised ? [0.36, -0.1, 1.16] : [0.14, -0.33, 0.98]
    pose.elbows[0] = [-0.4, -1, -0.5]
  }
  return { off, raised }
}

// 手から離れた得物を、倒れた体の横へ横たえる。取り去られた後は描かない。
function fallenArm(p: Paint, a: Actor | Player, drop: number, size: number, dress: Dress) {
  // 怪物の得物は枠を持たない。立っている間に構える品と揃える。
  const own = named(a, '黒騎士') ? 'poleaxe' : named(a, 'トロール') ? 'club' : ''
  const item = a.items.find((s) => s.slot === 'hand' || s.item === own)
  if (!item || cargo(item.item, item.count)) return
  const side = a.angle + Math.PI / 2
  const reach = 0.3 + 0.34 * drop
  const u = a.x + Math.cos(side) * reach - Math.cos(a.angle) * 0.5,
    v = a.y + Math.sin(side) * reach - Math.sin(a.angle) * 0.5
  const floor = footing(p, u, v) + 0.045
  const turn = a.angle + 0.35
  const lean = 1.1 * (1 - drop)
  p.volumes.put(
    weapon(item.item),
    pointing(
      // 倒れる間は石突を地面に着けておく。
      [u, v, floor + Math.sin(lean) * 0.62 * size],
      [Math.cos(turn) * Math.cos(lean), Math.sin(turn) * Math.cos(lean), Math.sin(lean)],
      [0, 0, 1],
      size,
    ),
    dress,
  )
}

// 右の手首に巻く。肘の側へ少し寄せ、手の甲へ端を垂らす。
const numberCloth = (p: Paint, placed: Placed, dress: Dress) =>
  p.volumes.put(wristband(), chain(placed.hands[1], frame(0, 0, 0.02)), dress)

// 描き方の区分。先に断面を用意するときも同じ区分を使う。
export function formOf({ name, combat }: Actor) {
  if (name === 'ワイバーン' || name === 'ガーゴイル') return 'winged'
  return name.includes('馬') ||
    name === '兎' ||
    (name === '人狼' && combat?.beast) ||
    name === '死んだ猟犬' ||
    name === 'バジリスク'
    ? 'beast'
    : 'person'
}
// 焦げた土に、灰と燃え残りの枝、骨が散る。
function ashes(p: Paint, a: Actor, x: number, y: number) {
  const seed = seedOf(a.id)
  const c = Math.cos(a.angle),
    s = Math.sin(a.angle)
  const place = (u: number, v: number): [number, number] => [x + c * u - s * v, y + s * u + c * v]
  p.ground(x, y, 0.082, 2.5, 1.7, 0x2b251e, mat.leaf, a.angle)
  for (let i = 0; i < 3; i++) {
    const [u, v] = place((i - 1) * 0.5, (trait(seed, i) - 0.5) * 0.3)
    const size = 0.8 + trait(seed, i + 3) * 0.4
    p.ground(
      u,
      v,
      0.084 + i * 0.001,
      size,
      size * 0.8,
      [0x3a3530, 0x4c463f, 0x413b35][i]!,
      mat.leaf,
      a.angle + i,
    )
  }
  for (let i = 0; i < 9; i++) {
    const [u, v] = place((trait(seed, i + 6) - 0.5) * 1.5, (trait(seed, i + 15) - 0.5) * 0.8)
    const turn = trait(seed, i + 24) * Math.PI * 2
    const long = 0.12 + trait(seed, i + 33) * 0.3
    const bone = i % 4 === 1
    p.rod(
      u,
      v,
      0.11,
      Math.cos(turn) * long,
      Math.sin(turn) * long,
      bone ? 0.01 : 0.05,
      bone ? 0.05 : 0.08,
      bone ? 0x9a917e : 0x15120f,
    )
  }
}
// 遺体を焼く火と、胸に立てた蝋燭。遺体が視界の外に出ても、光は残す。
export function wakefire(p: Paint, g: Game, a: Actor) {
  if (a.vigil) {
    const look = likeness(a)
    const pose = corpsePose(a.name === '黒騎士' ? 3 : seedOf(a.id))
    const root = frame(a.x, a.y, footing(p, a.x, a.y) + 0.02, a.angle, 0, 0, look.size)
    const hips = chain(root, frame(...pose.hips, pose.hipTurn[2], pose.hipTurn[0], pose.hipTurn[1]))
    const torso = chain(
      hips,
      frame(0, 0, joints.waist, pose.spine[2], pose.spine[0], pose.spine[1]),
    )
    const [u, v, w] = formOf(a) === 'person' ? at(torso, [0.02, 0, 0.12]) : [a.x, a.y, 0.4]
    taper(
      p,
      u,
      v,
      Math.max(w - groundAt(p, u, v), 0.18) + 0.06,
      clamp((a.vigil - g.time) / 3600),
      a.id,
    )
  }
  if (!a.pyre) return
  for (const d of [-0.45, 0, 0.45])
    fire(
      p,
      a.x + Math.cos(a.angle) * d,
      a.y + Math.sin(a.angle) * d,
      0.3 + 0.12 * Math.sin(d * 9 + p.seconds * 3),
      false,
      a.id + d,
    )
  if (a.floor === 0 && !inside(g, a)) plume(p, { x: a.x, y: a.y }, 0.8, 0.55)
}
export function figure(
  p: Paint,
  g: Game,
  a: Actor | Player,
  blood: boolean,
  where: { x: number; y: number } = a,
  pitch = 0,
  rider?: Rider,
  fade = 1,
) {
  const human = 'job' in a
  const name = human ? a.job : a.name
  const { x, y } = feet(p, where.x, where.y)
  if (name === '鬼火') {
    if (a.moving) {
      const w = Math.max(0.744, 11 / p.k),
        h = Math.max(0.918, 13 / p.k)
      const center = 0.854 + Math.sin(p.seconds * 3) * 0.177
      const air = p.air ?? p
      air.flame(x, y, center - h / 2, w, h, mat.glow, Math.floor(p.seconds * 12) % 12)
    }
    return
  }
  if (!human && a.hp <= 0 && !remains(g, a)) return
  p.deck = rider ? 0 : deckAt(g, { x: where.x, y: where.y, floor: a.floor })
  const form = human ? 'person' : formOf(a)
  if (!human && form === 'winged') {
    winged(p, g, a, x, y, blood, fade)
    return
  }
  if (!human) {
    if (a.hp > 0 && name === '溺死者' && lurking(p, g, a, x, y, fade)) return
    if (p.warnings) telegraph(p, g, a)
    if (form === 'beast') {
      beast(p, g, a, x, y, blood, fade)
      return
    }
  }
  const marked = !human && a.floor < 0 && /^D-dead2[3-6]$/.test(a.id)
  const look = likeness(a)
  const size = look.size
  const dress: Dress = {
    ...look.dress,
    fade,
    wet: Math.max(
      look.dress.wet ?? 0,
      human ? clamp(a.wet / 100) : g.weather === '雨' && !a.floor ? 0.5 : 0,
    ),
    flash: p.flash && (a.hit ?? 0) > 0 ? 0.6 : 0,
    gore: blood ? (look.dress.gore ?? 0) : 0,
  }
  // 泥炭に漬かった体は、皮も布も茶色く染まる。
  if (!human && a.hp <= 0 && (a.z ?? 0) < 0)
    Object.assign(dress, {
      skin: 0x3f2e20,
      cloth: 0x4a3a2a,
      trim: 0x3a2d21,
      hair: 0x5a3018,
      wet: 1,
    })
  if (!human && a.hp <= 0 && a.laid === 'ash') {
    ashes(p, a, x, y)
    return
  }
  const base = footing(p, x, y) + (rider?.z ?? ('z' in a ? (a.z ?? 0) : 0)) + 0.02
  if (a.hp <= 0) {
    const s = puppet(a, where, p.seconds, 1)
    // 膝から崩れ、床へ着いてからわずかに弾む。
    const since = Math.max(
      0,
      human
        ? p.seconds - s.fell
        : // 着く前に亡くなった人は、二日目の夜に起き上がるよう時刻だけを後に置いてある。
          a.diedAt === undefined || a.diedAt > g.time
          ? Infinity
          : (g.time - a.diedAt) / 24 + p.seconds - g.tick / 30,
    )
    const knight = name === '黒騎士'
    const drop = since / (knight ? breastplate : 0.5)
    // 主人公は職ごとに倒れ方が違う。
    const down = corpsePose(knight ? 3 : human ? look.build.seed : s.seed)
    let pose = down
    if (drop < 1.3) {
      const e = drop < 1 ? drop * drop : 1 - 0.06 * Math.sin(((drop - 1) / 0.3) * Math.PI)
      pose = between(stand(), down, e)
      const low = Math.sin(Math.min(1, drop) * Math.PI) * 0.14
      pose.hips = [pose.hips[0], pose.hips[1], Math.max(0.12, pose.hips[2] - low)]
    }
    const root = frame(x, y, base, a.angle, 0, 0, size)
    // 血は倒れてから広がる。
    const pool = Math.min(1, 0.25 + Math.max(0, since - 0.4) / 6)
    if ((blood || look.spill) && drop > 0.9)
      p.ground(
        x,
        y,
        0.085,
        1.5 * size * pool,
        1.15 * size * pool,
        look.spill ?? 0x5a1c16,
        mat.blood,
        a.angle + s.seed,
      )
    let helm: Frame | undefined
    if (knight) {
      const roll = tumble(Math.min(since, 2))
      helm = chain(
        frame(
          x - Math.cos(a.angle) * roll.back,
          y - Math.sin(a.angle) * roll.back,
          footing(p, x, y) + roll.z,
          a.angle,
          roll.pitch,
          0,
          size,
        ),
        frame(0, 0, -0.14),
      )
    }
    const placed = assemble(p, look.build, { ...dress, ...corpseLook }, root, pose, helm)
    if (marked) numberCloth(p, placed, dress)
    fallenArm(p, a, Math.min(1, drop * drop), size, { ...dress, gore: 0.1 })
    look.extras?.(p, placed, dress, a, s)
    return
  }
  const s = puppet(
    a,
    where,
    p.seconds,
    human ? (a.running ? 2.2 : a.crouch ? 0.9 : 1.45) : look.build.dead ? 0.95 : 1.35,
  )
  const pace = human && !rider
  if (pace) {
    // 固定更新の足音に着地を合わせる。
    const ticks = a.running ? 8 : a.crouch ? 17 : 13
    const beat = (Math.PI * ((p.seconds * 30) % (2 * ticks))) / ticks
    const gap = Math.atan2(Math.sin(beat - s.phase), Math.cos(beat - s.phase))
    if (s.go > 0.2) s.phase += gap * (1 - Math.exp(-s.dt * 12))
  }
  const heading = rider?.angle ?? s.angle
  let pose: Pose
  if (!look.build.dead || isPlayer(a)) pose = living(p, a, s, human)
  else {
    const turn = gaze(s, a, g)
    if (name === '這う死者') pose = crawling(p, a, s, turn)
    else {
      pose = shambling(p, a, s, look, turn)
      if (dead(a) && !roused(a) && s.go < 0.4) {
        const hour = hourOf(g)
        if (hour === 'hush') hark(pose)
        else if (hour === 'day' && !a.windup && !a.cooldown) toil(p, s, pose, chore(g, a))
      }
      if (!a.items.some((i) => i.slot === 'hand') && name !== '黒騎士' && name !== 'トロール')
        lunge(pose, a, s)
    }
  }
  if (!human && a.combat?.prone) {
    const t = clamp((36 - Math.min(36, a.combat.rising ?? 36)) / 36)
    const down = corpsePose(s.seed | 1)
    const e = t * t * (3 - 2 * t)
    pose = between(down, pose, e)
  }
  if (human && a.guard) {
    pose.spine = [pose.spine[0] + 0.08, pose.spine[1], pose.spine[2] * 0.3 + 0.22]
    pose.neck = [pose.neck[0] - 0.05, 0, -0.22]
  }
  const giant = name === '納骨堂の巨人'
  // 歩く間は鉤を後ろへ引きずる。
  let haul: Vec = [-0.78, 0.16, -0.62]
  if (giant) pose.grip[1] = true
  if (giant && !isPlayer(a) && (a.windup || a.cooldown)) {
    // 腕が正面を通る時刻を攻撃判定に合わせる。
    const arm = giantArm(a)
    pose.hands[1] = [arm.wristX, arm.wristY, arm.wristZ]
    pose.elbows[1] = [arm.elbowX - arm.x, arm.elbowY - arm.y, arm.elbowZ - arm.z]
    pose.spine = [0.1 + 0.25 * arm.raised, 0, arm.twist * 0.6]
    haul = blend(haul, [Math.cos(arm.yaw), Math.sin(arm.yaw), -0.16], arm.raised)
  } else if (giant) pose.hands[1] = [-0.02, 0.36, 0.74]
  const tool = rider ? undefined : held(p, g, a, pose, pitch)
  const side = rider ? undefined : offhand(p, g, a, pose)
  if (tool && !('load' in tool && tool.load) && !human && a.windup)
    pose.spine = [pose.spine[0] - 0.1, 0, 0.35]
  if (rider) {
    pose.spine = [rider.lean + 0.1, 0, 0]
    pose.neck = [-rider.lean, 0, 0]
    pose.hips = [pose.hips[0], 0, joints.hip - 0.02 - (1 - rider.crouch) * 0.55]
    pose.hands = [
      [rider.u, -rider.v, rider.h * rider.crouch + 0.05],
      [rider.u, rider.v, rider.h * rider.crouch + 0.05],
    ]
    pose.grip = [true, true]
  }
  // 打たれた反動は上体だけに出す。
  if (s.hurt > 0.03) {
    pose.spine = [pose.spine[0] - 0.4 * s.hurt, pose.spine[1] + 0.2 * s.hurt, pose.spine[2]]
    pose.neck = [pose.neck[0] + 0.5 * s.hurt, pose.neck[1], pose.neck[2]]
  }
  const root = frame(x, y, base, heading, 0, 0, size)
  const placed = assemble(p, look.build, dress, root, pose)
  look.extras?.(p, placed, dress, a, s)
  if (marked) numberCloth(p, placed, dress)
  if (giant)
    p.volumes.put(
      furnaceHook(),
      pointing(at(placed.hands[1], [0.012, 0, -0.05]), lateral(root, haul), [0, 0, 1], size),
      dress,
    )
  equip(p, g, a, placed, tool, size)
  if (side) {
    const { off, raised } = side
    const hand = at(placed.hands[0], [0.012, 0, -0.05])
    if (off.item === 'torch') {
      const lit = (off.litUntil ?? 0) > g.time
      const spent = !lit && off.litUntil !== undefined
      const m = frame(0, 0, 0, heading, 0.1, -0.06, size)
      const [u, v, w] = at(m, [0, 0, 0.36])
      const c = Math.cos(heading),
        d = Math.sin(heading)
      const tall = torchGrip.tip * (human && a.crouch ? 0.78 : 1)
      const tip: Vec = [
        x + torchGrip.u * c - torchGrip.v * d,
        y + torchGrip.u * d + torchGrip.v * c,
        footing(p, x, y) + 0.075 + tall,
      ]
      m[9] = tip[0] - u
      m[10] = tip[1] - v
      m[11] = tip[2] - w
      p.volumes.put(torchModel(lit ? 'lit' : spent ? 'spent' : 'fresh'), m)
      if (lit) fire(p, tip[0], tip[1], tip[2] - groundAt(p, x, y), human, off.id)
    } else if (off.item === 'candle' || off.item === 'tallow') {
      // 受け皿ごと胸の前で持つ。炎は手の届く範囲だけを照らす。
      const z = hand[2] - groundAt(p, x, y)
      p.rod(hand[0], hand[1], z, 0, 0, 0.022, 0.15, 0x4a4339)
      if ((off.litUntil ?? 0) > g.time)
        taper(p, hand[0], hand[1], z + 0.02, (off.wear + 1) / 4, off.id)
      else p.rod(hand[0], hand[1], z + 0.02, 0, 0, 0.05 + off.wear * 0.04, 0.045, 0xb9a878)
    } else if (off.item === 'shield' || off.item === 'buckler')
      p.volumes.put(
        shieldModel(off.item === 'shield', off.wear === 0),
        chain(frame(...hand, heading, 0, 0, size), frame(0, 0, 0, raised ? -0.1 : -1.0)),
      )
  }
  if (human) carryOnBack(p, a, placed, !!tool && !tool.load && tool.hold.nocked)
  const wound = human && a.bleeding && blood
  if (wound && s.go > 0.2) p.ground(x, y, 0.084, 0.1, 0.1, 0x6a1a14, mat.blood)
}

function between(a: Pose, b: Pose, t: number): Pose {
  return {
    hips: blend(a.hips, b.hips, t),
    hipTurn: blend(a.hipTurn, b.hipTurn, t),
    spine: blend(a.spine, b.spine, t),
    neck: blend(a.neck, b.neck, t),
    feet: [blend(a.feet[0], b.feet[0], t), blend(a.feet[1], b.feet[1], t)],
    toes: [mix(a.toes[0], b.toes[0], t), mix(a.toes[1], b.toes[1], t)],
    hands: [blend(a.hands[0], b.hands[0], t), blend(a.hands[1], b.hands[1], t)],
    elbows: b.elbows,
    knees: blend(a.knees, b.knees, t),
    grip: b.grip,
    skirt: b.skirt,
  }
}

function carryOnBack(p: Paint, a: Player, placed: Placed, nocked: boolean) {
  const bag = a.items.find((s) => s.slot === 'bag')
  const big = bag?.item === 'pack'
  if (bag)
    p.volumes.put(
      packModel(big),
      chain(placed.torso, big ? frame(-0.1, 0, -0.03) : frame(-0.07, -0.13, -0.16)),
    )
  const back = a.items.find((s) => s.slot === 'back')
  const depth = big ? -0.33 : -0.15
  if (back) {
    const id = back.item
    if (id === 'shield' || id === 'buckler')
      p.volumes.put(
        shieldModel(id === 'shield', back.wear === 0),
        chain(placed.torso, frame(depth, 0, 0.18, Math.PI)),
      )
    else if (id === 'bow' || id === 'longbow') {
      const m = chain(placed.torso, frame(depth, 0, 0.12, Math.PI, 0, 0.6))
      p.volumes.put(weapon(id), m)
      const r = id === 'bow' ? 0.53 : 0.78
      cordage(p, at(m, [-0.17, 0, r]), at(m, [-0.17, 0, -r]))
    } else if (!cargo(id, back.count)) {
      // 柄を腰の左へ、刃を右肩の上へ。
      const m = chain(placed.torso, frame(depth, -0.1, 0.02, 0, -Math.PI / 2, 0))
      p.volumes.put(weapon(id), chain(m, frame(0, 0, 0, 0.5)))
    }
  }
  // 番えている一本は矢筒から抜いてある。
  const arrows = a.items.reduce((n, s) => n + (s.item === 'arrow' ? s.count : 0), 0)
  if (
    arrows > (nocked ? 1 : 0) &&
    a.items.some(
      (s) => (s.item === 'bow' || s.item === 'longbow') && (s.slot === 'hand' || s.slot === 'back'),
    )
  )
    p.volumes.put(
      quiverModel(),
      chain(placed.torso, frame(big ? -0.32 : -0.17, 0.05, 0.2, 0, 0, 0.45)),
    )
}
