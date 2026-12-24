import { height } from '../world/elevation'
import type { Actor, Game, Player } from '../game/model'
import { parts, joints, type Build } from './anatomy'
import { at, bone, chain, frame, reach, type Frame, type Vec } from './rig'
import type { Paint } from './paint'
import type { Dress } from './volume'

// 腰、背、首の角度と、手足の先の位置。前が x、右が y、地面が z=0。左右は [左, 右]。
export type Pose = {
  hips: Vec
  hipTurn: Vec
  spine: Vec
  neck: Vec
  feet: [Vec, Vec]
  toes: [number, number]
  hands: [Vec, Vec]
  elbows: [Vec, Vec]
  knees: Vec
  grip: [boolean, boolean]
  skirt: number
}
export const stand = (): Pose => ({
  hips: [0, 0, joints.hip - 0.012],
  hipTurn: [0, 0, 0],
  spine: [0.02, 0, 0],
  neck: [0, 0, 0],
  feet: [
    [0.02, -0.1, joints.ankle],
    [-0.02, 0.1, joints.ankle],
  ],
  toes: [0, 0],
  hands: [
    [0.05, -0.215, 0.82],
    [0.05, 0.215, 0.82],
  ],
  elbows: [
    [-1, -0.25, -0.2],
    [-1, 0.25, -0.2],
  ],
  knees: [1, 0, 0.1],
  grip: [false, false],
  skirt: 0,
})

export type Placed = {
  root: Frame
  torso: Frame
  hands: [Frame, Frame]
  head: Frame
}

// 姿勢から部位の行列を求めて並べる。手の行列は持ち物を合わせるために返す。
export function assemble(
  p: Paint,
  build: Build,
  dress: Dress,
  root: Frame,
  pose: Pose,
  helm?: Frame,
): Placed {
  const body = parts(build)
  const hips = chain(root, frame(...pose.hips, pose.hipTurn[2], pose.hipTurn[0], pose.hipTurn[1]))
  const torso = chain(hips, frame(0, 0, joints.waist, pose.spine[2], pose.spine[0], pose.spine[1]))
  const size = Math.hypot(root[0]!, root[1]!, root[2]!)
  const dir = (v: Vec): Vec => [
    root[0]! * v[0] + root[3]! * v[1] + root[6]! * v[2],
    root[1]! * v[0] + root[4]! * v[1] + root[7]! * v[2],
    root[2]! * v[0] + root[5]! * v[1] + root[8]! * v[2],
  ]
  const ahead = dir([1, 0, 0])
  const out: Placed = {
    root,
    torso,
    hands: [root, root],
    head:
      helm ??
      chain(
        torso,
        frame(-0.05 * build.hunch * 0.5, 0, joints.neck, pose.neck[2], pose.neck[0], pose.neck[1]),
      ),
  }
  const put = (v: Parameters<typeof p.volumes.put>[0], m: Frame) => p.volumes.put(v, m, dress)
  for (const side of [0, 1] as const) {
    const s = side ? 1 : -1
    const hip = at(hips, [0, 0.083 * s * build.hip, 0])
    const [knee, ankle] = reach(
      hip,
      at(root, pose.feet[side]),
      joints.thigh * size,
      joints.shin * size,
      dir(pose.knees),
    )
    put(body.thigh, bone(hip, knee, ahead, size))
    put(body.shin, bone(knee, ankle, ahead, size))
    const heel = chain(root, frame(0, 0, 0, 0.1 * s, pose.toes[side]))
    heel[9] = ankle[0]
    heel[10] = ankle[1]
    heel[11] = ankle[2]
    put(body.foot, heel)
  }
  put(body.skirt, chain(hips, frame(0, 0, 0, 0, pose.skirt - pose.hipTurn[0] * 0.6)))
  put(body.torso, torso)
  put(body.head, out.head)
  for (const side of [0, 1] as const) {
    const s = side ? 1 : -1
    const shoulder = at(torso, [
      -0.04 * build.hunch,
      0.168 * s * build.shoulder,
      joints.shoulder - 0.012,
    ])
    const [elbow, wrist] = reach(
      shoulder,
      at(root, pose.hands[side]),
      joints.upper * size,
      (joints.fore + 0.05) * size,
      dir(pose.elbows[side]),
    )
    put(body.upper[side], bone(shoulder, elbow, ahead, size))
    if (build.lost === s) continue
    const fore = bone(elbow, wrist, ahead, size)
    put((pose.grip[side] ? body.grip : body.open)[side], fore)
    out.hands[side] = [...fore.slice(0, 9), ...wrist]
  }
  return out
}

// 足は接地している間、体の進みと同じ速さで後ろへ送る。
export function stride(
  phase: number,
  length: number,
  lift: number,
  duty: number,
  drag = 0,
): readonly [x: number, z: number, toe: number] {
  const u = phase / (2 * Math.PI) - Math.floor(phase / (2 * Math.PI))
  if (u < duty) {
    const t = u / duty
    return [length * (0.5 - t), 0, t > 0.8 ? (t - 0.8) * 2.2 : t < 0.1 ? -(0.1 - t) * 3 : 0]
  }
  const t = (u - duty) / (1 - duty)
  const e = t * t * (3 - 2 * t)
  return [
    length * (e - 0.5),
    Math.sin(Math.PI * t) * lift * (1 - drag),
    (1 - t) * 0.75 * (1 - drag * 0.4) - Math.max(0, t - 0.7),
  ]
}

