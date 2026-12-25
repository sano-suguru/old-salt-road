import { clamp } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { cloth, tint, trim } from '../core/ink.ts'
import type { Puppet } from '../core/puppet.ts'
import { chain, frame, type Vec } from '../core/rig.ts'
import { mottle, swell, within } from '../core/sculpt.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { shiver } from '../dead/gait.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { unit } from './beast-horse.ts'
import { living, standing, type Nature } from './beast-life.ts'
import { nudge, posed, struck, type Stance } from './beast-pose.ts'
import { cord, dangle, spots } from './beast-rig.ts'
import { lock, part } from './beast-shape.ts'
import { key, parts, rein, rig, seat, shin, thigh, trunk } from './beast-charger.ts'

// 破れた馬衣。縁に紋の帯が残る。
const drape = (i: number, wide: number, long: number) =>
  lock(
    `${key}/drape${i}`,
    unit,
    long,
    wide,
    (x, y, z) => {
      const v = mottle(x, y * 1.5, z * 0.5, 8, i)
      if (z < -long * 0.7 && v > 0.5) return tint(0x2f241e, 1)
      const band = z > -long * 0.24 && z < -long * 0.12
      return band ? trim(1.15) : cloth(0.65 + v * 0.6 + (Math.sin(y * 38 + i) > 0.4 ? 0.18 : -0.12))
    },
    i + 3,
    0.017,
    0.5,
  )
