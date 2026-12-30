import { clamp } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { cloth, gore, hair, skin } from '../core/ink.ts'
import type { Puppet } from '../core/puppet.ts'
import { add, along, at, blend, bone, norm, type Frame, type Vec } from '../core/rig.ts'
import { trail } from '../core/sway.ts'
import { mottle } from '../core/sculpt.ts'
import type { Dress, Volume, Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Mood, type Nature } from './beast/life.ts'
import { drift, every, memoOf, mixed, nudge, posed, struck, type Stance } from './beast/pose.ts'
import { dangle, spots } from './beast/rig.ts'
import { both, lock } from './beast/shape.ts'
import {
  key,
  kits,
  rigOf,
  strayHand,
  strayLong,
  strayLower,
  strayUpper,
  unit,
} from './beast/wolf.ts'

const ear = both(
  `${key}/ear`,
  unit,
  [
    [-0.06, -0.05, -0.16],
    [0.06, 0.05, 0.04],
  ],
  () => [
    {
      field: (x, y, z) =>
        Math.max(Math.abs(x) - 0.042 - z * 0.26, -0.13 - z, z - 0.02, Math.abs(y) - 0.0175),
      ink: hair(0.7),
    },
  ],
)
const rind = [0.3, 0.42, 0.24].map((long, i) =>
  lock(
    `${key}/rind${i}`,
    unit,
    long,
    0.06 + i * 0.012,
    (x, y, z) => (x < 0 ? gore(1.1) : skin(0.85 + mottle(x, y, z, 9, i) * 0.3)),
    i + 5,
    0.0165,
    0.55,
  ),
)
// 裂けたズボンの切れ端。
const tatter = [0.34, 0.26].map((long, i) =>
  lock(
    `${key}/tatter${i}`,
    unit,
    long,
    0.085 - i * 0.02,
    (x, y, z) => cloth(mottle(x, y * 2.2, z * 0.4, 16, i + 6) > 0.5 ? 1.1 : 0.5),
    i + 9,
    0.0165,
    0.6,
  ),
)
const upright = standing(rigOf(0), [-0.35, 0, 0], [0.12, 0, 0], [0.28, 0, 0], [1.0, 0, -0.25], {
  turn: [-0.92, 0, 0],
  waist: [0.3, 0, 0],
  feet: [
    [0.4, -0.38, 0.52],
    [0.4, 0.38, 0.52],
    [0, 0, 0],
    [0, 0, 0],
  ],
  loose: [1, 1, 0, 0],
  toes: [1.25, 1.25, 0, 0],
})
const prone = standing(rigOf(1), [-0.18, 0, 0], [0.0, 0, 0], [0.22, 0, 0], [0.75, 0, -0.15], {
  turn: [0.02, 0, 0],
  waist: [-0.22, 0, 0],
})
const arms = (
  p: Stance,
  l: Vec,
  r: Vec,
  toes: readonly [number, number] = [1.2, 1.2],
): Partial<Stance> => ({
  feet: [l, r, p.feet[2], p.feet[3]],
  loose: [1, 1, p.loose[2], p.loose[3]],
  toes: [toes[0], toes[1], p.toes[2], p.toes[3]],
})
const lowOf = (o: Mood) => o.k.values['low'] ?? 0
const moods: NonNullable<Nature['moods']> = {
  // 相手から目を離さず、低く構えて回り込む。
  wary: (p, o) => {
    const up = 1 - lowOf(o)
    return nudge(p, {
      at: [0, 0, -0.14 * up - 0.04],
      turn: [0.22 * up, 0, 0],
      neck: [0.12, 0, 0],
      jaw: 0.14 + 0.05 * Math.sin(o.t * 6),
    })
  },
  notice: (p) => nudge(p, { at: [0, 0, 0.03], neck: [-0.15, 0, 0], head: [-0.05, 0.25, 0] }),
  chase: (p) => nudge(p, { jaw: 0.35 }),
  eat: (p, o) => {
    const tug = Math.max(0, Math.sin(o.t * 4.1)) ** 3
    return nudge(
      posed(p, {
        ...prone,
        neck: [0.75 - 0.25 * tug, 0, 0.1],
        crest: [0.95 - 0.3 * tug, 0.2, 0.1],
        head: [1.1 - 0.3 * tug, 0.35 * tug, 0],
        jaw: 0.3,
        feet: [[0.6, -0.26, 0], [0.62, 0.22, 0], p.feet[2], p.feet[3]],
        loose: [1, 1, 0, 0],
      }),
      { at: [-0.05 * tug, 0, -0.16] },
    )
  },
  flee: (p) => nudge(p, { tail: [0.6, 0, 0], neck: [0.2, 0, 0] }),
}
const moves: Nature['moves'] = {
  // 片腕を後ろ高く引き、腰ごと回して爪を振り抜く。
  slash: (p, o) => {
    const right = o.m.act.count % 2 === 0
    const e = right ? 1 : -1
    const up: Stance = {
      ...upright,
      feet: p.feet,
      neck: [-0.3, 0, p.neck[2]],
      crest: [0.05, 0, p.crest[2]],
      head: [0.2, 0, p.head[2]],
    }
    // 爪を振る腕と控える腕の位置を、左、右の順に直す。
    const swap = (a: Vec, b: Vec, f: (v: Vec, i: number) => Vec): readonly [Vec, Vec] =>
      right ? [f(b, 0), f(a, 1)] : [f(a, 0), f(b, 1)]
    const wind = nudge(
      posed(up, {
        ...arms(
          up,
          ...swap([0.42, -0.3, 1.0], [-0.22, 0.62, 1.85], (v, i) => [
            v[0],
            Math.abs(v[1]) * (i ? 1 : -1),
            v[2],
          ]),
          [0.2, 0.2],
        ),
        jaw: 0.5,
      }),
      {
        at: [-0.12, 0, -0.06],
        turn: [-0.16, 0.12 * e, 0.55 * e],
        waist: [0, 0, -0.4 * e],
      },
    )
    const across = o.act.h
    const hit = nudge(
      posed(up, {
        ...arms(
          up,
          ...swap(
            [0.1, 0.42, 0.75],
            [0.95 - 0.25 * across, 0.1 - 0.4 * across, 0.95 - 0.35 * across],
            (v, i) =>
              right
                ? i
                  ? v
                  : [v[0], -Math.abs(v[1]), v[2]]
                : i
                  ? [v[0], Math.abs(v[1]), v[2]]
                  : [v[0], -v[1], v[2]],
          ),
          [0.5, 0.5],
        ),
        jaw: 0.7,
      }),
      {
        at: [0.24, 0, -0.16],
        turn: [0.42, -0.1 * e, -0.6 * e],
        waist: [0, 0, 0.45 * e],
      },
    )
    return struck(p, o.act, wind, hit)
  },
  bite: (p, o) =>
    struck(
      p,
      o.act,
      nudge(
        posed(p, {
          neck: [-0.75, 0, p.neck[2]],
          crest: [-0.1, 0, p.crest[2]],
          head: [0.1, 0, p.head[2]],
        }),
        {
          at: [-0.26, 0, -0.06],
          turn: [-0.3 * (1 - lowOf(o)), 0, 0],
          waist: [-0.2, 0, 0],
          jaw: 1.05,
        },
      ),
      nudge(
        posed(p, {
          neck: [0.05, 0, p.neck[2]],
          crest: [0.1, 0.1, p.crest[2]],
          head: [0.2, 0.3 * Math.sin(o.t * 30) * (1 - o.act.r), p.head[2]],
        }),
        {
          at: [0.42, 0, -0.16],
          turn: [0.55 * (1 - lowOf(o)), 0, 0],
          jaw: 0.06,
        },
      ),
    ),
  // 両手を地面へ突いて縮み、体を伸ばして跳び、両の爪から落ちる。
  leap: (p, o) => {
    const u = o.act.fly
    const crouched = nudge(
      posed(p, {
        ...prone,
        neck: [0.02, 0, p.neck[2]],
        crest: [-0.05, 0, p.crest[2]],
        head: [0.1, 0, p.head[2]],
        jaw: 0.3,
        feet: [[0.34, -0.3, 0], [0.34, 0.3, 0], p.feet[2], p.feet[3]],
        loose: [1, 1, 0, 0],
        toes: every(0),
      }),
      { at: [-0.12, 0, -0.24], turn: [-0.05, 0, 0], waist: [-0.55, 0, 0] },
    )
    if (u <= 0) return posed(p, crouched, o.act.w)
    const arc = Math.sin(Math.PI * clamp(u * 0.94 + 0.06))
    const air: Stance = {
      ...p,
      at: [0.1, 0, 0.95 + 0.85 * arc],
      turn: [-0.62 + 0.95 * u, 0, 0],
      waist: [0.25 - 0.6 * u, 0, 0],
      neck: [-0.35, 0, p.neck[2]],
      crest: [0, 0, p.crest[2]],
      head: [0.2, 0, p.head[2]],
      jaw: 0.95,
      tail: [0.1, 0, 0.1],
      feet: [
        [0.75 + 0.2 * u, -0.42 + 0.14 * u, 1.35 + 0.8 * arc - 0.85 * u],
        [0.72 + 0.25 * u, 0.46 - 0.16 * u, 1.45 + 0.8 * arc - 0.95 * u],
        [-0.95 + 0.75 * u, -0.18, 0.1 + 0.85 * arc],
        [-0.8 + 0.7 * u, 0.18, 0.05 + 0.8 * arc],
      ],
      loose: every(1),
      toes: [-0.4 + 0.6 * u, -0.4 + 0.6 * u, 1.2, 1.2],
    }
    const landed = nudge(
      posed(p, {
        ...prone,
        feet: [[0.62, -0.26, 0], [0.62, 0.26, 0], p.feet[2], p.feet[3]],
        loose: [1, 1, 0, 0],
        neck: [0.05, 0, p.neck[2]],
        head: [0.25, 0, p.head[2]],
        jaw: 0.6,
      }),
      { at: [0.1, 0, -0.2], turn: [0.12, 0, 0] },
    )
    return u < 1 ? posed(crouched, air, clamp(u / 0.12)) : posed(landed, p, o.act.r)
  },
  howl: (p, o) => {
    const wave = 0.03 * Math.sin(o.t * 22)
    const up: Stance = { ...upright, feet: p.feet }
    return struck(
      p,
      o.act,
      nudge(posed(up, arms(up, [0.5, -0.22, 0.75], [0.5, 0.22, 0.75])), {
        at: [0, 0, -0.16],
        turn: [0.35, 0, 0],
        neck: [0.7, 0, 0],
        crest: [0.7, 0, 0],
        head: [0.5, 0, 0],
      }),
      nudge(
        posed(up, {
          ...arms(up, [0.02, -0.72, 0.85], [0.02, 0.72, 0.85], [0.9, 0.9]),
          neck: [-1.05, 0, 0],
          crest: [-1.2 + wave, 0, 0],
          head: [-1.0 + wave, 0, 0],
          jaw: 0.8,
        }),
        { at: [-0.02, 0, 0.05], turn: [-0.28, 0, 0] },
      ),
    )
  },
}
// 生えた腕。付け根は胸の座標、向きは体の正面を基準に、右肩が膨れた形を書く。
type Stray = {
  root: Vec
  // 上腕、前腕、手の向き。
  rest: readonly [Vec, Vec, Vec]
  // 襲う時の向き。
  reach: readonly [Vec, Vec, Vec]
  size: number
  sleeve?: boolean
}
const strays: readonly Stray[] = [
  // 頭の上を越えて前へ垂れる。
  {
    root: [0.25, 0.13, 0.31],
    rest: [
      [0.05, 0.5, 0.9],
      [1, 0.2, 0.1],
      [0.7, 0, -0.9],
    ],
    reach: [
      [0.6, 0.35, 0.8],
      [1, 0, 0.35],
      [1, 0, -0.1],
    ],
    size: 1.16,
  },
  // 肩の後ろで外へ張り、先が下がる。
  {
    root: [0.08, 0.24, 0.22],
    rest: [
      [-0.55, 0.75, 0.6],
      [-0.1, 0.5, -0.9],
      [0.5, 0, -1],
    ],
    reach: [
      [0.1, 1, 0.5],
      [1, 0.45, 0.1],
      [1, 0, -0.2],
    ],
    size: 1.02,
    sleeve: true,
  },
  // 首をまたいで、喉をつかむ。
  {
    root: [0.33, 0.12, 0.2],
    rest: [
      [0.45, -0.5, 0.6],
      [0.65, -0.6, -0.6],
      [0.3, 0.5, -0.9],
    ],
    reach: [
      [0.25, -0.9, 0.7],
      [0.8, -0.7, 0.35],
      [1, 0, -0.2],
    ],
    size: 0.94,
  },
  {
    root: [-0.02, 0.17, 0.17],
    rest: [
      [-0.9, 0.15, 0.5],
      [-0.35, 0.2, -1],
      [0.2, 0, -1],
    ],
    reach: [
      [-0.6, 0.5, 0.8],
      [0.3, 0.3, 1],
      [0.9, 0, 0.5],
    ],
    size: 0.86,
  },
]
const others = [0x857a62, 0x5c493d, 0x707173, 0x4f4a4c]
const coats = [0x121015, 0x1b140f, 0x16181d]
export function wolf(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const k = memoOf(m)
  // 膨れる肩の側。
  const v = (s.seed >> 1) & 1 ? 1 : 0,
    f = v ? -1 : 1
  const want = clamp(
    s.form?.['low'] ?? (s.running || s.mind === 'eat' || s.mind === 'flee' ? 1 : 0),
  )
  const low = drift(k, 'low', want, 7, Math.min(0.1, Math.max(0, seconds - m.time)))
  const rig = rigOf(low)
  const dress: Dress = {
    hair: coats[Math.floor(q(21) * 3)]!,
    skin: 0x7d6a5a,
    trim: [0x8a8070, 0x5d6470, 0x6d5a40][Math.floor(q(23) * 3)]!,
    cloth: [0x3a3630, 0x2f2d36, 0x40301f][Math.floor(q(22) * 3)]!,
  }
  const {
    built: b,
    dress: own,
    live,
    mood,
  } = living(out, s, seconds, m, {
    rig,
    parts: kits[v],
    size: (s.size ?? 1) * (1 + q(17) * 0.08),
    dress,
    stand: mixed(upright, prone, low),
    dash: {
      neck: [-0.1, 0, 0],
      crest: [0.02, 0, 0],
      head: [0.15, 0, 0],
      tail: [0.15, 0, 0],
      jaw: 0.5,
    },
    amp: { rise: 1.2, pitch: 1.15, flex: 0.6, nod: 0.14 },
    moods,
    habit: (p, o) => {
      const up = 1 - low
      const a = Math.sin(o.m.phase + (o.seed & 1 ? 0 : Math.PI)) * o.go * up
      // 長い腕は肩の重みで遅れて振れ、荒い息で肩が上下する。
      const heave = Math.sin(o.t * 3.4 + o.seed) * 0.014
      const next = nudge(p, {
        at: [0, 0.03 * a, heave * up - 0.03 * Math.abs(a)],
        turn: [0.1 * o.go * up + heave, 0.05 * a, 0.12 * a],
        waist: [0, 0, -0.16 * a],
        head: [0.08 * o.tic, 0.7 * o.tic, 0.3 * o.tic],
        tail: [0, 0.15 * Math.sin(o.t * 1.9), 0],
      })
      if (up > 0.02)
        next.feet = [
          [p.feet[0][0] + 0.24 * a, p.feet[0][1] - 0.02, p.feet[0][2] + 0.03 * Math.sin(o.t * 2.3)],
          [
            p.feet[1][0] - 0.24 * a,
            p.feet[1][1] + 0.02,
            p.feet[1][2] + 0.03 * Math.sin(o.t * 2.1 + 1),
          ],
          p.feet[2],
          p.feet[3],
        ]
      return next
    },
    moves,
    fall: { fore: 0.3, hind: 0.32, reach: 0.95 },
    look: { notch: 0, most: 1.5 },
  })
  const skip = s.lost?.includes('head')
  if (!skip) {
    for (const j of [0, 1] as const) {
      const y = j ? 1 : -1
      const back = s.act || s.running ? 0.9 : 0.1
      out.put(
        ear[j](),
        dangle(
          k,
          `ear${j}`,
          m,
          b.head,
          [-0.03, 0.052 * y, 0.06],
          [-0.25 - back, 0.35 * y, 1],
          live ? 0 : 0.4,
          0.13,
          220,
          0.4,
        ),
        own,
      )
    }
  }
  // 生えた腕は、持ち主と関わりなく宙を探り、襲う時だけ揃って相手へ伸びる。
  const { act, t, tic } = mood
  const eager = Math.max(act.w * (1 - act.r), s.mind === 'notice' ? 0.5 : 0)
  const base = live ? b.root : b.chest
  strays.forEach(({ root, rest, reach, size, sleeve }, i) => {
    if (i === 3 && q(40) < 0.3) return
    const big = b.size * size * (0.94 + q(41 + i) * 0.16)
    const pace = 0.9 + 0.35 * q(45 + i)
    const bias = (q(55 + i) - 0.5) * 0.5
    const lash = 0.25 * act.h * (1 - act.r)
    // 先の節ほど大きく揺れる。
    const joint = (n: 0 | 1 | 2, from: Vec, long: number): Frame => {
      const floor = s.z + 0.05
      const start: Vec = [from[0], from[1], Math.max(from[2], floor)]
      const far = live ? [0.1, 0.22, 0.4][n]! : 0
      const w = (o: number) => far * Math.sin(t * pace + i * 2.1 + n * 0.8 + o + s.seed)
      const way = blend(rest[n], reach[n], eager)
      const aim = along(base, [
        way[0] + w(0) + tic * far,
        (way[1] + w(1.7) + bias) * f,
        way[2] + w(3.1) + lash,
      ])
      const dir = norm(blend(norm(aim), [0, 0, -1], live ? 0 : 0.6))
      const tip = add(start, [dir[0] * long * big, dir[1] * long * big, dir[2] * long * big])
      const still = bone(
        start,
        [tip[0], tip[1], Math.max(tip[2], floor)],
        along(base, [1, 0, 0.01]),
        big,
      )
      return trail(k.bobs, `stray${i}${n}`, still, [0, 0, 0], [0, 0, -long], m.dt, 90, 9, 0.8)
    }
    const [long, short] = strayLong
    const dyes = { ...own, skin: others[(i + Math.floor(q(50) * 4)) % 4]! }
    const upper = joint(0, at(b.chest, [root[0], root[1] * f, root[2]]), long)
    const lower = joint(1, at(upper, [0, 0, -long]), short)
    const palm = joint(2, at(lower, [0, 0, -short]), 0.16)
    out.put(strayUpper[sleeve ? 1 : 0](), upper, dyes)
    out.put(strayLower(), lower, dyes)
    out.put(strayHand[f > 0 ? 1 : 0](), palm, dyes)
  })
  // 腕と背からぶら下がる皮。
  const rag = (part: () => Volume, name: string, holder: Frame, from: Vec, way: Vec) =>
    out.put(part(), dangle(k, name, m, holder, from, way, 0.85, 0.3, 42, 1.3), own)
  rag(rind[0]!, 'r0', b.chest, [0.16, 0.24, -0.04], [0, 0.4, -1])
  rag(rind[1]!, 'r1', b.chest, [0.1, -0.22, -0.02], [-0.2, -0.4, -1])
  rag(rind[2]!, 'r2', b.pelvis, [0.02, 0.15, 0], [0, 0.3, -1])
  rag(tatter[0]!, 't0', b.pelvis, [-0.12, 0.09 * f, 0.08], [-1, 0.3 * f, -0.4])
  rag(tatter[1]!, 't1', b.pelvis, [-0.07, -0.16 * f, 0.03], [-0.5, -0.8 * f, -0.6])
  const d = spots(b, [0.18, 0, 0])
  return { ...d, eyes: [1, -1].map((i) => at(b.head, [0.1, 0.05 * i, 0.024])) }
}
