import { clamp, ease as smooth } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { assemble, between, type Pose } from '../core/figure.ts'
import { advance, approach, change, ease, gaze, type Puppet } from '../core/puppet.ts'
import { blend, frame } from '../core/rig.ts'
import type { Volumes } from '../core/volume.ts'
import { drawn, type Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { fleshed } from './flesh.ts'
import { stir } from './gait.ts'
import { crawl, crawling } from './prone.ts'
import { hunting, jolt, lunging, worn } from './risen.ts'
import { shapes, type Frame, type Shape } from './shapes.ts'
import { trades } from './trades.ts'
import type { Garb } from './garb.ts'
import { casting, cutOff, stature } from './walker.ts'

// 這う死者。下半身がなく、両肘を交互に送って進む。潜むときは form.hide=1 で体を伏せる。
const legless = ['legs']
const down = (seed: number): Pose['spine'] => [0.02, 0, (trait(seed, 12) - 0.5) * 0.6]
export function crawler(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const { trade, frame: frameOf, variant } = casting(s)
  // 長い裾は切り口を隠すため、上半身の服だけを使う。
  const body: Frame = frameOf === 'maimed' ? 'thin' : frameOf
  const garb: Garb = trades[trade]
  const shape: Shape = shapes[body]
  const size = stature(s, shape) * 0.97
  advance(m, s, seconds, crawling * size, { turning: 5 })
  const dead = s.dead !== undefined
  m.hunt = approach(m.hunt, hunting(s) && !dead ? 1 : 0, 3, m.dt)
  const [wind, fall] = lunging(s.act)
  let pose = crawl(s, m, gaze(m, s), wind, s.act?.name === 'hold' ? 1 : fall)
  if (dead) {
    if (m.mode !== 'dead') {
      m.from = m.last
      m.mode = 'dead'
    }
    const flat: Pose = {
      ...pose,
      hips: [-0.4, 0, 0.1],
      spine: down(s.seed),
      neck: [-0.05, trait(s.seed, 13) - 0.5, (trait(s.seed, 14) - 0.5) * 1.6],
      hands: [
        [0.5, -0.32, 0.04],
        [0.2, 0.42, 0.04],
      ],
    }
    pose = m.from ? between(m.from, flat, smooth(clamp(s.dead! / 0.35))) : flat
  } else {
    if (s.beat && !s.act) {
      const k = smooth(clamp((s.beat - 0.35) / 0.4))
      pose.spine = blend(pose.spine, [-0.62, 0, 0], k)
      pose.neck = blend(pose.neck, [-1.2, 0, 0], k)
    }
    jolt(pose, s, m)
    change(m, s.act?.name ?? 'live', 0.15)
    pose = ease(m, pose)
  }
  if (s.quell !== undefined) pose = stir(pose, s.quell, s.seed)
  const dress = worn(garb.hues[variant]!, s)
  // 天井に張り付く間は上下が逆で、落ちる間に体を返す。
  const up = dead ? 0 : (s.aloft ?? 0),
    over = !up ? 0 : s.form?.['up'] === 1 ? 1 : smooth(clamp(up / 1.4))
  const root = frame(s.x, s.y, s.z + up, m.angle, 0, over * Math.PI, size)
  const lost = [...legless, ...(s.lost ?? [])]
  const p = assemble(out, fleshed(body, trade, variant), dress, root, pose, m.bobs, m.dt, lost)
  cutOff(out, p, dress)
  const spots = drawn(p)
  return spots
}
