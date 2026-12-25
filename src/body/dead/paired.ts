import { clamp } from '../../core/math.ts'
import { once } from '../core/carvings.ts'
import { assemble, between, type Pose } from '../core/figure.ts'
import { advance, approach, change, ease, gaze, type Puppet } from '../core/puppet.ts'
import { add, at, chain, frame, type Vec } from '../core/rig.ts'
import { ball, join, limb, mottle, sculpt } from '../core/sculpt.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { drawn, type Drawn } from '../motion/human.ts'
import { stride } from '../motion/step.ts'
import type { Subject } from '../subject.ts'
import { fleshed } from './flesh.ts'
import { laid } from './gait.ts'
import { hunting, lunging, worn } from './risen.ts'
import { gore, grain, hot, pit, warm } from './rot.ts'
import { shapes } from './shapes.ts'

// 二人の胸が溶けて付いた所。裂け目から神の血がのぞく。
const seam = () =>
  once('dead/seam', () =>
    sculpt(
      grain,
      [-0.17, -0.16, -0.2],
      [0.17, 0.16, 0.34],
      [
        {
          field: join(
            0.06,
            ball(0, 0, 0.06, 0.1, 0.12, 0.17),
            limb(0.08, -0.12, 0.22, 0.06, 0.12, 0.16, 0.035),
            limb(0.1, -0.12, 0.02, 0.07, 0.12, 0.08, 0.03),
            limb(-0.08, -0.12, 0.15, -0.09, 0.12, 0.05, 0.035),
            limb(-0.05, -0.1, -0.1, 0.04, 0.12, -0.14, 0.03),
          ),
          ink: (x, y, z) => {
            const v = mottle(x, y, z, 9, 5)
            const crack = Math.abs(y + Math.sin(z * 26) * 0.022)
            if (crack < 0.011) return hot
            if (crack < 0.026) return warm
            return v > 0.6 ? gore(1.3) : v < 0.25 ? pit : gore(0.85)
          },
        },
      ],
    ),
  )
// 赤と青に分けると、画面に出る大きさでも二人だと分かる。
const hers: Dress = { skin: 0x86858a, cloth: 0x7b2a35, trim: 0x3a3230, hair: 0x1c181d }
const his: Dress = { skin: 0x7c7f78, cloth: 0x33405a, trim: 0x33303a, hair: 0x4a2f20 }
const cycle = 1.05,
  spread = 0.12
