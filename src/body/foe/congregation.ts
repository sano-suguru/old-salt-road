import { clamp, ease as smooth, mix } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { advance, approach, gaze, type Puppet } from '../core/puppet.ts'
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
  scaleOf,
  square,
  type Frame,
  type Vec,
} from '../core/rig.ts'
import { trail } from '../core/sway.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Row } from '../motion/curve.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { dressed, pulsing, struck } from './giant/brute.ts'
import { face, limbOf, visage } from './giant/crowd.ts'
import { phased, rung } from './giant/pose.ts'
import { both, memory, planted, tread, type Foot } from './giant/step.ts'
import { arms, clinging, human, wreck } from './giant/congregation.ts'

// 沼の会衆。二本の腕を杖のように突いて、人の山の腰を引きずる。
// form.water が下がるほど体が乾いて縮み、腕が上がらず、裾の手も動かなくなる。
type State = {
  feet: Foot[]
  last: number[]
  from: number[]
  mode: string
  since: number
  water: number
  heave: number
}
const recall = memory((): State => ({
  feet: [],
  last: [],
  from: [],
  mode: '',
  since: -9,
  water: -1,
  heave: 0,
}))
// 前へ倒す、右へ傾ける、右へ回す、高さ、左手 x y z、左手を地面から離す度合い、右手 x y z、離す度合い、指の開き、頭の騒ぎ、裂け目
const rest = [0.24, 0, 0, 0, 2.78, -2.58, 0.56, 0, 2.59, 2.58, 0.56, 0, 0.45, 0.15, 0.2]
const acts: Record<string, readonly Row[]> = {
  slam: [
    [0, ...rest],
    [0.35, 0.42, 0, 0, -0.42, 2.04, -2.58, 0.56, 0.6, 2.04, 2.58, 0.56, 0.6, 0.2, 0.3, 0],
    [0.78, -0.42, 0, 0, 0.77, 0.74, -1.46, 9.25, 1, 0.56, 1.46, 9.44, 1, 1, 0.8, 0.08],
    [0.94, -0.52, 0, 0, 0.85, 0.09, -1.38, 9.44, 1, -0.09, 1.38, 9.62, 1, 1, 0.95, 0.1],
    [1.12, 0.78, 0, 0, -0.59, 5, -0.95, 0.59, 1, 5.09, 1.03, 0.59, 1, 0.7, 1, 0],
    [2, 0.8, 0.04, 0, -0.71, 4.9, -1.03, 0.56, 1, 5, 1.12, 0.56, 1, 0.6, 0.4, 0],
    [2.5, 0.55, 0, 0, -0.34, 3.89, -1.89, 0.74, 0.8, 3.89, 1.89, 0.74, 0.8, 0.4, 0.2, 0],
    [3, ...rest],
  ],
  // 両手を壁に当て、二度押してから、体ごと倒れ込む。
  ram: [
    [0, ...rest],
    [0.2, -0.2, 0, 0, 0.35, 2.2, -1.9, 4.6, 1, 2.2, 1.9, 4.9, 1, 0.9, 0.4, 0],
    [0.34, 0.3, 0.05, 0, 0.1, 3.6, -1.7, 4.4, 1, 3.6, 1.7, 4.8, 1, 0.9, 0.7, 0],
    [0.52, -0.22, -0.05, 0, 0.4, 2.6, -1.8, 4.6, 1, 2.6, 1.8, 5, 1, 0.9, 0.5, 0],
    [0.66, 0.36, 0.04, 0, 0.1, 3.8, -1.7, 4.3, 1, 3.8, 1.7, 4.6, 1, 0.9, 0.8, 0],
    [0.92, -0.45, 0, 0, 0.7, 1, -1.6, 8.6, 1, 0.9, 1.7, 8.9, 1, 1, 0.9, 0.1],
    [1.1, 0.72, 0, 0, -0.3, 5, -1.1, 2.4, 1, 5.1, 1.2, 2.4, 1, 0.7, 1, 0],
    [2, 0.6, 0.04, 0, -0.4, 4.8, -1.2, 2.2, 1, 4.9, 1.3, 2.2, 1, 0.6, 0.5, 0],
    [3, ...rest],
  ],
  // 右手を大きく開いて後ろへ引き、地面すれすれを掻き集めて握る。
  grasp: [
    [0, ...rest],
    [0.65, 0.12, 0.22, 0.6, 0.09, 2.96, -2.24, 0.56, 0, -1.67, 4.3, 3.15, 1, 1.15, 0.5, 0],
    [0.92, 0.1, 0.26, 0.72, 0.14, 2.96, -2.24, 0.56, 0, -2.22, 4.21, 3.33, 1, 1.25, 0.6, 0],
    [1.35, 0.55, 0, -0.1, -0.34, 2.96, -2.24, 0.56, 0, 4.62, 2.06, 0.93, 1, 1.0, 0.8, 0],
    [2, 0.5, -0.12, -0.6, -0.26, 2.96, -2.24, 0.56, 0, 3.89, -1.2, 1.29, 1, -0.35, 0.6, 0],
    [2.4, 0.2, -0.05, -0.3, 0.09, 2.78, -2.41, 0.56, 0, 2.41, 0.17, 2.78, 1, -0.4, 0.6, 0],
    [3, ...rest],
  ],
  // 反り返り、全部の頭が上を向いて叫ぶ。
  wail: [
    [0, ...rest],
    [0.6, 0.62, 0, 0, -0.51, 2.22, -2.06, 0.56, 0, 2.22, 2.06, 0.56, 0, 0.1, 0, 0],
    [0.9, 0.66, 0, 0, -0.58, 2.04, -2.06, 0.56, 0.2, 2.04, 2.06, 0.56, 0.2, 0.05, 0, 0],
    [1.2, -0.38, 0, 0, 0.59, 0.93, -4.64, 5, 1, 0.93, 4.64, 5.18, 1, 1.2, 1.2, 0.16],
    [2, -0.34, 0, 0, 0.51, 1.02, -4.64, 4.62, 1, 1.02, 4.64, 4.81, 1, 1.2, 1.2, 0.14],
    [3, ...rest],
  ],
  // 両手を胸に掛け、自分の体を左右へ引き裂いて人をこぼす。
  split: [
    [0, ...rest],
    [0.55, 0.1, 0, 0, 0.17, 2.13, -0.69, 4.44, 1, 2.13, 0.69, 4.44, 1, 0.1, 0.4, 0],
    [0.9, 0.0, 0, 0, 0.31, 2.04, -0.52, 4.53, 1, 2.04, 0.52, 4.53, 1, -0.2, 0.8, 0.12],
    [1.3, 0.12, 0, 0, 0.17, 1.67, -4.3, 3.7, 1, 1.67, 4.3, 3.7, 1, 0.8, 1.2, 0.85],
    [2, 0.35, 0, 0, -0.51, 2.04, -4.13, 1.67, 1, 2.04, 4.13, 1.67, 1, 0.6, 0.9, 1],
    [2.5, 0.5, 0, 0, -0.59, 2.78, -2.75, 0.56, 0.4, 2.78, 2.75, 0.56, 0.4, 0.4, 0.4, 0.5],
    [3, ...rest],
  ],
}
const reeling = [0.62, 0.25, 0.25, -0.68, 3.15, -2.92, 0.56, 0, 2.96, 2.92, 0.56, 0, 0.7, 0.9, 0.25]
const fallen: readonly Row[] = [
  [0.5, -0.1, 0.1, 0.1, 0.34, 1.67, -3.78, 4.07, 1, 1.67, 3.78, 4.44, 1, 1, 1.2, 0.35],
  [1.3, 0.6, 0.1, 0.1, -1.78, 2.96, -3.44, 0.56, 1, 2.78, 3.78, 0.56, 1, 0.8, 0.5, 1.15],
  [1.55, 0.55, 0.08, 0.1, -1.7, 2.96, -3.44, 0.59, 1, 2.78, 3.78, 0.59, 1, 0.8, 0.4, 1.1],
  [2, 0.66, 0.1, 0.1, -2.04, 2.96, -3.44, 0.44, 1, 2.78, 3.78, 0.44, 1, 0.75, 0, 1.25],
]
function pick(s: Subject, m: Puppet, k: State, water: number): number[] {
  const live = s.dead === undefined
  const keys = s.act && acts[s.act.name]
  const mode = !live ? 'dead' : (s.stagger ?? 0) > 0 ? 'reel' : keys ? s.act!.name : 'live'
  if (mode !== k.mode) {
    k.from = k.last
    k.since = k.mode ? m.time : -9
    k.mode = mode
  }
  let to = [...rest]
  if (mode === 'reel') to = [...reeling]
  else if (!live) to = rung(clamp(s.dead!, 0.5, 2), fallen)
  else if (keys) to = rung(phased(s.act!), keys)
  if (live) {
    const dry = 1 - water,
      hush = keys ? 0 : 1
    const breath = Math.sin(m.time * 0.9 + m.seed)
    to[0]! += 0.28 * dry + 0.03 * breath - 0.12 * k.heave * hush
    to[3]! += -1.2 * dry + 0.09 * breath + 0.25 * k.heave
    // 乾くと腕が上がり切らない。
    to[6] = mix(0.56, to[6]!, 1 - 0.5 * dry)
    to[10] = mix(0.56, to[10]!, 1 - 0.5 * dry)
    to[13]! += 0.3 * m.go
    const h = struck(s, 0.5),
      p = pulsing(s) * hush
    to[0]! -= 0.16 * h + 0.2 * p
    to[1]! += 0.12 * h * (m.seed % 2 ? 1 : -1)
    to[13]! += h + p
    to[14]! += 0.12 * h + 0.4 * dry
  }
  const e = smooth(clamp((m.time - k.since) / (mode === 'live' ? 0.4 : 0.2)))
  k.last = k.from.length ? to.map((v, i) => mix(k.from[i]!, v, e)) : to
  return k.last
}
// 頭の付いた場所。half は胴のどちら側か、0は腰の山。
// 屋根の軒先に大きな顔を寄せ、遠くからでも前が分かるようにする。
type Head = {
  half: -1 | 0 | 1
  at: Vec
  way: number
  tilt: number
  kind: number | 'visage'
  size: number
  lit?: true
}
const heads: readonly Head[] = [
  { half: -1, at: [2.0, 0.4, 4.7], way: 0.05, tilt: -0.35, kind: 'visage', size: 4, lit: true },
  { half: 1, at: [1.65, 0.9, 4.5], way: 0.5, tilt: -0.35, kind: 'visage', size: 2.6 },
  { half: -1, at: [1.6, -0.95, 4.55], way: -0.7, tilt: -0.3, kind: 'visage', size: 2.7 },
  { half: 1, at: [1.85, 0.75, 3.7], way: 0.25, tilt: -0.1, kind: 2, size: 2.4, lit: true },
  { half: -1, at: [1.75, -0.7, 3.6], way: -0.45, tilt: -0.05, kind: 'visage', size: 2.1 },
  { half: 1, at: [1.35, 1.35, 3.8], way: 0.9, tilt: -0.1, kind: 1, size: 2 },
  { half: 1, at: [0.2, 2.2, 4.0], way: 1.6, tilt: -0.1, kind: 2, size: 1.8 },
  { half: -1, at: [-0.2, -2.1, 4.05], way: -1.7, tilt: 0, kind: 1, size: 1.8 },
  { half: 1, at: [-1.45, 0.9, 3.9], way: 2.7, tilt: -0.1, kind: 0, size: 1.8 },
  { half: -1, at: [0.75, -1.5, 1.9], way: -0.9, tilt: 0.2, kind: 2, size: 1.7 },
  { half: 1, at: [0.8, 1.45, 1.6], way: 0.8, tilt: 0.2, kind: 0, size: 1.7 },
  { half: 0, at: [1.35, -0.55, 1.35], way: -0.3, tilt: 0.1, kind: 1, size: 1.7 },
]
// 裾から這い出す腕と、背や肩から宙を掻く腕。
const crawlers: readonly { a: number; r: number; z: number }[] = [
  { a: 0.35, r: 1.65, z: 0.75 },
  { a: -0.3, r: 1.7, z: 0.65 },
  { a: 0.95, r: 1.7, z: 0.7 },
  { a: -0.95, r: 1.7, z: 0.8 },
  { a: 1.7, r: 1.75, z: 0.7 },
  { a: -1.65, r: 1.75, z: 0.75 },
  { a: 2.5, r: 2.1, z: 0.55 },
  { a: -2.6, r: 2.2, z: 0.55 },
]
const reaching: readonly { half: -1 | 1; at: Vec; to: Vec; size: number }[] = [
  { half: 1, at: [-0.3, 1.9, 4.1], to: [-0.2, 0.7, 1], size: 1.5 },
  { half: 1, at: [-0.9, 1.4, 4.05], to: [-0.7, 0.2, 1], size: 1.3 },
  { half: -1, at: [-0.6, -1.9, 3.9], to: [-0.5, -0.8, 0.9], size: 1.4 },
  { half: -1, at: [0.6, -1.9, 3.7], to: [1, -0.5, 0.5], size: 1.4 },
  { half: 1, at: [1.0, 1.3, 2.9], to: [1, 0.4, 0.1], size: 1.5 },
  { half: -1, at: [1.0, -1.2, 2.4], to: [1, -0.3, 0.3], size: 1.4 },
  { half: 1, at: [-1.4, 0.8, 2.6], to: [-1, 0.6, 0.2], size: 1.4 },
  { half: -1, at: [-1.6, -0.6, 3.1], to: [-1, -0.3, 0.6], size: 1.4 },
]
const strands: readonly { at: Vec; half: -1 | 1; kind: 'weed' | 'net'; size: number }[] = [
  { half: -1, at: [0.5, -2.2, 3.1], kind: 'weed', size: 2.1 },
  { half: 1, at: [0.6, 2.1, 3.0], kind: 'net', size: 2.4 },
  { half: -1, at: [-1.3, -1.1, 3.0], kind: 'net', size: 2.4 },
  { half: 1, at: [-1.4, 1.1, 2.8], kind: 'weed', size: 2.2 },
  { half: 1, at: [1.2, 0.95, 3.5], kind: 'weed', size: 1.5 },
  { half: -1, at: [1.35, -0.9, 3.6], kind: 'net', size: 1.4 },
]
// 水面の、足元からの高さ。水の中では、手は水面か桟橋を打つ。
const surface = 2.2
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  advance(m, s, seconds, 5, { turning: 1.6 })
  const k = recall(m)
  const level = clamp(s.form?.['water'] ?? 1)
  k.water = k.water < 0 ? level : approach(k.water, level, 1.6, m.dt)
  const water = k.water,
    live = s.dead === undefined
  const size = (0.84 + 0.16 * water) * (s.size ?? 1)
  const q = pick(s, m, k, water)
  const [lean = 0, roll = 0, turn = 0, high = 0] = q
  const [spread, noise, tear] = [q[12]!, q[13]!, q[14]!]
  const look = live && !s.act ? gaze(m, s, 5, 0.9) : (m.look = approach(m.look, 0, 3, m.dt))
  const dress = dressed({ wet: 0.1 + 0.35 * water }, s)
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  // 手が前へ着いた後、体がその手へ引き寄せられる。
  const feet = ([0, 1] as const).map((i): Vec => {
    const side = i ? 1 : -1,
      o = 4 + i * 4
    const home = at(root, [2.87 - 0.2 * i, side * 2.65, 0.6])
    const foot = (k.feet[i] ??= planted(at(root, [2.5 + 0.65 * i, side * 2.6, 0.6])))
    const free = live && (k.feet[1 - i]?.u ?? 1) >= 1 && q[o + 3]! < 0.5
    const spot = tread(foot, home, m, { reach: 1.5 * size, lift: 1.7 * size, time: 1.15 }, free)
    const height = live && water > 0.5 ? Math.max(surface, q[o + 2]!) : q[o + 2]!
    return blend(spot, at(root, [q[o]!, q[o + 1]!, height]), smooth(clamp(q[o + 3]!)))
  })
  const swinging = k.feet.reduce((v, f) => Math.max(v, f.u < 1 ? Math.sin(Math.PI * f.u) : 0), 0)
  k.heave = approach(k.heave, swinging, 7, m.dt)
  const sway = 0.06 * Math.sin(m.phase) * m.go
  const base = chain(root, frame(-0.5, 0, 0, 0, 0.06 * k.heave, sway * 0.6))
  const sunk = live ? 1 - 0.18 * (1 - water) : 0.78
  out.put(wreck('mound'), stretch(base, 1 + (1 - sunk) * 0.4, sunk), dress)
  const trunk = chain(
    base,
    frame(0.3, 0, 2 + high * 0.9, turn + look * 0.35, lean * 0.8, roll + sway),
  )
  const parts = both((i) => {
    const side = i ? 1 : -1
    // 裂ける時は、腰を軸に左右へ倒れる。
    const f = chain(
      trunk,
      frame(0, side * 0.4 * tear, 0, side * 0.35 * tear, 0.1 * tear, side * 0.5 * tear),
    )
    out.put(wreck(side < 0 ? 'halfL' : 'halfR'), f, dress)
    return f
  })
  // 乾くと光も奥へ引く。倒れると見えなくなる。
  if (live)
    out.put(
      wreck('hearth'),
      chain(
        trunk,
        frame(
          0.2 + 0.4 * tear - 0.2 * (1 - water),
          0.05,
          2.4,
          0,
          0,
          0,
          0.8 + 0.2 * water + 0.35 * tear + 0.06 * Math.sin(m.time * 2.4),
        ),
      ),
      dress,
    )
  const on = (half: number) => (half === 0 ? base : parts[half < 0 ? 0 : 1])
  // 背の屋根は胴の動きに遅れて傾ぐ。
  const lag = trail(
    m.bobs,
    'roof',
    chain(parts[0], frame(-0.75, 0.25, 4.1, 0.2, -0.12 - 0.1 * lean, 0.16 + 0.4 * tear, 2)),
    [0, 0, 0],
    [0, 0, 0.7],
    m.dt,
    46,
    6,
    0.12,
  )
  const slid = live ? 0 : clamp((s.dead! - 0.7) / 0.8) ** 2
  // 倒れると、屋根は胴から滑り落ちて地面に刺さる。
  out.put(
    wreck('roof'),
    slid > 0 ? shift(lag, chain(root, frame(-0.6, 3.1, 0.3, 0.7, -0.35, 0.75, 2)), slid) : lag,
    dress,
  )
  out.put(wreck('beam'), chain(parts[1], frame(-0.7, 1.1, 3.6, 0.2, -0.5, 0.5, 1.6)), dress)
  out.put(wreck('beam'), chain(parts[0], frame(-1.1, -0.9, 3.3, 0.9, -0.7, -0.4, 1.4)), dress)
  writhe(out, m, parts, dress, live ? noise : -1)
  const mouths = crowd(out, m, on, dress, { noise, water, live, look })
  fringe(out, s, m, base, dress, size, live ? water : 0)
  for (const [i, w] of strands.entries()) {
    const f = chain(on(w.half), frame(...w.at, i, -lean * 0.8, 0, w.size))
    const from: Vec = [0, 0, 0]
    out.put(wreck(w.kind), trail(m.bobs, `w${i}`, f, from, [0, 0, -1], m.dt, 26, 3.4, 1.1), dress)
  }
  const hands = both((i) =>
    arm(out, s, m, i, parts[i], root, feet[i]!, dress, size, spread, q[7 + i * 4]!),
  )
  const core = at(trunk, [0.9, 0, 2.4])
  const spots: Drawn = {
    head: at(trunk, [1.6, -0.2, 4.7]),
    chest: at(trunk, [0.2, 0, 2.4]),
    hands,
    feet: [at(root, [0.5, -1.4, 0]), at(root, [0.5, 1.4, 0])],
  }
  return live ? { ...spots, glow: tear > 0.2 ? [core, core, ...mouths] : [core, ...mouths] } : spots
}
const shift = (a: Frame, b: Frame, k: number): Frame =>
  square(
    a.map((v, i) => v + (b[i]! - v) * k),
    scaleOf(b),
  )
