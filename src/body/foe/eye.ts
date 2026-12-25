import { clamp, ease as smooth, mix, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { advance, approach, type Puppet } from '../core/puppet.ts'
import { add, at, bone, chain, frame, sub, type Frame, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Row } from '../motion/curve.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { dressed, pulsing, struck } from './giant-brute.ts'
import { lens, orb, radius } from './giant-eye.ts'
import { phased, rung } from './giant-pose.ts'
import { memory } from './giant-step.ts'

// 城塞の眼。眼窩の床から動かず、眼だけが相手を追う。form.lid はまぶたの開き。
// 眼は滑らかに追わず、止まっては跳ぶ。跳ぶ前に瞳が細くなる。
type State = {
  yaw: number
  pitch: number
  to: [number, number]
  jump: number
  last: number[]
  from: number[]
  mode: string
  since: number
  lid: number
}
const recall = memory((): State => ({
  yaw: 0,
  pitch: 0,
  to: [0, 0],
  jump: 0,
  last: [],
  from: [],
  mode: '',
  since: -9,
  lid: -1,
}))
const centre = 3.2
// まぶたの開き、瞳の太さ、虹彩の光、膨らみ、前への出、上下のずれ、震え、血管の光
const rest = [1, 0.75, 1, 0, 0, 0, 0, 0]
const acts: Record<string, readonly Row[]> = {
  // 目を細めて瞳を絞り、見開いて光を放つ。
  glare: [
    [0, ...rest],
    [0.55, 0.34, 0.4, 1, -0.02, -0.14, 0, 0.1, 0],
    [0.9, 0.24, 0.16, 1, -0.03, -0.2, 0, 0.5, 1],
    [1.06, 1.35, 0.22, 2, 0.05, 0.32, 0, 0.3, 1],
    [2, 1.28, 0.3, 2, 0.04, 0.26, 0, 0.2, 1],
    [2.45, 0.7, 1.1, 0, 0, 0, 0, 0, 0],
    [3, ...rest],
  ],
  blink: [
    [0, ...rest],
    [0.7, 0.8, 0.85, 1, 0, -0.05, 0, 0, 0],
    [1, -0.05, 0.9, 1, -0.02, -0.12, -0.05, 0, 0],
    [2, -0.05, 0.9, 1, -0.02, -0.12, -0.05, 0, 0],
    [2.6, 1.1, 0.6, 1, 0, 0.05, 0, 0, 0],
    [3, ...rest],
  ],
  // 血管が光って眼が膨れ、破れた後にしぼんで半ば閉じる。
  burst: [
    [0, ...rest],
    [0.5, 1.15, 0.5, 1, 0.05, 0.1, 0.05, 0.4, 1],
    [0.94, 1.45, 0.12, 2, 0.15, 0.35, 0.12, 1.2, 1],
    [1.1, 1.3, 1.25, 2, -0.02, -0.1, -0.1, 1, 1],
    [2, 0.5, 1.3, 0, -0.07, -0.16, -0.2, 0.3, 0],
    [2.5, 0.35, 1.2, 0, -0.06, -0.12, -0.16, 0, 0],
    [3, ...rest],
  ],
}
const reeling = [0.4, 1.25, 0, -0.02, -0.15, -0.08, 0.3, 0]
const dead: readonly Row[] = [
  [0.3, 1.45, 0.2, 2, 0.12, 0.3, 0.1, 1.2, 1],
  [0.7, 1.3, 1.3, 0, -0.05, 0, -0.1, 0.5, 0],
  [2.2, 0.42, 1.35, 0, -0.16, -0.1, -0.5, 0, 0],
  [2.6, 0.38, 1.35, 0, -0.15, -0.1, -0.47, 0, 0],
  [3, 0.36, 1.35, 0, -0.17, -0.1, -0.52, 0, 0],
]
function pick(s: Subject, m: Puppet, k: State): number[] {
  const live = s.dead === undefined
  const keys = s.act && acts[s.act.name]
  const mode = !live ? 'dead' : (s.stagger ?? 0) > 0 ? 'reel' : keys ? s.act!.name : 'live'
  if (mode !== k.mode) {
    k.from = k.last
    k.since = k.mode ? m.time : -9
    k.mode = mode
  }
  let to = [...rest]
  if (!live) to = rung(clamp(s.dead!, 0.3, 3), dead)
  else if (mode === 'reel') to = [...reeling]
  else if (keys) to = rung(phased(s.act!), keys)
  if (live) {
    const t = m.time
    // 時々まぶたが重く落ちかける。
    const drowse = keys ? 0 : clamp(Math.sin(t * 0.53 + m.seed) * 6 - 5.3)
    to[0]! *= mix(1, 0.45, drowse)
    to[0]! += 0.03 * Math.sin(t * 1.1)
    to[1]! += 0.08 * Math.sin(t * 1.7) * (keys ? 0.3 : 1)
    const h = struck(s, 0.5),
      p = pulsing(s) * (keys ? 0 : 1)
    to[0]! -= 0.8 * h
    to[4]! -= 0.15 * h
    to[6]! += 0.6 * h
    to[3]! += 0.03 * p
    to[7]! += p
  }
  const e = smooth(clamp((m.time - k.since) / (mode === 'live' ? 0.3 : 0.12)))
  k.last = k.from.length ? to.map((v, i) => mix(k.from[i]!, v, e)) : to
  return k.last
}
// 視線。小さなずれは溜めておき、まとめて跳んで合わせる。
function aim(s: Subject, m: Puppet, k: State, lazy: boolean) {
  let yaw = 0,
    pitch = 0.18
  if (s.look) {
    const dx = s.look.x - s.x,
      dy = s.look.y - s.y
    yaw = wrap(Math.atan2(dy, dx) - m.angle)
    pitch = Math.atan2(s.z + centre - s.look.z - 1.2, Math.max(1, Math.hypot(dx, dy)))
  } else if (s.dead === undefined) {
    // 相手がいない時は、間を置いて違う所を見る。
    const n = Math.floor(m.time * 0.62 + trait(m.seed, 2))
    yaw = (trait(m.seed + n, 5) - 0.5) * 1.1
    pitch = 0.1 + trait(m.seed + n, 6) * 0.35
  }
  yaw = clamp(yaw, -0.95, 0.95)
  pitch = clamp(pitch, -0.3, 0.75)
  const off = Math.hypot(yaw - k.to[0], pitch - k.to[1])
  if (off > 0.14 || k.mode === '') {
    k.to = [yaw, pitch]
    k.jump = m.time
  }
  const rate = lazy ? 2.5 : 16
  k.yaw = approach(k.yaw, k.to[0], rate, m.dt)
  k.pitch = approach(k.pitch, k.to[1], rate, m.dt)
}
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = s.size ?? 1
  advance(m, s, seconds, 1, { turning: 6 })
  const k = recall(m)
  const live = s.dead === undefined
  const first = k.mode === ''
  const q = pick(s, m, k)
  const [open = 1, wide = 1, heat = 0, swell = 0, out0 = 0, sink = 0, shake = 0, veins = 0] = q
  aim(s, m, k, s.act?.name === 'glare')
  if (first) {
    k.yaw = k.to[0]
    k.pitch = k.to[1]
  }
  const want = clamp(s.form?.['lid'] ?? 1)
  k.lid = k.lid < 0 ? want : approach(k.lid, want, 5, m.dt)
  const dress = dressed({ wet: 0 }, s)
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const t = m.time
  const quiver = (n: number) => 0.035 * shake * Math.sin(t * (31 + n * 7) + n)
  const pulse = 1 + swell + (live ? 0.008 * Math.sin(t * 1.4) : 0)
  // 死んだ眼は、張りを失って床へ垂れる。
  const slump = live ? 0 : clamp(-sink * 1.6)
  const eye = chain(
    root,
    frame(out0 + quiver(1), quiver(2), centre + sink + quiver(3) - 0.5 * slump),
  )
  out.put(
    orb('socket'),
    chain(root, frame(0, 0, 0, 0.3, 0, 0, 1 + 0.01 * Math.sin(t * 1.4))),
    dress,
  )
  tethers(out, m, root, eye, dress, size)
  const globe = squash(
    chain(eye, frame(0, 0, 0, k.yaw, k.pitch, 0, pulse)),
    1 + 0.12 * slump,
    1 - 0.3 * slump,
  )
  out.put(orb('rear'), globe, dress)
  out.put(orb(live && veins > 0.5 ? 'swollen' : 'front'), globe, dress)
  // 虹彩は +z が表なので、前へ向けて寝かせる。
  const face = chain(globe, [0, 1, 0, 0, 0, 1, 1, 0, 0, radius * 0.81, 0, 0])
  out.put(lens(live ? clamp(Math.round(heat), 0, 2) : 0), face, dress)
  const slit = chain(face, frame(0, 0, 0.27))
  out.put(
    orb('pupil'),
    slit.map((v, i) => (i < 3 ? v * Math.max(0.12, wide) : i < 6 ? v * (0.9 + 0.12 * wide) : v)),
    dress,
  )
  if (live) {
    // 眼が動いても、映り込みは上に残る。
    const spot = at(face, [-0.55 - k.yaw * 0.4, 0.62 + k.pitch * 0.5, 0.3])
    out.put(orb('glint'), [...face.slice(0, 9), ...spot], dress)
  }
  // まぶたは横軸で回す。視線の上下に少し付いて動く。
  const gap = Math.max(-0.03, open * mix(0.02, 1, k.lid))
  const roll = 0.08 + 0.02 * Math.sin(t * 0.7)
  const top = 0.06 - gap * 0.92 + k.pitch * 0.35 * clamp(gap),
    low = 0.06 + gap * 0.62 + k.pitch * 0.25 * clamp(gap)
  const lids = squash(
    chain(eye, frame(0, 0, 0, k.yaw * 0.35, 0, roll, 1 + swell * 0.8)),
    1 + 0.12 * slump,
    1 - 0.3 * slump,
  )
  out.put(orb('cover'), chain(lids, frame(0, 0, 0, 0, top)), dress)
  out.put(orb('cover'), chain(lids, frame(0, 0, 0, 0, low, Math.PI)), dress)
  // 眼窩の骨は動かない。左上の一片は欠けている。
  for (const [a, broad, x, flip] of ledge)
    out.put(
      orb('rim'),
      chain(chain(root, frame(x, 0, centre, 0, 0, a)), frame(0, 0, 0, flip)).map((v, i) =>
        i < 3 ? v * broad : v,
      ),
      dress,
    )
  const spot = at(globe, [radius + 0.1, 0, 0])
  const spots: Drawn = {
    head: spot,
    chest: at(eye, [0, 0, 0]),
    hands: [at(eye, [1, -2.2, 0]), at(eye, [1, 2.2, 0])],
    feet: [at(root, [1, -1, 0]), at(root, [1, 1, 0])],
  }
  return live && gap > 0.12 ? { ...spots, glow: heat > 1.4 ? [spot, spot, spot] : [spot] } : spots
}
// 骨の輪の並び。床に埋まる下側は省く。
const ledge = [-2.3, -1.75, -1.12, -0.55, 0.62, 1.2, 1.85, 2.4].map(
  (a, i) =>
    [
      a,
      1 + 0.35 * Math.sin(i * 2.3),
      -0.75 - 0.12 * Math.sin(i * 1.7),
      i === 1 || i === 4 || i === 7 ? Math.PI : 0,
    ] as const,
)
const squash = (f: Frame, wide: number, tall: number): Frame =>
  f.map((v, i) => (i > 8 ? v : i % 3 === 2 ? v * tall : v * wide))
