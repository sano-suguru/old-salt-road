import { clamp, ease as smooth, mix, wrap } from '../../core/math.ts'
import { advance, approach, type Puppet } from '../core/puppet.ts'
import {
  add,
  along,
  at,
  blend,
  bone,
  chain,
  frame,
  norm,
  reach,
  sub,
  type Frame,
  type Vec,
} from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { dressed, struck } from './giant/brute.ts'
import { line, phased } from './giant/pose.ts'
import {
  knuckle,
  nape,
  pole,
  ragged,
  relic,
  shoulder,
  span,
  type Limb,
  type Rag,
} from './giant/pilgrim.ts'
import { both, memory } from './giant/step.ts'

// 巡礼者。高さ20 mの痩せた体で、屋根の棟に足と杖を置いて歩く。昼は畳んで、藁屋根の小屋に見える。
// 足と杖の置き場は form の x0 y0 z0（左足）、1（右足）、2（杖）で受け取り、次の置き場へ振り出す。
// 気づくと笠が後ろへずれ、顔が現れてから手が下りる。
type Foot = { at: Vec; from: Vec; to: Vec; u: number; time: number; turn: number }
type State = {
  feet: Foot[]
  floor: number
  crouch: number
  alert: number
  yaw: number
  lag: [number, number]
  hand: Vec | undefined
}
const recall = memory((): State => ({
  feet: [],
  floor: 0,
  crouch: 0,
  alert: 0,
  yaw: 0,
  lag: [0, 0],
  hand: undefined,
}))
const scale = 1.12,
  sole = 0.44
