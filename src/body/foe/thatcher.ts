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
import { Volumes, type Dress } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { dressed, struck } from './giant/brute.ts'
import { line, phased } from './giant/pose.ts'
import {
  knuckle,
  length,
  nape,
  pole,
  relic,
  shoulder,
  span,
  type Limb,
  type Lock,
} from './giant/thatcher.ts'
import { both, memory } from './giant/step.ts'

// 屋根葺き。長い手足で屋根から屋根へまたがり、ふだんは四つに這って進む。昼は草の山にしか見えない。
// 置き場は form の x0 y0 z0（左足）、1（右足）、2（左手の針）、3（右手）で受け取り、次へ振り出す。
// 気づくと立ち上がり、草が左右へ分かれて顔が現れる。それから針を突き下ろす。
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
const scale = 1.3,
  sole = 0.44
// 送られてこない時の、体から見た置き場。立っている時と、畳んでいる時。
const homes: readonly (readonly [Vec, Vec])[] = [
  [
    [-0.6, -2.5, 0],
    [0.4, -2.5, 0],
  ],
  [
    [-1.2, 2.5, 0],
    [0.1, 2.6, 0],
  ],
  [
    [6, -3, 0],
    [2.6, -3.2, 0],
  ],
  [
    [5.4, 2.9, 0],
    [3, 2.6, 0],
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
// 肩と背から垂れる草。[形、胴の位置、外を向く角度、大きさ、裾を継ぐか]
const drapes: readonly (readonly [Lock, Vec, number, number, boolean])[] = [
  ['fall', [-0.75, 1.0, 3.9], 2.3, 1.05, true],
  ['fall', [-0.75, -1.0, 3.9], -2.3, 1.05, true],
  ['fall', [-0.2, 1.65, 3.8], 1.6, 0.95, true],
  ['fall', [-0.2, -1.65, 3.8], -1.6, 0.95, true],
  ['train', [0.35, 1.5, 3.7], 1.1, 0.8, false],
  ['train', [0.35, -1.5, 3.7], -1.1, 0.8, false],
  ['train', [-0.55, 1.35, 2.6], 1.7, 0.95, false],
  ['train', [-0.55, -1.35, 2.6], -1.7, 0.95, false],
  ['train', [-0.7, 1.0, 1.4], 1.8, 0.85, false],
  ['train', [-0.7, -1.0, 1.4], -1.8, 0.85, false],
  ['wisp', [-0.8, 0.75, 0.3], 2, 0.9, false],
  ['wisp', [-0.8, -0.7, 0.3], -2, 0.95, false],
  ['train', [-1, 0.1, -0.2], 3.14, 0.8, false],
  ['wisp', [0.85, 0.75, 4], 0.35, 0.75, false],
  ['wisp', [0.85, -0.7, 4], -0.4, 0.8, false],
]
const faces: readonly Limb[] = ['head0', 'head1', 'head2', 'head3', 'head4', 'head5']
// 背負った針。[付け根の横、扇の開き、長いか、立つまでの遅れ]
const quills: readonly (readonly [number, number, boolean, number])[] = [
  [0.05, 0.06, true, 0],
  [-0.3, -0.38, true, 0.3],
  [0.35, 0.45, true, 0.2],
  [-0.6, -0.85, false, 0.5],
  [0.7, 0.98, true, 0.6],
  [-0.9, -1.5, true, 0.8],
  [1.0, 1.75, false, 0.9],
]
// 上へ伸びる部品を、向きに合わせて置く。
const pointing = (from: Vec, way: Vec, ahead: Vec, size: number) => {
  const f = bone(add(from, norm(way)), from, ahead, size)
  return [...f.slice(0, 9), ...from]
}
function draw(all: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  // 部屋の中からは、屋根を貫いて来る針のほかは見えない。
  const out = s.form?.['inside'] ? new Volumes() : all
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
  // 這っている時が1、立ち上がった時が0。
  const deep = presses ? 0.4 : s.mind === 'chase' ? 0.3 : s.mind === 'notice' ? 0 : 1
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
    size * mix(1.5, mix(11, 7.4, low) + 0.12 * breath - 0.25 * Math.abs(stride) * m.go, rise)
  const hipSpot = (z: number) => {
    const p = at(root, [mix(-0.9, mix(-1.2, -2, low), rise), shift * rise, 0])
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
    pitch = mix(1.35, mix(0.24 + 0.03 * breath, 1.28 + 0.03 * breath, low), rise) - 0.06 * hit,
    roll = (0.06 * shift + 0.03 * Math.sin(m.time * 0.35 + m.seed)) * rise
  const hips = [...frame(...place, m.angle + twist * 0.4, 0, roll, size)]
  const trunk = chain(hips, frame(0, 0, 0.25, twist, pitch, roll))
  const ahead = along(root, [1, 0, 0])
  out.put(relic('trunk'), trunk, dress)
  out.put(relic('mane'), trunk, dress)
  // 背負った針は、眠る間は後ろの地面へ寝て、歩く間は背に沿い、気づくと頭の後ろへ扇に立つ。
  const fan = smooth(k.alert) * rise
  quills.forEach(([y, wide, long, late], i) => {
    const up = smooth(clamp(fan * (1 + late) - late)),
      shiver = 0.03 * Math.sin(m.time * 7 + i * 2) * fan
    const from = at(trunk, [-0.95, y, mix(2.6, 4.1, rise)]),
      borne = along(trunk, [
        mix(-0.14, -0.5, up),
        mix(wide * 0.3, wide + shiver, up),
        mix(-1, 1, up),
      ]),
      // 先が地面へ着く傾き。
      lain = along(root, [-1, wide * 0.22, (k.floor + 0.2 - from[2]) / ((long ? 7 : 5) * size)])
    const way = blend(norm(lain), norm(borne), rise)
    // 倒れた所から立つまで、背の後ろを回る。
    const arc = along(trunk, [-1.6 * Math.sin(Math.PI * up), 0, 0])
    out.put(
      relic(long ? 'spareLong' : 'spareShort'),
      pointing(from, add(way, arc), ahead, size),
      dress,
    )
  })
  legs(out, hips, root, feet, k, dress, size, ahead)
  // 布は進む向きと逆へ遅れてなびく。
  const local: Vec = [
    m.vx * Math.cos(m.angle) + m.vy * Math.sin(m.angle),
    -m.vx * Math.sin(m.angle) + m.vy * Math.cos(m.angle),
    0,
  ]
  k.lag[0] = approach(k.lag[0], clamp(local[0] * 0.09, -0.3, 0.3), 1.3, dt)
  k.lag[1] = approach(k.lag[1], clamp(local[1] * 0.09 - m.turn * 0.3, -0.3, 0.3), 1.3, dt)
  drapes.forEach(([name, spot, yaw, own, train], i) => {
    const wave = (late: number) =>
      0.05 * Math.sin(m.time * 0.9 + i * 1.7 - late) +
      0.04 * Math.sin(m.time * 2.1 + i * 2.9 - late)
    const hang = (p: Vec, what: Lock, sway: number, late: number) => {
      const f = (k.lag[0] + wave(late)) * sway + (train || late ? 0.08 : 0),
        r = (k.lag[1] + wave(late) * 0.6) * sway,
        // 地面に届く草は、縮めて重ならないようにする。
        room = Math.max(0.3, Math.min(1, (p[2] - k.floor) / (length(what) * own * size)))
      const placed = frame(
        ...p,
        m.angle + yaw,
        f * Math.cos(yaw) + r * Math.sin(yaw) - 0.05,
        -f * Math.sin(yaw) + r * Math.cos(yaw),
        own * size,
      ).map((v, j) => (j > 5 && j < 9 ? v * room : v))
      out.put(relic(what), placed, dress)
      return placed
    }
    const first = hang(at(trunk, spot), name, 1, 0)
    if (train) hang(at(first, [0, 0, -length(name) * 0.72]), 'train', 1.9, 0.9)
  })
  const top = face(out, s, m, k, trunk, dress, size, rise, low, ahead)
  // 突く時は、狙いの真上まで針を持ち上げて止め、そのまま落とす。
  const { hold: held, hover, aim } = thrust(s, root, u, presses, size)
  const tip = blend(feet[2]!, add(aim, [0, 0, hover]), held)
  const grip = needle(held > 0.95 ? all : out, m, trunk, tip, dress, size, rise, low, held)
  arm(out, trunk, -1, grip, dress, size, along(root, [-0.35, -0.55, -1]))
  hold(out, grip, tip, dress, size, ahead)
  const shaft = blend(grip, tip, 0.3)
  const plant = smooth(clamp((low - 0.45) / 0.4)) * rise * (1 - held)
  const wrist = free(m, k, trunk, root, feet[3]!, shaft, held, plant, rise, low, size)
  arm(out, trunk, 1, wrist, dress, size, along(root, [-0.7, 0.9, 0.35]))
  hand(out, wrist, m, held, plant, rise, dress, size, ahead)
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
      along(root, [0.75, 0.95 * side, 0.75]),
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
  const nod = mix(0.3, mix(0.8 + 0.08 * Math.sin(m.phase), 0.75 + 0.5 * low, seek), rise)
  const neck = chain(
    frame(...from, m.angle + (k.yaw * 0.6 + sway) * rise, 0, 0, size),
    frame(0, 0, 0, 0, nod, 0),
  )
  const end = at(neck, [0, 0, span.neck])
  out.put(relic('neck'), bone(end, from, ahead, size), dress)
  // 見つけると顎を突き出し、顔を起こす。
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
      mix(0.55, clamp(down * 0.3, 0, 0.3) - 0.5, seek),
      0.16 * seek * (k.yaw > 0 ? 1 : -1),
    ),
  )
  // 面の裂け目は、気づくにつれて開く。
  const gap = Math.floor(clamp((seek - 0.25) / 0.7) * (faces.length - 1))
  // 気づくと草が左右へ分かれ、黒い面が前へせり出す。
  const open = smooth(seek)
  out.put(
    relic(faces[gap]!),
    chain(head, frame(0.75 * open, 0, 0.1 * open, 0, 0, 0, 1 + 0.6 * open)),
    dress,
  )
  out.put(
    relic('hood'),
    chain(head, frame(-0.14 - 0.3 * open, 0, 0.05 + 0.1 * open, 0, -0.1 * open)),
    dress,
  )
  for (const [y, wide, own] of [
    [-0.34, -0.16, 1],
    [0.32, 0.18, 1.08],
    [-0.02, 0.03, 0.86],
  ] as const) {
    const side = y < -0.1 ? -1 : 1,
      p = at(head, [0.72 - 0.5 * open, y + side * 0.8 * open, 1.15])
    out.put(
      relic('fringe'),
      frame(
        ...p,
        m.angle + k.yaw + sway + wide + side * 0.7 * open,
        -0.06 + k.lag[0] * 0.7 + 0.04 * Math.sin(m.time * 1.3 + y * 9),
        k.lag[1] * 0.7,
        size * own,
      ),
      dress,
    )
  }
  return at(head, [0.4, 0, 0.6])
}
// 針は突いた所を支点に、肩の動きに付いて傾く。握った所を返す。
function needle(
  out: Volumes,
  m: Puppet,
  trunk: Frame,
  tip: Vec,
  dress: Dress,
  size: number,
  rise: number,
  low: number,
  held: number,
): Vec {
  // 畳んでいる間は、草の中へ寝かせる。
  const back = sub(at(trunk, [0.4, -0.6, 2.4]), tip),
    flat = Math.hypot(back[0], back[1]) || 1,
    raised = add(tip, [(back[0] / flat) * 3.4 * size, (back[1] / flat) * 3.4 * size, 8.4 * size])
  const by = blend(
      blend(add(tip, [-3, 0.6, 1.1 * size]), at(trunk, [mix(2.4, 0.4, low), -2.6, 2.9]), rise),
      raised,
      held,
    ),
    axis = norm(sub(by, tip)),
    far = Math.min(Math.hypot(...sub(by, tip)), pole * 1.28 * size)
  const grip: Vec = add(tip, [axis[0] * far, axis[1] * far, axis[2] * far])
  const turned = bone(grip, tip, [Math.cos(m.angle), Math.sin(m.angle), 0], size).slice(0, 9)
  const foot = add(tip, [axis[0] * -0.15, axis[1] * -0.15, axis[2] * -0.15])
  out.put(relic('needleLow'), [...turned, ...foot], dress)
  const upper = [...turned, ...at([...turned, ...foot], [0.34, 0, pole - 0.06])]
  out.put(relic('needleTop'), upper, dress)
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
  // 針を横から握る。
  const axis = norm(sub(grip, tip)),
    down = norm(sub([ahead[0], ahead[1], 0], [axis[0] * 0.1, axis[1] * 0.1, 0]))
  const palm = bone(grip, add(grip, down), axis, size)
  const back = at(palm, [-0.25, 0, 0.75])
  const f = [...palm.slice(0, 9), ...back]
  out.put(relic('palm'), f, dress)
  fingers(out, f, 1.05, 0.03, dress)
}
// 針の狙い。hold は針を振り上げて構えている強さ、hover は狙いから刃先までの高さ。
function thrust(s: Subject, root: Frame, u: number, presses: boolean, size: number) {
  const form = s.form ?? {},
    fore = at(root, [6.5, 1, 0])
  const aim: Vec = [form['hx'] ?? fore[0], form['hy'] ?? fore[1], form['hz'] ?? s.z]
  if (!presses) return { hold: 0, hover: 0, aim }
  return {
    aim,
    hold: line(u, [0, 0], [0.55, 1], [2.2, 1], [3, 0]),
    hover: line(u, [0, 3], [0.55, 5.6], [0.9, 6.6], [1.25, -0.5], [2.1, -0.5], [3, 3]) * size,
  }
}
// 右手の行き先。這う間は前の地面につき、立てば膝の横まで垂れ、突く時は針に添える。
function free(
  m: Puppet,
  k: State,
  trunk: Frame,
  root: Frame,
  spot: Vec,
  shaft: Vec,
  held: number,
  plant: number,
  rise: number,
  low: number,
  size: number,
): Vec {
  const from = at(trunk, [shoulder[0], shoulder[1], shoulder[2]])
  const hung = add(
    from,
    along(root, [
      1.4 + 0.3 * Math.sin(m.time * 0.5 + 1) + 1.6 * low,
      0.7 + 0.25 * Math.sin(m.time * 0.37),
      -7.6 + 2.2 * low,
    ]),
  )
  const loose: Vec = [hung[0], hung[1], Math.max(hung[2], k.floor + 1.8 * size)]
  let to = blend(at(root, [3.1, 1.7, 0.5]), loose, rise)
  to = blend(to, add(spot, [0, 0, 1.75 * size]), plant)
  to = blend(to, shaft, held)
  const [, wrist] = reach(from, to, span.upper * size, span.fore * size, [0, 0, 1])
  k.hand = k.hand && m.dt ? blend(k.hand, wrist, 1 - Math.exp(-m.dt * 16)) : wrist
  return k.hand
}
function hand(
  out: Volumes,
  wrist: Vec,
  m: Puppet,
  held: number,
  plant: number,
  rise: number,
  dress: Dress,
  size: number,
  ahead: Vec,
) {
  const flat = Math.max(1 - rise, held),
    way = norm([
      ahead[0] * (0.12 + 0.35 * plant + flat),
      ahead[1] * (0.12 + 0.35 * plant + flat),
      -1 + 0.9 * flat,
    ])
  const palm = bone(wrist, add(wrist, way), blend([ahead[0], ahead[1], 0], [0, 0, -1], flat), size)
  out.put(relic('palm'), palm, dress)
  const tremble = 0.05 * Math.sin(m.time * 1.7)
  fingers(out, palm, mix(mix(0.34, 0.2, plant), 1, held) + tremble, mix(0.05, 0.24, plant), dress)
}
export const thatcher: Body = { draw, models: () => [{}, { form: { awake: 0 } }] }
