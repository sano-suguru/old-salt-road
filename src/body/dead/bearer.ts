import { clamp, ease as smooth, mix } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { assemble, between, type Pair, type Placed, type Pose } from '../core/figure.ts'
import { advance, change, ease, gaze, type Puppet } from '../core/puppet.ts'
import {
  add,
  along,
  at,
  blend,
  bone,
  chain,
  frame,
  pointing,
  reach,
  type Frame,
  type Vec,
} from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { drawn, type Drawn } from '../motion/human.ts'
import { stride } from '../motion/step.ts'
import type { Act, Subject } from '../subject.ts'
import { fleshed } from './flesh.ts'
import { basket, gaff, hulk } from './hulk.ts'
import { lunging, worn } from './risen.ts'

// 遺体を背負って運ぶ巨人。体は低く前へ折れ、籠の重さで一歩ごとに沈む。
// hurl は背の籠から遺体を掴み出して投げる動作。予備の終わりで手を離し、有効の間に飛んで落ちる。
// 落ちる先は form.toX, form.toY（世界座標）で渡す。
const cycle = 2.1
const skinOf: Dress = { skin: 0x5c6460, cloth: 0x6a604c, trim: 0x6a5a40 }
const corpseOf: Dress = { skin: 0x8c8c88, hair: 0x1d1a20, cloth: 0x8e8a80, trim: 0x57503f }