const stretch = (f: Frame, wide: number, tall: number): Frame =>
  f.map((v, i) => (i < 6 ? v * wide : i < 9 ? v * tall : v))
// 貼り付いた者が一人ずつ身をよじり、手を伸ばす。
function writhe(out: Volumes, m: Puppet, parts: readonly Frame[], dress: Dress, noise: number) {
  const stir = noise < 0 ? 0 : 0.09 + 0.12 * clamp(noise)
  for (const side of [-1, 1] as const)
    for (const [i, h] of clinging[side].entries()) {
      const u = m.time * (0.5 + 0.5 * trait(i, 2)) * (1 + clamp(noise)) + i * 2.4 + side
      const sway = Math.sin(u) * stir,
        push = (0.5 + 0.5 * Math.sin(u * 0.7)) * stir * 0.6
      const f = chain(
        parts[side < 0 ? 0 : 1]!,
        pointing(add(h.p, scaled(h.out, push)), h.out, h.way, h.size),
      )
      out.put(human(h.look), chain(f, frame(0, 0, 0, sway * 0.6, sway, sway * 1.6)), dress)
    }
  for (const [i, h] of reaching.entries()) {
    const f = parts[h.half < 0 ? 0 : 1]!,
      u = m.time * (0.6 + 0.5 * trait(i, 8)) + i * 1.9
    const to = along(f, h.to),
      k = noise < 0 ? 0 : 1
    const dir: Vec = [
      to[0] + 0.3 * k * Math.sin(u),
      to[1] + 0.3 * k * Math.sin(u * 1.3 + 1),
      noise < 0 ? -0.6 : to[2] + 0.35 * Math.sin(u * 0.8) + 0.4 * clamp(noise),
    ]
    out.put(limbOf(), pointing(at(f, h.at), dir, [0, 0, 1], h.size), dress)
  }
}
const scaled = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k, v[2] * k]
type Stir = { noise: number; water: number; live: boolean; look: number }
function crowd(
  out: Volumes,
  m: Puppet,
  on: (half: number) => Frame,
  dress: Dress,
  { noise, live, look }: Stir,
): Vec[] {
  const lit: Vec[] = []
  heads.forEach((h, i) => {
    const t = live ? m.time : 0
    // 頭はばらばらの拍で首を振り、騒ぐほど上を向いて震える。
    const u = t * (0.24 + 0.07 * trait(i, 5)) + trait(m.seed, i + 10)
    const f = u - Math.floor(u)
    const jerk = f < 0.12 ? smooth(f / 0.12) : 1 - smooth(clamp((f - 0.5) / 0.4))
    const way = h.way + (live ? (trait(i, 7) - 0.5) * 1.3 * jerk + look * 0.5 : 0.4)
    const tilt =
      h.tilt - 0.75 * clamp(noise) + 0.06 * noise * Math.sin(t * 24 + i * 2) + (live ? 0 : 0.9)
    const glow = live && (!!h.lit || (i < 6 && noise > 0.7))
    const f0 = chain(
      on(h.half),
      frame(...h.at, way, tilt, 0.3 * Math.sin(i * 2.7) + 0.15 * jerk, h.size),
    )
    out.put(h.kind === 'visage' ? visage(glow) : face(h.kind, glow), f0, dress)
    if (glow && lit.length < 2) lit.push(at(f0, [0.15, 0, 0.06]))
  })
  return lit
}
// 腰の山から出た腕が、地面を掻いて体を送る。
function fringe(
  out: Volumes,
  s: Subject,
  m: Puppet,
  base: Frame,
  dress: Dress,
  size: number,
  stir: number,
) {
  crawlers.forEach((c, i) => {
    const from = at(base, [Math.cos(c.a) * c.r, Math.sin(c.a) * c.r, c.z])
    const beat = m.phase * 2 + i * 1.7,
      twitch = Math.sin(m.time * (1.1 + 0.3 * trait(i, 3)) + i * 2)
    const pull = Math.sin(beat) * 0.3 * m.go * stir
    const up = Math.max(0, Math.cos(beat)) * 0.35 * m.go * stir + 0.16 * Math.max(0, twitch) * stir
    const dir = along(base, [Math.cos(c.a) + pull, Math.sin(c.a) * (1 - 0.2 * m.go), 0])
    const aim: Vec = [dir[0], dir[1], ((-0.42 + up) * (from[2] - s.z)) / 0.75]
    out.put(limbOf(), pointing(from, aim, [0, 0, 1], size * 1.5), dress)
  })
}
// 腕一本と、人の腕でできた五本の指。
function arm(
  out: Volumes,
  s: Subject,
  m: Puppet,
  i: 0 | 1,
  half: Frame,
  root: Frame,
  target: Vec,
  dress: Dress,
  size: number,
  spread: number,
  free: number,
): Vec {
  const side = i ? 1 : -1
  const shoulder = at(half, [0.35, side * 1.75, 3.6])
  const wrist: Vec = [
    target[0],
    target[1],
    Math.max(s.z + 0.8 * size, target[2] + 0.5 * size * (1 - free)),
  ]
  const [elbow, hand] = reach(
    shoulder,
    wrist,
    arms.upper * size,
    arms.fore * size,
    along(root, [-0.7, side, 0.45]),
  )
  const ahead = along(root, [1, 0, 0])
  if (s.lost?.includes(i ? 'armR' : 'armL')) return shoulder
  out.put(wreck('upper'), bone(shoulder, elbow, ahead, size), dress)
  const fore = bone(elbow, hand, ahead, size)
  out.put(wreck('fore'), fore, dress)
  // 指は手首から前へ。地面に着いた手は低く広げる。
  const down = 1 - smooth(clamp(free))
  const wave = Math.sin(m.time * 1.7 + i * 2) * 0.06
  for (let n = 0; n < 5; n++) {
    const thumb = n === 4
    const off = thumb ? side * -1.15 : (n - 1.5) * (0.33 + 0.18 * spread)
    const palm = at(fore, [0.2, thumb ? -0.4 * side : (n - 1.5) * 0.28, -arms.fore - 0.14])
    const flat = along(root, [Math.cos(off), Math.sin(off), 0])
    const reachDown: Vec = along(fore, [
      0.5 + 0.5 * spread,
      Math.sin(off) * 0.8,
      -1.0 * Math.max(0.05, 0.4 + spread * 0.6),
    ])
    const curled: Vec = along(fore, [0.9, Math.sin(off) * 0.3, 0.35])
    const loose = spread < 0.2 ? blend(curled, reachDown, clamp(spread + 0.4) / 0.6) : reachDown
    const dir = blend(loose, [flat[0], flat[1], -0.42 * size], down)
    out.put(
      limbOf(),
      pointing(
        palm,
        [dir[0], dir[1], dir[2] + wave + 0.05 * Math.sin(m.time * 3 + n)],
        [0, 0, 1],
        size * (1.75 + 0.25 * ((n * 2) % 3)),
      ),
      dress,
    )
  }
  return hand
}
export const congregation: Body = {
  draw,
  models: () => [{}, { act: { name: 'wail', t: 1.3, wind: 1, hit: 1, rest: 1 } }],
}
