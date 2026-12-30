import { clamp } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Puppet } from '../core/puppet.ts'
import { chain, frame, type Frame, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Mood, type Nature } from './beast/life.ts'
import { drift, every, mixed, nudge, posed, struck, type Stance } from './beast/pose.ts'
import { dangle, spots } from './beast/rig.ts'
import { curtains, ear, mandible, manes, rig, slain, torn, whole } from './beast/kelpie.ts'

const stand = standing(rig, [-0.84, 0, 0], [-0.62, 0, 0], [0.5, 0, 0], [1.2, 0, 0.12])
// 片膝を突いて背を差し出す。首は相手の方へ穏やかに曲げる。
const bow = (p: Stance, o: Mood): Stance => ({
  ...posed(p, {
    at: [-0.12, 0, 0.92],
    turn: [0.3, 0, 0],
    waist: [0.06, 0, 0],
    neck: [-0.36, 0, p.neck[2] + 0.35],
    crest: [0.02, 0.1, p.crest[2] + 0.7],
    head: [0.62 + 0.05 * Math.sin(o.t * 0.8), 0.12, p.head[2] + 1.0],
    feet: [
      [0.02, -0.19, 0.07],
      [0.92, 0.19, 0],
      [-0.64, -0.19, 0],
      [-0.52, 0.19, 0],
    ],
    loose: every(1),
    toes: [1.5, 0.1, 0, 0],
    jaw: 0,
  }),
})
const moods: NonNullable<Nature['moods']> = {
  idle: (p, o) =>
    nudge(p, {
      neck: [0.12 * Math.sin(o.t * 0.5), 0, 0.1 * Math.sin(o.t * 0.37)],
      head: [0.05 * Math.sin(o.t * 0.9), 0, 0.15 * Math.sin(o.t * 0.37)],
      tail: [0, 0.3 * Math.sin(o.t * 1.1), 0],
    }),
  notice: (p) => nudge(p, { neck: [0.25, 0, 0], crest: [0.4, 0, 0], head: [-0.25, 0, 0] }),
  // 首を高く立て、開いた喉と胸を見せて迫る。
  chase: (p, o) =>
    nudge(p, {
      neck: [-0.36 + 0.05 * Math.sin(o.t * 1.7), 0, 0.08 * Math.sin(o.t * 1.1)],
      crest: [0.16, 0, 0.12 * Math.sin(o.t * 1.1 - 0.5)],
      head: [0.12, 0, 0],
      jaw: 0.35,
    }),
  wary: (p) => nudge(p, { neck: [0.5, 0, 0], crest: [0.6, 0, 0], head: [0.1, 0, 0] }),
  eat: (p, o) =>
    nudge(p, {
      neck: [1.3, 0, 0],
      crest: [1.5, 0, 0],
      head: [0.7 + 0.1 * Math.sin(o.t * 6), 0, 0],
      jaw: 0.3,
    }),
}
const moves: Nature['moves'] = {
  rear: (p, o) => {
    const { act: a } = o
    const paw = Math.sin(o.t * 12) * (1 - a.h)
    const up = posed(p, {
      at: [-0.3, 0, 1.6],
      turn: [-1, 0.05 * paw, 0],
      waist: [0.4, 0, 0],
      neck: [-1.25, 0, p.neck[2]],
      crest: [-0.75, 0, p.crest[2]],
      head: [0.2, 0.2 * paw, p.head[2]],
      jaw: 0.9,
      feet: [
        [0.5, -0.17, 1.35 + 0.18 * paw],
        [0.6, 0.17, 1.45 - 0.18 * paw],
        [-0.6, -0.17, 0],
        [-0.5, 0.17, 0],
      ],
      loose: [1, 1, 0, 0],
      toes: [0.9, 0.9, 0, 0],
      tail: [0.6, 0, 0.1],
    })
    return struck(
      p,
      a,
      up,
      nudge(p, {
        at: [0.12, 0, -0.14],
        turn: [0.24, 0, 0],
        neck: [0.9, 0, 0],
        crest: [0.9, 0, 0],
        head: [0, 0, 0],
        waist: [-0.25, 0, 0],
        jaw: 0.3,
      }),
    )
  },
  // 首を後ろへ畳んでから、蛇のように打ち出す。
  bite: (p, o) =>
    struck(
      p,
      o.act,
      nudge(p, {
        at: [-0.14, 0, -0.06],
        neck: [-0.5, 0, 0],
        crest: [0.95, 0, 0],
        head: [-0.2, 0, 0],
        jaw: 1.05,
        waist: [-0.2, 0, 0],
      }),
      nudge(
        posed(p, {
          neck: [0.02, 0, p.neck[2]],
          crest: [0.16, 0, p.crest[2]],
          head: [0.2, 0.3, p.head[2]],
        }),
        { at: [0.2, 0, -0.04], turn: [0.08, 0, 0], jaw: 0.12 },
      ),
    ),
  // 噛んだまま後ろへ引き、首を左右へ振り回す。
  drag: (p, o) => {
    const { act: a } = o
    const pull = Math.max(0, Math.sin(a.fly * 21)) * (1 - a.r),
      sway = Math.sin(a.fly * 10.5)
    return struck(
      p,
      a,
      nudge(p, {
        at: [0.08, 0, -0.06],
        neck: [0.75, 0, 0],
        crest: [1.05, 0, 0],
        head: [0.2, 0, 0],
        jaw: 0.9,
      }),
      nudge(
        posed(p, {
          neck: [0.42, 0.1 * sway, 0.3 * sway],
          crest: [0.72, 0.3 * sway, 0.5 * sway],
          head: [0.55, 0.4 * sway, 0.65 * sway],
          jaw: 0.14,
        }),
        {
          at: [-0.2 - 0.16 * pull, 0, -0.18 - 0.05 * pull],
          turn: [-0.1, 0.06 * sway, 0],
          waist: [-0.35, 0, -0.1 * sway],
        },
      ),
    )
  },
}
const coats = [0x1c2429, 0x1b211f, 0x222028]
export function kelpie(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const lure = clamp(s.form?.['lure'] ?? 0),
    reveal = clamp(s.form?.['reveal'] ?? (s.act || s.mind === 'chase' ? 1 : 0)),
    deep = s.form?.['deep'] ?? 0
  const dead = s.dead !== undefined,
    bare = reveal > 0.3 || dead
  const dress: Dress = { hair: coats[Math.floor(q(21) * 3)]!, skin: 0xa9b0ac, wet: 0.25 }
  const {
    built: b,
    dress: own,
    mood,
    live,
    stance,
  } = living(out, s, seconds, m, {
    rig,
    parts: dead ? slain : bare ? torn : whole,
    size: (s.size ?? 1) * (0.98 + q(17) * 0.07),
    dress,
    stand,
    dash: { neck: [-0.4, 0, 0], crest: [-0.18, 0, 0], head: [0.35, 0, 0], tail: [0.35, 0, 0.05] },
    amp: { rise: 1.1, pitch: 0.75, flex: 0.3, nod: 0.2 },
    moods,
    habit: (p, o) => {
      let r = nudge(p, {
        jaw: reveal * (0.42 + 0.1 * Math.sin(o.t * 5)),
        head: [-0.3 * reveal, 0.25 * o.tic * reveal, 0],
        crest: [0.2 * reveal, 0, 0],
      })
      if (lure > 0) r = mixed(r, bow(r, o), lure * (1 - o.go))
      // 水が胸を越えると泳ぎ、背と首だけを水面へ出す。
      const swim = clamp((deep - 0.85) / 0.35)
      if (swim > 0) {
        const a = o.t * 3.1
        const kick = (off: number, x: number, y: number): Vec => [
          x + 0.26 * Math.sin(a + off),
          y,
          Math.max(0, deep - 1.15) + 0.22 + 0.16 * Math.max(0, Math.cos(a + off)),
        ]
        r = posed(
          nudge(
            r,
            {
              at: [0, 0, Math.max(0, deep - 1.12) + 0.03 * Math.sin(o.t * 1.6) - 0.05],
              turn: [-0.08, 0.04 * Math.sin(o.t * 1.3), 0],
            },
            swim,
          ),
          {
            feet: [
              kick(0, 0.45, -0.17),
              kick(3.1, 0.45, 0.17),
              kick(3.1, -0.65, -0.17),
              kick(0, -0.65, 0.17),
            ],
            loose: every(1),
            toes: every(0.5),
          },
          swim,
        )
      }
      return r
    },
    moves,
    fall: { fore: 0.4, hind: 0.55, reach: 1.24 },
    turning: s.running ? 4 : 5,
  })
  const { k } = mood
  if (bare) {
    // 傷の皮は喉から順に開き、息に合わせて広がる。倒れると力が抜けて半ば閉じる。
    const gape = drift(k, 'gape', live ? clamp(reveal * 1.4 - 0.4) : 0.6, 9, m.dt)
    const breath = 0.09 * Math.sin(m.time * 3.1) * reveal
    const hold: readonly [Frame, Vec, number][] = [
      [b.chest, [0.47, 0.1, -0.36], -Math.PI / 2],
      [b.necks[0]!, [0.0, 0.075, -0.07], 0],
      [b.necks[1]!, [0.0, 0.05, -0.05], 0],
    ]
    for (const j of [0, 1] as const) {
      const y = j ? 1 : -1
      hold.forEach(([on, [px, py, pz], pitch], i) => {
        const roll = 2.1 - gape * 2.15 - breath * (1 + i * 0.4)
        out.put(curtains[i]![j](), chain(on, frame(px, py * y, pz, 0, pitch, roll * y)), own)
      })
      const wide = gape * (0.28 + stance.jaw * 0.2)
      out.put(
        mandible[j](),
        chain(b.head, frame(0.05, 0.042 * y, -0.07, wide * y, stance.jaw, -0.5 * gape * y)),
        own,
      )
    }
  }
  // たてがみ。怒ると髪だけが浮き上がる。
  const lift = reveal * (0.35 + 0.15 * Math.sin(m.time * 2.3))
  const crest: readonly [0 | 1, number][] = [
    [0, 0.05],
    [0, 0.2],
    [0, 0.34],
    [1, 0.1],
    [1, 0.24],
    [1, 0.36],
  ]
  crest.forEach(([n, x], i) => {
    const y = (i + (s.seed & 1)) % 3 ? 1 : -1
    const h = n ? 0.105 : 0.15
    out.put(
      manes[i % 3]!(),
      dangle(
        k,
        `mane${i}`,
        m,
        b.necks[n]!,
        [x, 0.035 * y, h],
        [-0.35 - lift * 2, y * (0.9 - lift), 0.25 + lift * 2],
        0.62 - 0.45 * lift,
        0.5,
        34,
        1.2,
      ),
      own,
    )
  })
  out.put(
    manes[1]!(),
    dangle(k, 'lock', m, b.head, [0.04, 0.01, 0.1], [0.6, 0.35, 0.2], 0.6, 0.3, 50, 1),
    own,
    0.75,
  )
  for (const j of [0, 1] as const) {
    const y = j ? 1 : -1
    out.put(
      ear[j](),
      dangle(
        k,
        `ear${j}`,
        m,
        b.head,
        [-0.03, 0.05 * y, 0.085],
        [-0.15 - 0.9 * reveal, 0.25 * y, 1 - 0.6 * reveal],
        live ? 0 : 0.4,
        0.14,
        220,
        0.4,
      ),
      own,
    )
  }
  // 腹に絡んだ水草。
  out.put(
    manes[2]!(),
    dangle(k, 'weed0', m, b.chest, [0.05, 0.25, -0.1], [0, 0.3, -1], 0.9, 0.36, 40, 1),
    own,
  )
  out.put(
    manes[0]!(),
    dangle(k, 'weed1', m, b.pelvis, [-0.1, -0.2, 0.05], [0, -0.5, -1], 0.8, 0.4, 40, 1),
    own,
  )
  const d = spots(b, [0.35, 0, -0.03])
  return d
}
