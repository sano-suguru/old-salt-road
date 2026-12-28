import { clamp, ease as smooth, mix } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { advance, approach, type Puppet } from '../core/puppet.ts'
import {
  add,
  at,
  blend,
  bone,
  chain,
  frame,
  reach,
  sub,
  type Frame,
  type Vec,
} from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Body } from '../index.ts'
import type { Drawn } from '../motion/human.ts'
import type { Row } from '../motion/curve.ts'
import type { Subject } from '../subject.ts'
import { dressed, pulsing, struck } from './giant/brute.ts'
import { bug, leg } from './giant/louse.ts'
import { phased, rung } from './giant/pose.ts'
import { memory, planted, tread, type Foot } from './giant/step.ts'

// 大虱。六本の脚を胸から張り、重い腹を引きずる。前の二本は、襲う時に持ち上げて鉤を開く。
// 胸の高さ、前後、胸の反り、頭の上げ、頭の左右、針の長さ、前脚の上げ、前脚の開き、前脚の前後、腹の上げ、横倒し
const rest = [0, 0, 0, 0.25, 0, 0.12, 0, 0, 0, 0, 0]
const acts: Record<string, readonly Row[]> = {
  // 頭を引いて針を伸ばし、体ごと突く。
  prick: [
    [0, ...rest],
    [0.5, 0.15, -0.5, -0.12, -0.35, 0.1, 0.5, 0.2, 0.3, -0.2, -0.05, 0],
    [0.92, 0.2, -0.75, -0.18, -0.5, 0.14, 1.1, 0.3, 0.4, -0.3, -0.08, 0],
    [1.2, -0.3, 0.85, 0.1, 0.12, 0, 1.7, 0.1, 0.5, 0.3, 0.12, 0],
    [2.1, -0.36, 0.8, 0.14, 0.2, 0, 1.4, 0, 0.5, 0.3, 0.1, 0],
    [3, ...rest],
  ],
  // 前脚を高く開き、鉤を内側へ打ち合わせる。
  clutch: [
    [0, ...rest],
    [0.6, 0.35, -0.3, -0.3, 0, 0, 0, 0.9, 0.8, 0, -0.05, 0],
    [0.95, 0.45, -0.35, -0.4, -0.08, 0, 0, 1.15, 1.05, 0.05, -0.08, 0],
    [1.4, -0.2, 0.35, 0.08, 0.2, 0, 0.3, 0.05, -0.75, 0.75, 0.08, 0],
    [2.2, -0.24, 0.3, 0.1, 0.25, 0, 0.3, 0, -0.7, 0.65, 0.05, 0],
    [3, ...rest],
  ],
  // 六本の脚で伸び上がり、腹から落ちる。
  press: [
    [0, ...rest],
    [0.45, 0.6, 0, -0.1, 0.1, 0.1, 0, 0, 0.1, 0, 0.35, 0],
    [0.8, 1.25, 0, -0.14, 0.15, -0.1, 0, 0, 0.15, 0.1, 0.85, 0.04],
    [0.97, 1.35, 0, -0.16, 0.2, 0.1, 0, 0, 0.15, 0.1, 0.95, -0.04],
    [1.35, -0.72, 0, 0.05, -0.1, 0, 0, 0, 0.5, 0, -0.5, 0],
    [2.3, -0.66, 0, 0.06, 0.1, 0.1, 0.1, 0, 0.45, 0, -0.42, 0],
    [3, ...rest],
  ],
}
// 仰け反り、前脚で宙を掻いて、裂けた腹の下側を見せる。
const reeling = [0.75, -0.4, -0.75, -0.3, 0.3, 0.3, 0.8, 0.5, 0.2, 0.15, 0.06]
// 片側へ傾いて転がり、脚を縮める。
const fallen: readonly Row[] = [
  [0, ...rest],
  [0.4, 0.5, -0.2, -0.45, -0.3, 0.3, 0.5, 0.7, 0.5, 0, 0.1, 0.25],
  [0.9, 0.1, 0, -0.1, 0.2, 0.4, 0.4, 0.4, 0.2, 0, 0.1, 1.5],
  [1.35, 0, 0, 0, -0.3, 0.45, 0.4, 0, 0, 0, 0, 2.62],
  [1.6, 0.03, 0, 0, -0.35, 0.45, 0.4, 0, 0, 0, 0, 2.5],
  [1.85, 0, 0, 0, -0.35, 0.45, 0.4, 0, 0, 0, 0, 2.56],
]
type Mood = {
  feet: Foot[]
  last: number[]
  from: number[]
  mode: string
  since: number
  drag: number
  full: number
}
const recall = memory((): Mood => ({
  feet: [],
  last: [],
  from: [],
  mode: '',
  since: -9,
  drag: 99,
  full: 0,
}))
function pick(s: Subject, m: Puppet, k: Mood): number[] {
  const live = s.dead === undefined,
    keys = s.act && acts[s.act.name],
    mode = !live ? 'dead' : (s.stagger ?? 0) > 0 ? 'reel' : keys ? s.act!.name : 'live'
  if (mode !== k.mode) {
    k.from = k.last
    k.since = k.mode ? m.time : -9
    k.mode = mode
  }
  let to = [...rest]
  const t = m.time
  if (!live) to = rung(clamp(s.dead!, 0, 1.85), fallen)
  else if (mode === 'reel') {
    to = [...reeling]
    to[4]! += 0.25 * Math.sin(t * 5)
    to[6]! += 0.25 * Math.sin(t * 7)
    to[7]! += 0.2 * Math.sin(t * 6 + 1)
  } else if (keys) to = rung(phased(s.act!), keys)
  if (live) {
    const quiet = keys || mode === 'reel' ? 0 : 1,
      h = struck(s),
      p = pulsing(s) * quiet
    // 熱を探して、頭を左右へ振り、所々で止める。
    to[0]! +=
      quiet * (0.05 * Math.sin(t * 1.1 + m.seed) - 0.07 * Math.abs(Math.sin(m.phase)) * m.go)
    to[3]! += quiet * 0.12 * Math.sin(t * 0.9) - 0.3 * h - 0.35 * p
    to[4]! += quiet * 0.45 * Math.max(-1, Math.min(1, 1.6 * Math.sin(t * 0.75 + m.seed)))
    to[1]! -= 0.18 * h
    to[10]! += 0.05 * Math.sin(m.phase) * m.go
    // 食べる間は、針を地面へ深く刺して揺する。
    if (quiet && s.mind === 'eat') {
      to[0]! -= 0.3
      to[2]! += 0.2
      to[3]! += 0.75 + 0.06 * Math.sin(t * 6)
      to[4]! *= 0.15
      to[5]! += 0.6
    }
  }
  const e = smooth(clamp((t - k.since) / (mode === 'live' ? 0.5 : mode === 'dead' ? 0.25 : 0.2)))
  k.last = k.from.length ? to.map((v, i) => mix(k.from[i]!, v, e)) : to
  return k.last
}
const stand = 1.12
function draw(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const size = s.size ?? 1
  advance(m, s, seconds, 2.6 * size, { turning: 1.6 })
  const k = recall(m),
    live = s.dead === undefined,
    [high, lunge, lean, nod, yaw, sting, raise, spread, clasp, tail, roll] = pick(s, m, k),
    dress = dressed({ wet: 0.15 }, s),
    cos = Math.cos(m.angle),
    sin = Math.sin(m.angle),
    flip = clamp(Math.abs(roll!) / 2.5)
  // 腹は、向きの変わる胸に遅れて付いてくる。
  if (k.drag > 9) k.drag = m.angle
  k.drag +=
    Math.atan2(Math.sin(m.angle - k.drag), Math.cos(m.angle - k.drag)) * Math.min(1, m.dt * 1.8)
  k.full = k.full ? approach(k.full, 1 + 0.16 * clamp(s.form?.['fed'] ?? 0), 1.5, m.dt) : 1
  const z = s.z + (stand + high! - 0.35 * flip) * size,
    chest = frame(
      s.x + cos * (0.9 + lunge!) * size,
      s.y + sin * (0.9 + lunge!) * size,
      Math.max(s.z + 0.42 * size, z),
      m.angle,
      lean,
      roll,
      size,
    )
  const swing = Math.max(
      -0.5,
      Math.min(0.5, Math.atan2(Math.sin(k.drag - m.angle), Math.cos(k.drag - m.angle))),
    ),
    breath = Math.sin(m.time * 1.2 + m.seed)
  // 腹の先は地面に着く。胸が上がるほど、前だけが持ち上がる。
  const slope = live ? 0.12 - 0.2 * high! - lean! + 0.42 * tail! * 0.6 : 0.05,
    sack = chain(
      chest,
      frame(
        -0.62,
        0,
        0.02 + 0.1 * tail!,
        swing + 0.05 * Math.sin(m.phase - 0.8) * m.go,
        -Math.max(-0.5, Math.min(0.7, slope)),
        0.06 * Math.sin(m.phase - 0.6) * m.go,
        k.full * (1 + (live ? 0.012 * breath : 0)),
      ),
    )
  out.put(bug('abdomen'), sack, dress)
  if (live && (s.stagger ?? 0) > 0) out.put(bug('split'), sack, dress)
  out.put(bug('thorax'), chest, dress)
  const skull = fore(out, m, chest, dress, [nod! - lean! * 0.6, yaw!, sting!], live)
  const feet = legs(out, s, m, k, dress, chest, size, [raise!, spread!, clasp!], live ? 0 : flip)
  return {
    head: at(skull, [0.4, 0, 0.1]),
    chest: at(chest, [0, 0, 0]),
    hands: [feet[0]!, feet[1]!],
    feet: [feet[4]!, feet[5]!],
  }
}
function fore(
  out: Volumes,
  m: Puppet,
  chest: Frame,
  dress: Dress,
  [nod, yaw, sting]: readonly [number, number, number],
  live: boolean,
): Frame {
  const f = chain(chest, frame(0.78, 0, 0.1, yaw, nod))
  out.put(bug('head'), f, dress)
  // 針は顎の先から、前下がりに伸びる。
  if (sting > 0.1) {
    const from = at(f, [0.95, 0.02, -0.16]),
      to = at(f, [1.95, 0.02, -0.5 - 0.35 * clamp(1 - sting)]),
      way = sub(to, from),
      n = sting,
      b = bone(from, to, [0, 0, 1], Math.hypot(...way))
    out.put(
      bug('needle'),
      b.map((v, i) => (i >= 6 && i < 9 ? v * n : v)),
      dress,
    )
  }
  for (const side of [-1, 1] as const) {
    let last = at(f, [0.42, 0.28 * side, 0.1])
    for (let i = 0; i < 3; i++) {
      const wave = live ? Math.sin(m.time * (2.2 + side * 0.3) + i * 0.9 + side) : 0.3,
        next = add(
          last,
          sub(
            at(f, [0.3 - 0.03 * i, (0.26 - 0.08 * i) * side, 0.2 - 0.17 * i + 0.13 * wave]),
            at(f, [0, 0, 0]),
          ),
        )
      out.put(
        bug('feeler'),
        bone(last, next, [0, 0, 1], 1.05 * (1 - 0.14 * i) * Math.hypot(f[0]!, f[1]!, f[2]!)),
        dress,
      )
      last = next
    }
  }
  return f
}
const roots = [
  { x: 0.5, out: 0.52, ahead: 1.35, wide: 1.25 },
  { x: 0, out: 0.6, ahead: 0.25, wide: 1.95 },
  { x: -0.5, out: 0.52, ahead: -1.15, wide: 1.75 },
] as const
function legs(
  out: Volumes,
  s: Subject,
  m: Puppet,
  k: Mood,
  dress: Dress,
  chest: Frame,
  size: number,
  [raise, spread, clasp]: readonly [number, number, number],
  curl: number,
): Vec[] {
  const cos = Math.cos(m.angle),
    sin = Math.sin(m.angle),
    spots: Vec[] = []
  roots.forEach((r, i) => {
    for (const j of [0, 1] as const) {
      const side = j ? 1 : -1,
        n = i * 2 + j,
        fat = !i,
        long = fat ? 1.12 : 1,
        // 左右で張り方が違う。
        odd = (trait(m.seed, n + 20) - 0.5) * 0.3
      const root = at(chest, [r.x, r.out * side, -0.02]),
        front = r.ahead + odd + 0.9,
        wide = r.wide + odd
      const home: Vec = [
        s.x + (cos * front - sin * side * wide) * size,
        s.y + (sin * front + cos * side * wide) * size,
        s.z + 0.05 * size,
      ]
      const foot = (k.feet[n] ??= planted(home)),
        mates = k.feet.filter((_, q) => ((q % 2) + (q >> 1) - j - i) % 2 !== 0),
        free = !curl && mates.every((f) => f.u >= 1)
      let spot = tread(foot, home, m, { reach: 0.62 * size, lift: 0.45 * size, time: 0.4 }, free)
      if (fat && (raise || spread || clasp)) {
        const up = clamp(raise * 1.4 + Math.abs(spread) + Math.abs(clasp)),
          to = at(chest, [
            1.5 + 0.9 * clasp - 0.25 * raise,
            (1.1 + 0.95 * spread) * side,
            -0.95 + 2.3 * raise,
          ])
        spot = blend(spot, [to[0], to[1], Math.max(s.z + 0.05, to[2])], up)
      }
      // 死ぬと、脚を腹の上へ縮める。
      if (curl)
        spot = blend(
          spot,
          at(chest, [r.x + 0.25 * (1 - i) + odd, (0.3 + 0.35 * i) * side + odd, -1.15 - 0.4 * odd]),
          smooth(curl),
        )
      const bend: Vec =
        curl > 0.5
          ? sub(at(chest, [0.1 * (1 - i), 1.2 * side, -0.5]), at(chest, [0, 0, 0]))
          : [-sin * side * 0.9 + cos * (1 - i) * 0.35, cos * side * 0.9 + sin * (1 - i) * 0.35, 1.5]
      const [knee, end] = reach(root, spot, leg.thigh * long * size, leg.shank * long * size, bend)
      const outward: Vec = [-sin * side, cos * side, 0.3]
      out.put(bug(fat ? 'arm' : 'thigh'), bone(root, knee, outward, long * size), dress)
      out.put(bug(fat ? 'hook' : 'shank'), bone(knee, end, outward, long * size), dress)
      spots.push(end)
    }
  })
  return spots
}
export const louse: Body = {
  draw,
  models: () => [{}, { stagger: 1 }, { act: { name: 'prick', t: 1, wind: 1, hit: 1, rest: 1 } }],
}
