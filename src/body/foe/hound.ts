import { clamp } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Puppet } from '../core/puppet.ts'
import { at, chain, frame } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Mood, type Nature } from './beast/life.ts'
import { every, nudge, posed, struck, type Stance } from './beast/pose.ts'
import { dangle, spots } from './beast/rig.ts'
import { coats, flap, houndRig, kitOf, ribs } from './beast/hound.ts'

const stand = standing(houndRig, [-0.42, 0, 0], [-0.3, 0, 0], [0.32, 0, 0], [0.75, 0, -0.12], {
  turn: [0.06, 0, 0],
  waist: [-0.2, 0, 0],
})
// 跳びかかり。溜めは後ろ脚へ体を沈め、宙では四肢を伸ばし、前脚から着く。
export function pounce(p: Stance, { act }: Mood, tall: number): Stance {
  const crouched = nudge(p, {
    at: [-0.24 * tall, 0, -0.3 * tall],
    turn: [-0.12, 0, 0],
    waist: [-0.55, 0, 0],
    neck: [0.45, 0, 0],
    crest: [0.3, 0, 0],
    head: [-0.1, 0, 0],
    tail: [-0.3, 0, 0],
  })
  const u = act.fly
  const arc = Math.sin(Math.PI * clamp(u * 0.95 + 0.05))
  const air: Stance = {
    ...p,
    at: [0.1 * tall, 0, tall * (1 + 0.75 * arc)],
    turn: [0.75 * (u - 0.52), 0, 0],
    waist: [0.28 - 0.5 * u, 0, 0],
    neck: [-0.15, 0, p.neck[2]],
    crest: [0, 0, p.crest[2]],
    head: [0.1, 0, p.head[2]],
    jaw: 0.75,
    tail: [-0.1, 0, 0],
    feet: [
      [0.95 * tall, -0.14 * tall, tall * (0.55 + 0.7 * arc) * (1 - u * 0.75)],
      [0.85 * tall, 0.16 * tall, tall * (0.4 + 0.75 * arc) * (1 - u * 0.75)],
      [-tall * (1.15 - 0.75 * u), -0.13 * tall, tall * (0.1 + 0.8 * arc)],
      [-tall * (1.25 - 0.9 * u), 0.13 * tall, tall * (0.06 + 0.75 * arc)],
    ],
    loose: every(1),
    toes: [0.3, 0.3, 1.1, 1.1],
  }
  const landed = nudge(p, {
    at: [0.16 * tall, 0, -0.26 * tall],
    turn: [0.26, 0, 0],
    waist: [-0.3, 0, 0],
    neck: [0.3, 0, 0],
    crest: [0.2, 0, 0],
    head: [0.1, 0, 0],
    jaw: 0.5,
  })
  if (u <= 0) return posed(p, crouched, act.w)
  return u < 1 ? posed(crouched, air, clamp(u / 0.14)) : posed(landed, p, act.r)
}
export const moods: NonNullable<Nature['moods']> = {
  // 血の跡をたどり、鼻を地面に付けて左右へ振る。
  wary: (p, { t, seed, go }) => {
    const sniff = Math.sin(t * 13 + seed) * (Math.sin(t * 2.1) > -0.3 ? 1 : 0),
      sweep = Math.sin(t * 1.7 + seed)
    return nudge(
      posed(p, {
        neck: [0.5, 0, 0.32 * sweep],
        crest: [0.75, 0, 0.55 * sweep],
        head: [0.72 + 0.05 * sniff, 0, 0.6 * sweep],
      }),
      {
        at: [0.02, 0, -0.05 - 0.01 * go],
        turn: [0.14, 0, 0.04 * sweep],
        tail: [-0.5, 0.2 * Math.sin(t * 5), 0],
      },
    )
  },
  // 草を嗅いでいた鼻を上げ、唸りながら歯を剝く。
  notice: (p) =>
    nudge(posed(p, { neck: [-0.68, 0, 0], crest: [-0.38, 0, 0], head: [0.08, 0, 0] }), {
      at: [-0.03, 0, -0.05],
      jaw: 0.48,
      tail: [-0.7, 0, 0],
    }),
  chase: (p, { gallop }) =>
    nudge(posed(p, { neck: [-0.16, 0, 0], crest: [-0.05, 0, 0], head: [0.14, 0, 0] }, 1 - gallop), {
      jaw: 0.25,
    }),
  eat: (p, { t, seed }) => {
    const tug = Math.max(0, Math.sin(t * 4.3 + seed)) ** 3
    return nudge(
      posed(p, {
        neck: [0.62 - 0.2 * tug, 0.1, 0.1],
        crest: [0.85 - 0.3 * tug, 0.2, 0.1],
        head: [0.9 - 0.3 * tug, 0.3 * tug, 0.25 * tug],
        jaw: 0.25,
      }),
      {
        at: [-0.02 - 0.03 * tug, 0, -0.07],
        turn: [0.22, 0, 0],
      },
    )
  },
  rest: (p, { t }) =>
    nudge(p, {
      at: [0, 0, -0.03],
      neck: [0.5, 0, 0],
      crest: [0.5, 0, 0],
      head: [0.35 + 0.04 * Math.sin(t * 7), 0, 0],
      jaw: 0.3,
    }),
  flee: (p) => nudge(p, { tail: [0.7, 0, 0], neck: [0.3, 0, 0] }),
}
export const houndMoves: Nature['moves'] = {
  // 噛みつき。後ろへ引いてから首を伸ばし、噛んだまま振る。
  bite: (p, o) => {
    const shake = Math.sin(o.t * 34) * o.act.h * (1 - o.act.r)
    return struck(
      p,
      o.act,
      nudge(p, {
        // 胸を地面へ伏せ、尻を上げて引く。
        at: [-0.2, 0, -0.15],
        turn: [0.34, 0, 0],
        waist: [-0.3, 0, 0],
        neck: [-0.8, 0, 0],
        crest: [0.25, 0, 0],
        head: [0.05, 0, 0],
        jaw: 0.85,
        tail: [-0.9, 0, 0],
      }),
      nudge(
        posed(p, {
          neck: [-0.22, 0, p.neck[2]],
          crest: [-0.1, 0, p.crest[2]],
          head: [0, 0.35 * shake, p.head[2] + 0.3 * shake],
          feet: [[0.62, -0.1, 0.2], [0.55, 0.1, 0.12], p.feet[2], p.feet[3]],
          loose: [1, 1, 0, 0],
        }),
        {
          at: [0.32, 0, 0.05],
          turn: [-0.24, 0, 0],
          waist: [0.35, 0, 0],
          jaw: 0.08,
        },
      ),
    )
  },
  leap: (p, o) => pounce(p, o, houndRig.tall),
  // 遠吠え。前脚を突っ張り、喉をまっすぐ上へ伸ばす。
  howl: (p, o) => {
    const up = o.act.fly > 0 ? 1 : o.act.w * 0.4
    const wave = 0.04 * Math.sin(o.t * 21) * up
    return struck(
      p,
      o.act,
      nudge(p, { at: [-0.03, 0, -0.05], neck: [0.5, 0, 0], crest: [0.7, 0, 0], head: [0.6, 0, 0] }),
      nudge(
        posed(p, {
          neck: [-0.95, 0, 0],
          crest: [-1.15 + wave, 0, 0],
          head: [-1.05 + wave, 0, 0],
          jaw: 0.62,
        }),
        {
          at: [-0.05, 0, 0],
          turn: [-0.16, 0, 0],
          waist: [-0.15, 0, 0],
        },
      ),
    )
  },
}
export function hound(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const v = s.seed % 2 ? 1 : 0
  const dress: Dress = { hair: coats[Math.floor(q(21) * 4)]!, skin: 0xa39484 }
  const lame = 2 + (s.seed % 2)
  const n: Nature = {
    rig: houndRig,
    parts: kitOf(v),
    size: (s.size ?? 1) * (0.98 + q(17) * 0.14),
    dress,
    stand,
    dash: {
      neck: [-0.1, 0, 0],
      crest: [0.02, 0, 0],
      head: [0.12, 0, 0],
      tail: [0.05, 0, 0],
      jaw: 0.4,
    },
    amp: { rise: 1.2, pitch: 1.15, flex: 0.62, nod: 0.16 },
    moods,
    // 片方の後ろ脚をかばい、着くたびに腰が落ちる。
    habit: (p, o) => {
      // 唸る時はかばう脚と反対の肩を張り出し、飛び出す前に顎を攻撃の軸へ戻す。
      const dip =
          Math.max(0, Math.sin(o.m.phase + (lame === 2 ? 0 : Math.PI))) * o.go * (1 - o.gallop),
        brace = o.act.name === 'bite' ? 1 - o.act.w : s.mind === 'notice' ? 1 : 0,
        side = (v ? -1 : 1) * brace
      return nudge(p, {
        at: [0, 0.22 * side, 0.09 * brace - 0.018 * dip],
        turn: [0, 0, 0.42 * side],
        waist: [0.1 * dip, 0.16 * dip * (lame === 2 ? -1 : 1), -0.26 * side],
        neck: [0, (q(7) - 0.5) * 0.3, 0.48 * side],
        crest: [0, 0, 0.16 * side],
        head: [0.1 * o.tic, 0.6 * o.tic, 0.5 * o.tic + (q(8) - 0.5) * 0.3 - 0.42 * side],
        jaw: 0.2 + 0.05 * Math.sin(o.t * 9),
      })
    },
    moves: houndMoves,
    fall: { fore: 0.2, hind: 0.3, reach: 0.6 },
    look: { notch: 4, most: 1.2 },
  }
  const shown = living(out, s, seconds, m, n)
  const { built: b, dress: own, mood } = shown
  const k = mood.k
  // 脇腹を破った肋は、息と動作で開閉する。裂けた側は体型で決まる。
  const { act, t } = mood
  const breath = shown.live ? 0.05 * Math.sin(t * 3.1 + s.seed) : 0
  const spread = breath + 0.25 * act.w * (1 - act.h) - 0.15 * act.h * (1 - act.r)
  out.put(ribs[v](), chain(b.chest, frame(0, 0, 0.02, 0, 0, v ? -spread : spread)), own)
  for (const j of [0, 1] as const) {
    const y = j ? 1 : -1
    out.put(
      flap[j](),
      dangle(
        k,
        `ear${j}`,
        m,
        b.head,
        [-0.03, 0.052 * y, 0.036],
        [-0.6, y * 0.5, 0],
        0.65,
        0.12,
        90,
      ),
      own,
    )
  }
  const d = spots(b, [0.12, 0, 0])
  return { ...d, eyes: [1, -1].map((i) => at(b.head, [0.078, 0.045 * i, 0.026])) }
}
