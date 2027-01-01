import { trait } from '../../core/rng.ts'
import type { Pair, Pose } from '../core/figure.ts'
import type { Vec } from '../core/rig.ts'
import type { Drive } from './gait.ts'

// 生前の暮らしの続き。道具はもう持っておらず、手だけが同じ所をなぞる。
type Chore = (p: Pose, m: Drive, beat: number, slow: number) => void
const ankle = 0.065
const both = (a: Vec, b: Vec): Pair<Vec> => [a, b]
const crook = (p: Pose, spine: number, neck: number, turn = 0) => {
  p.spine = [spine, p.spine[1] * 0.5, turn]
  p.neck = [neck, p.neck[1], p.neck[2]]
  p.hipTurn = [0, 0, 0]
}
const kneel = (p: Pose, z = 0.47) => {
  p.hips = [-0.12, 0, z]
  p.feet = both([-0.5, -0.12, 0.08], [-0.48, 0.12, 0.08])
  p.toes = both([1.2, 0, 0], [1.2, 0, 0])
}
const chores: Readonly<Record<string, Chore>> = {
  // 前の者の背を見て並ぶ。両手は配給の椀を持つ形のまま。
  queue: (p) => {
    crook(p, 0.16, 0.5)
    p.hands = both([0.25, -0.09, 0.76], [0.22, 0.05, 0.72])
  },
  // 釣瓶の縄を手繰る。両手が代わる代わる上がり、桶は上がってこない。
  well: (p, _, beat) => {
    crook(p, 0.34 + beat * 0.06, 0.36)
    p.hands = both([0.4, -0.07, 1.0 + beat * 0.2], [0.42, 0.07, 1.0 - beat * 0.2])
  },
  hoe: (p, _, beat) => {
    crook(p, 0.5 + beat * 0.22, 0.12)
    p.hands = both(
      [0.44 + beat * 0.1, -0.05, 0.86 - beat * 0.26],
      [0.34 + beat * 0.08, 0.13, 1.0 - beat * 0.22],
    )
  },
  // 土を掻いた指に布が絡み、引き上げては、また埋め直す。
  dig: (p, _, beat) => {
    const tug = Math.max(0, beat) ** 2
    kneel(p)
    crook(p, 1.05 - 0.46 * tug, 0.2, -0.16 * tug)
    p.hands = both([0.45 + beat * 0.1, -0.21, 0.23], [0.69 - 0.27 * tug, 0.05, 0.25 + 0.48 * tug])
  },
  pray: (p, _, _beat, slow) => {
    kneel(p)
    crook(p, 0.3 + slow * 0.1, 0.42)
    p.hands = both([0.3, -0.03, 0.84], [0.3, 0.03, 0.84])
  },
  sweep: (p, _, beat) => {
    crook(p, 0.3, 0.3, beat * 0.35)
    p.hands = both([0.34, -0.2 + beat * 0.22, 0.9], [0.26, 0.02 + beat * 0.2, 1.12])
  },
  // 家の戸を叩く。三度叩いては、返事を待って耳を寄せる。
  knock: (p, m) => {
    const u = (m.t * 0.45 + trait(m.seed, 31)) % 1
    const rap = u < 0.42 ? Math.max(0, Math.sin((u / 0.42) * Math.PI * 6)) : 0
    crook(p, 0.14, u > 0.5 ? 0.05 : 0.2)
    if (u > 0.5) p.neck = [0.05, 0.55, 0.5]
    p.hands = both([0.1, -0.24, 0.66], [0.36 + rap * 0.1, 0.12, 1.34])
    p.elbows = both([-1, -0.3, -0.3], [-0.3, 1, -0.8])
  },
  // 座面に腰を下ろし、膝の上で手を組む。
  sit: (p, _, _beat, slow) => {
    p.hips = [-0.12, 0, 0.45]
    p.hipTurn = [0, 0, 0]
    p.feet = both([0.34, -0.13, ankle], [0.28, 0.14, ankle])
    p.toes = both([0, 0, -0.1], [0, 0, 0.2])
    p.spine = [0.34 + slow * 0.05, 0.05, 0]
    p.neck = [0.4, 0.25, 0]
    p.hands = both([0.26, -0.05, 0.58], [0.25, 0.06, 0.6])
  },
  carry: (p) => {
    crook(p, 0.55, -0.2)
    p.hands = both([0.17, -0.02, 1.08], [0.12, 0.1, 1.14])
  },
  stand: (p, m) => {
    crook(p, 0.26, 0.36)
    p.neck = [p.neck[0], p.neck[1], Math.sin(m.t * 0.23) * 0.5]
  },
  weave: (p, _, beat) => {
    crook(p, 0.2, 0.36)
    p.hands = both([0.4, -0.18 + beat * 0.16, 1.0], [0.4, 0.18 + beat * 0.16, 1.02])
  },
  // しゃがんで、寝ている誰かの世話をする形。
  tend: (p, _, beat) => {
    p.hips = [-0.14, 0, 0.42]
    p.feet = both([0.12, -0.14, ankle], [-0.3, 0.12, ankle + 0.04])
    p.toes = both([0, 0, 0], [0.7, 0, 0])
    crook(p, 0.42, 0.2)
    p.hands = both([0.44, -0.1, 0.62 + beat * 0.05], [0.42, 0.12, 0.6 - beat * 0.05])
  },
  // 倒れたものに屈み込んで食らう。手で押さえ、首を引いて裂く。
  eat: (p, m) => {
    kneel(p, 0.4)
    const tug = Math.max(0, Math.sin(m.t * 3.2 + m.seed)) ** 2
    crook(p, 0.95 - tug * 0.3, 0.35 - tug * 0.5)
    p.hands = both([0.42, -0.14, 0.14 + tug * 0.12], [0.44, 0.13, 0.12])
  },
}
export function toil(p: Pose, m: Drive, routine: string, held = false) {
  const chore = chores[routine]
  if (!chore) return
  const t = m.t * 0.8 + trait(m.seed, 14) * 40
  // 途中で手が止まり、しばらくして初めからやり直す。
  const lapse = held || Math.sin(t * 0.21) > 0.86 ? 0 : 1
  p.elbows = both([-0.7, -0.3, -0.9], [-0.7, 0.3, -0.9])
  p.face = 0
  p.lock = 0
  p.knees = both([1, -0.15, 0.1], [1, 0.15, 0.1])
  chore(p, m, Math.sin(t * 1.7) * lapse, Math.sin(t * 0.6) * lapse)
  // 首の骨が折れていて、頭が肩へ落ちたまま揺れる。背を向けていても、生きた人と見分けられる。
  if (routine === 'eat') return
  const lean = 0.7 + trait(m.seed, 42) * 0.35 + 0.07 * Math.sin(t * 1.1)
  p.neck = [p.neck[0], trait(m.seed, 41) < 0.5 ? -lean : lean, p.neck[2]]
}
