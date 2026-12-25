import { clamp } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Puppet } from '../core/puppet.ts'
import type { Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Nature } from './beast-life.ts'
import { nudge, posed, struck, type Stance } from './beast-pose.ts'
import { dangle, spots } from './beast-rig.ts'
import { antlers, ear, moss, parts, rig } from './beast-stag.ts'

const stand = standing(rig, [-0.98, 0, 0], [-0.86, 0, 0], [0.24, 0, 0], [1.25, 0, 0])
const graze = (p: Stance, bite: number): Stance => ({
  ...posed(p, {
    neck: [0.72, 0, p.neck[2] * 0.5],
    crest: [0.98, 0, p.crest[2] * 0.5],
    head: [1.18 + 0.08 * bite, 0, p.head[2] * 0.5],
    jaw: 0.1 + 0.12 * bite,
  }),
  at: [p.at[0] + 0.02, p.at[1], p.at[2] - 0.05],
  turn: [p.turn[0] + 0.13, p.turn[1], p.turn[2]],
})
const moods: NonNullable<Nature['moods']> = {
  // 草を食み、時々頭を上げて耳を澄ます。
  idle: (p, o) => {
    const wide = 0.25 * Math.sin(o.t * 0.5 + o.seed)
    const eating = Math.sin(o.t * 0.33 + o.seed * 1.7) < 0.55
    const v = (o.k.values['graze'] ??= eating ? 1 : 0)
    const q = (o.k.values['graze'] =
      v + ((eating && o.go < 0.3 ? 1 : 0) - v) * (1 - Math.exp(-o.m.dt * 3)))
    return nudge(posed(p, graze(p, Math.max(0, Math.sin(o.t * 7))), q), {
      neck: [0, 0, wide],
      crest: [0, 0, wide],
      head: [0, 0, wide],
      tail: [-0.5 * o.tic, 0.6 * o.tic, 0],
    })
  },
  eat: (p, o) => graze(p, Math.max(0, Math.sin(o.t * 7))),
  wary: (p) => nudge(p, { neck: [-0.12, 0, 0], crest: [-0.2, 0, 0], tail: [-1.1, 0, 0] }),
  notice: (p) =>
    nudge(p, {
      neck: [-0.12, 0, 0],
      crest: [-0.2, 0, 0],
      at: [-0.03, 0, 0.02],
      tail: [-1.4, 0, 0],
    }),
  chase: (p, o) =>
    nudge(p, {
      neck: [0.55, 0, 0],
      crest: [0.7, 0, 0],
      head: [0.7, 0, 0],
      at: [0, 0, -0.02 * o.go],
    }),
  flee: (p) => nudge(p, { tail: [-1.6, 0, 0] }),
  rest: (p, o) =>
    posed(p, {
      at: [0, 0, 0.27],
      turn: [0, 0.12, 0],
      waist: [0, 0.1, 0.1],
      feet: [
        [0.2, -0.2, 0.04],
        [0.52, 0.14, 0],
        [-0.1, -0.24, 0],
        [-0.16, 0.26, 0],
      ],
      loose: [1, 1, 1, 1],
      toes: [1.6, 0.2, 0.2, 0.2],
      neck: [-0.7, 0, 0.1],
      crest: [-0.6 + 0.03 * Math.sin(o.t), 0, 0.2],
    }),
}
const lowered = (p: Stance): Stance =>
  nudge(
    posed(p, {
      neck: [0.42, 0, p.neck[2]],
      crest: [0.72, 0, p.crest[2]],
      head: [1.25, 0, p.head[2]],
    }),
    { at: [-0.18, 0, -0.13], turn: [0.1, 0, 0], waist: [-0.32, 0, 0] },
  )
