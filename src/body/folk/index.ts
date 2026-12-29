import { clamp, mix } from '../../core/math.ts'
import { palm, between, type Placed, type Pose } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import { add, along, at, blend, chain, frame, norm, pointing, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { shamble, type Way } from '../dead/gait.ts'
import { driveOf, husk, type Husk } from '../dead/risen.ts'
import { human, type Drawn, type Look } from '../motion/human.ts'
import { running, waistline } from '../motion/live.ts'
import type { Subject } from '../subject.ts'
import { axeman, bolter, sergeant, spearman } from './band.ts'
import { berta } from './berta.ts'
import { buyers, roots } from './buyer.ts'
import { clerk } from './clerk.ts'
import { peopled, type Person } from './common.ts'
import { jost, tether } from './jost.ts'
import { liese } from './liese.ts'
import { escort, mathis, pole } from './mathis.ts'
import { monk, monkLow } from './monk.ts'
import { board, surveyor, surveyorLame } from './surveyor.ts'
import { till } from './till.ts'

// 住民と、護送の渡し守。form.risen=1 で、本人と分かる体と服のまま起き上がった姿になる。
type Resident = {
  person: Person
  // 旅の途中で変わる体。leg は何番目の場所で会っているか。
  now?: (leg: number, s: Subject) => Person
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
      if ((s.routine === 'tend' || s.routine === 'wash') && !s.left && !s.right) {
        // 作業台や畝では、片手で押さえてもう一方の手を動かす。首元を直す間は休む。
        const k = idle(s, m) * (1 - touch)
        const rub = s.routine === 'wash'
        const stroke = Math.sin(m.time * (rub ? 4.8 : 2.6))
        pose.spine = add(pose.spine, [(rub ? 0.38 : 0.27) * k, 0, 0.08 * stroke * k])
        pose.neck = add(pose.neck, [0.18 * k, 0, 0])
        settleHand(pose, 0, [0.43, -0.11, 0.88], k)
        settleHand(pose, 1, [0.44 + 0.12 * stroke, 0.09, 0.93 - 0.08 * stroke], k)
      }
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
    // 背に管をつながれ、壁にもたれて座ったまま動けない。息をするたびに、管の光が増す。
    habit: (pose, s, m) => {
      if (s.right || s.left) return
      const breath = Math.sin(m.time * 1.1)
      rested(pose, true)
      pose.spine = [-0.1 + 0.025 * breath, 0.05, 0]
      pose.neck = [0.22, 0.1 + 0.05 * Math.sin(m.time * 0.4), 0]
      pose.hands = [
        [0.16, -0.12, 0.34 + 0.01 * breath],
        [0.2, 0.36, 0.09],
      ]
    },
    extra: (out, p, dress, s, m) => {
      const beat = Math.sin(m.time * 1.1)
      for (const [i, y] of [-0.1, 0.02, 0.12].entries())
        out.put(
          tether(i),
          pointing(
            at(p.torso, [-0.09, y, 0.3 - 0.07 * i]),
            along(p.root, [-1, y * 1.6 + 0.02 * beat, 0.5 - 0.42 * i]),
            [0, 0, 1],
            p.size * (1 + 0.03 * beat),
          ),
          s.dead === undefined ? dress : { ...dress, fade: 0 },
        )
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
  surveyor: {
    person: surveyor,
    now: (_leg, s) => (s.form?.['lame'] ? surveyorLame : surveyor),
    skin: 0xa9805f,
    habit: (pose, s, m) => {
      const leg = s.form?.['leg'] ?? 0,
        k = idle(s, m)
      if (s.right || s.left) return
      if (leg === 1 || leg === 2) {
        // 足を投げ出して座る。描くのをやめた後は、図面を膝に置いて火を見ている。
        rested(pose, leg === 1)
        pose.hands =
          leg === 1
            ? [
                [0.34, -0.1, 0.36],
                [-0.1, 0.34, 0.1],
              ]
            : [
                [0.4, -0.13, 0.42],
                [0.4, 0.13, 0.42],
              ]
        pose.neck = [leg === 1 ? 0.05 : 0.3, 0, 0.03 * Math.sin(m.time * 0.5)]
        return
      }
      if (leg === 3) {
        pose.spine = add(pose.spine, [0.06, 0, 0])
        return
      }
      // 帳面を左腕に載せて書き、ときどき顔を上げて測る。
      const up = clamp(Math.sin(m.time * 0.55) * 4 - 2) * k
      settleHand(pose, 0, [0.3, -0.06, 1.13], k)
      pose.elbows[0] = blend(pose.elbows[0], [-0.5, -1, -0.7], k)
      pose.grip[0] = false
      settleHand(pose, 1, [0.31 + 0.012 * Math.sin(m.time * 9) * (1 - up), 0.05, 1.2], k)
      pose.neck = add(pose.neck, [0.32 * (1 - up) * k, 0, 0.2 * up])
    },
    extra: (out, p, dress, s, m) => {
      const leg = s.form?.['leg'] ?? 0
      if (s.right || s.left || leg === 1 || leg === 3) return
      if (leg === 2) out.put(board(), chain(p.root, frame(0.42, 0, 0.44, 0, 0.25)), dress)
      else if (idle(s, m) > 0.5)
        out.put(board(), chain(p.root, frame(0.31, 0, 1.13, 0, -0.45)), dress)
    },
    way: 'lamed',
  },
  monk: {
    person: monk,
    now: (leg) => (leg === 0 || leg === 2 ? monkLow : monk),
    skin: 0xb18f74,
    habit: (pose, s, m) => {
      const leg = s.form?.['leg'] ?? 0,
        k = idle(s, m)
      if (s.right || s.left) return
      if (leg === 0 || leg === 2) {
        // 両膝をつき、片手を地面へ当てて、下の音を聞いている。
        const listen = clamp(Math.sin(m.time * 0.32) * 3)
        kneeling(pose)
        pose.spine = [0.72 + 0.14 * listen, 0, 0]
        pose.neck = [-0.1, 0.24 * listen, 0]
        pose.hands = [
          [0.5, -0.12, 0.08],
          [0.3, 0.14, 0.42],
        ]
        return
      }
      // 袖の中で手を重ねる。
      settleHand(pose, 0, [0.19, 0.03, 1.0], k)
      settleHand(pose, 1, [0.21, -0.02, 1.03], k)
      pose.elbows = [
        [-0.5, -1, -0.5],
        [-0.5, 1, -0.5],
      ]
      pose.neck = add(pose.neck, [0.14, 0, 0])
    },
    way: 'folded',
  },
  buyer: {
    person: buyers[0],
    now: (leg, s) => (s.form?.['cured'] ? buyers[0] : (buyers[leg] ?? buyers[3])),
    skin: 0xb58a70,
    habit: (pose, s, m) => {
      const leg = s.form?.['cured'] ? 0 : (s.form?.['leg'] ?? 0),
        k = idle(s, m)
      if (s.right || s.left) return
      if (leg === 3) {
        rested(pose, false)
        pose.spine = [0.3 + 0.02 * Math.sin(m.time * 1.4), 0.06, 0]
        pose.neck = [0.14, 0.14, 0]
        pose.hands = [
          [0.36, -0.3, 0.12],
          [0.3, 0.34, 0.1],
        ]
        return
      }
      if (leg === 2) {
        // 顔をそむけ、腕の重さで背が曲がる。
        pose.spine = add(pose.spine, [0.26, 0.05, 0])
        pose.neck = add(pose.neck, [0.1, 0.16, 0.25 + 0.1 * Math.sin(m.time * 0.6)])
        settleHand(pose, 0, [0.2, -0.3, 0.62], k)
        settleHand(pose, 1, [0.26, 0.24, 0.66 + 0.02 * Math.sin(m.time * 3.1)], k)
        return
      }
      // 腹の前で指を組み、品物を示す時だけ手を開く。手が光り始めると、背へ隠す。
      const show = leg ? 0 : clamp(Math.sin(m.time * 0.7) * 5 - 3.4)
      settleHand(pose, 0, leg ? [-0.13, -0.1, 0.98] : [0.24, -0.03, 1.02], k)
      settleHand(
        pose,
        1,
        leg ? [-0.14, 0.08, 0.96] : [0.24 + 0.12 * show, 0.03 + 0.22 * show, 1.04 + 0.1 * show],
        k,
      )
      if (leg)
        pose.elbows = [
          [-0.7, -1, 0],
          [-0.7, 1, 0],
        ]
    },
    extra: (out, p, dress, s) => {
      if (s.form?.['leg'] === 3 && !s.form['cured'])
        out.put(roots(), chain(p.root, frame(0.04, 0, 0)), dress)
    },
    way: 'folded',
  },
  // 見張りを捨てた4人。火のそばでは二人が座り、呼ばれると立つ。
  sergeant: { person: sergeant, skin: 0xa8795c, way: 'folded' },
  axeman: { person: axeman, skin: 0xa06f55, habit: seated, way: 'lamed' },
  bolter: { person: bolter, skin: 0xa98a72, habit: seated, way: 'folded' },
  spearman: { person: spearman, skin: 0xb58a70, way: 'mimicking' },
  escort: {
    person: escort,
    skin: 0x8a7264,
    extra: (out, p, dress, s, m) => {
      out.put(pole(), staff(p, s, m), dress)
    },
    way: 'folded',
  },
}
function seated(pose: Pose, s: Subject, m: Puppet) {
  if (!s.form?.['sit']) return
  rested(pose, s.kind === 'axeman')
  pose.spine = [0.26 + 0.015 * Math.sin(m.time * 1.3 + s.seed), 0, 0]
  pose.neck = [0.12, 0, 0.12 * Math.sin(m.time * 0.4 + s.seed)]
  pose.hands = [
    [0.36, -0.13, 0.46],
    [0.36, 0.13, 0.44],
  ]
}
// 地面へ腰を下ろす。stretch は、右足を前へ投げ出すか。
function rested(pose: Pose, stretch: boolean) {
  pose.hips = [-0.06, 0, 0.17]
  pose.spine = [0.16, 0, 0]
  pose.feet = [[0.42, -0.15, 0.07], stretch ? [0.76, 0.16, 0.08] : [0.44, 0.16, 0.07]]
  pose.toes = [[1, -0.15, 0], stretch ? [0.5, 0.2, 1] : [1, 0.15, 0]]
  pose.knees = [
    [0.3, -0.35, 1],
    [0.3, 0.35, 1],
  ]
  pose.elbows = [
    [-0.5, -1, -0.3],
    [-0.5, 1, -0.3],
  ]
}
function kneeling(pose: Pose) {
  pose.hips = [-0.02, 0, 0.5]
  pose.feet = [
    [-0.52, -0.1, 0.08],
    [-0.52, 0.1, 0.08],
  ]
  pose.toes = [
    [0.2, 0, -1],
    [0.2, 0, -1],
  ]
  pose.knees = [
    [1, -0.12, -0.5],
    [1, 0.12, -0.5],
  ]
  pose.elbows = [
    [-0.4, -1, -0.2],
    [-0.4, 1, -0.2],
  ]
}
// 竿は立つ間は地面へ突き、歩く間は先を浮かせて肩へ倒す。手を使う間は横へ置く。
function staff(p: Placed, s: Subject, m: Puppet) {
  if (s.dead !== undefined || (s.act && s.act.name !== 'talk'))
    return pointing(at(p.root, [0.15, 0.62, 0.035]), along(p.root, [1, 0.12, 0]), [0, 0, 1], p.size)
  const way: Vec = norm([mix(0.03, -0.42, m.go), mix(0.02, 0.12, m.go), 1])
  const hand = palm(p.hands[1])
  return pointing(hand, along(p.root, way), along(p.root, [1, 0, 0]), p.size)
}
export const folk = [...Object.keys(residents), 'clerk']
const looks = new Map<string, Look>()
const husks = new Map<string, Husk>()
const dressOf = (skin: number): Dress => ({ skin })
export function resident(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  if (s.kind === 'clerk') {
    const top = at(clerk(out, s, seconds, { skin: 0xa99a8e, fade: s.fade ?? 1 }), [0, 0, 0.18])
    return { head: top, chest: top, hands: [top, top], feet: [top, top] }
  }
  const { now, person: base, skin, habit, extra, way } = residents[s.kind]!,
    person = now?.(s.form?.['leg'] ?? 0, s) ?? base
  if (s.form?.['risen']) {
    let own = husks.get(person.key)
    if (!own)
      husks.set(
        person.key,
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
  let own = looks.get(person.key)
  if (!own)
    looks.set(
      person.key,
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