// 籠から出た腕と頭。付け根と、探るように動く先。
const reachers: readonly { from: Vec; to: Vec; side: 0 | 1; k: number }[] = [
  { from: [-0.16, -0.32, 0.9], to: [0.12, -0.62, 0.98], side: 0, k: 1 },
  { from: [-0.42, -0.28, 0.92], to: [-0.6, -0.62, 0.62], side: 0, k: 2 },
  { from: [-0.18, 0.33, 0.9], to: [0.08, 0.62, 0.72], side: 1, k: 3 },
  { from: [-0.45, 0.24, 0.95], to: [-0.62, 0.42, 1.42], side: 1, k: 4 },
  { from: [-0.28, 0.02, 1.05], to: [-0.12, -0.08, 1.62], side: 0, k: 5 },
  // 編み目を破って出た腕。
  { from: [-0.3, -0.31, 0.42], to: [-0.18, -0.66, 0.2], side: 0, k: 6 },
]
const heads: readonly { at: Vec; turn: Vec }[] = [
  { at: [-0.1, -0.22, 0.95], turn: [0.9, -0.9, -0.5] },
  { at: [-0.36, 0.3, 0.98], turn: [0.7, 0.9, 1.9] },
  { at: [-0.2, 0.2, 1.08], turn: [0.2, 0.5, 0.3] },
]
type Toss = {
  // 籠へ手を回す、担ぎ上げる、振り下ろす、戻す、の深さ。
  grab: number
  lift: number
  go: number
  back: number
  taken: boolean
  // 手を離れてから落ちるまでの進み具合。
  fly: number
}
function toss(act: Act | undefined): Toss | undefined {
  if (act?.name !== 'hurl') return undefined
  const { t, wind, hit, rest } = act
  const u = t / wind
  return {
    grab: smooth(clamp(u / 0.43)),
    lift: smooth(clamp((u - 0.43) / 0.35)),
    go: clamp((u - 0.78) / 0.22) ** 2,
    back: smooth(clamp((t - wind - hit * 0.6) / (rest * 0.85 + hit * 0.4))),
    taken: u >= 0.43 && t < wind + hit,
    fly: clamp((t - wind) / hit),
  }
}
type Load = { thud: number; wind: number; fall: number; turn: number }
function trudge(m: Puppet, { thud, wind, fall, turn }: Load): Pose {
  const { phase, go, time: t } = m
  const u = Math.sin(phase),
    w = Math.cos(phase)
  const { hip } = hulk.bones
  const step = (off: number) => stride(phase + off, cycle * 0.62, 0.16, 0.62)
  const l = step(Math.PI),
    r = step(0),
    knuckle = step(0.25)
  const breath = Math.sin(t * 1.1)
  const drag: Vec = [0.18 - 0.1 * u * go, 0.46, 0.5]
  return {
    hips: [-0.06, 0.05 * u * go, hip - 0.06 - 0.07 * thud],
    hipTurn: [0.14, -0.07 * u * go, 0.14 * w * go],
    face: 0.14 * w * go,
    spine: [
      0.62 + 0.03 * breath + 0.1 * thud - 0.45 * wind + 0.35 * fall,
      0.09 * u * go,
      -0.12 * w * go - 0.6 * wind + 0.5 * fall,
    ],
    neck: [-0.55 + 0.35 * wind - 0.2 * fall, 0.12 * u, turn * 0.7 + 0.4 * wind],
    feet: [
      [mix(0.1, l[0], go), -0.2, 0.1 + l[1] * go],
      [mix(-0.1, r[0], go), 0.2, 0.1 + r[1] * go],
    ],
    toes: [
      [l[2] * 0.6 * go, 0, -0.2],
      [r[2] * 0.6 * go, 0, 0.2],
    ],
    // 左手は拳を突いて体を支え、右手は鉤を引きずる。
    hands: [
      [0.52 + knuckle[0] * go, -0.36, 0.24 + knuckle[1] * go * 1.3],
      blend(blend(drag, [-0.1, 0.62, 1.75], wind), [0.95, -0.1, 0.42], fall),
    ],
    elbows: [
      [-0.5, -1, 0.1],
      [-0.6, 1, 0.1],
    ],
    knees: [
      [1, -0.4, 0],
      [1, 0.4, 0],
    ],
    grip: [false, true],
    skirt: 0,
    lock: 0,
  }
}
function reaching(pose: Pose, { grab, lift, go, back }: Toss) {
  const rest = pose.hands[0]
  const held = blend(
    blend(blend(rest, [-0.28, -0.4, 1.72], grab), [-0.42, -0.62, 1.55], lift),
    [0.95, -0.12, 1.12],
    go,
  )
  pose.hands[0] = blend(held, rest, back)
  const k = 1 - back
  pose.grip[0] = grab > 0.9 && go < 1
  pose.spine = add(pose.spine, [
    (-0.25 * grab - 0.2 * lift + 0.95 * go) * k,
    -0.2 * grab * (1 - go) * k,
    (-0.3 * grab - 0.5 * lift + 1.35 * go) * k,
  ])
  pose.hips = add(pose.hips, [0.14 * go * k, 0, -0.06 * lift * k])
}
const slumped: Partial<Pose> = {
  hips: [-0.1, 0, 0.26],
  hipTurn: [0.9, 0.1, 0],
  spine: [0.75, 0, 0],
  neck: [0.2, 0.3, 0.4],
  hands: [
    [0.95, -0.45, 0.1],
    [0.85, 0.5, 0.1],
  ],
  feet: [
    [-0.45, -0.3, 0.1],
    [-0.5, 0.3, 0.1],
  ],
}
export function bearer(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = 1.72 * (s.size ?? 1)
  advance(m, s, seconds, cycle * size, { turning: 4 })
  const live = s.dead === undefined
  // 足が着いた瞬間だけ深く沈む。
  const beat = m.phase / Math.PI
  const thud = Math.exp(-(beat - Math.floor(beat)) * 5) * m.go
  const throwing = toss(s.act)
  const [wind, fall] = throwing || !live ? [0, 0] : lunging(s.act)
  let pose = trudge(m, { thud, wind, fall, turn: gaze(m, s) })
  if (live) {
    if (throwing) reaching(pose, throwing)
    const h = clamp(1 - (s.hurt ?? 9) / 0.4) ** 1.5
    pose.spine = add(pose.spine, [-0.16 * h, 0, 0.14 * h])
    if (s.beat && !s.act) {
      const k = smooth(clamp((s.beat - 0.35) / 0.4))
      pose.spine = add(pose.spine, [-0.3 * k, 0, 0])
      pose.neck = add(pose.neck, [-0.35 * k, 0, 0])
    }
    change(m, s.act?.name ?? 'live', 0.2)
    pose = ease(m, pose)
  } else {
    const to: Pose = { ...pose, ...slumped }
    // 膝が抜け、籠の重さに押し潰されるように前へ崩れる。
    pose = between(m.last ?? pose, to, clamp(s.dead! / 0.9) ** 2)
  }
  const dress = worn(skinOf, s)
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const p = assemble(out, hulk, dress, root, pose, m.bobs, m.dt, s.lost)
  haft(out, p, root, dress, live, Math.max(wind, fall), wind, fall)
  const lag = Math.sin(m.phase - 0.7) * 0.07 * m.go
  const back = chain(p.torso, frame(-0.1, 0, 0.02, 0, -0.38 + 0.06 * thud, lag))
  out.put(basket(), back, dress)
  const pale: Dress = { ...dress, ...corpseOf }
  cargo(out, m, back, pale, { size, thud, lag, live, taken: !!throwing?.taken })
  if (throwing?.taken) flung(out, s, m, p, root, throwing, pale)
  const spots = drawn(p)
  return live ? { ...spots, glow: [at(p.torso, [0.4, 0, 0.25]), at(back, [-0.24, 0, 0.9])] } : spots
}
// 鉤は地面を引きずり、振るときだけ前へ伸びる。倒れると手を離れて横へ転がる。
function haft(
  out: Volumes,
  p: Placed,
  root: Frame,
  dress: Dress,
  live: boolean,
  swung: number,
  wind: number,
  fall: number,
) {
  const dir: Vec = live
    ? [-0.78 + 1.6 * swung, 0.2 * (1 - swung), -0.55 + 0.75 * wind + 0.1 * fall]
    : [0.7, 0.6, -0.05]
  const from = live ? at(p.hands[1], [0.02, 0, -0.08]) : at(root, [0.2, 0.75, 0.04])
  out.put(gaff(), pointing(from, along(root, dir), [0, 0, 1], p.size), dress)
}
type Jolt = { size: number; thud: number; lag: number; live: boolean; taken: boolean }
// 籠の中身。頭は歩みに合わせて揺れ、腕は巨人の動きと無関係に辺りを探る。
function cargo(out: Volumes, m: Puppet, back: Frame, pale: Dress, o: Jolt) {
  const { size, thud, lag, live, taken } = o
  const t = live ? m.time : 0
  const one = fleshed('thin', 'townsman', 0),
    two = fleshed('slight', 'washer', 0)
  heads.forEach((h, i) => {
    if (i === 2 && taken) return
    const nod = 0.2 * Math.sin(t * (0.7 + i * 0.2) + i * 2) + 0.18 * thud
    out.put(
      (i === 1 ? two : one).parts.head,
      chain(back, frame(...h.at, h.turn[2], h.turn[0] + nod, h.turn[1] + lag * 2, 0.7)),
      pale,
    )
  })
  const k = 0.62
  const { upper, fore } = one.bones
  for (const q of reachers) {
    // 急に伸び、しばらく止まり、力なく落ちる。
    const u = t * (0.35 + 0.09 * q.k) + trait(q.k, 3)
    const f = u - Math.floor(u)
    const grab = live ? clamp(f / 0.08) * clamp((0.6 - f) / 0.2) : 0
    const shake = grab * 0.03 * Math.sin(t * 29 + q.k)
    const to: Vec = [
      q.to[0] + shake - 0.05 * lag,
      q.to[1] * (0.82 + 0.18 * grab),
      q.to[2] - 0.26 * (1 - grab) + 0.05 * Math.sin(t * 1.4 + q.k) - 0.08 * thud,
    ]
    const from = at(back, q.from)
    const side = q.side ? 1 : -1
    const lift: Vec = [back[6]!, back[7]!, back[8]!]
    const [elbow, wrist] = reach(
      from,
      at(back, to),
      upper * size * k,
      (fore + 0.05) * size * k,
      lift,
    )
    const ahead: Vec = [back[3]! * side, back[4]! * side, back[5]! * side]
    out.put(one.parts.arms[q.side], bone(from, elbow, ahead, size * k), pale)
    out.put(one.parts.open[q.side], bone(elbow, wrist, ahead, size * k), pale)
  }
}
const both = (a: Vec, b: Vec): Pair<Vec> => [a, b]
function flung(
  out: Volumes,
  s: Subject,
  m: Puppet,
  p: Placed,
  root: Frame,
  { fly: v }: Toss,
  pale: Dress,
) {
  const t = m.time
  const flap = Math.sin(t * 9)
  const limp: Pose = {
    hips: [0, 0, 0],
    hipTurn: [0, 0, 0],
    spine: [0.35, 0.2, 0],
    neck: [0.5, 0.3, 0],
    feet: both([-0.2 + 0.1 * flap, -0.16, -0.78], [0.15 - 0.1 * flap, 0.14, -0.74]),
    toes: both([0.8, 0, 0], [0.8, 0, 0]),
    hands: both([0.3, -0.35, 0.2 + 0.2 * Math.sin(t * 11)], [0.1, 0.4, 0.75]),
    elbows: both([-1, -0.3, 0], [-1, 0.3, 0]),
    knees: both([1, -0.3, 0], [1, 0.3, 0]),
    grip: [false, false],
    skirt: 0,
    lock: 0,
    face: 0,
  }
  // 手を離した位置は、投げ終えた姿勢から決まる。
  const start = at(root, [0.98, -0.12, 1.1])
  const land: Vec = [
    s.form?.['toX'] ?? start[0] + Math.cos(m.angle) * 4,
    s.form?.['toY'] ?? start[1] + Math.sin(m.angle) * 4,
    s.z + 0.15,
  ]
  const [x, y, z] = blend(start, land, v)
  const spot: Vec = v > 0 ? [x, y, z + 5.2 * v * (1 - v)] : at(p.hands[0], [0.03, 0, -0.12])
  const away = v > 0 ? Math.atan2(land[1] - start[1], land[0] - start[0]) : m.angle
  const body = frame(...spot, away, v > 0 ? 1.9 + v * 5.5 : 1.7, 0.4, 1.02)
  assemble(
    out,
    fleshed('thin', 'townsman', 0),
    { ...pale, cloth: 0x4a5a6a },
    body,
    limp,
    m.mate,
    m.dt,
  )
}