const moves: Nature['moves'] = {
  // 頭を下げて角を前へ向け、踏み込みながら上へ突き上げる。
  gore: (p, o) =>
    struck(
      p,
      o.act,
      nudge(lowered(p), { head: [0.02 * Math.sin(o.t * 30), 0.06 * Math.sin(o.t * 17), 0] }),
      nudge(
        posed(p, {
          neck: [-0.35 - 0.35 * o.act.fly, 0.15, p.neck[2]],
          crest: [-0.1 - 0.5 * o.act.fly, 0.25, p.crest[2]],
          head: [0.62 - 0.6 * o.act.fly, 0.35, p.head[2]],
        }),
        { at: [0.28, 0, -0.02], turn: [-0.1, 0, 0], waist: [0.3, 0, 0] },
      ),
    ),
  // 地を掻く警告。頭を振り下ろしながら、片方の前脚を何度も打つ。
  stamp: (p, o) => {
    const i = o.seed & 1
    const u = Math.max(0, o.act.t - (o.s.act?.wind ?? 0)) * 1.9
    const f = u - Math.floor(u)
    const lift = f < 0.55 ? Math.sin((f / 0.55) * Math.PI) : 0
    const y = i ? 0.12 : -0.12
    const at: Vec = [0.52 - 0.4 * f, y, 0.02 + 0.3 * lift]
    const pose = nudge(
      posed(p, {
        neck: [-0.35 + 0.3 * f, 0, p.neck[2]],
        crest: [0.05 + 0.35 * f, 0, p.crest[2]],
        head: [0.75 + 0.4 * f, 0.12 * Math.sin(u * 3), p.head[2]],
      }),
      { at: [-0.05, 0, -0.03], turn: [0.04 * f, 0, 0] },
    )
    pose.feet = i ? [p.feet[0], at, p.feet[2], p.feet[3]] : [at, p.feet[1], p.feet[2], p.feet[3]]
    pose.loose = i ? [0, 1, 0, 0] : [1, 0, 0, 0]
    pose.toes = i ? [0, lift * 1.1, 0, 0] : [lift * 1.1, 0, 0, 0]
    return posed(p, pose, o.act.w * (1 - o.act.r))
  },
  bellow: (p, o) => {
    const wave = 0.03 * Math.sin(o.t * 26)
    return struck(
      p,
      o.act,
      nudge(p, { neck: [0.5, 0, 0], crest: [0.6, 0, 0], head: [0.3, 0, 0], at: [-0.04, 0, -0.04] }),
      nudge(
        posed(p, {
          neck: [-0.55, 0, 0],
          crest: [-0.62 + wave, 0, 0],
          head: [-0.72 + wave, 0, 0],
          jaw: 0.62,
        }),
        { at: [0.05, 0, 0], turn: [-0.05, 0, 0], waist: [0.1, 0, 0] },
      ),
    )
  },
}
const coats = [0x5a4334, 0x4c3c36, 0x6a5138]
export function stag(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const dress: Dress = {
    hair: coats[Math.floor(q(21) * 3)]!,
    trim: 0x7d7360,
    cloth: 0xb3a689,
    skin: 0x8f7f78,
  }
  const {
    built: b,
    dress: own,
    mood,
    live,
  } = living(out, s, seconds, m, {
    rig,
    parts,
    size: (s.size ?? 1) * (1.05 + q(17) * 0.12),
    dress,
    stand,
    dash: { neck: [-0.55, 0, 0], crest: [-0.42, 0, 0], head: [0.12, 0, 0] },
    amp: { rise: 1.3, pitch: 0.8, flex: 0.34, nod: 0.14 },
    moods,
    moves,
    fall: { fore: 0.32, hind: 0.45, reach: 1.02 },
    turning: s.running ? 4 : 5,
  })
  const pick = antlers[s.seed % 2]!
  const mount = (v: Vec, j: 0 | 1) => {
    const h = b.head
    const at = [0, 1, 2].map((r) => h[r]! * v[0] + h[r + 3]! * v[1] + h[r + 6]! * v[2] + h[r + 9]!)
    out.put(pick[j](), [...h.slice(0, 9), ...at], own, 0.86 + 0.08 * q(30 + j))
  }
  mount([-0.01, -0.035, 0.06], 0)
  mount([-0.01, 0.035, 0.06], 1)
  const { k } = mood
  const pinned = clamp(s.mind === 'chase' ? 1 : 0)
  for (const j of [0, 1] as const) {
    const y = j ? 1 : -1
    const turn = 0.5 * Math.max(0, Math.sin(m.time * (0.9 + j * 0.37) + s.seed)) ** 6
    out.put(
      ear[j](),
      dangle(
        k,
        `ear${j}`,
        m,
        b.head,
        [-0.03, 0.06 * y, 0.03],
        [-0.35 - pinned + turn, y, 0.35],
        live ? 0 : 0.6,
        0.17,
        220,
        0.4,
      ),
      own,
    )
  }
  out.put(
    moss(),
    dangle(k, 'moss0', m, b.necks[0]!, [0.06, 0.03, -0.2], [0, 0, -1], 0.9, 0.3, 45, 1.2),
    own,
  )
  out.put(
    moss(),
    dangle(k, 'moss1', m, b.chest, [0.42, -0.04, -0.18], [0.2, 0, -1], 0.9, 0.3, 38, 1.2),
    own,
  )
  const d = spots(b, [0.22, 0, 0])
  return live ? { ...d, glow: [d.head] } : d
}
