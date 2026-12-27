import { clamp, mix } from '../../core/math.ts'
import { palm, between, type Placed, type Pose } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { add, along, at, blend, norm, pointing, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { shamble, type Way } from '../dead/gait.ts'
import { driveOf, husk, type Husk } from '../dead/risen.ts'
import { human, type Drawn, type Look } from '../motion/human.ts'
import { running, waistline } from '../motion/live.ts'
import type { Subject } from '../subject.ts'
import { berta } from './berta.ts'
import { peopled, type Person } from './common.ts'
import { jost } from './jost.ts'
import { liese } from './liese.ts'
import { escort, mathis, pole } from './mathis.ts'
import { till } from './till.ts'

// 住民と、護送の渡し守。form.risen=1 で、本人と分かる体と服のまま起き上がった姿になる。
type Resident = {
  person: Person
  skin: number
  habit?: NonNullable<Look['habit']>
  extra?: NonNullable<Look['extra']>
  // 起き上がった後の歩き方。
  way: Way
}
// 手が空いて立っている間だけの癖。
const idle = (s: Subject, m: Puppet) => (s.act || s.guard || s.crouch ? 0 : 1 - m.go)
const settleHand = (pose: Pose, i: 0 | 1, to: Vec, k: number) => {
  pose.hands[i] = blend(pose.hands[i], to, k)
}
const residents: Readonly<Record<string, Resident>> = {
  liese: {
    person: liese,
    skin: 0xb48d74,
    // 隠した血管を気にして、ときどき首の布を直す。
    habit: (pose, s, m) => {
      const u = (m.time * 0.13 + s.seed * 0.31) % 1
      const touch = clamp((u - 0.7) * 14) * clamp((0.95 - u) * 14) * idle(s, m)
      pose.spine = add(pose.spine, [0.04, 0, 0])
      pose.neck = add(pose.neck, [0.1 + 0.08 * touch, -0.08 * touch, 0.1 * touch])
      if (!s.left) settleHand(pose, 0, [0.15, -0.04, 1.36], touch)
      const rest = idle(s, m) * 0.85
      if (!s.right) settleHand(pose, 1, [0.17, 0.05, 1.0], rest)
      pose.elbows[1] = blend(pose.elbows[1], [-0.6, 1, -0.5], rest)
      if (!s.left) settleHand(pose, 0, [0.18, -0.03, 0.97], rest * (1 - touch))
    },
    way: 'mimicking',
  },
  till: {
    person: till,
    skin: 0xa98a72,
    // 歩くときは死者の真似をして足を引く。急ぐと真似をやめて、子どもの歩きに戻る。
    habit: (pose, s, m) => {
      const act = running(s, m) || s.act || s.crouch ? 0 : 0.85 * m.go
      pose.spine = add(pose.spine, [0.12, 0, 0])
      pose.neck = add(pose.neck, [-0.08, 0, 0])
      if (act > 0.02) {
        const feet = pose.feet,
          toes = pose.toes
        const { hips } = pose
        const d = driveOf({ ...m, hunt: 0 }, waistline, 0, 0.9)
        Object.assign(pose, between(pose, shamble('lamed', d), act))
        // 足は自分の歩幅のまま運び、滑らせない。
        pose.feet = feet
        // 沈み込みは浅くする。死者ほど膝は折れない。
        pose.hips = blend(hips, pose.hips, 0.45)
        pose.toes = [toes[0], blend(toes[1], [0.35, 0.3, 0.8], act)]
      }
      const quiet = idle(s, m)
      if (!s.right) settleHand(pose, 1, [0.1, 0.23, 0.86], quiet * 0.6)
      pose.hips = add(pose.hips, [0, 0.02 * Math.sin(m.time * 1.9) * quiet, 0])
    },
    way: 'lamed',
  },
  jost: {
    person: jost,
    skin: 0xa67c5e,
    // 傷めた左腕を、曲げたまま腹に付けている。
    habit: (pose, s) => {
      if (!s.left && !s.act) {
        pose.hands[0] = blend(pose.hands[0], [0.2, -0.08, 1.04], 0.85)
        pose.elbows[0] = [-0.7, -1, -0.5]
      }
      pose.spine = add(pose.spine, [0.06, 0.03, 0])
      for (const i of [0, 1] as const) pose.feet[i] = add(pose.feet[i], [0, i ? 0.02 : -0.02, 0])
      pose.hands[1] = add(pose.hands[1], [0, 0.035, 0])
    },
    way: 'hitching',
  },
  berta: {
    person: berta,
    skin: 0xb08066,
    // 足を開いて立ち、両手を腰に当てる。
    habit: (pose, s, m) => {
      const k = idle(s, m)
      for (const i of [0, 1] as const) {
        const side = i ? 1 : -1
        pose.feet[i] = add(pose.feet[i], [0, side * 0.03, 0])
        pose.hands[i] = add(pose.hands[i], [0, side * 0.045, 0])
        if (s[i ? 'right' : 'left']) continue
        settleHand(pose, i, [0.06, side * 0.2, 1.0], k)
        pose.elbows[i] = blend(pose.elbows[i], [-0.45, side * 1.4, -0.1], k)
      }
    },
    way: 'waddling',
  },
  mathis: {
    person: mathis,
    skin: 0xa58069,
    habit: (pose, s, m) => {
      pose.spine = add(pose.spine, [0.16, 0, 0])
      pose.neck = add(pose.neck, [-0.24, 0, 0])
      pose.hips = add(pose.hips, [0, 0, -0.02])
      const k = idle(s, m)
      // 左の指で紐の結び目を数え続ける。
      if (!s.left) {
        const count = Math.max(0, Math.sin(m.time * 2.4)) ** 4
        settleHand(pose, 0, [0.2 + 0.015 * count, -0.13, 0.86 + 0.03 * count], k * 0.9)
      }
      if (s.right || (s.act && s.act.name !== 'talk')) return
      pose.hands[1] = [0.25 + 0.03 * Math.sin(m.phase) * m.go, 0.24, 1.12 - 0.03 * m.go]
      pose.elbows[1] = [-0.6, 1, -0.7]
      pose.grip[1] = true
    },
    extra: (out, p, dress, s, m) => {
      if (!s.right) out.put(pole(), staff(p, s, m), dress)
    },
    way: 'folded',
  },
  escort: {
    person: escort,
    skin: 0x8a7264,
    extra: (out, p, dress, s, m) => {
      out.put(pole(), staff(p, s, m), dress)
    },
    way: 'folded',
  },
}
// 竿は立つ間は地面へ突き、歩く間は先を浮かせて肩へ倒す。手を使う間は横へ置く。
function staff(p: Placed, s: Subject, m: Puppet) {
  if (s.dead !== undefined || (s.act && s.act.name !== 'talk'))
    return pointing(at(p.root, [0.15, 0.62, 0.035]), along(p.root, [1, 0.12, 0]), [0, 0, 1], p.size)
  const way: Vec = norm([mix(0.03, -0.42, m.go), mix(0.02, 0.12, m.go), 1])
  const hand = palm(p.hands[1])
  return pointing(hand, along(p.root, way), along(p.root, [1, 0, 0]), p.size)
}
export const folk = Object.keys(residents)
const looks = new Map<string, Look>()
const husks = new Map<string, Husk>()
const dressOf = (skin: number): Dress => ({ skin })
export function resident(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const { person, skin, habit, extra, way } = residents[s.kind]!
  if (s.form?.['risen']) {
    let own = husks.get(s.kind)
    if (!own)
      husks.set(
        s.kind,
        (own = {
          build: peopled(person, true),
          size: person.size,
          dress: dressOf(0x8a867c),
          pace: person === till ? 0.72 : 0.88,
          way,
          dash: 0,
        }),
      )
    return husk(out, s, m, own, seconds)
  }
  let own = looks.get(s.kind)
  if (!own)
    looks.set(
      s.kind,
      (own = {
        build: peopled(person),
        size: person.size,
        dress: dressOf(skin),
        ...(habit && { habit }),
        ...(extra && { extra }),
      }),
    )
  return human(out, s, m, own, seconds)
}
