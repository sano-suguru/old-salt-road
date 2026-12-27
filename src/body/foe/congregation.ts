import { clamp, ease as smooth, mix } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { advance, approach, gaze, type Puppet } from '../core/puppet.ts'
import {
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
import { face, limbOf } from './giant/crowd.ts'
import { phased, rung } from './giant/pose.ts'
import { both, memory, planted, tread, type Foot } from './giant/step.ts'
import { arms, wreck } from './giant/congregation.ts'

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
const rest = [0.24, 0, 0, 0, 1.5, -1.5, 0.3, 0, 1.4, 1.5, 0.3, 0, 0.45, 0.15, 0.2]
const acts: Record<string, readonly Row[]> = {
  slam: [
    [0, ...rest],
    [0.35, 0.42, 0, 0, -0.25, 1.1, -1.5, 0.3, 0.6, 1.1, 1.5, 0.3, 0.6, 0.2, 0.3, 0],
    [0.78, -0.42, 0, 0, 0.45, 0.4, -0.85, 5.0, 1, 0.3, 0.85, 5.1, 1, 1, 0.8, 0.08],
    [0.94, -0.52, 0, 0, 0.5, 0.05, -0.8, 5.1, 1, -0.05, 0.8, 5.2, 1, 1, 0.95, 0.1],
    [1.12, 0.78, 0, 0, -0.35, 2.7, -0.55, 0.32, 1, 2.75, 0.6, 0.32, 1, 0.7, 1, 0],
    [2, 0.8, 0.04, 0, -0.42, 2.65, -0.6, 0.3, 1, 2.7, 0.65, 0.3, 1, 0.6, 0.4, 0],
    [2.5, 0.55, 0, 0, -0.2, 2.1, -1.1, 0.4, 0.8, 2.1, 1.1, 0.4, 0.8, 0.4, 0.2, 0],
    [3, ...rest],
  ],
  // 右手を大きく開いて後ろへ引き、地面すれすれを掻き集めて握る。
  grasp: [
    [0, ...rest],
    [0.65, 0.12, 0.22, 0.6, 0.05, 1.6, -1.3, 0.3, 0, -0.9, 2.5, 1.7, 1, 1.15, 0.5, 0],
    [0.92, 0.1, 0.26, 0.72, 0.08, 1.6, -1.3, 0.3, 0, -1.2, 2.45, 1.8, 1, 1.25, 0.6, 0],
    [1.35, 0.55, 0, -0.1, -0.2, 1.6, -1.3, 0.3, 0, 2.5, 1.2, 0.5, 1, 1.0, 0.8, 0],
    [2, 0.5, -0.12, -0.6, -0.15, 1.6, -1.3, 0.3, 0, 2.1, -0.7, 0.7, 1, -0.35, 0.6, 0],
    [2.4, 0.2, -0.05, -0.3, 0.05, 1.5, -1.4, 0.3, 0, 1.3, 0.1, 1.5, 1, -0.4, 0.6, 0],
    [3, ...rest],
  ],
  // 反り返り、全部の頭が上を向いて叫ぶ。
  wail: [
    [0, ...rest],
    [0.6, 0.62, 0, 0, -0.3, 1.2, -1.2, 0.3, 0, 1.2, 1.2, 0.3, 0, 0.1, 0, 0],
    [0.9, 0.66, 0, 0, -0.34, 1.1, -1.2, 0.3, 0.2, 1.1, 1.2, 0.3, 0.2, 0.05, 0, 0],
    [1.2, -0.38, 0, 0, 0.35, 0.5, -2.7, 2.7, 1, 0.5, 2.7, 2.8, 1, 1.2, 1.2, 0.16],
    [2, -0.34, 0, 0, 0.3, 0.55, -2.7, 2.5, 1, 0.55, 2.7, 2.6, 1, 1.2, 1.2, 0.14],
    [3, ...rest],
  ],
  // 両手を胸に掛け、自分の体を左右へ引き裂いて人をこぼす。
  split: [
    [0, ...rest],
    [0.55, 0.1, 0, 0, 0.1, 1.15, -0.4, 2.4, 1, 1.15, 0.4, 2.4, 1, 0.1, 0.4, 0],
    [0.9, 0.0, 0, 0, 0.18, 1.1, -0.3, 2.45, 1, 1.1, 0.3, 2.45, 1, -0.2, 0.8, 0.12],
    [1.3, 0.12, 0, 0, 0.1, 0.9, -2.5, 2.0, 1, 0.9, 2.5, 2.0, 1, 0.8, 1.2, 0.85],
    [2, 0.35, 0, 0, -0.3, 1.1, -2.4, 0.9, 1, 1.1, 2.4, 0.9, 1, 0.6, 0.9, 1],
    [2.5, 0.5, 0, 0, -0.35, 1.5, -1.6, 0.3, 0.4, 1.5, 1.6, 0.3, 0.4, 0.4, 0.4, 0.5],
    [3, ...rest],
  ],
}
const reeling = [0.62, 0.25, 0.25, -0.4, 1.7, -1.7, 0.3, 0, 1.6, 1.7, 0.3, 0, 0.7, 0.9, 0.25]
const fallen: readonly Row[] = [
  [0.5, -0.1, 0.1, 0.1, 0.2, 0.9, -2.2, 2.2, 1, 0.9, 2.2, 2.4, 1, 1, 1.2, 0.35],
  [1.3, 0.6, 0.1, 0.1, -1.05, 1.6, -2.0, 0.3, 1, 1.5, 2.2, 0.3, 1, 0.8, 0.5, 1.15],
  [1.55, 0.55, 0.08, 0.1, -1.0, 1.6, -2.0, 0.32, 1, 1.5, 2.2, 0.32, 1, 0.8, 0.4, 1.1],
  [2, 0.66, 0.1, 0.1, -1.2, 1.6, -2.0, 0.24, 1, 1.5, 2.2, 0.24, 1, 0.75, 0, 1.25],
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
    to[3]! += -0.85 * dry + 0.05 * breath + 0.12 * k.heave
    // 乾くと腕が上がり切らない。
    to[6] = mix(0.3, to[6]!, 1 - 0.5 * dry)
    to[10] = mix(0.3, to[10]!, 1 - 0.5 * dry)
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
const heads: readonly { half: -1 | 0 | 1; at: Vec; way: number; tilt: number; kind: number }[] = [
  { half: -1, at: [0.42, -0.3, 1.86], way: -0.35, tilt: -0.2, kind: 0 },
  { half: 1, at: [0.55, 0.25, 1.62], way: 0.3, tilt: -0.05, kind: 1 },
  { half: 1, at: [0.15, 0.62, 1.95], way: 0.9, tilt: -0.3, kind: 0 },
  { half: -1, at: [0.62, -0.62, 1.3], way: -0.6, tilt: 0.2, kind: 2 },
  { half: -1, at: [-0.3, -0.95, 1.9], way: -1.6, tilt: -0.1, kind: 1 },
  { half: 1, at: [0.55, 0.78, 1.05], way: 0.8, tilt: 0.25, kind: 0 },
  { half: 1, at: [-0.35, 1.2, 1.75], way: 2.0, tilt: 0, kind: 2 },
  { half: -1, at: [0.72, -0.22, 0.75], way: 0.1, tilt: 0.2, kind: 0 },
  { half: 0, at: [1.0, 0.5, 0.75], way: 0.5, tilt: 0.1, kind: 1 },
  { half: 0, at: [0.8, -0.85, 0.62], way: -0.9, tilt: 0.1, kind: 0 },
  { half: 0, at: [-1.5, 0.5, 0.75], way: 2.7, tilt: 0.2, kind: 2 },
]
// 裾から這い出す腕。
const crawlers: readonly { a: number; r: number; z: number }[] = [
  { a: 0.35, r: 0.95, z: 0.42 },
  { a: -0.3, r: 1.0, z: 0.36 },
  { a: 0.95, r: 1.0, z: 0.4 },
  { a: -0.95, r: 1.0, z: 0.44 },
  { a: 1.7, r: 1.0, z: 0.4 },
  { a: -1.65, r: 1.0, z: 0.42 },
  { a: 2.5, r: 1.25, z: 0.3 },
  { a: -2.6, r: 1.3, z: 0.3 },
]
const strands: readonly { at: Vec; half: -1 | 1; kind: 'weed' | 'net'; size: number }[] = [
  { half: -1, at: [0.3, -1.2, 1.25], kind: 'weed', size: 1.1 },
  { half: 1, at: [0.45, 1.05, 1.2], kind: 'net', size: 1.2 },
  { half: -1, at: [-0.7, -0.6, 1.4], kind: 'net', size: 1.2 },
  { half: 1, at: [-0.7, 0.6, 1.3], kind: 'weed', size: 1.15 },
  { half: 1, at: [0.72, 0.28, 1.15], kind: 'weed', size: 0.8 },
]
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  advance(m, s, seconds, 3, { turning: 2.2 })
  const k = recall(m)
  const level = clamp(s.form?.['water'] ?? 1)
  k.water = k.water < 0 ? level : approach(k.water, level, 1.6, m.dt)
  const water = k.water,
    live = s.dead === undefined
  const size = (0.76 + 0.24 * water) * (s.size ?? 1)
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
    const home = at(root, [1.55 - 0.1 * i, side * 1.55, 0.34])
    const foot = (k.feet[i] ??= planted(at(root, [1.35 + 0.35 * i, side * 1.5, 0.34])))
    const free = live && (k.feet[1 - i]?.u ?? 1) >= 1 && q[o + 3]! < 0.5
    const spot = tread(foot, home, m, { reach: 0.85 * size, lift: 0.8 * size, time: 0.85 }, free)
    return blend(spot, at(root, [q[o]!, q[o + 1]!, q[o + 2]!]), smooth(clamp(q[o + 3]!)))
  })
  const swinging = k.feet.reduce((v, f) => Math.max(v, f.u < 1 ? Math.sin(Math.PI * f.u) : 0), 0)
  k.heave = approach(k.heave, swinging, 7, m.dt)
  const sway = 0.06 * Math.sin(m.phase) * m.go
  const base = chain(root, frame(-0.35, 0, 0, 0, 0.06 * k.heave, sway * 0.6))
  const sunk = live ? 1 - 0.18 * (1 - water) : 0.78
  out.put(wreck('mound'), stretch(base, 1 + (1 - sunk) * 0.4, sunk), dress)
  const trunk = chain(
    base,
    frame(0.15, 0, 1.15 + high * 0.9, turn + look * 0.35, lean * 0.8, roll + sway),
  )
  const parts = both((i) => {
    const side = i ? 1 : -1
    // 裂ける時は、腰を軸に左右へ倒れる。
    const f = chain(
      trunk,
      frame(0, side * (0.05 + 0.22 * tear), 0, side * 0.35 * tear, 0.1 * tear, side * 0.62 * tear),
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
          0.36 + 0.16 * tear - 0.2 * (1 - water),
          0,
          1.02,
          0,
          0,
          0,
          0.6 + 0.3 * water + 0.1 * tear + 0.04 * Math.sin(m.time * 2.4),
        ),
      ),
      dress,
    )
  const on = (half: number) => (half === 0 ? base : parts[half < 0 ? 0 : 1])
  // 背の屋根は胴の動きに遅れて傾ぐ。
  const lag = trail(
    m.bobs,
    'roof',
    chain(parts[0], frame(-0.45, 0.55, 1.78, 0.25, -0.55 - 0.1 * lean, 0.1 + 0.5 * tear, 1.25)),
    [0, 0, 0],
    [0, 0, 0.8],
    m.dt,
    60,
    7,
    0.16,
  )
  const slid = live ? 0 : clamp((s.dead! - 0.7) / 0.8) ** 2
  // 倒れると、屋根は胴から滑り落ちて地面に刺さる。
  out.put(
    wreck('roof'),
    slid > 0 ? shift(lag, chain(root, frame(-1.5, 1.35, 0.35, 0.7, -0.35, 0.75, 1.25)), slid) : lag,
    dress,
  )
  out.put(wreck('beam'), chain(parts[1], frame(-0.5, 0.75, 1.7, 0.2, -0.7, 0.5)), dress)
  out.put(wreck('beam'), chain(parts[0], frame(-0.75, -0.75, 1.5, 0.9, -0.85, -0.5, 0.8)), dress)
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
  const core = at(trunk, [0.35, 0, 0.95])
  const spots: Drawn = {
    head: at(trunk, [0.4, 0, 2]),
    chest: at(trunk, [0.2, 0, 1]),
    hands,
    feet: [at(root, [0.3, -0.8, 0]), at(root, [0.3, 0.8, 0])],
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
    const glow = live && (i % 3 === 0 || noise > 0.7)
    const f0 = chain(
      on(h.half),
      frame(...h.at, way, tilt, 0.3 * Math.sin(i * 2.7) + 0.15 * jerk, 1.55),
    )
    out.put(face(h.kind, glow), f0, dress)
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
    const up = Math.max(0, Math.cos(beat)) * 0.35 * m.go * stir + 0.12 * Math.max(0, twitch) * stir
    const dir = along(base, [Math.cos(c.a) + pull, Math.sin(c.a) * (1 - 0.2 * m.go), 0])
    const aim: Vec = [dir[0], dir[1], ((-0.42 + up) * (from[2] - s.z)) / 0.4]
    out.put(limbOf(), pointing(from, aim, [0, 0, 1], size * 1.25), dress)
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
  const shoulder = at(half, [0.1, side * 1.0, 1.42])
  const wrist: Vec = [
    target[0],
    target[1],
    Math.max(s.z + 0.5 * size, target[2] + 0.3 * size * (1 - free)),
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
    const off = thumb ? side * -1.15 : (n - 1.5) * (0.3 + 0.16 * spread) * 1.1
    const palm = at(fore, [0.12, thumb ? -0.24 * side : (n - 1.5) * 0.17, -arms.fore - 0.08])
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
        size * (1.02 + 0.12 * (n % 2)),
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