// 送られてこない時の、体から見た置き場。立っている時と、畳んでいる時。
const homes: readonly (readonly [Vec, Vec])[] = [
  [
    [0.4, -1.5, 0],
    [1.3, -2.5, 0],
  ],
  [
    [0.2, 1.5, 0],
    [0.9, 2.6, 0],
  ],
  [
    [3.6, -3.4, 0],
    [2.4, -3.6, 0],
  ],
]
function step(f: Foot, to: Vec, time: number, turn: number, dt: number): Vec {
  if (Math.hypot(...sub(to, f.to)) > 0.25) {
    f.from = f.at
    f.to = to
    f.u = 0
    f.time = time
  }
  if (f.u >= 1) return (f.at = f.to)
  f.u = Math.min(1, f.u + dt / f.time)
  // 重く引き抜き、置き場の真上で一度ためてから下ろす。
  const go = smooth(clamp((f.u - 0.1) / 0.66)),
    far = Math.hypot(f.to[0] - f.from[0], f.to[1] - f.from[1]),
    top = Math.max(f.from[2], f.to[2]) + Math.min(2.6, 0.5 + far * 0.35)
  const [x, y] = blend(f.from, f.to, go)
  const up = smooth(clamp(f.u / 0.42)),
    down = clamp((f.u - 0.7) / 0.3) ** 1.8
  f.turn += wrap(turn - f.turn) * go
  return (f.at = [x, y, mix(mix(f.from[2], top, up), f.to[2], down)])
}
// 腰、肩、前後から垂れる布。[形、胴の位置、外を向く角度、大きさ]
const drapes: readonly (readonly [Rag, Vec, number, number])[] = [
  ['wide', [-0.75, 0.55, 3.7], 2.7, 1.25],
  ['long', [-0.7, -0.7, 3.6], 3.6, 1.1],
  ['long', [0.1, 1.25, 3.9], 1.5, 0.85],
  ['short', [0.5, -1.25, 3.95], -1.2, 1.1],
  ['thin', [0.75, 0.8, 3.8], 0.6, 0.75],
  ['wide', [-0.35, -0.55, 0.5], 3.4, 0.95],
  ['long', [-0.25, 0.7, 0.45], 2.3, 0.95],
  ['short', [0.35, 0.1, 0.35], 0.1, 1.3],
  ['thin', [0.1, -0.85, 0.3], -1.3, 0.9],
  ['thin', [-0.6, 0.1, 0.4], 3, 1],
  ['thin', [0.2, -1.2, 3.7], -1.8, 1.05],
  ['long', [-0.75, 0.05, 2.2], 3.1, 1.2],
]
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = scale * (s.size ?? 1)
  advance(m, s, seconds, 6.6, { turning: 1.5 })
  const k = recall(m),
    { dt } = m,
    form = s.form ?? {},
    dress = { ...dressed({}, s), gore: 0 },
    dead = s.dead ?? 0
  const rise = smooth(clamp(form['awake'] ?? 1)) * (1 - smooth(clamp(dead / 2.2)))
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const fresh = !k.feet.length
  const feet = homes.map(([stand, fold], i): Vec => {
    const x = form[`x${i}`],
      y = form[`y${i}`],
      own = at(root, blend(fold, stand, rise))
    const to: Vec = x === undefined || y === undefined ? own : [x, y, form[`z${i}`] ?? s.z]
    const f = (k.feet[i] ??= { at: to, from: to, to, u: 1, time: 1, turn: m.angle })
    // 置き場が送られない時は、体が離れた足から順に踏み出す。
    const idle =
      x === undefined &&
      Math.hypot(...sub(own, f.to)) < 2.8 + i * 0.7 &&
      Math.abs(rise - 0.5) >= 0.5
    if (Math.hypot(...sub(to, f.at)) > 14) Object.assign(f, { at: to, from: to, to, u: 1 })
    return step(f, idle ? f.to : to, form['pace'] ?? 1, m.angle, dt)
  })
  // 腰は、踏んでいる足の高さの間を保つ。
  const ground = mix(Math.min(feet[0]![2], feet[1]![2]), Math.max(feet[0]![2], feet[1]![2]), 0.4)
  k.floor = k.floor && dt ? approach(k.floor, ground, 2.2, dt) : ground
  const hunts = s.mind === 'chase' || s.mind === 'notice'
  const act = s.act,
    u = act ? phased(act) : 0,
    presses = act?.name === 'press' || act?.name === 'feel'
  const deep = presses ? 1 : s.mind === 'chase' ? 0.5 : s.mind === 'notice' ? 0.28 : 0
  // 視界に入った時には、もう今の構えでいる。
  if (fresh) Object.assign(k, { alert: hunts ? 1 : 0, crouch: deep })
  k.alert = approach(k.alert, hunts ? 1 : 0, hunts ? 3.4 : 1.2, dt)
  k.crouch = approach(k.crouch, deep, presses ? 3.6 : 1.7, dt)
  const low = k.crouch,
    breath = Math.sin(m.time * 0.6 + m.seed),
    stride = Math.sin(m.phase),
    hit = struck(s, 0.6)
  // 重心は、振り出していない足の側へ寄る。
  const lift = both((i) => (k.feet[i]!.u < 1 ? Math.sin(Math.PI * k.feet[i]!.u) : 0))
  const shift = (lift[0] - lift[1]) * 0.75
  let high =
    k.floor +
    size * mix(2.1, mix(10.5, 7, low) + 0.12 * breath - 0.25 * Math.abs(stride) * m.go, rise)
  const hipSpot = (z: number) => {
    const p = at(root, [mix(-0.9, mix(-1.2, -2.6, low), rise), shift * rise, 0])
    return [p[0], p[1], z] as Vec
  }
  // 遠い足に脚が届く高さまで、腰を下げる。
  for (let i = 0; i < 2; i++) {
    const p = hipSpot(0),
      f = feet[i]!,
      long = (span.thigh + span.shin - 0.12) * size,
      flat = Math.hypot(p[0] - f[0], p[1] - f[1]) + 0.7
    high = Math.min(high, f[2] + sole * size + Math.sqrt(Math.max(4, long * long - flat * flat)))
  }
  const place = hipSpot(high)
  const twist = 0.1 * stride * m.go * rise,
    pitch = mix(0.98, mix(0.5 + 0.03 * breath + 0.05 * m.go, 1.22, low), rise) - 0.06 * hit,
    roll = (0.06 * shift + 0.03 * Math.sin(m.time * 0.35 + m.seed)) * rise
  const hips = [...frame(...place, m.angle + twist * 0.4, 0, roll, size)]
  const trunk = chain(hips, frame(0, 0, 0.25, twist, pitch, roll))
  const ahead = along(root, [1, 0, 0])
  out.put(relic('trunk'), trunk, dress)
  legs(out, hips, root, feet, k, dress, size, ahead)
  // 布は進む向きと逆へ遅れてなびく。
  const local: Vec = [
    m.vx * Math.cos(m.angle) + m.vy * Math.sin(m.angle),
    -m.vx * Math.sin(m.angle) + m.vy * Math.cos(m.angle),
    0,
  ]
  k.lag[0] = approach(k.lag[0], clamp(local[0] * 0.09, -0.3, 0.3), 1.3, dt)
  k.lag[1] = approach(k.lag[1], clamp(local[1] * 0.09 - m.turn * 0.3, -0.3, 0.3), 1.3, dt)
  drapes.forEach(([name, spot, yaw, own], i) => {
    const p = at(trunk, spot),
      wind = 0.05 * Math.sin(m.time * 0.9 + i * 1.7) + 0.04 * Math.sin(m.time * 2.1 + i * 2.9)
    const f = k.lag[0] + wind,
      r = k.lag[1] + wind * 0.6
    // 地面に届く布は、縮めて重ならないようにする。
    const room = Math.max(0.35, Math.min(1, (p[2] - k.floor) / (ragged(name) * own * size)))
    const hang = frame(
      ...p,
      m.angle + yaw,
      f * Math.cos(yaw) + r * Math.sin(yaw) - 0.05,
      -f * Math.sin(yaw) + r * Math.cos(yaw),
      own * size,
    )
    out.put(
      relic(name),
      hang.map((v, j) => (j > 5 && j < 9 ? v * room : v)),
      dress,
    )
  })
  out.put(relic('pack'), chain(trunk, frame(-0.3, 0, 2.95, 0, -0.12, 0.04 * stride)), dress)
  bell(out, m, at(trunk, [-1.9, 1.1, 4.3]), 'bellsShort', 1, size, dress)
  bell(out, m, at(trunk, [-1.6, -1.35, 2.2]), 'bellsLong', 2, size, dress)
  const top = face(out, s, m, k, trunk, dress, size, rise, low, ahead)
  const grip = staff(out, m, trunk, feet[2]!, dress, size, rise, low)
  arm(out, trunk, -1, grip, dress, size, along(root, [-0.35, -0.55, -1]))
  hold(out, grip, feet[2]!, dress, size, ahead)
  const wrist = free(s, m, k, trunk, root, u, presses, rise, low, size)
  arm(out, trunk, 1, wrist, dress, size, along(root, [-0.7, 0.9, 0.35]))
  hand(out, trunk, wrist, s, m, u, presses, rise, dress, size, ahead)
  return {
    head: top,
    chest: at(trunk, [0, 0, 2.6]),
    hands: [grip, wrist],
    feet: [feet[0]!, feet[1]!],
  }
}
function legs(
  out: Volumes,
  hips: Frame,
  root: Frame,
  feet: readonly Vec[],
  k: State,
  dress: Dress,
  size: number,
  ahead: Vec,
) {
  for (const i of [0, 1] as const) {
    const side = i ? 1 : -1,
      f = k.feet[i]!,
      from = at(hips, [0, 0.82 * side, 0.1]),
      ankle = add(feet[i]!, [0, 0, sole * size])
    const [knee, end] = reach(
      from,
      ankle,
      span.thigh * size,
      span.shin * size,
      along(root, [1, 0.42 * side, 0.25]),
    )
    out.put(relic(i ? 'thighR' : 'thighL'), bone(from, knee, ahead, size), dress)
    out.put(relic(i ? 'shinR' : 'shinL'), bone(knee, end, ahead, size), dress)
    // 上げた足は爪先が垂れる。
    const droop = f.u < 1 ? 0.75 * Math.sin(Math.PI * clamp(f.u * 1.15)) : 0
    out.put(
      relic(i ? 'footR' : 'footL'),
      frame(...end, f.turn + 0.18 * side, droop, 0, size),
      dress,
    )
  }
}
function face(
  out: Volumes,
  s: Subject,
  m: Puppet,
  k: State,
  trunk: Frame,
  dress: Dress,
  size: number,
  rise: number,
  low: number,
  ahead: Vec,
): Vec {
  const from = at(trunk, nape),
    { look } = s
  const want =
    look && k.alert > 0.02 ? wrap(Math.atan2(look.y - from[1], look.x - from[0]) - m.angle) : 0
  // 首は引っかかりながら回る。
  k.yaw = approach(k.yaw, Math.round(clamp(want, -1.2, 1.2) * 6) / 6, 4, m.dt)
  const seek = k.alert * rise,
    sway = 0.12 * Math.sin(m.time * 0.45 + m.seed) * (1 - seek)
  const nod = mix(0.3, mix(0.8 + 0.08 * Math.sin(m.phase), 1.15 + 0.2 * low, seek), rise)
  const neck = chain(
    frame(...from, m.angle + (k.yaw * 0.6 + sway) * rise, 0, 0, size),
    frame(0, 0, 0, 0, nod, 0),
  )
  const end = at(neck, [0, 0, span.neck])
  out.put(relic('neck'), bone(end, from, ahead, size), dress)
  // 見られている側へ顔を上げてから、のぞき込む。
  const down = look
    ? Math.atan2(end[2] - look.z, Math.max(2, Math.hypot(look.x - end[0], look.y - end[1])))
    : 0.4
  const head = chain(
    frame(...end, m.angle + k.yaw + sway, 0, 0, size),
    frame(
      0,
      0,
      -0.1,
      0,
      mix(0.55, clamp(down * 0.5, 0, 0.6), seek),
      0.16 * seek * (k.yaw > 0 ? 1 : -1),
    ),
  )
  out.put(relic('head'), head, dress)
  const gape = 0.12 + 0.5 * seek + 0.04 * Math.sin(m.time * 0.9)
  out.put(relic('jaw'), chain(head, frame(0.1, 0, 0.06, 0, gape)), dress)
  // 昼は笠が体の上に平らに載り、小屋の屋根になる。
  const tilt = mix(-0.55, mix(-0.28, -1.5, seek), rise)
  const cap = chain(
    head,
    frame(
      mix(-0.1, mix(-0.12, -1.35, seek), rise),
      0,
      mix(1.0, mix(0.98, 0.45, seek), rise),
      0.6,
      tilt,
      0.08,
    ),
  )
  out.put(relic('hat'), cap, dress, mix(1.22, 1, rise))
  bell(out, m, at(cap, [-0.9, -2.2, 0.1]), 'bellsShort', 3, size, dress)
  return at(head, [0.4, 0, 0.6])
}
function bell(out: Volumes, m: Puppet, p: Vec, name: Limb, i: number, size: number, dress: Dress) {
  const swing = (0.07 + 0.2 * m.go) * Math.sin(m.time * 2.6 + i * 1.8)
  out.put(relic(name), frame(...p, m.angle + i, swing, swing * 0.6, size), dress)
}
// 杖は突いた所を支点に、肩の動きに付いて傾く。握った所を返す。
function staff(
  out: Volumes,
  m: Puppet,
  trunk: Frame,
  tip: Vec,
  dress: Dress,
  size: number,
  rise: number,
  low: number,
): Vec {
  // 畳んでいる間は、脇にまっすぐ立てる。
  const by = blend(
      add(tip, [0.4, 0.3, 5.4 * size]),
      at(trunk, [mix(2.3, 0.6, low), -3.1, 2.6]),
      rise,
    ),
    axis = norm(sub(by, tip)),
    far = Math.min(Math.hypot(...sub(by, tip)), pole * 1.28 * size)
  const grip: Vec = add(tip, [axis[0] * far, axis[1] * far, axis[2] * far])
  const turned = bone(grip, tip, [Math.cos(m.angle), Math.sin(m.angle), 0], size).slice(0, 9)
  const foot = add(tip, [axis[0] * -0.15, axis[1] * -0.15, axis[2] * -0.15])
  out.put(relic('staffLow'), [...turned, ...foot], dress)
  const upper = [...turned, ...at([...turned, ...foot], [0, 0, pole - 0.06])]
  out.put(relic('staffTop'), upper, dress)
  bell(out, m, at(upper, [1.3, -0.12, pole * 0.83]), 'bellsLong', 4, size, dress)
  bell(out, m, at(upper, [0.75, -0.08, pole * 0.92]), 'bellsShort', 5, size, dress)
  bell(out, m, at(upper, [-0.33, 0.2, pole * 0.91]), 'bellsLong', 6, size, dress)
  return grip
}
function arm(
  out: Volumes,
  trunk: Frame,
  side: 1 | -1,
  to: Vec,
  dress: Dress,
  size: number,
  bend: Vec,
) {
  const from = at(trunk, [shoulder[0], shoulder[1] * side, shoulder[2]]),
    ahead = along(trunk, [1, 0, 0])
  const [elbow, wrist] = reach(from, to, span.upper * size, span.fore * size, bend)
  out.put(relic(side > 0 ? 'upperR' : 'upperL'), bone(from, elbow, ahead, size), dress)
  out.put(relic(side > 0 ? 'foreR' : 'foreL'), bone(elbow, wrist, ahead, size), dress)
}
const spreads = [-1.5, -0.5, 0.5, 1.5]
function fingers(out: Volumes, palm: Frame, curl: number, open: number, dress: Dress) {
  const strand = (root: Frame, n: number, bend: number) => {
    let f = root
    for (let i = 0; i < n; i++) {
      out.put(relic(i === n - 1 ? 'tip' : 'finger'), f, dress)
      f = chain(f, frame(0, 0, -knuckle, 0, -bend))
    }
  }
  spreads.forEach((v, i) => {
    const own = curl * (0.85 + 0.12 * ((i * 2) % 3))
    strand(chain(palm, frame(0.02, v * 0.24, -0.92, 0, -own * 0.6, -v * open)), 3, own)
  })
  strand(chain(palm, frame(0.12, -0.26, -0.3, 0, -0.5 - curl * 0.3, 0.75)), 2, curl * 0.7)
}
function hold(out: Volumes, grip: Vec, tip: Vec, dress: Dress, size: number, ahead: Vec) {
  // 杖を横から握る。
  const axis = norm(sub(grip, tip)),
    down = norm(sub([ahead[0], ahead[1], 0], [axis[0] * 0.1, axis[1] * 0.1, 0]))
  const palm = bone(grip, add(grip, down), axis, size)
  const back = at(palm, [-0.25, 0, 0.75])
  const f = [...palm.slice(0, 9), ...back]
  out.put(relic('palm'), f, dress)
  fingers(out, f, 1.05, 0.03, dress)
}
// 空いた右手の行き先。ふだんは膝の下まで垂れ、押さえる時は狙いの真上で止まってから落ちる。
function free(
  s: Subject,
  m: Puppet,
  k: State,
  trunk: Frame,
  root: Frame,
  u: number,
  presses: boolean,
  rise: number,
  low: number,
  size: number,
): Vec {
  const from = at(trunk, [shoulder[0], shoulder[1], shoulder[2]]),
    swing = 0.9 * Math.sin(m.phase + 0.6) * m.go + 0.3 * Math.sin(m.time * 0.5 + 1)
  const hung = add(
    from,
    along(root, [1.1 + swing + 1.6 * low, 0.5 + 0.25 * Math.sin(m.time * 0.37), -7.9 + 2.2 * low]),
  )
  const rested = at(root, [3.1, 1.7, 0.8])
  let to = blend(rested, [hung[0], hung[1], Math.max(hung[2], k.floor + 1.8 * size)], rise)
  if (presses) {
    const form = s.form ?? {}
    const aim: Vec = [
      form['hx'] ?? at(root, [6.5, 1, 0])[0],
      form['hy'] ?? at(root, [6.5, 1, 0])[1],
      (form['hz'] ?? s.z) + 0.55 * size,
    ]
    const w = line(u, [0, 0], [0.6, 1], [2.2, 1], [3, 0]),
      hover = line(u, [0, 4], [0.6, 4], [0.92, 5], [1.35, 0], [2.1, 0], [3, 3])
    to = blend(to, add(aim, [0, 0, hover]), w)
  }
  const [, wrist] = reach(from, to, span.upper * size, span.fore * size, [0, 0, 1])
  k.hand = k.hand && m.dt ? blend(k.hand, wrist, 1 - Math.exp(-m.dt * 16)) : wrist
  return k.hand
}
function hand(
  out: Volumes,
  trunk: Frame,
  wrist: Vec,
  s: Subject,
  m: Puppet,
  u: number,
  presses: boolean,
  rise: number,
  dress: Dress,
  size: number,
  ahead: Vec,
) {
  const flat = presses ? line(u, [0, 0], [0.5, 1], [2.3, 1], [3, 0]) : 1 - rise,
    splay = presses ? line(u, [0, 0], [0.7, 1], [2, 0.8], [3, 0]) : 0
  const from = at(trunk, [shoulder[0], shoulder[1], shoulder[2]]),
    away = norm([wrist[0] - from[0], wrist[1] - from[1], 0]),
    way = norm(blend([ahead[0] * 0.12, ahead[1] * 0.12, -1], [away[0], away[1], -0.12], flat))
  // 掌を下へ向ける。
  const palm = bone(wrist, add(wrist, way), blend([ahead[0], ahead[1], 0], [0, 0, -1], flat), size)
  out.put(relic('palm'), palm, dress)
  const tremble =
    0.05 * Math.sin(m.time * 1.7) + (s.act?.name === 'feel' ? 0.12 * Math.sin(m.time * 6) : 0)
  fingers(out, palm, mix(0.34, 0.1, splay) + tremble, mix(0.05, 0.26, splay), dress)
}
export const pilgrim: Body = { draw, models: () => [{}, { form: { awake: 0 } }] }
