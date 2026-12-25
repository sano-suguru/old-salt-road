import { clamp, mix, smooth } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Puppet } from '../core/puppet.ts'
import { along, at, blend, type Vec } from '../core/rig.ts'
import type { Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Mood, type Nature } from './beast-life.ts'
import { drift, every, nudge, posed, struck, type Stance } from './beast-pose.ts'
import { spots } from './beast-rig.ts'
import {
  beating,
  between,
  feathered,
  flap,
  laid,
  spar,
  spread,
  wide,
  type Spread,
} from './wing-rig.ts'
import { parts, rig } from './beast-wyvern.ts'
import { knuckle, tight, wing } from './wing-wyvern.ts'

// 首は S 字に立てる。
const stand = standing(rig, [-1.15, 0, 0], [-0.2, 0, 0], [0.32, 0, 0], [0.42, 0, -0.12], {
  turn: [-0.2, 0, 0],
  waist: [0.12, 0, 0],
})
const flight = (p: Stance, o: Mood): Stance => {
  const a = o.k.values['flap'] ?? 0
  return {
    ...posed(p, {
      turn: [-0.12, p.turn[1], 0],
      waist: [0.1 + 0.08 * Math.sin(a - 0.6), 0, 0],
      neck: [-0.62 - 0.08 * Math.sin(a), 0, p.neck[2]],
      crest: [0.12, 0, p.crest[2]],
      head: [0.2, 0, p.head[2]],
      tail: [0.22 + 0.12 * Math.sin(a - 1.4), 0, -0.05],
    }),
    feet: [p.feet[0], p.feet[1], [-1.05, -0.28, 0.45], [-1.15, 0.28, 0.5]],
    loose: [1, 1, 1, 1],
    toes: [0, 0, 1.3, 1.3],
  }
}
const highOf = (o: Mood) => o.k.values['fly'] ?? 0
const moods: NonNullable<Nature['moods']> = {
  idle: (p, o) =>
    nudge(p, {
      neck: [0.08 * Math.sin(o.t * 0.7 + o.seed), 0, 0.35 * Math.sin(o.t * 0.43 + o.seed)],
      crest: [0, 0, 0.5 * Math.sin(o.t * 0.43 + o.seed - 0.4)],
      head: [0, 0, 0.6 * Math.sin(o.t * 0.43 + o.seed - 0.8)],
      tail: [0, 0.18 * Math.sin(o.t * 0.6), 0],
    }),
  // 獲物を翼で押さえ、首を振って引き千切る。
  eat: (p, o) => {
    const u = o.t * 0.7 + trait(o.seed, 2),
      f = u - Math.floor(u)
    const rip = smooth(0.55, 0.7, f) * (1 - smooth(0.85, 1, f))
    const shake = Math.sin(o.t * 15) * 0.22 * (1 - rip) * smooth(0.1, 0.3, f)
    return nudge(p, {
      at: [0, 0, -0.12],
      turn: [0.3, 0, 0],
      neck: [1.0 - 0.6 * rip, 0, shake * 0.5],
      crest: [1.15 - 0.7 * rip, shake, shake],
      head: [0.65 - 0.6 * rip, shake * 1.6, shake],
      jaw: 0.25 + 0.3 * rip,
    })
  },
  notice: (p) => nudge(p, { neck: [-0.2, 0, 0], crest: [-0.35, 0, 0], jaw: 0.2 }),
  chase: (p) => nudge(p, { neck: [0.5, 0, 0], crest: [0.1, 0, 0], jaw: 0.25 }),
}
const moves: Nature['moves'] = {
  // 首を折り畳んで溜め、一気に伸ばして噛む。
  bite: (p, o) =>
    struck(
      p,
      o.act,
      nudge(p, {
        at: [-0.22, 0, 0.05],
        turn: [-0.12, 0, 0],
        neck: [-0.75, 0, 0],
        crest: [0.75, 0, 0],
        head: [0.25, 0, 0],
        jaw: 0.95,
        tail: [-0.25, 0, 0],
      }),
      nudge(p, {
        at: [0.35, 0, -0.14],
        turn: [0.28, 0, 0],
        neck: [1.15, 0, 0],
        crest: [0.42, 0, 0],
        head: [0.05, 0, 0],
        jaw: o.act.fly > 0.55 ? 0.08 : 0.9,
        tail: [-0.2, 0, 0],
      }),
    ),
  // 体ごとひねって、尾で薙ぐ。
  tail: (p, o) => {
    const e = o.m.act.count % 2 ? -1 : 1
    const wind = nudge(p, {
      at: [0, 0.12 * e, -0.12],
      turn: [0, 0.1 * e, 0.42 * e],
      waist: [0, 0, 0.35 * e],
      neck: [0.1, 0, -0.5 * e],
      crest: [0, 0, -0.7 * e],
      head: [0, 0, -0.8 * e],
      tail: [-0.3, 0.55 * e, 0],
    })
    const hit = nudge(p, {
      at: [0.05, -0.18 * e, -0.08],
      turn: [0.05, -0.14 * e, -0.62 * e],
      waist: [0, 0, -0.75 * e],
      neck: [0.1, 0, 0.55 * e],
      crest: [0, 0, 0.6 * e],
      head: [0, 0, 0.6 * e],
      jaw: 0.5,
      tail: [-0.34, mix(0.5, -0.62, o.act.fly) * e, 0],
    })
    return struck(p, o.act, wind, hit)
  },
  roar: (p, o) => {
    const shake = Math.sin(o.t * 42) * 0.03 * o.act.h
    const wind = nudge(p, {
      at: [-0.12, 0, -0.16],
      turn: [0.12, 0, 0],
      neck: [0.75, 0, 0],
      crest: [1.0, 0, 0],
      head: [0.75, 0, 0],
    })
    const rear: Partial<Stance> =
      highOf(o) > 0.5
        ? {}
        : { feet: [[0.6, -1.3, 1.6], [0.6, 1.3, 1.6], p.feet[2], p.feet[3]], loose: [1, 1, 0, 0] }
    const hit = nudge(posed(p, rear), {
      at: [-0.08, 0, 0.3],
      turn: [-0.5, 0, 0],
      waist: [0.35, 0, 0],
      neck: [0.12, shake, shake],
      crest: [-0.3, 0, shake * 2],
      head: [-0.62, shake * 2, 0],
      jaw: 1.15,
      tail: [0.1, 0, 0],
    })
    return struck(p, o.act, wind, hit)
  },
  // 翼を立てて止まり、畳んで頭から落ち、地面の近くで脚を突き出して開く。
  dive: (p, o) => {
    const u = o.act.fly
    const rise = nudge(p, {
      turn: [-0.65, 0, 0],
      neck: [0.35, 0, 0],
      crest: [0.5, 0, 0],
      head: [0.55, 0, 0],
      tail: [0.3, 0, 0],
    })
    if (u <= 0) return posed(p, rise, o.act.w)
    const down = posed(p, {
      turn: [0.72, 0, 0],
      waist: [0, 0, 0],
      neck: [0.7, 0, 0],
      crest: [0.62, 0, 0],
      head: [0.55, 0, 0],
      jaw: 0.6,
      tail: [-0.7, 0, 0],
      loose: every(1),
      toes: [0, 0, 1.4, 1.4],
    })
    const catchUp = posed(p, {
      turn: [-0.7, 0, 0],
      waist: [-0.35, 0, 0],
      neck: [0.15, 0, 0],
      crest: [0.6, 0, 0],
      head: [0.5, 0, 0],
      jaw: 0.9,
      tail: [0.35, 0, 0],
      feet: [
        p.feet[0],
        p.feet[1],
        [p.at[0] + 0.75, -0.32, p.at[2] - 1.05],
        [p.at[0] + 0.85, 0.32, p.at[2] - 0.98],
      ],
      loose: every(1),
      toes: every(-0.7),
    })
    return posed(posed(posed(rise, down, clamp(u * 5)), catchUp, smooth(0.62, 0.86, u)), p, o.act.r)
  },
  // 後ろ脚の爪で掴み上げる。
  snatch: (p, o) => {
    const reach = (x: number, z: number, toe: number): Partial<Stance> => ({
      feet: [
        p.feet[0],
        p.feet[1],
        [p.at[0] + x, -0.26, p.at[2] + z],
        [p.at[0] + x + 0.06, 0.26, p.at[2] + z],
      ],
      loose: [p.loose[0], p.loose[1], 1, 1],
      toes: [0, 0, toe, toe],
    })
    const wind = nudge(posed(p, reach(0.1, -0.55, -0.4)), {
      at: [0, 0, 0.2],
      turn: [-0.45, 0, 0],
      neck: [0.5, 0, 0],
      crest: [0.7, 0, 0],
      head: [0.7, 0, 0],
    })
    const hit = nudge(posed(p, reach(0.62, -1.2, o.act.fly > 0.5 ? 1.1 : -0.6)), {
      at: [0, 0, -0.1],
      turn: [-0.55, 0, 0],
      waist: [-0.4, 0, 0],
      neck: [0.75, 0, 0],
      crest: [0.9, 0, 0],
      head: [0.8, 0, 0],
      jaw: 0.7,
    })
    return struck(p, o.act, wind, hit)
  },
}
// 行列の原点と、膜の張る向き。
const point = (f: readonly number[]): Vec => [f[9]!, f[10]!, f[11]!]
const behind = (f: readonly number[]): Vec => [-f[0]!, -f[1]!, -f[2]!]
export function wyvern(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const dead = s.dead !== undefined
  const aloft = dead ? 0 : (s.aloft ?? 0)
  const size = (s.size ?? 1) * (0.98 + q(17) * 0.06)
  const {
    built: b,
    dress,
    mood,
    live,
  } = living(out, s, seconds, m, {
    rig,
    parts,
    size,
    dress: { skin: q(21) > 0.5 ? 0x8c8a86 : 0x7d8488 },
    stand,
    dash: { neck: [-0.5, 0, 0], crest: [-0.05, 0, 0], tail: [0.05, 0, 0] },
    amp: { rise: 1.1, pitch: 1, flex: 0.5, nod: 0.12 },
    moods,
    habit: (p, o) => {
      const high = drift(o.k, 'fly', clamp(aloft / 0.6), 7, m.dt)
      const a = o.k.values['flap'] ?? 0
      return nudge(high > 0.01 ? posed(p, flight(p, o), high) : p, {
        // 翼を打ち下ろした後に、重い体が遅れて持ち上がる。
        at: [0, 0, aloft / size + high * 0.16 * Math.cos(a + 2.3)],
        turn: [high * 0.05 * Math.sin(a), clamp(m.turn, -0.5, 0.5) * high * 0.8, 0],
      })
    },
    moves,
    fall: { fore: 0.35, hind: 0.35, reach: 1.25 },
    look: { notch: 0, most: 1.1 },
    turning: aloft ? 2.6 : 4,
  })
  const { act, k } = mood
  const high = live ? highOf(mood) : 0
  const a = high > 0.02 ? beating(k, m, mix(0.95, 1.35, clamp(1 - m.speed / 6))) : 0
  const coast = 0.85 * smooth(0.2, 0.7, Math.sin(mood.t * 0.55 + mood.seed)) * clamp(m.speed / 4)
  let set: Spread = between(flap(a, 0.95), wide, coast)
  const flare: Spread = { ...wide, raise: 0.72, twist: -0.5, sweep: 0.05, bow: 0.12 }
  if (act.name === 'dive') {
    const tucked: Spread = { ...wide, raise: 0.55, sweep: 0.95, elbow: 1.35, wrist: 1.5, open: 0.3 }
    set = between(
      between(set, flare, act.fly > 0 ? 0 : act.w),
      between(tucked, flare, smooth(0.6, 0.85, act.fly)),
      clamp(act.fly * 7),
    )
    set = between(set, flap(a, 0.95), act.r)
  }
  // 地上で吠えるときは、翼を一杯に広げて体を大きく見せる。
  const show = act.name === 'roar' ? act.h * (1 - act.r) : 0
  if (show) set = between(set, { ...flare, raise: 0.55 + 0.05 * Math.sin(mood.t * 26) }, show)
  const open = Math.max(high, show)
  for (const side of [-1, 1] as const) {
    const j = side > 0 ? 1 : 0
    if (!live) {
      feathered(
        out,
        wing,
        laid(b, wing, s, side, size),
        { ...wide, open: 0.75, tip: 0 },
        side,
        dress,
      )
      continue
    }
    const leg = b.legs[j]!
    const air = spread(b.chest, wing, set, side)
    if (open > 0.98) {
      feathered(out, wing, air, set, side, dress)
      continue
    }
    // 地上の骨と空中の骨の間を、肘と手首の位置で混ぜる。
    const back = along(b.chest, [-0.7, 0, -0.7])
    const top = blend(leg.top, point(air.arm), open),
      elbow = blend(leg.knee, point(air.forearm), open),
      wrist = blend(leg.fetlock, point(air.hand), open)
    const arm = spar(top, elbow, blend(back, behind(air.arm), open), side, size),
      forearm = spar(elbow, wrist, blend(back, behind(air.forearm), open), side, size)
    // 束ねた指は、手首から肘の外を通って斜め後ろの上へ伸びる。
    const rear = at(b.root, [-0.95, 0.42 * side, 1.0]),
      from = at(b.root, [0.72, 0.62 * side, 0])
    const stow: Vec = [rear[0] - from[0], rear[1] - from[1], rear[2] - from[2]],
      out3 = along(air.hand, [0, side, 0])
    const way = blend(stow, out3, open)
    const tip: Vec = [wrist[0] + way[0], wrist[1] + way[1], wrist[2] + way[2]]
    const hand = spar(
      wrist,
      tip,
      blend(along(b.chest, [-0.3, 0, -1]), behind(air.hand), open),
      side,
      size,
    )
    if (open > 0.3)
      feathered(
        out,
        wing,
        { arm, forearm, hand },
        between({ ...set, open: 0 }, set, clamp((open - 0.3) * 1.4)),
        side,
        dress,
      )
    else {
      out.put(tight.arm[j](), arm, dress)
      out.put(tight.forearm[j](), forearm, dress)
      out.put(tight.hand[j](), hand, dress)
      out.put(knuckle[j](), leg.foot, dress)
    }
  }
  const d = spots(b, [0.3, 0, 0], [0.2, 0, 0])
  return live ? { ...d, glow: [d.head] } : d
}
