import { clamp, ease as smooth, mix } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { advance, approach, gaze, type Puppet } from '../core/puppet.ts'
import {
  add,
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
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import type { Row } from '../motion/curve.ts'
import type { Subject } from '../subject.ts'
import { leg, throat, wyrm } from './giant/basilisk.ts'
import { dressed, pulsing, struck } from './giant/brute.ts'
import { follow, type Link } from './giant/chain.ts'
import { phased, rung } from './giant/pose.ts'
import { memory, planted, tread, type Foot } from './giant/step.ts'

// バジリスク。六本の脚で這い、背骨と尾は胸の跡をたどって曲がる。喉の袋の明るさで息の前触れを見せる。
// 節の長さは、胸、腹、尾の順。
const bones = [0.82, 0.86, 0.52, 0.48, 0.44, 0.4, 0.34] as const
const girth = [1, 1, 1, 0.86, 0.72, 0.58, 0.48] as const
type Mood = {
  links: Link[]
  feet: Foot[]
  last: number[]
  from: number[]
  mode: string
  since: number
}
const recall = memory((): Mood => ({
  links: [],
  feet: [],
  last: [],
  from: [],
  mode: '',
  since: -9,
}))
// 姿勢の値。首の付け根の上げ、首の曲げ、頭の上げ、左右、顎、袋の膨らみ、袋の光、胸の高さ、前後、尾の曲げ、尾の上げ、横倒し
type Pose = [
  rise: number,
  curl: number,
  nod: number,
  yaw: number,
  gape: number,
  fill: number,
  heat: number,
  high: number,
  lunge: number,
  whip: number,
  hoist: number,
  roll: number,
]
const rest: Pose = [0.5, -0.45, -0.1, 0, 0.12, 1.15, 1, 0, 0, 0, 0, 0]
const acts: Record<string, readonly Row[]> = {
  // 首をS字に引き、袋が膨らんで白く光ってから、頭を突き出して吐く。
  breath: [
    [0, ...rest],
    [0.35, 1.0, -0.5, -0.5, 0, 0.0, 1.15, 1, 0.16, -0.12, 0, 0, 0],
    [0.7, 1.45, -1.15, -0.6, 0, 0.0, 1.5, 2, 0.3, -0.26, 0, 0.1, 0],
    [0.92, 1.6, -1.35, -0.55, 0, 0.05, 1.72, 3, 0.34, -0.34, 0, 0.14, 0],
    [1.06, 0.5, -0.3, -0.25, -0.28, 0.85, 1.6, 3, 0.08, 0.26, 0, 0.1, 0],
    [1.5, 0.42, -0.25, -0.2, 0.05, 0.9, 1.35, 3, 0.05, 0.28, 0, 0.06, 0],
    [2, 0.4, -0.25, -0.2, 0.32, 0.8, 1.0, 2, 0.04, 0.24, 0, 0, 0],
    [2.3, 0.15, -0.3, 0.25, 0.1, 0.4, 0.62, 0, -0.06, 0.06, 0, 0, 0],
    [2.65, 0.2, -0.35, 0.2, 0, 0.32, 0.72, 0, -0.04, 0.02, 0, 0, 0],
    [3, ...rest],
  ],
  // 首を低く縮め、横へ傾けた口を開いて突く。
  bite: [
    [0, ...rest],
    [0.6, 0.75, -1.2, 0.3, 0.3, 0.35, 1.0, 2, -0.05, -0.3, 0, 0, 0],
    [0.88, 0.8, -1.35, 0.3, 0.36, 0.7, 1.1, 3, -0.08, -0.38, 0, 0, 0],
    [1.0, 0.1, 0, 0, 0.05, 1.05, 0.85, 2, -0.02, 0.5, 0, 0, 0],
    [1.35, 0.05, 0, 0.1, -0.05, 0.0, 0.85, 1, -0.06, 0.6, 0, 0, 0],
    [2, 0.1, -0.1, 0.2, -0.2, 0.0, 0.85, 1, -0.06, 0.4, 0, 0, 0],
    [3, ...rest],
  ],
  // 尾を片側へ巻いて持ち上げ、反対側まで薙ぐ。
  tail: [
    [0, ...rest],
    [0.6, 0.35, -0.5, 0, 0.75, 0.15, 0.9, 1, -0.05, 0, 0.42, 0.16, 0],
    [0.9, 0.35, -0.5, 0, 0.95, 0.2, 0.9, 1, -0.08, 0, 0.56, 0.24, 0],
    [1.0, 0.35, -0.5, 0, 0.8, 0.3, 0.9, 1, -0.08, 0, 0.42, 0.14, 0],
    [1.9, 0.35, -0.5, 0, -0.7, 0.3, 0.9, 1, -0.05, 0, -0.6, 0.02, 0],
    [2.3, 0.35, -0.5, 0, -0.5, 0.15, 0.9, 1, -0.03, 0, -0.45, 0, 0],
    [3, ...rest],
  ],
  // 天を向いて鳴く。頭が上がり切っている間、背後が空く。
  cry: [
    [0, ...rest],
    [0.5, 0.2, -0.6, 0.5, 0, 0.05, 1.1, 1, -0.1, -0.1, 0, 0, 0],
    [0.8, 0.15, -0.6, 0.6, 0, 0.05, 1.25, 1, -0.12, -0.14, 0, 0, 0],
    [1.05, 1.5, 0.05, -0.1, 0, 1.0, 1.25, 2, 0.3, -0.1, 0, 0.1, 0],
    [2, 1.55, 0.05, -0.15, 0.1, 1.05, 1.05, 2, 0.32, -0.1, 0, 0.1, 0],
    [2.5, 1.45, 0, -0.1, -0.1, 0.8, 0.8, 1, 0.26, -0.08, 0, 0.05, 0],
    [3, ...rest],
  ],
}
// 腹を床へ下ろし、頭も寝かせて眠る。喉だけが息に合わせて明るむ。
const asleep: Pose = [-0.15, -0.1, 0.12, 0.5, 0.04, 0.9, 0.6, -0.34, -0.04, 0.2, 0, 0.06]
const reeling: Pose = [0.0, -0.1, 0.5, 0.3, 0.4, 0.7, 0, -0.26, -0.05, 0.1, 0, 0.25]
const fallen: readonly Row[] = [
  [0.35, 1.2, -0.3, -0.4, 0.3, 0.9, 1.0, 1, 0.1, -0.1, 0.2, 0.2, 0.1],
  [0.95, 0.0, 0.1, 0.3, 0.45, 0.6, 0.6, 0, -0.3, 0.1, 0.1, 0, 0.8],
  [1.15, 0.05, 0.1, 0.25, 0.45, 0.7, 0.6, 0, -0.26, 0.1, 0.1, 0, 0.72],
  [1.35, -0.12, 0.0, 0.3, 0.5, 0.55, 0.55, 0, -0.32, 0.1, 0.1, 0, 0.8],
]
const lie = 1.35
function pick(s: Subject, m: Puppet, k: Mood): number[] {
  const live = s.dead === undefined
  const keys = s.act && acts[s.act.name]
  const mode = !live ? 'dead' : (s.stagger ?? 0) > 0 ? 'reel' : keys ? s.act!.name : 'live'
  if (mode !== k.mode) {
    k.from = k.last
    k.since = k.mode ? m.time : -9
    k.mode = mode
  }
  let to: number[] = [...rest]
  const naps = live && !keys && !!s.form?.['doze']
  if (naps) to = [...asleep]
  if (mode === 'reel') to = [...reeling]
  else if (keys && live) to = rung(phased(s.act!), keys)
  else if (!live) to = rung(clamp(s.dead!, fallen[0]![0], lie), fallen)
  const t = m.time
  if (live) {
    // 歩く間は頭を低く左右へ振り、舌の代わりに喉の震えで辺りを探る。
    const go = m.go * (keys ? 0 : 1),
      hush = keys ? 0 : naps ? 0.25 : 1
    const breath = Math.sin(t * 1.5 + m.seed)
    to[0]! += hush * (0.04 * breath - 0.2 * go)
    to[2]! += hush * 0.1 * go
    to[3]! += hush * (0.3 * go * Math.sin(m.phase) + 0.22 * (1 - go) * Math.sin(t * 0.6 + m.seed))
    to[5]! += hush * 0.07 * breath
    to[4]! += hush * 0.06 * (1 + Math.sin(t * 2.3))
    if (naps) to[6]! += 0.5 * breath
    if (s.act?.name === 'cry' && to[4]! > 0.6) {
      to[3]! += 0.06 * Math.sin(t * 31)
      to[5]! += 0.08 * Math.sin(t * 27)
    }
    if (s.act?.name === 'breath' && to[6]! > 1.5) to[5]! += 0.03 * Math.sin(t * 40)
    const h = struck(s),
      p = pulsing(s) * hush
    const side = m.seed % 2 ? 1 : -1
    to[0]! += 0.4 * h + 0.35 * p
    to[3]! += 0.5 * h * side
    to[4]! += 0.5 * h + 0.3 * p
    to[7]! -= 0.08 * h
    to[8]! -= 0.12 * h
    to[6]! += p
  }
  const share = clamp((t - k.since) / (mode === 'live' ? 0.35 : mode === 'dead' ? 0.3 : 0.13))
  const e = smooth(share)
  k.last = k.from.length ? to.map((v, i) => mix(k.from[i]!, v, e)) : to
  return k.last
}
const sides = [-1, 1] as const
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = s.size ?? 1
  advance(m, s, seconds, 1.9 * size, { turning: 3 })
  const k = recall(m)
  const live = s.dead === undefined
  const [rise, curl, nod, yaw, gape, fill, heat, high, lunge, whip, hoist, roll] = pick(s, m, k)
  const look = live && !s.act ? gaze(m, s, 6, 1.2) : (m.look = approach(m.look, 0, 4, m.dt))
  const dress: Dress = dressed({}, s)
  const cos = Math.cos(m.angle),
    sin = Math.sin(m.angle)
  const front = { x: s.x + cos * 0.95 * size, y: s.y + sin * 0.95 * size }
  follow(
    k.links,
    front,
    m.angle,
    bones.map((n) => n * size),
    0.55,
  )
  // 背骨は節ごとの向きを足し合わせて並べ、曲げても節の長さを変えない。尾の先ほど大きく振れる。
  const stand = 0.8,
    breath = Math.sin(m.time * 1.5 + m.seed)
  const joints: Vec[] = [
    [
      front.x + cos * lunge! * size,
      front.y + sin * lunge! * size,
      s.z + Math.max(0.32, stand + high! + 0.02 * breath) * size,
    ],
  ]
  bones.forEach((n, i) => {
    const a = k.links[i]!,
      b = k.links[i + 1]!,
      behind = i < 2 ? 0 : (i - 1) / (bones.length - 2)
    const wave = Math.sin(m.phase * 0.5 - i * 0.95) * (0.1 + 0.24 * behind) * m.go
    const idle = live ? Math.sin(m.time * 0.8 - i * 0.7 + m.seed) * 0.11 * behind : 0
    const way =
      Math.atan2(a.y - b.y, a.x - b.x) +
      wave +
      idle +
      whip! * (i < 2 ? 0.12 * i : 0.55 + 0.6 * behind) * (i - 1 > 0 ? i - 1 : 1) * 0.6
    const from = joints[i]!
    const low = s.z + (0.36 * (girth[i + 1] ?? 0.4) - 0.04) * size
    const base =
      i < 1
        ? s.z + stand * size
        : i < 2
          ? s.z + (stand - 0.06) * size
          : from[2] - (0.2 - hoist! * 1.4) * size
    const floor = Math.max(low, high! < -0.1 && i < 2 ? s.z + 0.34 * size : base)
    const down = Math.max(-0.8, Math.min(0.8, (from[2] - floor) / (n * size)))
    const flat = Math.sqrt(1 - down * down) * n * size
    joints.push([
      from[0] - Math.cos(way) * flat,
      from[1] - Math.sin(way) * flat,
      from[2] - down * n * size,
    ])
  })
  const tilt = (i: number) => roll! * (i < 3 ? 1 : 0.5) + 0.05 * Math.sin(m.phase * 0.5 - i) * m.go
  const link = (i: number, scale = 1): Frame => {
    const a = joints[i]!,
      b = joints[i + 1]!
    return chain(
      pointing(a, [a[0] - b[0], a[1] - b[1], a[2] - b[2]]),
      frame(0, 0, 0, 0, 0, tilt(i), scale * size),
    )
  }
  const chest = link(0),
    belly = link(1)
  const swell = 1 + 0.02 * breath
  out.put(wyrm('chest'), chest, dress)
  out.put(wyrm('belly'), chain(belly, frame(0, 0, 0, 0, 0, 0, swell)), dress)
  for (let i = 2; i < bones.length; i++) out.put(wyrm('tail'), link(i, girth[i]), dress)
  out.put(wyrm('club'), chain(link(6), frame(-bones[6], 0, 0)), dress)
  const head = fore(
    out,
    chest,
    dress,
    [rise!, curl!, nod!, yaw! + look * 0.8, gape!, fill!, heat!],
    live,
  )
  const feet = legs(out, s, m, k, dress, chest, belly, size, live)
  const mouth = at(head, [0.8, 0, -0.05])
  const spots: Drawn = {
    head: at(head, [0.3, 0, 0.1]),
    chest: at(chest, [-0.3, 0, 0]),
    hands: [mouth, joints.at(-1)!],
    feet: [feet[0]!, feet[1]!],
  }
  return spots
}
// 首、頭、顎、喉の袋。
function fore(
  out: Volumes,
  chest: Frame,
  dress: Dress,
  [rise, curl, nod, yaw, gape, fill, heat]: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ],
  live: boolean,
) {
  let f = chain(chest, frame(0.12, 0, 0.1, yaw * 0.3, -rise))
  const hung = f
  const n = 3
  for (let i = 0; i < n; i++) {
    const next = chain(f, frame(0.3, 0, 0, (yaw * 0.7) / n, -curl / n))
    out.put(wyrm('neck'), chain(next, frame(0, 0, 0, 0, 0, 0, 1.08 - i * 0.1)), dress)
    f = next
  }
  // 頭は地面に対してほぼ水平に保つ。首の反りと喉の角度は互いに打ち消す。
  const head = chain(f, frame(0.06, 0, 0.02, 0, (rise + curl) * 0.72 + nod))
  out.put(wyrm('skull'), chain(head, frame(0, 0, 0, 0, -gape * 0.35)), dress)
  out.put(wyrm('jaw'), chain(head, frame(0.12, 0, -0.13, 0, gape * 0.65)), dress)
  const spot = blend(at(hung, [0.42, 0, -0.26]), at(head, [0.02, 0, -0.32]), 0.45)
  const way = blend([head[0]!, head[1]!, head[2]!], [hung[0]!, hung[1]!, hung[2]!], 0.5)
  out.put(
    throat(live ? clamp(Math.round(heat), 0, 3) : 0),
    pointing(
      spot,
      way,
      [chest[6]!, chest[7]!, chest[8]!],
      fill * Math.hypot(chest[0]!, chest[1]!, chest[2]!),
    ),
    dress,
  )
  return head
}
// 三対の脚。前と後ろの組を互い違いに運ぶ。
function legs(
  out: Volumes,
  s: Subject,
  m: Puppet,
  k: Mood,
  dress: Dress,
  chest: Frame,
  belly: Frame,
  size: number,
  live: boolean,
): Vec[] {
  const roots = [
    { f: chest, x: -0.2, out: 0.36, ahead: 0.42, wide: 1.02 },
    { f: chest, x: -0.86, out: 0.34, ahead: -0.02, wide: 1.1 },
    { f: belly, x: -0.72, out: 0.34, ahead: -0.42, wide: 1.0 },
  ]
  const spots: Vec[] = []
  roots.forEach((r, i) => {
    for (const j of [0, 1] as const) {
      const side = sides[j],
        n = i * 2 + j
      const root = at(r.f, [r.x, r.out * side, 0.02])
      const [ax, ay] = norm2(r.f)
      const reachOut = r.wide * (live ? 1 : 1.15)
      const home: Vec = [
        at(r.f, [r.x, 0, 0])[0] + (ax * r.ahead - ay * side * reachOut) * size,
        at(r.f, [r.x, 0, 0])[1] + (ay * r.ahead + ax * side * reachOut) * size,
        s.z + 0.08 * size,
      ]
      const foot = (k.feet[n] ??= planted(
        add(home, [(trait(m.seed, n + 20) - 0.5) * 0.2, (trait(m.seed, n + 30) - 0.5) * 0.2, 0]),
      ))
      // 左右と前後の隣が着いている脚だけを上げる。
      const mates = k.feet.filter(
        (_, q) => (q % 2) + (q >> 1) !== j + i && ((q % 2) + (q >> 1) - j - i) % 2 !== 0,
      )
      const free = live && mates.every((f) => f.u >= 1)
      const spot = tread(foot, home, m, { reach: 0.42 * size, lift: 0.3 * size, time: 0.34 }, free)
      const [knee, ankle] = reach(root, spot, leg.long * size, leg.low * size, [
        -ay * side * 0.75 - ax * (i - 1) * 0.3,
        ax * side * 0.75 - ay * (i - 1) * 0.3,
        live ? 1.25 : 0.2,
      ])
      const outward: Vec = [-ay * side, ax * side, 0.4]
      out.put(wyrm('thigh'), bone(root, knee, outward, size), dress)
      const ahead: Vec = [ax * 0.7 - ay * side * 0.7, ay * 0.7 + ax * side * 0.7, 0]
      out.put(wyrm('shank'), bone(knee, ankle, ahead, size), dress)
      spots.push(ankle)
    }
  })
  return spots
}
const norm2 = (f: Frame): readonly [number, number] => {
  const n = Math.hypot(f[0]!, f[1]!) || 1
  return [f[0]! / n, f[1]! / n]
}
export const basilisk: Body = {
  draw,
  models: () =>
    [0, 0.55, 0.92, 2.3].map((t) => ({ act: { name: 'breath', t, wind: 1, hit: 1, rest: 1 } })),
}