const drapes: readonly {
  on: 'chest' | 'pelvis'
  from: Vec
  out: Vec
  make: ReturnType<typeof drape>
  long: number
}[] = [
  {
    on: 'pelvis',
    from: [-0.06, 0.22, 0.1],
    out: [-0.1, 0.5, -1],
    make: drape(1, 0.17, 0.66),
    long: 0.6,
  },
  {
    on: 'pelvis',
    from: [-0.06, -0.22, 0.1],
    out: [-0.1, -0.5, -1],
    make: drape(2, 0.17, 0.52),
    long: 0.5,
  },
  {
    on: 'pelvis',
    from: [-0.3, 0.13, 0.12],
    out: [-0.6, 0.3, -1],
    make: drape(3, 0.12, 0.5),
    long: 0.45,
  },
  {
    on: 'pelvis',
    from: [-0.3, -0.13, 0.12],
    out: [-0.6, -0.3, -1],
    make: drape(4, 0.13, 0.7),
    long: 0.6,
  },
  {
    on: 'chest',
    from: [0.44, 0.19, -0.02],
    out: [0.3, 0.4, -1],
    make: drape(5, 0.13, 0.6),
    long: 0.55,
  },
  {
    on: 'chest',
    from: [0.44, -0.19, -0.02],
    out: [0.3, -0.4, -1],
    make: drape(6, 0.13, 0.42),
    long: 0.4,
  },
]
const rug = part(
  `${key}/rug`,
  unit,
  [
    [-0.5, -0.34, -0.1],
    [0.2, 0.34, 0.34],
  ],
  () => [
    {
      field: within(swell(trunk.pelvis, 0.026), (x, y, z) =>
        Math.max(0.06 - z + (mottle(x, y, 0, 9, 5) - 0.5) * 0.12, -0.34 - x, x - 0.12),
      ),
      ink: (x, y, z) =>
        Math.abs(y) < 0.035
          ? trim(1.1)
          : mottle(x, y, z, 7, 8) > 0.72
            ? 0
            : cloth(0.8 + mottle(x, y, z, 6, 2) * 0.35),
    },
  ],
)
const coats = [0x8d8a86, 0x5e4f46, 0x3e3c42, 0xa59c8c]
const hues = [
  [0x7c2a26, 0xb99b52],
  [0x33466b, 0xb8b2a0],
  [0x474c34, 0x7a3a2c],
  [0x6d5a3a, 0x2e2a30],
] as const
const stand = standing(rig, [-1, 0, 0], [0, 0, 0], [0, 0, 0], [1.05, 0, 0.18])
const moves: Nature['moves'] = {
  // 棹立ち。後ろ脚へ沈んでから立ち上がり、前脚で掻き、両方を打ち下ろす。
  rear: (p, o) => {
    const { act: a } = o
    const paw = Math.sin(o.t * 13) * (1 - a.h)
    const up: Stance = {
      ...posed(p, { waist: [0.42, 0, 0], neck: [-1.05, 0, p.neck[2]] }),
      at: [-0.3, 0, 1.58],
      turn: [-1.02, 0.04 * paw, 0],
      feet: [
        [0.55, -0.17, 1.3 + 0.16 * paw],
        [0.62, 0.17, 1.42 - 0.16 * paw],
        [-0.6, -0.17, 0],
        [-0.5, 0.17, 0],
      ],
      loose: [1, 1, 0, 0],
      toes: [0.9, 0.9, 0, 0],
      tail: [0.75, 0, 0.1],
    }
    const slam = nudge(p, {
      at: [0.1, 0, -0.13],
      turn: [0.24, 0, 0],
      neck: [0.55, 0, 0],
      waist: [-0.25, 0, 0],
    })
    const dip = Math.sin(Math.PI * clamp(a.w * 2.4)) * 0.8
    return struck(
      p,
      a,
      nudge(
        posed(p, up, clamp(a.w * 1.25 - 0.2)),
        { at: [-0.1, 0, -0.14], turn: [0.12, 0, 0] },
        dip * (a.w < 0.42 ? 1 : 0),
      ),
      slam,
    )
  },
  // 後ろ蹴り。前へ体重を移し、両の後ろ脚を揃えて伸ばす。
  kick: (p, o) => {
    const gathered = posed(p, {
      at: [0.14, 0, 1.24],
      turn: [0.3, 0, 0],
      waist: [-0.4, 0, 0],
      neck: [0.2, 0, 0],
      feet: [p.feet[0], p.feet[1], [-0.2, -0.16, 0.4], [-0.26, 0.16, 0.46]],
      loose: [0, 0, 1, 1],
      toes: [0, 0, 1, 1],
    })
    return struck(
      p,
      o.act,
      gathered,
      posed(gathered, {
        at: [0.16, 0, 1.26],
        turn: [0.52, 0, 0],
        waist: [0.3, 0, 0],
        neck: [0.35, 0, 0],
        feet: [p.feet[0], p.feet[1], [-1.55, -0.18, 1.0], [-1.5, 0.18, 1.1]],
        toes: [0, 0, 1.5, 1.5],
        tail: [0.1, 0.3, 0],
      }),
    )
  },
  // 壁に当たる。胸が潰れ、膝を突いて前へ崩れ、もがいて立ち直る。
  crash: (p, o) => {
    const { act: a } = o
    const hit = posed(p, {
      at: [-0.05, 0, 1.12],
      turn: [-0.28, 0.25, 0.1],
      waist: [-0.55, 0, 0.25],
      neck: [-1.3, 0.3, 0.6],
      tail: [0.3, 0.4, 0],
    })
    const down = posed(p, {
      at: [-0.1, 0.1, 0.62],
      turn: [0.34, 0.34, 0.14],
      waist: [-0.2, -0.1, 0.2],
      neck: [0.5, 0.3, 0.3],
      feet: [
        [0.1, -0.3, 0.05],
        [0.66, 0.42, 0],
        [-0.62, -0.34, 0],
        [-0.5, 0.36, 0],
      ],
      loose: [1, 1, 0.6, 0.6],
      toes: [1.5, 0.3, 0, 0],
      tail: [0.8, 0.2, 0],
    })
    const heave = Math.max(0, Math.sin(o.t * 9)) * 0.09 * (1 - a.r)
    const fell = nudge(posed(hit, down, clamp((a.fly - 0.15) / 0.85) ** 1.5), {
      at: [0, 0, heave],
      turn: [-heave, 0, 0],
    })
    return posed(posed(p, hit, clamp(a.t / 0.06)), a.fly > 0.15 ? fell : hit, 1 - a.r)
  },
}
const moods: NonNullable<Nature['moods']> = {
  // 落ち着かず、片方の前脚で地面を掻く。
  wary: (p, o) => {
    const u = Math.max(0, Math.sin(o.t * 4.2))
    return posed(nudge(p, { neck: [-0.2, 0, 0.3 * Math.sin(o.t * 1.3)], turn: [0.03 * u, 0, 0] }), {
      feet: [
        [0.62 - 0.42 * u, -0.17, 0.14 * Math.cos(o.t * 4.2) + 0.1],
        p.feet[1],
        p.feet[2],
        p.feet[3],
      ],
      loose: [o.go < 0.2 ? 1 : 0, 0, 0, 0],
      toes: [0.6, 0, 0, 0],
    })
  },
  notice: (p) => nudge(p, { neck: [-0.4, 0, 0], at: [-0.06, 0, 0], turn: [-0.08, 0, 0] }),
  rest: (p) => nudge(p, { neck: [0.8, 0, 0], waist: [0, 0.08, 0], at: [0, 0, -0.03] }),
}
export function charger(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const [clothed, edge] = hues[Math.floor(q(22) * 4)]!
  const dress: Dress = {
    hair: coats[Math.floor(q(21) * 4)]!,
    skin: 0x8f7f78,
    cloth: clothed,
    trim: edge,
  }
  const shown = living(out, s, seconds, m, {
    rig,
    parts,
    size: (s.size ?? 1) * (0.97 + q(17) * 0.08),
    dress,
    stand,
    dash: { neck: [-0.62, 0, 0], tail: [0.25, 0, 0.05], turn: [0.03, 0, 0] },
    amp: { rise: 1.1, pitch: 0.75, flex: 0.3, nod: 0.24 },
    moods,
    // 首がなくても、あるはずの頭を振り続ける。
    habit: (p, o) =>
      nudge(p, {
        neck: [0.1 * o.tic + 0.015 * shiver(o.t, 2), 0.1 * o.tic, 0.4 * o.tic + (q(8) - 0.5) * 0.3],
      }),
    moves,
    fall: { fore: 0.4, hind: 0.55, reach: 1.24 },
    turning: s.running ? 3 : 5,
    skip: ['head'],
  })
  const { built: b, dress: own, mood, stance, live } = shown
  const { k } = mood
  const back = { chest: b.chest, pelvis: b.pelvis }
  out.put(rug(), b.pelvis, own)
  // 乗り手は鞍の上で、馬の揺れに遅れて傾く。
  const rock = m.go * 0.1 * Math.sin(m.phase + 2.4) * (0.4 + mood.gallop)
  const upon = chain(
    b.chest,
    frame(-0.02, 0, 0.0, 0, rock * 0.4, 0.05 * Math.sin(m.phase + 1) * m.go),
  )
  out.put(seat(), upon, own)
  for (const j of [0, 1] as const) {
    const y = j ? 1 : -1
    // 片脚は鐙から外れて、だらりと揺れる。
    const free = j === (s.seed & 1)
    const up = dangle(
      k,
      `thigh${j}`,
      m,
      upon,
      [0.03, 0.17 * y, 0.32],
      [0.62, 0.62 * y, -0.62],
      free ? 0.35 : 0.1,
      0.4,
      140,
      0.4,
    )
    out.put(thigh[j](), up, own)
    const low = dangle(
      k,
      `shin${j}`,
      m,
      up,
      [0.02, 0, -0.42],
      [free ? -0.15 : -0.75, 0, -1],
      free ? 0.7 : 0.3,
      0.42,
      free ? 50 : 120,
      0.6,
    )
    out.put(shin[j](), low, own)
  }
  drapes.forEach((d, i) =>
    out.put(
      d.make(),
      dangle(
        k,
        `drape${i}`,
        m,
        back[d.on],
        d.from,
        d.out,
        stance.limp > 0.5 ? 0.9 : 0.55,
        d.long,
        45,
        1,
      ),
      own,
    ),
  )
  const c = Math.cos(m.angle + 2.5),
    e = Math.sin(m.angle + 2.5)
  cord(k, 'reinl', m, b.necks[0]!, [0.24, -0.1, -0.06], 5, 0.25, s.z, [c, e, 0]).forEach((f) =>
    out.put(rein(), f, own),
  )
  cord(k, 'reinr', m, b.necks[0]!, [0.24, 0.1, -0.06], 3, 0.25, s.z, [e, -c, 0]).forEach((f) =>
    out.put(rein(), f, own),
  )
  const d = spots({ ...b, head: b.necks[0]! }, [0.32, 0, 0.04], [0.2, 0, 0])
  return live ? { ...d, glow: [d.head] } : d
}
