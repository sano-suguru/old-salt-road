import { clamp, ease as smooth, mix } from '../../core/math.ts'
import { advance, approach, type Puppet } from '../core/puppet.ts'
import {
  along,
  at,
  blend,
  bone,
  chain,
  frame,
  reach,
  scaleOf,
  type Frame,
  type Vec,
} from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Row } from '../motion/curve.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { dressed, struck } from './giant/brute.ts'
import { line, phased, rung } from './giant/pose.ts'
import { marrow, pillar, span, type Rib } from './giant/ribs.ts'
import { both, memory, planted, tread, type Foot } from './giant/step.ts'
import { tower } from './giant/tower.ts'

// 弔いの鐘。地中の肋骨が塔を突き破って立ち、骨の胴に鐘を抱える。壁の残りが骨に引っかかっている。
// 眠っている間（form.awake=0）は、腕の骨が塔の脇に突き立ち、脚は地下にある。
// 目を覚ますと腕で地面を押して立ち、脚を土から引き抜く。form.bell=0 で鐘が落ち、膝を突いて止まる。
type State = {
  feet: Foot[]
  last: number[]
  from: number[]
  mode: string
  since: number
  bell: number
  // 鐘の振れと、その速さ。
  swing: [number, number, number, number]
  tilt: [number, number]
  drop: number
}
const recall = memory((): State => ({
  feet: [],
  last: [],
  from: [],
  mode: '',
  since: -9,
  bell: -1,
  swing: [0, 0, 0, 0],
  tilt: [0, 0],
  drop: 0,
}))
const lift = 4.1
// 高さ、前へ倒す、右へ傾ける、右へ回す、左手 x y z、右手 x y z、右足 前 横 高さ 度合い、血の光、指の開き
const rest = [lift, 0.07, 0, 0, 2.3, -4.2, 1.8, 2.0, 4.3, 1.6, 0, 0, 0, 0, 0, 0.55]
const acts: Record<string, readonly Row[]> = {
  // 体ごと後ろへ反ってから、前と後ろへ大きく揺らして鐘を打つ。
  toll: [
    [0, ...rest],
    [0.5, 3.9, -0.12, 0, 0, 1.9, -4.0, 1.0, 1.9, 4.0, 1.0, 0, 0, 0, 0, 0.6, 0.6],
    [0.88, 4, -0.29, 0, 0, 2.0, -4.1, 0.9, 2.0, 4.1, 0.9, 0, 0, 0, 0, 1, 0.8],
    [1.08, 3.8, 0.25, 0, 0, 2.3, -3.9, 0.7, 2.3, 3.9, 0.7, 0, 0, 0, 0, 2, 0.8],
    [1.45, 3.9, -0.2, 0.02, 0, 2.2, -4.0, 0.8, 2.2, 4.0, 0.8, 0, 0, 0, 0, 2, 0.8],
    [1.85, 3.85, 0.16, -0.02, 0, 2.2, -4.0, 0.8, 2.2, 4.0, 0.8, 0, 0, 0, 0, 2, 0.8],
    [2.3, 3.95, -0.04, 0, 0, 1.8, -4.1, 1.3, 1.8, 4.1, 1.3, 0, 0, 0, 0, 1, 0.6],
    [3, ...rest],
  ],
  // 左へ体重を移し、右足を胸の高さまで上げて踏み抜く。
  stomp: [
    [0, ...rest],
    [0.55, 4.15, -0.05, -0.17, 0.06, 0.6, -4.1, 2.9, 0.4, 3.5, 3.4, 2.0, 2.6, 2.6, 1, 0.4, 0.5],
    [0.9, 4.25, -0.09, -0.21, 0.08, 0.5, -4.3, 3.2, 0.3, 3.6, 3.8, 2.3, 2.7, 3.3, 1, 0.8, 0.6],
    [1.05, 3.8, 0.13, 0.1, 0, 0.9, -3.5, 1.9, 0.8, 3.4, 1.5, 2.3, 2.4, 0.05, 1, 0.8, 0.6],
    [1.6, 3.7, 0.14, 0.11, 0, 0.9, -3.4, 1.7, 0.8, 3.4, 1.4, 2.3, 2.4, 0.05, 1, 0.5, 0.5],
    [2.3, 3.9, 0.09, 0.05, 0, 0.8, -3.3, 1.9, 0.8, 3.3, 1.8, 2.0, 2.4, 0.05, 1, 0.1, 0.4],
    [3, ...rest],
  ],
  // 右腕を壁の後ろまで引き、通りを端から端まで払う。
  sweep: [
    [0, ...rest],
    [0.6, 3.85, 0.02, 0.1, 0.5, 1.4, -3.0, 1.4, -2.6, 4.2, 2.8, 0, 0, 0, 0, 0.3, 0.8],
    [0.9, 3.8, 0.0, 0.13, 0.62, 1.4, -3.0, 1.4, -3.3, 4.0, 3.0, 0, 0, 0, 0, 0.6, 1],
    [1.35, 3.55, 0.15, 0, -0.05, 0.2, -3.5, 2.0, 4.6, 2.3, 0.9, 0, 0, 0, 0, 0.6, 0.9],
    [1.8, 3.6, 0.12, -0.1, -0.52, -0.6, -3.7, 2.2, 3.8, -2.5, 1.0, 0, 0, 0, 0, 0.4, 0.7],
    [2.2, 3.75, 0.1, -0.08, -0.42, 0, -3.6, 2.1, 3.2, -1.6, 1.5, 0, 0, 0, 0, 0.1, 0.5],
    [3, ...rest],
  ],
}
const reeling = [3.1, 0.16, 0.14, 0.1, 1.9, -3.0, 0.7, 1.4, 3.4, 0.7, 0, 0, 0, 0, 0, 0.6]
// 鐘を失って膝を突いた姿。
const hushed = [1.2, 0.13, 0.09, 0, 2.3, -2.7, 0.7, 1.7, 3.2, 0.62, 0, 0, 0, 0, 0, 0.5]
function pick(s: Subject, m: Puppet, k: State): number[] {
  const live = s.dead === undefined
  const keys = s.act && k.bell > 0.5 ? acts[s.act.name] : undefined
  const mode =
    !live || k.bell < 0.5 ? 'hushed' : (s.stagger ?? 0) > 0 ? 'reel' : keys ? s.act!.name : 'live'
  if (mode !== k.mode) {
    k.from = k.last
    k.since = k.mode ? m.time : -99
    k.mode = mode
  }
  const to =
    mode === 'hushed'
      ? [...hushed]
      : mode === 'reel'
        ? [...reeling]
        : keys
          ? rung(phased(s.act!), keys)
          : [...rest]
  if (live && mode === 'live') {
    const breath = Math.sin(m.time * 0.7 + m.seed)
    const u = Math.sin(m.phase)
    to[0]! += 0.05 * breath - 0.16 * k.drop
    to[1]! += 0.04 * m.go + 0.04 * k.drop
    to[2]! += 0.03 * Math.sin(m.time * 0.33 + m.seed) * (1 - m.go)
    // 歩くと、着いた足の反対の腕が遅れて前へ出る。
    to[4]! += 1.25 * u * m.go + 0.1 * breath
    to[7]! -= 1.25 * u * m.go - 0.1 * breath
    to[6]! += 0.5 * Math.abs(u) * m.go
    to[9]! += 0.5 * Math.abs(u) * m.go
  }
  if (live) {
    const h = struck(s, 0.6)
    to[1]! -= 0.05 * h
    to[2]! += 0.04 * h * (m.act.count % 2 ? 1 : -1)
  }
  const time = mode === 'hushed' ? 1.5 : mode === 'live' ? 0.5 : 0.25
  const t = clamp((m.time - k.since) / time)
  // 止まる時は、膝が抜けて落ち、最後に一度だけ弾む。
  const e =
    mode === 'hushed' ? line(t, [0, 0], [0.62, 1], [0.76, 0.93], [0.9, 1.01], [1, 1]) : smooth(t)
  k.last = k.from.length ? to.map((v, i) => mix(k.from[i]!, v, e)) : to
  return k.last
}
const quarter = Math.PI / 2
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = s.size ?? 1
  advance(m, s, seconds, 5.2 * size, { turning: 1.6 })
  const k = recall(m)
  const awake = clamp(s.form?.['awake'] ?? 1),
    chime = clamp(s.form?.['bell'] ?? 1)
  k.bell = k.bell < 0 ? chime : approach(k.bell, chime, 8, m.dt)
  const q = pick(s, m, k)
  const heat = q[14]!,
    spread = q[15]!
  // 起きる順は、震え、腕、体、足。
  const stir = clamp(awake / 0.3),
    rise = smooth(clamp((awake - 0.28) / 0.72)),
    free = smooth(clamp(awake / 0.45))
  const tremor = awake > 0.01 && awake < 0.9 ? 0.012 * Math.sin(m.time * 37) * stir : 0
  const lurch = Math.sin(Math.PI * clamp((awake - 0.2) / 0.6))
  const high = q[0]! * rise
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const dress = dressed({}, s)
  const ankles = stand(s, m, k, root, q, rise, size)
  // 重心は、着いている足の上へ寄る。
  const bias = k.feet.map((f) => (f.u < 1 ? Math.sin(Math.PI * f.u) : 0))
  k.tilt[0] = approach(k.tilt[0], (bias[0] ?? 0) - (bias[1] ?? 0), 5, m.dt)
  k.drop = approach(k.drop, k.feet.some((f) => f.u < 1 && f.u > 0.6) ? 1 : 0, 9, m.dt)
  const roll = q[2]! * rise + 0.1 * k.tilt[0] + tremor + 0.05 * lurch
  const base = chain(
    root,
    frame(0, 0.42 * k.tilt[0], high, q[3]! * rise, q[1]! * rise + 0.09 * lurch, roll),
  )
  const fallen = clamp(((s.dead ?? 0) - 0.75) / 1.1)
  const back = column(base, fallen)
  cage(out, base, back, fallen, dress, m)
  bells(out, m, k, base, dress, heat, awake, fallen, s)
  hang(out, m, base, dress, rise)
  const hands = limbs(out, m, base, root, q, free, spread, dress, size)
  legs(out, base, root, ankles, dress, size)
  const top = at(base, [0, 0, 5.7])
  const spots: Drawn = {
    head: at(base, [0, 0, 7]),
    chest: top,
    hands,
    feet: [ankles[0], ankles[1]],
  }
  return s.dead === undefined && k.bell > 0.5
    ? { ...spots, glow: [at(base, [-0.4, 0, 1.6]), top] }
    : spots
}
// 背骨の通る点。上の端は前へ曲がり、その下に鐘が下がる。
const ridge: readonly Vec[] = [
  [-1.95, 0, 0.7],
  [-2.05, 0.05, 1.6],
  [-2.05, 0.1, 2.5],
  [-1.98, 0.08, 3.4],
  [-1.88, 0, 4.3],
  [-1.78, -0.08, 5.2],
  [-1.62, -0.12, 6.1],
  [-1.32, -0.08, 6.95],
  [-0.8, 0, 7.7],
  [-0.05, 0.06, 8.2],
  [0.8, 0.02, 8.35],
  [1.55, -0.08, 8.05],
]
// 倒れると、背骨の上の方ほど前へ崩れる。
const column = (base: Frame, fallen: number): Vec[] =>
  ridge.map(([x, y, z]) => {
    const f = fallen ** 2 * (z / 8) ** 2
    return at(base, [x + 3.2 * f, y + 1.6 * f, z * (1 - 0.62 * f)])
  })