const hashed = new Map<string, number>()
export function seedOf(id: string) {
  let n = hashed.get(id)
  if (n === undefined) {
    n = 2166136261
    for (let i = 0; i < id.length; i++) n = Math.imul(n ^ id.charCodeAt(i), 16777619)
    n = (n ^ (n >>> 13)) >>> 0
    hashed.set(id, n)
  }
  return n
}
// 0〜1の、個体と用途ごとに決まる値。
export const trait = (seed: number, k: number) => {
  let h = Math.imul(seed ^ (k * 0x9e3779b1), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// 表示だけに使う各個体の動きの続き。歩幅は実際に進んだ距離から求める。
export type Puppet = {
  seed: number
  x: number
  y: number
  time: number
  // 前に描いてからの秒数。同じ時刻を描き直すときは0。
  dt: number
  phase: number
  angle: number
  speed: number
  look: number
  // 歩行中かどうかの滑らかな値と、攻撃姿勢への入り具合。
  go: number
  strike: number
  hurt: number
  turn: number
  // 倒れ始めた時刻。生きた姿を見ていない相手は、初めから倒れている。
  fell: number
}
const puppets = new WeakMap<object, Puppet>()
export function puppet(
  a: Actor | Player,
  spot: { x: number; y: number },
  seconds: number,
  length: number,
): Puppet {
  let s = puppets.get(a)
  if (!s || seconds < s.time || seconds - s.time > 1) {
    const seed = seedOf(a.id)
    s = {
      seed,
      x: spot.x,
      y: spot.y,
      time: seconds,
      dt: 0,
      phase: s?.phase ?? trait(seed, 1) * Math.PI * 2,
      angle: a.angle,
      speed: 0,
      look: 0,
      go: a.moving ? 1 : 0,
      strike: 0,
      hurt: 0,
      turn: 0,
      fell: a.hp > 0 ? NaN : -Infinity,
    }
    puppets.set(a, s)
  }
  if (a.hp > 0) s.fell = NaN
  else if (Number.isNaN(s.fell)) s.fell = seconds
  const dt = seconds - s.time
  s.dt = Math.min(0.1, dt)
  if (dt > 0) {
    const dx = spot.x - s.x,
      dy = spot.y - s.y
    const moved = Math.hypot(dx, dy)
    const real = moved < 1.2 ? moved : 0
    s.speed += (real / dt - s.speed) * Math.min(1, dt * 12)
    const forward = dx * Math.cos(a.angle) + dy * Math.sin(a.angle) < -0.3 * moved ? -1 : 1
    s.phase += (forward * real * 2 * Math.PI) / length
    const approach = (v: number, to: number, rate: number) =>
      v + (to - v) * (1 - Math.exp(-dt * rate))
    s.go = approach(s.go, real / dt > 0.12 ? 1 : 0, 9)
    s.strike = approach(s.strike, a.windup ? 1 : 0, a.windup ? 11 : 16)
    s.hurt = approach(s.hurt, (a.hit ?? 0) > 0 ? 1 : 0, (a.hit ?? 0) > 0 ? 30 : 7)
    const delta = Math.atan2(Math.sin(a.angle - s.angle), Math.cos(a.angle - s.angle))
    const step = delta * (1 - Math.exp(-dt * ('job' in a ? 18 : 9)))
    s.turn = approach(s.turn, delta, 8)
    s.angle += step
    s.x = spot.x
    s.y = spot.y
    s.time = seconds
  }
  return s
}

export const groundAt = (p: Paint, x: number, y: number) => (p.hills ? height(x, y) : 0)
export const footing = (p: Paint, x: number, y: number) => groundAt(p, x, y) + p.deck

// 相手の方へ首だけを向ける。体の向きより先に動き、個体ごとに遅れが違う。
export function gaze(s: Puppet, a: Actor, g: Game) {
  const q = g.player
  const d = Math.hypot(q.x - a.x, q.y - a.y)
  const seen = d < 9 && a.floor === q.floor && a.hp > 0
  const want = seen
    ? Math.atan2(
        Math.sin(Math.atan2(q.y - a.y, q.x - a.x) - s.angle),
        Math.cos(Math.atan2(q.y - a.y, q.x - a.x) - s.angle),
      )
    : 0
  const goal = Math.abs(want) > 2.2 ? 0 : Math.max(-1.35, Math.min(1.35, want))
  // 首は滑らかに追わず、引っかかりながら向く。
  const notch = Math.round(goal * 5) / 5
  s.look += (notch - s.look) * (1 - Math.exp(-s.dt * (3 + 9 * trait(s.seed, 5))))
  return s.look
}