type Beat = { t: number; u: number; w: number; go: number; near: number; wind: number; hit: number }
type Foot = readonly [Vec, number]
const common = { grip: [false, false] as [boolean, boolean], skirt: 0, lock: 0 }
// 1人目は右を向き、顔だけを進む先へ向ける。左の長い腕が前へ出る。
function first(b: Beat, f: readonly Foot[], turn: number): Pose {
  const { t, u, w, go, near, wind, hit } = b
  const swing = Math.sin(t * 1.7) * 0.12
  return {
    ...common,
    hips: [0, -spread - 0.06, hipOf('slight') - 0.05 - 0.03 * Math.abs(u) * go],
    hipTurn: [0.02, -0.06 * w * go, Math.PI / 2],
    face: Math.PI / 2,
    spine: [0.1 + 0.02 * Math.sin(t * 2.1), -0.12, 0],
    neck: [0.12, 0.35 + 0.1 * u, -Math.PI / 2 + clamp(turn, -0.6, 0.6)],
    feet: [f[0]![0], f[1]![0]],
    toes: [
      [f[0]![1], 0, -0.7],
      [f[1]![1], 0, -0.2],
    ],
    hands: [
      [0.72 + 0.18 * hit - 0.5 * wind, -0.3 - 0.2 * wind + swing, 0.62 + 0.45 * near + 0.35 * wind],
      [-0.17, 0.3, 1.12],
    ],
    elbows: [
      [0.2, -1, -0.5],
      [-1, 0, -0.4],
    ],
    knees: [
      [0.8, -0.8, 0],
      [-0.4, -1, 0],
    ],
  }
}
// 2人目は左を向き、のけぞって後ろを見る。
function second(b: Beat, f: readonly Foot[]): Pose {
  const { t, u, w, go, near, wind, hit } = b
  const swing = Math.sin(t * 1.7) * 0.12
  return {
    ...common,
    hips: [0, spread + 0.07, hipOf('thin') - 0.09 - 0.03 * Math.abs(w) * go],
    hipTurn: [0.05, 0.06 * w * go, -Math.PI / 2],
    face: -Math.PI / 2,
    spine: [0.06 - 0.02 * Math.sin(t * 2.1), -0.16, 0],
    neck: [-0.5 + 0.12 * Math.sin(t * 0.9), -0.5 + 0.05 * u, -1.25 - 0.25 * Math.sin(t * 1.3)],
    feet: [f[3]![0], f[2]![0]],
    toes: [
      [f[3]![1] + 0.4, 0, 0.2],
      [f[2]![1], 0, 0.6],
    ],
    hands: [
      [-0.16, -0.27, 0.98],
      [0.68 + 0.2 * hit - 0.75 * wind, 0.36 + 0.35 * wind - swing, 0.5 + 0.3 * near + 0.6 * wind],
    ],
    elbows: [
      [-1, 0, -0.4],
      [0.2, 1, -0.5],
    ],
    knees: [
      [-0.4, 1, 0],
      [0.8, 0.8, 0],
    ],
  }
}
const hipOf = (f: 'slight' | 'thin') => shapes[f].thigh + shapes[f].shin + 0.065
// 抱き合ったまま癒着した二人。踊るように回りながら、四本の足で横へ進む。
export function paired(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = 1.1 * (s.size ?? 1)
  advance(m, s, seconds, cycle * size, { turning: 5 })
  const live = s.dead === undefined
  m.hunt = approach(m.hunt, hunting(s) && live ? 1 : 0, 3, m.dt)
  const turn = gaze(m, s)
  const { time: t, phase, go } = m
  const u = Math.sin(phase),
    w = Math.cos(phase)
  const [wind, hit] = live ? lunging(s.act) : [0, 0]
  const stiff = live && !s.act ? clamp(((s.beat ?? 0) - 0.35) / 0.4) : 0
  const waltz = live
    ? (0.55 * Math.sin(phase * 0.5) * go + 0.12 * Math.sin(t * 0.7)) * (1 - stiff)
    : 0
  // 長い腕は、後ろへ引いてから体ごと回って振り抜く。
  const whirl = 1.1 * hit - wind
  const knock = clamp(1 - (s.hurt ?? 9) / 0.45) ** 1.5
  const root = frame(
    s.x,
    s.y,
    s.z,
    m.angle + waltz + whirl * 0.7,
    -0.12 * knock,
    live ? 0.13 * u * go : 0,
    size,
  )
  const foot = (off: number, x: number, y: number, lift: number): Foot => {
    const [d, z, toe] = stride(phase + off, cycle * 0.6, lift, 0.6)
    // 体が左右へ回っても、着いた足は進む向きに沿って後ろへ送る。
    const back = -waltz - whirl * 0.7
    const c = Math.cos(back),
      n = Math.sin(back)
    return [[x + d * go * c, y + d * go * n, 0.065 + z * go], toe * 0.4 * go]
  }
  const feet = [
    foot(0, 0.13, -0.24, 0.09),
    foot(Math.PI, -0.13, -0.27, 0.09),
    foot(Math.PI * 1.25, 0.14, 0.25, 0.09),
    foot(Math.PI * 0.25, -0.14, 0.27, 0.03),
  ]
  const b: Beat = { t, u, w, go, near: m.hunt, wind, hit }
  change(m, live ? (s.act?.name ?? 'live') : 'dead', live ? 0.15 : 0.7)
  let one = first(b, feet, turn),
    two = second(b, feet)
  if (stiff) {
    // 鼓動の瞬間、二つの頭が同時に上を向く。
    one.neck = [-0.9 * stiff + one.neck[0] * (1 - stiff), one.neck[1] * (1 - stiff), one.neck[2]]
    two.neck = [-1.1 * stiff + two.neck[0] * (1 - stiff), two.neck[1] * (1 - stiff), two.neck[2]]
  }
  const drop = live ? 0 : clamp(s.dead! / 0.7) ** 2
  if (drop) {
    const down = laid(s.seed)
    one = between(one, { ...down, hips: [down.hips[0], -0.16, down.hips[2]] }, drop)
    two = between(two, { ...down, hips: [down.hips[0], 0.2, down.hips[2]] }, drop)
  } else {
    // 1人目だけを前の姿勢から混ぜ、2人目は腕の差分で合わせる。
    const eased = ease(m, one)
    two.hands[1] = add(two.hands[1], [0, 0, (eased.hands[0][2] - one.hands[0][2]) * 0.5])
    one = eased
  }
  const mine = worn(hers, s),
    other = worn(his, s)
  const p = assemble(
    out,
    fleshed('slight', 'washer', 7),
    mine,
    root,
    one,
    m.bobs,
    m.dt,
    s.lost,
    [1.4, 1],
  )
  const q = assemble(
    out,
    fleshed('thin', 'townsman', 7),
    other,
    root,
    two,
    m.mate,
    m.dt,
    undefined,
    [1, 1.4],
  )
  const mid = chain(root, frame(0, -0.01, 1.12 - drop * 0.95))
  out.put(seam(), mid, mine)
  const spots = drawn(p)
  return live ? { ...spots, glow: [at(root, [0.25, 0, 1.15]), drawn(q).head] } : spots
}