// 肋骨の並び。[形、背骨の節、大きさ、右へ回す、前へ倒す、右へ傾ける]
type Set = readonly [Rib, number, number, number, number, number]
const cagework: readonly Set[] = [
  ['left', 2, 0.82, 0.1, 0.12, 0.05],
  ['right', 2, 0.86, -0.12, 0.05, -0.04],
  ['left', 3, 1.0, 0.02, -0.02, 0.02],
  ['right', 4, 1.04, -0.02, 0.02, 0.05],
  ['left', 5, 1.1, -0.05, 0.03, -0.06],
  ['stub', 5, 1.0, 0.05, 0.0, 0.2],
  ['right', 6, 1.0, 0.04, -0.04, 0.0],
  ['left', 7, 0.92, 0.0, 0.08, 0.04],
  ['right', 8, 0.72, 0.1, 0.12, -0.1],
  ['stub', 8, 0.72, -0.2, 0.1, -0.1],
]
// 骨に引っかかった塔の残り。[形、前 右 上、右へ回す、上端を外へ倒す、傾き、大きさ]
type Part = readonly ['front' | 'chunk' | 'roof', Vec, number, number, number, number]
const ruins: readonly Part[] = [
  ['front', [1.95, 0.1, -0.3], 0.06, 0.09, 0.07, 1],
  ['chunk', [-0.5, -2.45, 0.1], -quarter + 0.1, 0.12, 0.1, 1.15],
  ['chunk', [-0.6, 2.35, 0.2], quarter - 0.15, 0.22, -0.16, 1],
  ['chunk', [-0.9, 2.75, 4.7], quarter + 0.25, -0.2, 0.42, 0.85],
  ['chunk', [-2.75, -0.7, 2.1], 2 * quarter + 0.2, -0.06, -0.24, 0.95],
  ['roof', [-1.5, -1.5, 5.9], -quarter - 0.5, -0.75, 0.3, 1.05],
  ['roof', [-2.1, 1.0, 6.4], quarter + 0.9, -0.95, -0.25, 0.8],
]
function cage(
  out: Volumes,
  base: Frame,
  back: readonly Vec[],
  fallen: number,
  dress: Dress,
  m: Puppet,
) {
  const size = scaleOf(base),
    ahead = along(base, [1, 0, 0])
  out.put(pillar('hips'), base, dress)
  const joints = back.slice(1).map((p, i) => bone(p, back[i]!, ahead, size))
  joints.forEach((f, i) => {
    const s = i > 7 ? 0.9 - 0.12 * (i - 7) : 1.08
    out.put(pillar('spine'), chain(f, frame(0, 0, 0, 0.12 * Math.sin(i * 2.4), 0, 0, s)), dress)
  })
  for (const [name, i, s, yaw, pitch, roll] of cagework) {
    const side = name === 'right' ? 1 : -1
    // 息をするように、わずかに開いて閉じる。倒れると外へ開く。
    const open = 0.02 * Math.sin(m.time * 0.7 + m.seed + i * 0.3) + 0.55 * fallen ** 2
    const place = [...base.slice(0, 9), ...back[i]!]
    out.put(
      pillar(name),
      chain(place, frame(0, 0, 0, yaw + side * open, pitch + 0.4 * fallen ** 2, roll, s)),
      dress,
    )
  }
  for (const [name, [x, y, z], yaw, lean, roll, s] of ruins) {
    // 倒れると、壁は下端を軸に外へ倒れ、上の塊は地面へ落ちる。
    const drop = fallen ** 2,
      high = z > 1
    const p = chain(base, frame(x * (1 + 0.5 * drop), y * (1 + 0.6 * drop), mix(z, 0.2, drop), yaw))
    const tip = chain(p, frame(0, 0, 0, 0, lean + (high ? 1.1 : 1.3) * drop, roll * (1 - drop), s))
    // 壁の座標（横、上、外）を、前が外を向く座標へ置き換える。
    out.put(
      tower(name),
      [...tip.slice(3, 6), ...tip.slice(6, 9), ...tip.slice(0, 3), ...tip.slice(9)],
      dress,
    )
  }
}
// 鐘は塔の揺れに遅れて振れる。舌はさらに遅れて縁を打つ。
function bells(
  out: Volumes,
  m: Puppet,
  k: State,
  base: Frame,
  dress: Dress,
  heat: number,
  awake: number,
  fallen: number,
  s: Subject,
) {
  const lit = k.bell > 0.5 && s.dead === undefined
  const pitch = -Math.asin(clamp(base[2]! / Math.hypot(base[0]!, base[1]!, base[2]!), -1, 1))
  const w = k.swing
  const n = Math.max(1, Math.ceil(m.dt / 0.01)),
    h = m.dt / n
  const push = (pitch - k.tilt[1]) / Math.max(m.dt, 0.02)
  if (m.dt > 0) k.tilt[1] = pitch
  for (let i = 0; i < n; i++) {
    w[1] += (-w[0] * 11 - w[1] * 0.5 - push * 3.2) * h
    w[0] = clamp(w[0] + w[1] * h, -1.15, 1.15)
    w[3] += ((w[0] * 0.2 - w[2]) * 16 - w[3] * 0.7) * h
    w[2] = clamp(w[2] + w[3] * h, w[0] - 0.42, w[0] + 0.42)
  }
  const loft = chain(base, frame(0.25, 0, 7.75, 0, 0, 0, 1.75))
  out.put(
    marrow(lit && awake > 0.3 ? clamp(Math.round(1 + (heat - 0.5)), 1, 2) : 0),
    chain(base, frame(0, 0, 0.62)),
    dress,
  )
  if (k.bell > 0.5 && fallen < 0.1) {
    // 鐘は背骨の先から、束ねた筋で下がる。
    out.put(pillar('root'), chain(loft, frame(0, 0, 0.02, 0.4, w[0] * 0.5, 0, 0.45)), dress)
    out.put(tower('bell'), chain(loft, frame(0, 0, -0.12, 0, w[0])), dress)
    out.put(tower('clapper'), chain(loft, frame(0, 0, -0.2, 0, w[2])), dress)
  } else {
    // 落ちた鐘は骨の間を抜け、戸口の前へ転がり出ている。
    const lie = at([...base.slice(0, 9), s.x, s.y, s.z], [4.3, 0.9, 1.2])
    out.put(tower('bell'), frame(...lie, m.angle + 0.5, 1.75, 0.2, 1.5 * scaleOf(base)), dress)
  }
}
function hang(out: Volumes, m: Puppet, base: Frame, dress: Dress, rise: number) {
  const spots = [
    [0.7, 0.9, 0.15, 1],
    [-0.4, -1.4, 0.2, 1],
    [-1.5, 0.6, 0.4, 0.9],
    [-1.0, 1.7, 5.4, 0.8],
    [-0.4, -2.2, 4.9, 0.9],
    [-1.4, -0.4, 6.5, 0.7],
  ] as const
  spots.forEach(([x, y, z, s], i) => {
    if (z < 1 && rise < 0.05) return
    const sway = 0.06 * Math.sin(m.time * 1.3 + i * 2) + 0.12 * m.go * Math.sin(m.phase - 0.8 + i)
    const place = frame(x, y, z, i * 1.7, sway, sway * 0.7, s)
    out.put(pillar('root'), chain(base, place), dress)
  })
}
// 足の置き場所。眠っている間は腰の真下の地中にある。
function stand(
  s: Subject,
  m: Puppet,
  k: State,
  root: Frame,
  q: readonly number[],
  rise: number,
  size: number,
) {
  return both((i): Vec => {
    const side = i ? 1 : -1
    const home = at(root, [0.3, side * 2.9, 0.4])
    const foot = (k.feet[i] ??= planted(at(root, [0.3 + 0.6 * side, side * 2.9, 0.4])))
    const other = k.feet[1 - i]
    const free =
      rise > 0.95 &&
      s.dead === undefined &&
      k.bell > 0.5 &&
      (other?.u ?? 1) >= 1 &&
      !(i && q[13]! > 0.3)
    let spot = tread(foot, home, m, { reach: 1.35 * size, lift: 1.05 * size, time: 1.15 }, free)
    if (i) spot = blend(spot, at(root, [q[10]!, q[11]!, 0.4 + q[12]!]), smooth(clamp(q[13]! * 1.4)))
    if (rise >= 1) return spot
    // 右足、左足の順に土から抜く。
    const e = smooth(clamp((rise - (i ? 0.05 : 0.35)) / 0.6))
    const buried = at(root, [0, side * 1.45, -6.3])
    const over = Math.sin(Math.PI * e)
    const p = blend(buried, spot, e ** 0.7)
    return [p[0], p[1], p[2] + 1.3 * over * size * e]
  })
}
function legs(
  out: Volumes,
  base: Frame,
  root: Frame,
  ankles: readonly Vec[],
  dress: Dress,
  size: number,
) {
  ankles.forEach((ankle, i) => {
    const side = i ? 1 : -1
    const hip = at(base, [0, side * 1.45, 0.2])
    const [knee, end] = reach(
      hip,
      ankle,
      span.thigh * size,
      span.shin * size,
      along(root, [0.5, side, 0.45]),
    )
    const ahead = along(root, [1, side * 0.3, 0])
    out.put(pillar('thigh'), bone(hip, knee, ahead, size), dress)
    out.put(pillar('shin'), bone(knee, end, ahead, size), dress)
    const turned = chain(root, frame(0, 0, 0, side * 0.35))
    out.put(pillar('foot'), [...turned.slice(0, 9), ...end], dress)
  })
}
// 腕。眠っている間は塔の脇の地面から突き立ち、肩へ戻る肋骨に見える。
function limbs(
  out: Volumes,
  m: Puppet,
  base: Frame,
  root: Frame,
  q: readonly number[],
  free: number,
  spread: number,
  dress: Dress,
  size: number,
): [Vec, Vec] {
  return both((i): Vec => {
    const side = i ? 1 : -1
    const shoulder = at(base, [-1.1, side * 1.9, 6.3])
    const down = at(base, [i ? 0.7 : 1.3, side * (i ? 3.5 : 3.1), -0.3])
    const goal = at(root, [q[4 + i * 3]!, q[5 + i * 3]!, q[6 + i * 3]!])
    const wrist = blend(down, goal, free)
    const [elbow, hand] = reach(
      shoulder,
      wrist,
      span.upper * size,
      span.fore * size,
      along(root, [-0.5, side * mix(0.4, 0.8, free), 0.9]),
    )
    const ahead = along(base, [1, 0, 0])
    out.put(pillar('upper'), bone(shoulder, elbow, ahead, size), dress)
    const fore = bone(elbow, hand, ahead, size)
    out.put(pillar('fore'), fore, dress)
    // 手は前腕の向きから、地面へ向けて寝かせる。
    const wristed = chain(fore, frame(0, 0, -span.fore, 0, 0.25 * free * (1 - spread)))
    out.put(pillar('palm'), wristed, dress)
    for (let n = 0; n < 4; n++) {
      const thumb = n === 3
      const y = thumb ? -side * 0.34 : (n - 1) * 0.44
      const curl = 0.75 * (1 - spread) * free + 0.08 * Math.sin(m.time * 1.1 + n)
      const splay = thumb ? side * -0.8 : (n - 1) * 0.3 * (0.4 + spread * free)
      const joint = chain(
        wristed,
        frame(0.08, y, thumb ? -0.1 : -0.66, 0, -0.35 * free * spread - curl * 0.4, -splay),
      )
      out.put(pillar('finger'), joint, dress)
      const tip = chain(joint, frame(0, 0, -0.98, 0, curl + 0.35 * free, 0, 0.86))
      out.put(pillar('finger'), tip, dress)
    }
    return at(wristed, [0, 0, -0.8])
  })
}
export const knell: Body = {
  draw,
  models: () => [
    { form: { awake: 0 } },
    { form: { awake: 1 } },
    { act: { name: 'toll', t: 1.2, wind: 1, hit: 1, rest: 1 } },
  ],
}