// 後ろと上の壁へ張った管。眼が動くと付け根だけが引かれる。
const anchors: readonly { to: Vec; from: Vec; r: number }[] = [
  { from: [-2.1, 0.2, 0.3], to: [-4.1, 0.3, 4.3], r: 1.9 },
  { from: [-1.5, -1.5, 0.9], to: [-3.4, -2.9, 5.2], r: 1.1 },
  { from: [-1.4, 1.5, 1.1], to: [-3.1, 3.1, 5.4], r: 1.2 },
  { from: [-1.0, -2.1, -0.4], to: [-2.5, -3.5, 1.4], r: 0.95 },
  { from: [-1.1, 2.0, -0.5], to: [-2.7, 3.6, 1.7], r: 0.9 },
  { from: [-0.6, -0.4, 2.35], to: [-2.0, -0.8, 6.0], r: 1.0 },
]
function tethers(out: Volumes, m: Puppet, root: Frame, eye: Frame, dress: Dress, size: number) {
  anchors.forEach((a, i) => {
    const from = at(eye, a.from),
      to = at(root, a.to)
    const mid: Vec = add(
      [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
      [0, 0, (-0.35 + 0.04 * Math.sin(m.time * 1.3 + i * 2)) * size],
    )
    for (const [p, q, r, name] of [
      [from, mid, a.r, 'nerve'],
      [mid, to, a.r * 0.95, 'claw'],
    ] as const) {
      const n = Math.hypot(...sub(p, q))
      const f = bone(p, q, [0.2, 0.9, 0.3])
      out.put(
        orb(name),
        f.map((v, j) => (j < 6 ? v * r * size : j < 9 ? v * n * 1.04 : v)),
        dress,
      )
    }
  })
}
export const eye: Body = {
  draw,
  models: () => [{}, { act: { name: 'glare', t: 1.5, wind: 1, hit: 1, rest: 1 } }, { dead: 2 }],
}
