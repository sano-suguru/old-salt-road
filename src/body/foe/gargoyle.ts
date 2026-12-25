import { clamp, ease } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Puppet } from '../core/puppet.ts'
import type { Vec } from '../core/rig.ts'
import { stride, type Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Mood, type Nature } from './beast-life.ts'
import { drift, every, four, nudge, posed, struck, type Stance } from './beast-pose.ts'
import { pinned, spots } from './beast-rig.ts'
import { between, flap, shut, unfold, wide, type Spread } from './wing-rig.ts'
import { asleep, awakened, rig } from './beast-gargoyle.ts'
import { folded, wing } from './wing-gargoyle.ts'

const stand = standing(rig, [-0.35, 0, 0], [0, 0, 0], [0.18, 0, 0], [0.9, 0, -0.25], {
  turn: [-0.3, 0, 0],
  waist: [0.05, 0, 0],
})
const squat: Stance = {
  ...standing(rig, [-0.5, 0, 0], [0, 0, 0], [0.25, 0, 0], [1.1, 0.2, -0.3]),
  at: [-0.05, 0, 0.62],
  turn: [-0.85, 0, 0],
  waist: [0.15, 0, 0],
  feet: [
    [0.34, -0.12, 0],
    [0.34, 0.12, 0],
    [0, -0.22, 0],
    [0, 0.22, 0],
  ],
  loose: every(1),
}
// 彫像の姿勢。爪を軒に掛ける、頬杖を突く、水を吐く、片腕を上げて吠える。
const poses: readonly Stance[] = [
  { ...squat, neck: [0.1, 0, 0], head: [0.45, 0, 0], jaw: 0.25 },
  {
    ...squat,
    at: [-0.08, 0, 0.6],
    turn: [-0.62, 0.1, 0],
    neck: [-0.1, 0.1, 0.2],
    head: [0.3, 0.25, 0.3],
    feet: [[0.36, 0.0, 0.5], [0.3, 0.3, 0.26], squat.feet[2], squat.feet[3]],
    toes: [-1.1, 0.5, 0, 0],
  },
  {
    ...squat,
    at: [0.12, 0, 0.44],
    turn: [-0.08, 0, 0],
    waist: [-0.25, 0, 0],
    neck: [-0.12, 0, 0],
    head: [0.02, 0, 0],
    jaw: 0.75,
    feet: [
      [0.46, -0.24, 0],
      [0.46, 0.24, 0],
      [-0.08, -0.26, 0],
      [-0.08, 0.26, 0],
    ],
  },
  {
    ...squat,
    at: [-0.05, 0, 0.72],
    turn: [-1.05, 0, 0.15],
    neck: [-0.9, 0, 0.3],
    head: [-0.3, 0.1, 0.35],
    jaw: 0.6,
    feet: [[0.44, -0.34, 1.35], [0.28, 0.2, 0.3], squat.feet[2], squat.feet[3]],
    toes: [-0.7, 0.6, 0, 0],
  },
]
const up = (p: Stance, o: Partial<Stance>): Stance =>
  posed(
    { ...p, at: [p.at[0] - 0.02, 0, p.at[2] + 0.28], turn: [-1.0, 0, 0], waist: [0.2, 0, 0] },
    o,
  )
