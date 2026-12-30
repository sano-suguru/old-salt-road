import { clamp, mix, smooth } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import type { Puppet } from '../core/puppet.ts'
import { chain, frame, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { living, standing, type Mood, type Nature } from './beast/life.ts'
import { drift, every, nudge, posed, struck, type Stance } from './beast/pose.ts'
import { dangle, pinned, spots } from './beast/rig.ts'
import { wingbeat } from './wing/bird.ts'
import { feathered, laid, unfold, wide } from './wing/rig.ts'
import { clutch, folded, parts, rig, strands, wing } from './beast/harpy.ts'

const stand = standing(rig, [-0.72, 0, 0], [-0.5, 0, 0], [0.12, 0, 0], [0.62, 0, 0], {
  turn: [-0.62, 0, 0],
  waist: [0.12, 0, 0],
})
// 飛ぶ姿勢では体を水平にし、脚を後ろへ流す。
const flight = (p: Stance): Stance => ({
  ...posed(p, {
    turn: [-0.18, 0, 0],
    waist: [0, 0, 0],
    neck: [-0.35, 0, p.neck[2]],
    crest: [-0.2, 0, p.crest[2]],
    head: [0.12, 0, p.head[2]],
    tail: [0.12, 0, 0],
  }),
  feet: [p.feet[0], p.feet[1], [-0.42, -0.1, 0.52], [-0.5, 0.1, 0.55]],
  loose: every(1),
  toes: every(1.2),
})
const highOf = (o: Mood) => o.k.values['fly'] ?? 0
const moods: NonNullable<Nature['moods']> = {
  // 烏のように首をかしげ、片目ずつで見る。
  idle: (p, o) => {
    const n = Math.floor(o.t * 0.9 + o.seed)
    const r = trait(n, 3) - 0.5
    return nudge(p, {
      neck: [0, 0, r * 0.5],
      head: [0, drift(o.k, 'tilt', r * 1.1, 16, o.m.dt), drift(o.k, 'yaw', r * 1.4, 16, o.m.dt)],
    })
  },
  notice: (p) => nudge(p, { at: [0, 0, 0.03], neck: [-0.25, 0, 0], head: [0, 0.5, 0] }),
  eat: (p, o) => {
    const peck = Math.max(0, Math.sin(o.t * 5.2)) ** 2
    return nudge(p, {
      at: [0, 0, -0.1],
      turn: [0.95, 0, 0],
      neck: [1.35 + 0.25 * peck, 0, 0],
      crest: [1.45, 0, 0],
      head: [1.0 + 0.3 * peck, 0.2, 0],
      jaw: 0.25,
      tail: [-0.8, 0, 0],
    })
  },
}
const moves: Nature['moves'] = {
  // 首を縮めて胸を膨らませ、顎を外して叫ぶ。
  shriek: (p, o) => {
    const shake = Math.sin(o.t * 48) * 0.035
    return struck(
      p,
      o.act,
      nudge(p, {
        at: [-0.05, 0, -0.05],
        turn: [0.15, 0, 0],
        neck: [0.55, 0, 0],
        crest: [0.6, 0, 0],
        head: [0.45, 0, 0],
      }),
      nudge(p, {
        at: [0.05, 0, 0.05],
        turn: [-0.2, 0, 0],
        neck: [0.2 + shake, 0, 0],
        crest: [0.15, 0, shake],
        head: [-0.12, shake * 2, 0],
        jaw: 1.15,
      }),
    )
  },
  // 翼を広げて跳び、両足の爪を前へ出す。
  claw: (p, o) => {
    const kick: Partial<Stance> = {
      feet: [p.feet[0], p.feet[1], [0.55, -0.12, 0.62], [0.62, 0.12, 0.72]],
      loose: [0, 0, 1, 1],
      toes: [0, 0, -0.8, -0.8],
    }
    return struck(
      p,
      o.act,
      nudge(p, { at: [-0.08, 0, -0.18 * (1 - highOf(o))], turn: [0.2, 0, 0], neck: [0.3, 0, 0] }),
      nudge(posed(p, kick), {
        at: [0.05, 0, 0.35],
        turn: [-0.62, 0, 0],
        waist: [-0.3, 0, 0],
        jaw: 0.7,
        tail: [0.5, 0, 0],
      }),
    )
  },
  // 急降下。翼を畳んで頭から落ち、最後に足を突き出して開く。
  dive: (p, o) => {
    const u = o.act.fly
    const down = posed(p, {
      turn: [0.75, 0, 0],
      neck: [0.55, 0, 0],
      crest: [0.5, 0, 0],
      head: [0.35, 0, 0],
      jaw: 0.6,
      tail: [-0.6, 0, 0],
      feet: [p.feet[0], p.feet[1], [-0.35, -0.1, 0.75], [-0.4, 0.1, 0.8]],
      loose: every(1),
      toes: every(1.3),
    })
    const strike = posed(p, {
      turn: [-0.75, 0, 0],
      waist: [-0.3, 0, 0],
      neck: [-0.2, 0, 0],
      crest: [0.1, 0, 0],
      head: [0.3, 0, 0],
      jaw: 0.8,
      feet: [p.feet[0], p.feet[1], [0.5, -0.12, 0.2], [0.55, 0.12, 0.25]],
      loose: every(1),
      toes: every(-0.6),
    })
    if (u <= 0)
      return posed(p, nudge(flight(p), { turn: [-0.5, 0, 0], neck: [0.3, 0, 0] }), o.act.w)
    return posed(posed(down, strike, smooth(0.6, 0.85, u)), p, o.act.r)
  },
}
const coats = [0x1a1e2a, 0x211d27, 0x182126]
export function harpy(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const q = (n: number) => trait(s.seed, n)
  const aloft = s.dead !== undefined ? 0 : (s.aloft ?? 0)
  const size = (s.size ?? 1) * (0.98 + q(17) * 0.1)
  const dress: Dress = { hair: coats[Math.floor(q(21) * 3)]!, skin: 0xb9b2a8 }
  const shown = living(out, s, seconds, m, {
    rig,
    parts,
    size,
    dress,
    stand,
    amp: { rise: 1.4, pitch: 0.4, flex: 0.1, nod: 0.3 },
    moods,
    habit: (p, o) => {
      const high = drift(o.k, 'fly', clamp(aloft / 0.35), 9, m.dt)
      const a = o.k.values['flap'] ?? 0
      const r = high > 0.01 ? posed(p, flight(p), high) : p
      return nudge(r, {
        at: [0, 0, aloft / size + high * 0.07 * Math.cos(a + 2.4)],
        turn: [high * 0.05 * Math.sin(a), clamp(m.turn, -0.5, 0.5) * high * 0.8, 0],
        head: [0, 0.5 * o.tic, 0],
        jaw: 0.08,
      })
    },
    moves,
    fall: { fore: 0.1, hind: 0.1, reach: 0.55 },
    turning: aloft ? 4 : 8,
  })
  const { built: b, dress: own, mood, live } = shown
  const { k, act } = mood
  // 動作の姿勢は地面からの高さで書くので、飛ぶ間の高さは habit が足す。
  const high = live ? highOf(mood) : 0
  const open = live ? Math.max(high, act.name ? Math.max(act.w * 0.5, act.h) * (1 - act.r) : 0) : 0
  if (open > 0.12) {
    const set = wingbeat(mood, high, mix(1.7, 2.5, clamp(1 - m.speed / 4)), 0.8)
    for (const e of [-1, 1]) unfold(out, b.chest, wing, set, e, own)
  } else if (live)
    for (const j of [0, 1] as const) {
      const y = j ? 1 : -1
      out.put(folded[j](), pinned(b.chest, [0.16, y * 0.14, 0.04]), own)
      // 息をするたびに、抱えた指が少し締まる。
      const grip = 0.05 * Math.sin(m.time * 2.1 + s.seed)
      out.put(clutch[j](), chain(b.chest, frame(0.22, y * 0.15, 0, 0, 0.1 + grip, y * grip)), own)
    }
  // 倒れると、片翼だけが投げ出される。
  else
    for (const e of [-1, 1])
      feathered(out, wing, laid(b, wing, s, e, size), { ...wide, open: 0.6, tip: 0 }, e, own)
  const locks: readonly [0 | 1, Vec, Vec][] = [
    [0, [-0.07, 0.05, 0.1], [-1, 0.4, 0]],
    [0, [-0.07, -0.05, 0.1], [-1, -0.4, 0]],
    [1, [-0.09, 0, 0.12], [-1, 0, 0.2]],
    [1, [-0.045, 0.085, 0.08], [-0.9, 0.8, 0]],
    [0, [-0.045, -0.085, 0.08], [-0.9, -0.8, 0]],
  ]
  locks.forEach(([n, from, way], i) =>
    out.put(strands[n]!(), dangle(k, `hair${i}`, m, b.head, from, way, 0.72, 0.3, 32, 1.5), own),
  )
  const d = spots(b, [0.08, 0, 0])
  return d
}
