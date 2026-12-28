import { sag } from '../../core/cord.ts'
import { clamp, ease as smooth, mix } from '../../core/math.ts'
import type { Pose } from '../core/figure.ts'
import { approach, type Puppet } from '../core/puppet.ts'
import { add, along, at, blend, bone, chain, frame, norm, sub, type Vec } from '../core/rig.ts'
import { trail } from '../core/sway.ts'
import type { Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import { stride } from '../motion/step.ts'
import type { Subject } from '../subject.ts'
import { brute, lamps, type Shown } from './giant/brute.ts'
import { crook, gear, lighterBuild, root as back } from './giant/lamplighter.ts'
import { line, type Key } from './giant/pose.ts'
import { memory } from './giant/step.ts'

// 点灯夫。背の管で灯りにつながれ、長い棒で灯りを守る。管が切れると、棒を引きずって手探りで歩く。
const cycle = 1.7
const { hip } = lighterBuild.bones
const recall = memory(() => ({ dry: -1, both: 0, aim: [0, 0, 1] as Vec }))
const stance =
  (dry: number) =>
  (m: Puppet, turn: number): Pose => {
    const { phase, go, time: t } = m,
      u = Math.sin(phase),
      w = Math.cos(phase),
      l = stride(phase + Math.PI, cycle * 0.6, 0.12, 0.64),
      r = stride(phase, cycle * 0.5, 0.08, 0.7),
      breath = Math.sin(t * 1.3 + m.seed)
    return {
      hips: [-0.06, 0.05 * u * go - 0.03, hip - 0.08 - 0.14 * dry - 0.03 * Math.abs(w) * go],
      hipTurn: [0.1 + 0.12 * dry, -0.07 * u * go + 0.04, 0.12 * w * go],
      face: 0.12 * w * go,
      spine: [0.36 + 0.2 * dry + 0.03 * breath, 0.1 + 0.07 * u * go, -0.14 * w * go],
      // 首は前へ突き出し、顔だけを上げる。
      neck: [-0.38 - 0.1 * dry + 0.03 * breath, -0.2, turn * 0.8],
      feet: [
        [mix(0.14, l[0], go), -0.17, 0.09 + l[1] * go],
        [mix(-0.12, r[0], go), 0.19, 0.09 + r[1] * go],
      ],
      toes: [
        [l[2] * 0.6 * go, 0, -0.25],
        [r[2] * 0.6 * go, 0, 0.3],
      ],
      hands: [
        // 管が切れると、左手で前を探る。
        [
          mix(0.3, 0.75 + 0.1 * Math.sin(t * 2.1), dry) - 0.15 * u * go,
          mix(-0.26, -0.2 + 0.25 * Math.sin(t * 1.3), dry),
          mix(1.12 + 0.02 * breath, 1.35, dry),
        ],
        [0.42 + 0.08 * w * go, mix(0.66, 0.5, dry), mix(1.5, 0.95, dry)],
      ],
      elbows: [
        [-0.5, -1, -0.4],
        [-0.6, 1, -0.3],
      ],
      knees: [
        [1, -0.2, 0],
        [1, 0.25, 0],
      ],
      grip: [false, true],
      skirt: 0.04 * Math.sin(t * 0.9) - 0.1 * go,
      lock: 0,
    }
  }
const sweep: Key[] = [
  { t: 0 },
  {
    t: 0.6,
    hips: [-0.08, 0.06, -0.1],
    turn: [0, 0.08, 0.35],
    spine: [0.02, 0.12, 0.6],
    neck: [-0.05, 0, -0.75],
    left: [0.12, 0.12, 1.3],
    right: [-0.3, 0.72, 1.4],
    footL: [0.34, -0.2, 0.09],
    footR: [-0.34, 0.24, 0.09],
  },
  {
    t: 0.95,
    hips: [-0.12, 0.08, -0.14],
    turn: [0, 0.1, 0.45],
    spine: [0.04, 0.14, 0.75],
    neck: [-0.05, 0, -0.95],
    left: [0.02, 0.2, 1.32],
    right: [-0.42, 0.7, 1.42],
    footL: [0.34, -0.2, 0.09],
    footR: [-0.34, 0.24, 0.09],
  },
  {
    t: 1.4,
    hips: [0.12, 0, -0.2],
    turn: [0.1, 0, 0],
    spine: [0.18, 0, -0.1],
    neck: [-0.2, 0, 0],
    left: [0.3, -0.12, 1.05],
    right: [0.8, 0.06, 0.9],
    footL: [0.36, -0.2, 0.09],
    footR: [-0.32, 0.24, 0.09],
  },
  {
    t: 1.95,
    hips: [0.12, -0.06, -0.2],
    turn: [0.08, -0.08, -0.4],
    spine: [0.14, -0.14, -0.7],
    neck: [-0.15, 0, 0.8],
    left: [0.02, -0.02, 1.1],
    right: [0.24, -0.6, 0.95],
    footL: [0.36, -0.2, 0.09],
    footR: [-0.28, 0.24, 0.12],
  },
  {
    t: 2.4,
    hips: [0.08, -0.06, -0.16],
    turn: [0.06, -0.06, -0.35],
    spine: [0.16, -0.1, -0.6],
    neck: [-0.15, 0, 0.5],
    left: [0.02, -0.06, 1.05],
    right: [0.25, -0.58, 0.9],
  },
  { t: 3 },
]
// 両手で頭の上まで振りかぶり、先の鉤を地面へ打ち込む。
const strike: Key[] = [
  { t: 0 },
  {
    t: 0.55,
    hips: [-0.1, 0, 0],
    turn: [-0.12, 0, 0],
    spine: [-0.35, 0, 0],
    neck: [0.05, 0, 0],
    left: [0.22, -0.1, 1.85],
    right: [0.05, 0.12, 2.3],
    footL: [0.32, -0.2, 0.09],
    footR: [-0.3, 0.22, 0.09],
  },
  {
    t: 0.92,
    hips: [-0.16, 0, 0.02],
    turn: [-0.18, 0, 0],
    spine: [-0.5, 0, 0],
    neck: [0.1, 0, 0],
    left: [0.1, -0.1, 1.95],
    right: [-0.2, 0.12, 2.32],
    footL: [0.34, -0.2, 0.16],
    footR: [-0.3, 0.22, 0.09],
  },
  {
    t: 1.3,
    hips: [0.2, 0, -0.34],
    turn: [0.3, 0, 0],
    spine: [0.42, 0, 0],
    neck: [-0.5, 0, 0],
    left: [0.42, -0.1, 0.95],
    right: [0.92, 0.06, 0.62],
    footL: [0.52, -0.2, 0.09],
    footR: [-0.34, 0.22, 0.12],
  },
  {
    t: 2.45,
    hips: [0.18, 0, -0.36],
    turn: [0.3, 0, 0],
    spine: [0.46, 0.04, 0],
    neck: [-0.45, 0, 0.1],
    left: [0.42, -0.1, 0.92],
    right: [0.92, 0.06, 0.6],
    footL: [0.52, -0.2, 0.09],
    footR: [-0.34, 0.22, 0.12],
  },
  { t: 3 },
]
// 棒を高く掲げ、袋の光を相手へ向ける。
const glare: Key[] = [
  { t: 0 },
  {
    t: 0.7,
    hips: [-0.05, 0, -0.12],
    spine: [0.15, 0, 0.2],
    neck: [0.15, 0, -0.2],
    left: [0.2, -0.3, 0.9],
    right: [0.3, 0.45, 1.5],
  },
  {
    t: 1.05,
    hips: [0.06, 0, 0.05],
    turn: [-0.1, 0, 0],
    spine: [-0.32, 0, -0.1],
    neck: [-0.25, 0, 0],
    left: [0.45, -0.75, 1.6],
    right: [0.55, 0.3, 2.35],
    footL: [0.32, -0.2, 0.09],
  },
  {
    t: 2.3,
    hips: [0.06, 0, 0.05],
    turn: [-0.1, 0, 0],
    spine: [-0.3, 0, -0.1],
    neck: [-0.25, 0, 0],
    left: [0.42, -0.78, 1.55],
    right: [0.55, 0.3, 2.32],
    footL: [0.32, -0.2, 0.09],
  },
  { t: 3 },
]
const reeling: Omit<Key, 't'> = {
  hips: [-0.16, 0.05, -0.16],
  turn: [-0.15, 0.1, 0],
  spine: [-0.35, 0.18, 0.2],
  neck: [-0.35, 0.1, 0],
  left: [-0.25, -0.75, 1.3],
  right: [0.25, 0.6, 1.2],
  footL: [0.3, -0.24, 0.09],
  footR: [-0.4, 0.26, 0.09],
}
// 膝から落ち、管を引く向きの反対へ、横倒しになる。
const fall: Key[] = [
  { t: 0 },
  {
    t: 0.45,
    hips: [-0.05, 0.02, -0.62],
    spine: [0.3, 0.1, 0],
    neck: [0.5, 0, 0],
    left: [0.4, -0.35, 0.5],
    right: [0.4, 0.45, 0.6],
    footL: [-0.35, -0.2, 0.12],
    footR: [-0.5, 0.2, 0.12],
  },
  {
    t: 1.05,
    hips: [0.05, 0.2, -1.06],
    turn: [0.95, 0.6, 0.1],
    spine: [0.4, 0.2, 0],
    neck: [0.2, 0.3, 0],
    left: [0.85, 0.05, 0.12],
    right: [0.55, 0.85, 0.1],
    footL: [-0.85, -0.25, 0.1],
    footR: [-0.9, 0.35, 0.1],
  },
  {
    t: 1.4,
    hips: [0.05, 0.22, -1.09],
    turn: [1.1, 0.7, 0.1],
    spine: [0.35, 0.2, 0],
    neck: [0.1, 0.35, 0],
    left: [0.9, 0.05, 0.08],
    right: [0.55, 0.9, 0.08],
    footL: [-0.9, -0.25, 0.1],
    footR: [-0.95, 0.35, 0.1],
  },
]
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const k = recall(m),
    cut = clamp(s.form?.['cut'] ?? 0),
    live = s.dead === undefined
  k.dry = k.dry < 0 ? cut : approach(k.dry, cut, 1.6, m.dt)
  const shown = brute(out, s, seconds, m, {
    build: lighterBuild,
    size: 1.08 * (s.size ?? 1),
    dress: {},
    cycle,
    turning: 3.5,
    stance: stance(k.dry),
    acts: { sweep, strike, glare, grope: sweep },
    stagger: reeling,
    fall,
    lost: s.lost,
  })
  const spot = staff(out, s, m, k, shown)
  tether(out, s, m, k.dry, shown)
  return lamps(shown.spots, live && k.dry < 0.5, [spot])
}
// 両手で構える動作では、奥の手から前の手へ棒を通す。
function staff(
  out: Volumes,
  s: Subject,
  m: Puppet,
  k: { dry: number; both: number; aim: Vec },
  { p, root, dress, u, live }: Shown,
): Vec {
  const act = s.act?.name,
    pair = live && (act === 'sweep' || act === 'strike' || act === 'grope')
  const w = pair ? line(u, [0, 0], [0.3, 1], [2.5, 1], [3, 0]) : 0
  const lift = act === 'glare' ? line(u, [0, 0], [0.7, 0.4], [1.05, 1], [2.3, 1], [3, 0]) : 0
  k.both = approach(k.both, w, 14, m.dt)
  const hold = at(p.hands[1], [0.06, 0, -0.08]),
    rear = at(p.hands[0], [0.03, 0, -0.08])
  // 歩く間は杖に突き、管が切れると後ろへ引きずる。
  const rest = along(
    root,
    blend(
      [0.16 + 0.05 * Math.sin(m.phase) * m.go, 0.05, 1],
      [-0.8, 0.35, -0.42],
      k.dry * (1 - lift),
    ),
  )
  const reach = norm(sub(hold, rear))
  let aim = norm(blend(rest, reach, k.both))
  if (lift) aim = norm(blend(aim, along(root, [0.5, 0, 1]), lift))
  if (!live) aim = norm(blend(k.aim, along(root, [0.75, 0.62, 0.02]), smooth(clamp(s.dead! / 0.9))))
  else k.aim = aim
  const palm: Vec = live ? hold : [hold[0], hold[1], Math.max(root[11]! + 0.07, hold[2])]
  // 鉤は体の外へ向け、袋が顔に重ならないようにする。
  const f = bone(palm, sub(palm, aim), along(root, [0.35, 1, 0.1]), p.size)
  out.put(gear('pole'), f, dress)
  const tip = at(f, crook)
  const upright = frame(
    tip[0],
    tip[1],
    Math.max(tip[2], root[11]! + 0.14 * p.size),
    m.angle,
    0,
    0,
    p.size * (1 + 0.45 * lift),
  )
  const low = tip[2] - root[11]! < 0.45 * p.size
  const hung = low
    ? chain(upright, frame(0, 0, 0, 0, 1.45, 0))
    : trail(m.bobs, 'bag', upright, [0, 0, 0], [0, 0, -0.4], m.dt, 40, 2.4, 1)
  out.put(gear('bag'), hung, dress)
  return at(hung, [0, 0, -0.26])
}
// 背から灯りの頭まで、たるんで垂れる管。切れると、灯りの側は柱に沿って垂れ下がる。
function tether(out: Volumes, s: Subject, m: Puppet, dry: number, { p, root, dress, live }: Shown) {
  const from = at(p.torso, back),
    lamp = s.ties?.[0]
  const run = (a: Vec, b: Vec, n: number, wet: boolean, spot: (t: number) => Vec) => {
    let last = a
    for (let i = 1; i <= n; i++) {
      const next = i === n ? b : spot(i / n),
        way = sub(next, last),
        f = bone(last, sub(last, way), [0.3, 0.2, 0.9], p.size),
        long = Math.hypot(...way) * 1.06
      // 血は灯りから背へ、節ごとに流れて見える。
      const pulse = wet ? 1 + 0.28 * Math.max(0, Math.sin(m.time * 3.4 + i * 0.9)) ** 4 : 0.8
      out.put(
        gear(wet && i % 2 ? 'wet' : 'dry'),
        f.map((v, j) => (j < 6 ? v * pulse : j < 9 ? (v / p.size) * long : v)),
        dress,
      )
      last = next
    }
  }
  if (lamp && dry < 0.02) {
    const a = { x: from[0], y: from[1], z: from[2] },
      far = Math.hypot(lamp.x - a.x, lamp.y - a.y)
    run(
      from,
      [lamp.x, lamp.y, lamp.z],
      Math.max(4, Math.min(12, Math.ceil(far / 0.8))),
      live,
      (t) => {
        const q = sag(a, lamp, t)
        return [q.x, q.y, Math.max(q.z, s.z + 0.08)]
      },
    )
    return
  }
  // 背に残った端。
  const end = add(from, along(root, [-0.35, 0.1, -0.7]))
  run(from, [end[0], end[1], Math.max(root[11]! + 0.06, end[2])], 2, false, (t) =>
    blend(from, end, t),
  )
  if (!lamp) return
  const top: Vec = [lamp.x, lamp.y, lamp.z],
    foot: Vec = [lamp.x + 0.1, lamp.y - 0.25, s.z + 0.08]
  run(top, foot, 4, false, (t) => add(blend(top, foot, t), [0.12 * Math.sin(t * 5), 0, 0]))
}
const lit = { x: -2.4, y: 1, z: 2.7 }
export const lamplighter: Body = {
  draw,
  models: () => [{ ties: [lit] }, { form: { cut: 1 } }],
}