const highOf = (o: Mood) => o.k.values['fly'] ?? 0
const moods: NonNullable<Nature['moods']> = {
  // 目を離した隙に位置を変えるので、起きていても彫像の姿勢を真似て待つ。
  wary: (p, o) => nudge(posed(p, squat, 0.9), { head: [0.1, 0, 0.4 * o.tic] }),
  idle: (p, o) => nudge(posed(p, squat, 1 - o.go), { head: [0, 0.3 * o.tic, 0.8 * o.tic] }),
  notice: (p) => nudge(posed(p, squat), { turn: [-0.1, 0, 0], neck: [-0.2, 0, 0], jaw: 0.4 }),
  chase: (p) => nudge(p, { jaw: 0.3 }),
}
const moves: Nature['moves'] = {
  claw: (p, o) => {
    const e = o.m.act.count % 2 ? -1 : 1,
      i = e > 0 ? 1 : 0
    const hands = (lead: Vec, rest: Vec): Partial<Stance> => {
      const a: Vec = [lead[0], lead[1] * e, lead[2]],
        b: Vec = [rest[0], -rest[1] * e, rest[2]]
      return {
        feet: [i ? b : a, i ? a : b, p.feet[2], p.feet[3]],
        loose: [1, 1, p.loose[2], p.loose[3]],
        toes: [-0.3, -0.3, 0, 0],
      }
    }
    return struck(
      p,
      o.act,
      nudge(up(p, { ...hands([-0.16, 0.5, 1.45], [0.4, 0.26, 0.75]), jaw: 0.5 }), {
        at: [-0.1, 0, 0],
        turn: [0, 0, 0.5 * e],
      }),
      nudge(up(p, { ...hands([0.78, -0.22, 0.5], [0.1, 0.36, 0.6]), jaw: 0.7 }), {
        at: [0.2, 0, -0.18],
        turn: [0.5, 0, -0.5 * e],
      }),
    )
  },
  leap: (p, o) => {
    const u = o.act.fly
    const low = nudge(p, {
      at: [-0.12, 0, -0.2],
      turn: [0.12, 0, 0],
      waist: [-0.4, 0, 0],
      neck: [0.1, 0, 0],
    })
    if (u <= 0) return posed(p, low, o.act.w)
    const arc = Math.sin(Math.PI * clamp(u))
    const air = posed(p, {
      at: [0.08, 0, 0.75 + 0.7 * arc],
      turn: [-0.75 + 0.7 * u, 0, 0],
      waist: [0.1 - 0.4 * u, 0, 0],
      jaw: 0.9,
      feet: [
        [0.7, -0.3, 1.1 + 0.5 * arc - 0.6 * u],
        [0.7, 0.3, 1.15 + 0.5 * arc - 0.6 * u],
        [-0.6 + 0.5 * u, -0.22, 0.1 + 0.6 * arc],
        [-0.5 + 0.45 * u, 0.22, 0.1 + 0.6 * arc],
      ],
      loose: every(1),
      toes: [-0.4, -0.4, 1, 1],
    })
    const landed = nudge(p, {
      at: [0.08, 0, -0.18],
      turn: [0.3, 0, 0],
      neck: [0.2, 0, 0],
      jaw: 0.4,
    })
    return u < 1 ? posed(low, air, clamp(u / 0.12)) : posed(landed, p, o.act.r)
  },
  // 軒から落ちる。翼を畳んで爪を下へ揃え、着地で深く沈む。
  drop: (p, o) => {
    const tip = nudge(posed(p, squat), {
      at: [0.1, 0, -0.05],
      turn: [0.5, 0, 0],
      neck: [0.4, 0, 0],
    })
    const fall = posed(p, {
      at: [0, 0, 0.75],
      turn: [-0.45, 0, 0],
      waist: [-0.2, 0, 0],
      neck: [0.2, 0, 0],
      head: [0.5, 0, 0],
      jaw: 0.9,
      feet: [
        [0.5, -0.4, 0.75],
        [0.5, 0.4, 0.75],
        [0.2, -0.24, 0.02],
        [0.24, 0.24, 0.02],
      ],
      loose: every(1),
      toes: [-0.2, -0.2, -0.3, -0.3],
    })
    const crash = nudge(
      posed(p, {
        feet: [
          [0.42, -0.34, 0],
          [0.42, 0.34, 0],
          [-0.1, -0.28, 0],
          [-0.1, 0.28, 0],
        ],
        loose: every(1),
      }),
      { at: [0, 0, -0.24], turn: [0.32, 0, 0], neck: [0.35, 0, 0], waist: [-0.3, 0, 0] },
    )
    const pose =
      o.act.fly <= 0
        ? posed(p, tip, o.act.w)
        : posed(posed(tip, fall, clamp(o.act.fly * 5)), crash, clamp((o.act.fly - 0.88) / 0.12))
    return posed(pose, p, o.act.r)
  },
}
// 砕けた石。部位ごとに外へ転がり、割れた面を見せて積もる。
function shatter(out: Volumes, from: number, s: Subject, since: number) {
  const fall = clamp((since - 0.08) / 0.45)
  if (fall <= 0) return
  const e = fall * fall
  for (let i = from; i < out.count; i++) {
    const a = out.data,
      o = i * stride,
      model = out.models[i]!
    const half = [model.w / 2, model.d / 2, model.h / 2]
    const mid = [0, 1, 2].map(
      (j) =>
        a[o + 3 + 4 * j]! +
        a[o + j]! * half[0]! +
        a[o + 4 + j]! * half[1]! +
        a[o + 8 + j]! * half[2]!,
    )
    const n = i - from
    const spin = (trait(s.seed + n, 4) - 0.5) * 3.4 * e,
      way = trait(s.seed + n, 5) * 6.28,
      far = (0.12 + 0.5 * trait(s.seed + n, 6)) * ease(clamp(since / 0.7))
    const [ux, uy] = [Math.cos(way), Math.sin(way)],
      c = Math.cos(spin),
      d = Math.sin(spin)
    // 水平な軸 (ux, uy) の周りに回す。
    const turn = (x: number, y: number, z: number): Vec => {
      const dot = (x * ux + y * uy) * (1 - c)
      return [
        x * c + uy * z * d + ux * dot,
        y * c - ux * z * d + uy * dot,
        z * c + (ux * y - uy * x) * d,
      ]
    }
    for (const q of [0, 4, 8]) {
      const v = turn(a[o + q]!, a[o + q + 1]!, a[o + q + 2]!)
      for (let j = 0; j < 3; j++) a[o + q + j] = v[j]!
    }
    const low =
      Math.abs(a[o + 2]!) * half[0]! +
      Math.abs(a[o + 6]!) * half[1]! +
      Math.abs(a[o + 10]!) * half[2]!
    const at = [
      mid[0]! + Math.cos(way) * far,
      mid[1]! + Math.sin(way) * far,
      mid[2]! + (s.z + low * 0.72 - mid[2]!) * e,
    ]
    for (let j = 0; j < 3; j++)
      a[o + 3 + 4 * j] =
        at[j]! - a[o + j]! * half[0]! - a[o + 4 + j]! * half[1]! - a[o + 8 + j]! * half[2]!
  }
}
export function gargoyle(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const stone = clamp(s.form?.['stone'] ?? 0)
  const aloft = s.dead !== undefined ? 0 : (s.aloft ?? 0)
  const size = (s.size ?? 1) * (1.02 + q(17) * 0.12)
  const from = out.count
  const pose = poses[s.seed % poses.length]!
  const asIs = stone > 0.5 && !s.act
  const flying = aloft > 0.05 && !asIs && s.act?.name !== 'drop'
  const {
    built: b,
    dress,
    mood,
    live,
  } = living(out, s, seconds, m, {
    rig,
    parts: asIs || s.dead !== undefined ? asleep : awakened,
    size,
    dress: {},
    stand,
    dash: { neck: [-0.15, 0, 0], turn: [-0.05, 0, 0], tail: [0.2, 0, 0], jaw: 0.6 },
    amp: { rise: 1.3, pitch: 1.2, flex: 0.5, nod: 0.12 },
    moods,
    habit: (p, o) => {
      const high = drift(o.k, 'fly', flying ? 1 : 0, 9, m.dt)
      const soar = posed(p, {
        turn: [-0.35, 0, 0],
        waist: [0, 0, 0],
        neck: [-0.1, 0, p.neck[2]],
        feet: [
          [0.42, -0.26, 0.42],
          [0.42, 0.26, 0.42],
          [-0.36, -0.18, 0.2],
          [-0.4, 0.18, 0.2],
        ],
        loose: every(1),
        toes: [0.8, 0.8, 1.2, 1.2],
      })
      // 石なので、動くたびに一度止まってから軋むように進む。
      return nudge(high > 0.01 ? posed(p, soar, high) : p, {
        at: [0, 0, aloft / size + high * 0.08 * Math.cos((o.k.values['flap'] ?? 0) + 2.4)],
      })
    },
    moves,
    still: [
      {
        ...pose,
        at: [pose.at[0], pose.at[1], pose.at[2] + aloft / size],
        feet: four((i): Vec => [pose.feet[i][0], pose.feet[i][1], pose.feet[i][2] + aloft / size]),
      },
      stone,
    ],
    // 倒れるときは姿勢を保ったまま砕ける。
    drop: (base) => base,
    look: { notch: 3, most: stone > 0.5 ? 0 : 1.2 },
  })
  const { act, k } = mood
  const high = live && !asIs ? highOf(mood) : 0
  const raised =
    act.name === 'leap' || act.name === 'drop'
      ? clamp(act.fly * 6) * (1 - act.r)
      : act.name === 'claw'
        ? 0.75 * act.w * (1 - act.h)
        : 0
  const half = stone > 0.5 && s.seed % 4 === 3 ? 0.55 : 0
  const open = Math.max(high, raised, half)
  if (open > 0.1) {
    const a = (k.values['flap'] = (k.values['flap'] ?? 0) + m.dt * 2.1 * Math.PI * 2 * high)
    const held: Spread =
      act.name === 'drop'
        ? { ...wide, raise: 0.85, sweep: 0.5, elbow: 1.1, wrist: 0.9, open: 0.7 }
        : { ...wide, raise: 0.55, twist: -0.2 }
    const set = between(shut, high > raised ? flap(a, 1) : held, open)
    for (const e of [-1, 1]) unfold(out, b.chest, wing, set, e, dress)
  } else
    for (const j of [0, 1] as const)
      out.put(folded[j](), pinned(b.chest, [0.12, (j ? 1 : -1) * 0.1, 0.15]), dress)
  if (!live) shatter(out, from, s, s.dead!)
  const d = spots(b, [0.18, 0, 0])
  return live && !asIs ? { ...d, glow: [d.head, d.chest] } : d
}
