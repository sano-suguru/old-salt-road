import { clamp, mix } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Pose } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { add, at, bone, chain, frame, type Vec } from '../core/rig.ts'
import { trail } from '../core/sway.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import { stride } from '../motion/step.ts'
import type { Subject } from '../subject.ts'
import { brute, lamps, type Shown } from './giant-brute.ts'
import { mirrored, type Key } from './giant-pose.ts'
import { snapped, trollBuild, trophy, type Trophy } from './giant-troll.ts'

// トロール。右腕の岩塊の重さで傾き、一歩ごとに肩から落ちるように歩く。
// throw は form.toX, form.toY（世界座標）へ瓦礫を投げる。
const { hip } = trollBuild.bones
const cycle = 1.75
const hides = [0x6b6a66, 0x5e6668, 0x74695e]
const stand: Vec = [0.34, -0.5, 0.3]
function stance(m: Puppet, turn: number): Pose {
  const { phase, go, time: t } = m
  const u = Math.sin(phase),
    w = Math.cos(phase)
  const beat = phase / Math.PI,
    since = beat - Math.floor(beat)
  // 着いた足へ体重が落ちる瞬間だけ深く沈み、次の一歩の前に伸びる。
  const thud = Math.exp(-since * 5) * go,
    heave = Math.sin(Math.PI * clamp((since - 0.45) / 0.55)) * go
  const l = stride(phase + Math.PI, cycle * 0.6, 0.17, 0.62),
    r = stride(phase, cycle * 0.6, 0.12, 0.62)
  const breath = Math.sin(t * 1.3 + m.seed),
    shift = Math.sin(t * 0.45 + m.seed) * (1 - go)
  return {
    hips: [-0.05, 0.07 * u * go + 0.03 * shift, hip - 0.05 - 0.08 * thud + 0.02 * heave],
    hipTurn: [0.12, -0.12 * u * go - 0.03 * shift, 0.2 * w * go],
    face: 0.2 * w * go,
    spine: [
      0.42 + 0.03 * breath + 0.16 * thud - 0.08 * heave,
      0.1 + 0.13 * u * go + 0.03 * shift,
      -0.26 * w * go,
    ],
    neck: [-0.86 + 0.05 * breath - 0.12 * thud, -0.1 - 0.1 * u * go, turn * 0.8],
    feet: [
      [mix(0.12, l[0], go), -0.24, 0.12 + l[1] * go],
      [mix(-0.08, r[0], go), 0.24, 0.12 + r[1] * go],
    ],
    toes: [
      [l[2] * 0.6 * go, 0, -0.25],
      [r[2] * 0.6 * go, 0, 0.3],
    ],
    // 右の岩塊は地面すれすれを振り子のように動く。
    hands: [
      [stand[0] - 0.3 * u * go, stand[1] - 0.02 * breath, stand[2] + 0.1 * Math.abs(u) * go],
      [0.2 + 0.36 * u * go, 0.6, 0.26 + 0.05 * thud - 0.02 * breath],
    ],
    elbows: [
      [-0.7, -1, 0.1],
      [-0.7, 1, 0.1],
    ],
    knees: [
      [1, -0.45, 0],
      [1, 0.45, 0],
    ],
    grip: [false, false],
    skirt: 0,
    lock: 0,
  }
}
const slam: Key[] = [
  { t: 0 },
  { t: 0.3, hips: [-0.05, 0.02, -0.1], spine: [0.15, 0.1, 0.3], right: [-0.1, 0.72, 0.4] },
  {
    // 両腕を頭の上で組み、背を反らせて止まる。
    t: 0.68,
    hips: [-0.14, 0, 0.03],
    turn: [-0.3, 0, 0],
    spine: [-0.72, 0, 0],
    neck: [0.15, 0, 0],
    left: [-0.12, -0.2, 1.92],
    right: [-0.16, 0.2, 1.95],
    footL: [0.2, -0.26, 0.12],
    footR: [-0.22, 0.28, 0.12],
    elbows: [
      [0.4, -1, 0.3],
      [0.4, 1, 0.3],
    ],
  },
  {
    t: 0.88,
    hips: [-0.18, 0, 0.05],
    turn: [-0.36, 0, 0],
    spine: [-0.86, 0, 0],
    neck: [0.25, 0, 0],
    left: [-0.3, -0.18, 1.88],
    right: [-0.36, 0.2, 1.9],
    footL: [0.24, -0.26, 0.2],
    footR: [-0.22, 0.28, 0.12],
    elbows: [
      [0.4, -1, 0.3],
      [0.4, 1, 0.3],
    ],
  },
  {
    t: 1.12,
    hips: [0.2, 0, -0.26],
    turn: [0.35, 0, 0],
    spine: [0.5, 0, 0],
    neck: [-0.25, 0, 0],
    left: [0.98, -0.16, 0.18],
    right: [1.02, 0.16, 0.2],
    footL: [0.4, -0.28, 0.12],
    footR: [-0.22, 0.28, 0.12],
  },
  {
    t: 2.0,
    hips: [0.2, 0, -0.29],
    turn: [0.35, 0, 0],
    spine: [0.56, 0, 0],
    neck: [-0.2, 0.1, 0],
    left: [0.96, -0.18, 0.17],
    right: [1.02, 0.18, 0.19],
    footL: [0.4, -0.28, 0.12],
    footR: [-0.22, 0.28, 0.12],
  },
  {
    t: 2.45,
    hips: [0.12, 0, -0.16],
    turn: [0.2, 0, 0],
    spine: [0.36, 0.05, -0.1],
    left: [0.7, -0.36, 0.2],
    right: [0.86, 0.34, 0.2],
    footL: [0.34, -0.27, 0.12],
    footR: [-0.16, 0.27, 0.12],
  },
  { t: 3 },
]
const sweep: Key[] = [
  { t: 0 },
  {
    t: 0.6,
    hips: [-0.06, 0.1, -0.06],
    turn: [0, 0.1, 0.35],
    spine: [-0.1, 0.24, 0.75],
    neck: [0.05, -0.1, -0.7],
    left: [0.45, 0.1, 0.72],
    right: [-0.55, 0.78, 0.62],
    footL: [0.3, -0.2, 0.12],
    footR: [-0.2, 0.32, 0.12],
  },
  {
    t: 0.86,
    hips: [-0.08, 0.12, -0.1],
    turn: [0, 0.12, 0.42],
    spine: [-0.1, 0.3, 0.92],
    neck: [0.05, -0.12, -0.9],
    left: [0.42, 0.16, 0.72],
    right: [-0.68, 0.7, 0.66],
    footL: [0.32, -0.2, 0.12],
    footR: [-0.2, 0.32, 0.12],
  },
  {
    t: 1.3,
    hips: [0.12, 0, -0.14],
    turn: [0.05, 0, -0.1],
    spine: [0.22, 0, -0.2],
    neck: [0, 0, 0.1],
    left: [0.0, -0.72, 0.6],
    right: [1.15, 0.2, 0.42],
    footL: [0.34, -0.22, 0.12],
    footR: [-0.12, 0.32, 0.12],
  },
  {
    t: 1.75,
    hips: [0.1, -0.1, -0.12],
    turn: [0.05, -0.1, -0.45],
    spine: [0.2, -0.2, -0.95],
    neck: [0, 0.1, 0.8],
    left: [-0.3, -0.72, 0.7],
    right: [0.55, -0.78, 0.5],
    footL: [0.34, -0.22, 0.12],
    footR: [-0.02, 0.32, 0.12],
  },
  {
    t: 2.25,
    hips: [0.06, -0.1, -0.1],
    turn: [0.05, -0.1, -0.4],
    spine: [0.26, -0.24, -0.85],
    neck: [0, 0.1, 0.6],
    left: [-0.1, -0.7, 0.5],
    right: [0.55, -0.62, 0.3],
    footL: [0.3, -0.22, 0.12],
    footR: [-0.02, 0.32, 0.12],
  },
  { t: 3 },
]
// 足元の瓦礫をすくい上げ、肩越しに投げる。
const hurl: Key[] = [
  { t: 0 },
  {
    t: 0.32,
    hips: [0.06, -0.04, -0.28],
    turn: [0.3, 0, -0.1],
    spine: [0.4, -0.2, -0.25],
    neck: [-0.2, 0, 0.2],
    left: [0.62, -0.5, 0.2],
  },
  {
    t: 0.68,
    hips: [-0.1, -0.02, 0],
    turn: [-0.2, -0.05, -0.35],
    spine: [-0.5, -0.1, -0.6],
    neck: [0.2, 0, 0.8],
    left: [-0.42, -0.62, 1.55],
    right: [0.62, 0.42, 0.7],
    footL: [-0.14, -0.28, 0.12],
    footR: [0.24, 0.26, 0.12],
  },
  {
    t: 0.86,
    hips: [-0.14, -0.02, 0.0],
    turn: [-0.24, -0.05, -0.42],
    spine: [-0.6, -0.12, -0.72],
    neck: [0.25, 0, 0.95],
    left: [-0.56, -0.58, 1.5],
    right: [0.7, 0.36, 0.8],
    footL: [-0.14, -0.28, 0.12],
    footR: [0.3, 0.26, 0.18],
  },
  {
    t: 1.0,
    hips: [0.12, 0, -0.06],
    turn: [0.15, 0, 0.2],
    spine: [0.2, 0.05, 0.4],
    neck: [0, 0, -0.3],
    left: [0.85, -0.14, 1.3],
    right: [-0.1, 0.72, 0.5],
    footL: [-0.12, -0.28, 0.14],
    footR: [0.36, 0.26, 0.12],
  },
  {
    t: 1.6,
    hips: [0.16, 0, -0.14],
    turn: [0.25, 0, 0.3],
    spine: [0.45, 0.1, 0.6],
    left: [0.75, 0.2, 0.45],
    right: [-0.3, 0.7, 0.5],
    footL: [-0.1, -0.28, 0.14],
    footR: [0.36, 0.26, 0.12],
  },
  { t: 3 },
]
// 戸や橋へ肩から寄りかかり、体重で押し破る。
const push: Key[] = [
  { t: 0 },
  {
    t: 0.7,
    hips: [-0.18, 0, -0.12],
    turn: [-0.05, 0, 0.15],
    spine: [-0.18, 0, 0.2],
    neck: [0.4, 0, 0],
    left: [0.3, -0.34, 1.05],
    right: [0.18, 0.42, 1.0],
    footL: [0.18, -0.24, 0.12],
    footR: [-0.32, 0.28, 0.12],
  },
  {
    t: 0.9,
    hips: [-0.22, 0, -0.16],
    turn: [-0.05, 0, 0.18],
    spine: [-0.22, 0, 0.25],
    neck: [0.5, 0, 0],
    left: [0.22, -0.36, 1.05],
    right: [0.1, 0.44, 1.0],
    footL: [0.18, -0.24, 0.12],
    footR: [-0.32, 0.28, 0.12],
  },
  {
    t: 1.15,
    hips: [0.24, 0, -0.14],
    turn: [0.35, 0, 0],
    spine: [0.05, 0, 0],
    neck: [0.3, 0, 0],
    left: [1.02, -0.3, 1.0],
    right: [1.0, 0.34, 0.92],
    footL: [0.3, -0.24, 0.12],
    footR: [-0.42, 0.28, 0.16],
  },
  {
    t: 2.0,
    hips: [0.28, 0, -0.16],
    turn: [0.4, 0, 0],
    spine: [0.08, 0, 0],
    neck: [0.3, 0.1, 0],
    left: [1.04, -0.32, 0.94],
    right: [1.02, 0.36, 0.86],
    footL: [0.3, -0.24, 0.12],
    footR: [-0.42, 0.28, 0.18],
  },
  { t: 3 },
]
const acts = { slam, sweep, throw: hurl, push }
const turned = Object.fromEntries(Object.entries(acts).map(([k, v]) => [k, mirrored(v)]))
const kneel: Omit<Key, 't'> = {
  hips: [-0.02, 0, -0.34],
  turn: [0.1, 0, 0],
  spine: [0.42, 0.05, 0.1],
  neck: [0.1, 0.2, 0],
  left: [0.62, -0.38, 0.22],
  right: [0.5, 0.52, 0.22],
  footL: [-0.42, -0.24, 0.12],
  footR: [-0.12, 0.26, 0.12],
}
const fall: Key[] = [
  { t: 0 },
  { ...kneel, t: 0.45 },
  { ...kneel, t: 0.75, hips: [0.02, 0, -0.33], spine: [0.2, 0.1, 0.1], neck: [-0.5, 0.2, 0] },
  {
    t: 1.25,
    hips: [0.02, 0, hipDown(0.26)],
    turn: [1.15, 0.14, 0],
    spine: [0.12, 0.05, 0.1],
    neck: [-0.1, 0.5, 0.5],
    left: [1.18, -0.6, 0.13],
    right: [0.5, 0.86, 0.22],
    footL: [-0.62, -0.3, 0.12],
    footR: [-0.56, 0.34, 0.12],
  },
  {
    t: 1.42,
    hips: [0.02, 0, hipDown(0.29)],
    turn: [1.1, 0.14, 0],
    spine: [0.08, 0.05, 0.1],
    neck: [-0.15, 0.5, 0.5],
    left: [1.18, -0.6, 0.15],
    right: [0.5, 0.86, 0.22],
    footL: [-0.62, -0.3, 0.12],
    footR: [-0.56, 0.34, 0.12],
  },
  {
    t: 1.6,
    hips: [0.02, 0, hipDown(0.25)],
    turn: [1.16, 0.14, 0],
    spine: [0.14, 0.05, 0.1],
    neck: [-0.05, 0.55, 0.5],
    left: [1.18, -0.6, 0.13],
    right: [0.5, 0.86, 0.22],
    footL: [-0.62, -0.3, 0.12],
    footR: [-0.56, 0.34, 0.12],
  },
]
function hipDown(z: number) {
  return z - hip + 0.05
}
// 食い込んだ持ち物。place は胴の座標で、個体ごとにいくつか欠ける。
const worn: readonly { item: Trophy; at: Vec; turn: Vec; size?: number }[] = [
  { item: 'wheel', at: [-0.3, -0.2, 0.68], turn: [-0.35, -0.5, 0.5] },
  { item: 'pike', at: [-0.18, 0.24, 0.62], turn: [-0.5, 0.32, 0.2] },
  { item: 'targe', at: [-0.14, 0.44, 0.52], turn: [-0.5, 0.9, 0.2] },
  { item: 'pike', at: [-0.3, 0.02, 0.6], turn: [-0.95, -0.2, 1.4], size: 0.78 },
]
function trinkets(out: Volumes, s: Subject, m: Puppet, { p, dress }: Shown) {
  worn.forEach((w, i) => {
    if (i > 0 && trait(s.seed, 40 + i) < 0.3) return
    const tilt = (trait(s.seed, 50 + i) - 0.5) * 0.4
    out.put(
      trophy(w.item),
      chain(p.torso, frame(...w.at, w.turn[2], w.turn[0] + tilt, w.turn[1] + tilt, w.size ?? 1)),
      dress,
    )
  })
  const hung = chain(p.torso, frame(0.2, -0.32, 0.3, 0, -0.5))
  out.put(
    trophy('lamp'),
    trail(m.bobs, 'lamp', hung, [0, 0, 0], [0, 0, -0.4], m.dt, 45, 3, 1.2),
    dress,
  )
}
function rubble(out: Volumes, s: Subject, { p, root, dress, u }: Shown) {
  if (s.act?.name !== 'throw' || u < 0.34 || u >= 2) return
  const held = at(p.hands[0], [0.08, 0, -0.2])
  let spot: Vec = held,
    spin = 0
  if (u > 1) {
    const v = u - 1
    const from = at(root, [0.98, -0.14, 1.28])
    const to: Vec = [
      s.form?.['toX'] ?? from[0] + root[0]! * 3.5,
      s.form?.['toY'] ?? from[1] + root[1]! * 3.5,
      s.z + 0.2,
    ]
    spot = [
      mix(from[0], to[0], v),
      mix(from[1], to[1], v),
      mix(from[2], to[2], v) + 3.4 * v * (1 - v),
    ]
    spin = v * 7
  }
  out.put(snapped(), frame(...spot, spin, spin * 0.7, 0.4, p.size * 1.5), dress)
}
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = (1.86 + 0.16 * trait(s.seed, 2)) * (s.size ?? 1)
  const crippled = !!s.lost?.includes('legs')
  const dress: Dress = { skin: hides[Math.floor(trait(s.seed, 6) * 3)]! }
  const shown = brute(out, s, seconds, m, {
    build: trollBuild,
    size,
    dress,
    cycle: crippled ? 1.05 : cycle,
    stance,
    acts: s.seed % 2 && s.act?.name !== 'throw' ? acts : { ...turned, throw: hurl },
    stagger: kneel,
    fall,
    give: 0.6,
    lost: s.lost,
    ...(crippled && { adjust: crawl(m) }),
  })
  const { p, live } = shown
  if (crippled)
    for (const i of [0, 1] as const) {
      const from = at(p.hips, [0, i ? 0.17 : -0.17, 0])
      const [knee] = p.legs[i]
      const ahead: Vec = [p.root[0]!, p.root[1]!, p.root[2]!]
      out.put(trollBuild.parts.thighs[i], bone(from, knee, ahead, p.size), shown.dress)
      out.put(
        snapped(),
        bone(knee, at(p.root, [-2, i ? 0.6 : -0.6, 0.2]), ahead, p.size),
        shown.dress,
      )
    }
  trinkets(out, s, m, shown)
  rubble(out, s, shown)
  const knees = p.legs.map(([k]): Vec => k)
  return lamps(shown.spots, live, [at(p.torso, [0.34, 0.02, 0.2]), ...knees])
}
// 膝を砕かれた姿。腰を落とし、残った腿を引きずって腕で進む。
const crawl = (m: Puppet) => (pose: Pose) => {
  const k = clamp((pose.hips[2] - 0.3) / 0.3)
  const haul = (off: number, y: number): Vec => {
    const [x, z] = stride(m.phase + off, 0.62, 0.2, 0.6)
    return [mix(0.62, 0.66 + x, m.go), y, 0.24 + z * m.go]
  }
  const pull = Math.sin(m.phase * 2) * m.go
  pose.hips = [pose.hips[0] - 0.1 * k, pose.hips[1], Math.min(pose.hips[2], 0.3)]
  pose.hipTurn = add(pose.hipTurn, [0.25 * k, 0, 0])
  if (m.mode === 'live') {
    pose.spine = add(pose.spine, [0.14 * pull, 0, 0])
    pose.hands = [haul(0, -0.5), haul(Math.PI, 0.54)]
  }
  pose.feet = [
    [-0.45, -0.34, 0.12],
    [-0.4, 0.36, 0.12],
  ]
}
export const troll: Body = {
  draw,
  models: () => [
    {},
    { lost: ['legs'] },
    { act: { name: 'throw', t: 0.5, wind: 1, hit: 1, rest: 1 } },
  ],
}
