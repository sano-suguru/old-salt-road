import { clamp, ease as smooth, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { assemble, between, type Build, type Placed, type Pose } from '../core/figure.ts'
import { advance, approach, change, ease, gaze, settled, type Puppet } from '../core/puppet.ts'
import { add, blend, frame, norm, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { corpse, lying } from '../motion/fall.ts'
import { scramble } from '../motion/slope.ts'
import { drawn, type Drawn } from '../motion/human.ts'
import type { Act, Subject } from '../subject.ts'
import { severedAt } from './flesh.ts'
import {
  bolt,
  brow,
  hark,
  laid,
  mauling,
  coil,
  pounce,
  skid,
  risingUp,
  rouse,
  seize,
  shamble,
  spent,
  stiffen,
  stir,
  type Drive,
  type Way,
} from './gait.ts'
import { crawl, crawling } from './prone.ts'
import { toil } from './toil.ts'

// 起き上がった人型の一体。体と服は husk で渡し、動きは共通にする。住民の死後の姿にも使う。
// 武器を持つ体の姿勢。aim は右手の、aim2 は左手の物が向く方向（体の座標）。
export type Posed = Pose & { aim?: Vec; aim2?: Vec }
export type Husk = {
  build: Build
  size: number
  dress: Dress
  // 歩くときと走るときに、位相が一周する間に進む距離（m）。
  pace: number
  way: Way
  dash: number
  lost?: readonly string[]
  // 光る傷の位置（胴の座標）。
  wound?: Vec
  // 物を握っている手。
  grip?: readonly [boolean, boolean]
  extra?: (out: Volumes, p: Placed, dress: Dress, s: Subject, m: Puppet) => void
  // 種類に固有の歩き、走り、動作。省くと way と dash の動きと、掴む動きを使う。
  walk?: (d: Drive, s: Subject, m: Puppet) => Posed
  rush?: (d: Drive, s: Subject, m: Puppet) => Posed
  acts?: Readonly<Record<string, (calm: Posed, d: Drive, act: Act, s: Subject) => Posed>>
  // 倒れた体の厚み（m）と、打たれても動じない度合い（0〜1）。
  thick?: number
  firm?: number
  // 倒れきるまでの秒数。大きな体ほど長くする。
  drop?: number
}
const sprint = 1.7
// 気づいてから走り出すまでの秒数。
const rousing = 1.1
export const worn = (own: Dress, s: Subject): Dress => ({
  ...own,
  fade: s.fade ?? 1,
  seed: s.seed % 97,
  flash: (s.hurt ?? 9) < 0.14 ? 0.9 : 0,
  gore: 0.03 + clamp(s.gore ?? 0) * 0.45,
  wet: clamp(s.wet ?? 0),
})
// 掴む動きの、のけぞりと倒れ込みの深さ。
export function lunging(act: Subject['act']): readonly [wind: number, fall: number] {
  if (!act) return [0, 0]
  const { t, wind, hit, rest } = act
  if (t < wind) return [smooth(clamp(t / (wind * 0.8))), 0]
  const fall = clamp((t - wind) / Math.max(0.05, Math.min(0.12, hit)))
  return [1 - fall, fall * (1 - smooth(clamp((t - wind - hit - rest * 0.25) / (rest * 0.75))))]
}
// 打たれて弾かれ、よろめく。
export function jolt(p: Pose, s: Subject, m: Puppet, firm = 0) {
  const h = clamp(1 - (s.hurt ?? 9) / 0.45) ** 1.5 * (1 - firm)
  const side = m.seed % 2 ? 1 : -1
  if (h > 0.02) {
    p.hips = add(p.hips, [-0.1 * h, -0.06 * h * side, -0.05 * h])
    p.spine = add(p.spine, [-0.65 * h, 0.35 * h * side, 0.6 * h * side])
    p.neck = add(p.neck, [-0.4 * h, -0.6 * h * side, 0])
  }
  const loose = clamp((s.stagger ?? 0) / 0.3)
  if (loose <= 0) return
  const sway = Math.sin(m.time * 8 + m.seed)
  p.hips = add(p.hips, [-0.06 * loose, 0.07 * sway * loose, -0.12 * loose])
  p.spine = add(p.spine, [0.35 * loose, 0.25 * sway * loose, 0.2 * sway * loose])
  p.neck = add(p.neck, [0.3 * loose, 0.2 * sway * loose, 0])
}
export const driveOf = (m: Puppet, hip: number, turn: number, cycle: number): Drive => ({
  t: m.time,
  seed: m.seed,
  phase: m.phase,
  go: m.go,
  hunt: m.hunt,
  turn,
  hip,
  cycle,
})
export const hunting = (s: Subject) => s.mind === 'chase' || s.act?.name === 'grab'

export function husk(out: Volumes, s: Subject, m: Puppet, look: Husk, seconds: number): Drawn {
  const { build, size, pace } = look
  const { hip } = build.bones
  const dead = s.dead !== undefined
  const sprinting = !!s.running && s.mind !== 'notice' && !dead && s.rise === undefined
  // 脚を断たれると、立つ動きをやめて腕だけで這う。
  const cut = !dead && s.rise === undefined && !!s.lost?.includes('legs')
  const cycle = cut ? crawling : sprinting ? sprint : pace
  advance(m, s, seconds, cycle * size, { turning: sprinting ? 9 : 6 })
  m.hunt = approach(m.hunt, hunting(s) && !dead ? 1 : 0, 3, m.dt)
  const turn = gaze(m, s)
  const d = driveOf(m, hip, turn, cycle)
  const dress = worn(look.dress, s)
  let pose = cut ? creep(s, m, turn) : pick(s, m, d, look, sprinting)
  let heading = m.angle
  if (dead) heading += bearing(s, m, look.drop)
  else {
    if (s.beat && !s.act && !cut && s.rise === undefined && m.mode !== 'prone')
      pose = stiffen(pose, d, smooth(clamp((s.beat - 0.35) / 0.4)))
    jolt(pose, s, m, look.firm)
  }
  if (s.quell !== undefined) pose = stir(pose, s.quell, s.seed)
  if (look.grip) pose.grip = [...look.grip]
  const root = frame(s.x, s.y, s.z, heading, 0, 0, size)
  const lost = look.lost ? [...look.lost, ...(s.lost ?? [])] : s.lost
  const p = assemble(out, build, dress, root, pose, m.bobs, m.dt, lost)
  if (s.lost?.includes('legs')) {
    const [model, spot] = severedAt(p.hips)
    out.put(model, spot, dress)
  }
  look.extra?.(out, p, dress, s, m)
  const spots = drawn(p)
  return spots
}
const fallTime = 0.55
// 倒れた向きへ、落ちながら体ごと回る。
function bearing(s: Subject, m: Puppet, drop = fallTime) {
  if (s.fell === undefined) return 0
  const { lie, turn } = lying(s)
  const way = lie === 'back' ? turn : wrap(s.fell - s.facing) * 0.8
  return way * (m.from ? clamp(s.dead! / drop) : 1)
}
function creep(s: Subject, m: Puppet, turn: number): Pose {
  const [wind, fall] = lunging(s.act)
  change(m, 'creep', 0.2)
  // 持っている物は、地面に寝かせて引きずる。
  return aimed(m, { ...crawl(s, m, turn, wind, fall), aim: [1, 0.35, 0.02], aim2: [-0.3, 0, 1] })
}
// 手に持つ物の向きも、姿勢と同じ時刻で前の向きから混ぜる。
function aimed(m: Puppet, p: Posed): Pose {
  if (p.aim) {
    const { from } = m.tool
    const e = settled(m)
    const mix = (a: Vec | undefined, b: Vec) => (a && e < 1 ? norm(blend(a, b, e)) : norm(b))
    m.tool.last = { blade: mix(from?.blade, p.aim), edge: p.aim2 && mix(from?.edge, p.aim2) }
  }
  return ease(m, p)
}
// 状態に合う姿勢を選び、種類が変わった直後は前の姿勢から混ぜる。
function pick(s: Subject, m: Puppet, d: Drive, look: Husk, sprinting: boolean): Pose {
  const { act, mind } = s
  const still: Drive = { ...d, go: 0, hunt: 0, phase: 0 }
  const walk = (v: Drive): Posed => look.walk?.(v, s, m) ?? shamble(look.way, v)
  if (s.dead !== undefined) {
    if (m.mode !== 'dead') {
      m.from = m.last
      m.mode = 'dead'
    }
    const down =
      lying(s).lie === 'back' && s.fell !== undefined ? corpse(s.seed, 'back') : laid(s.seed)
    if (look.thick) down.hips = add(down.hips, [0, 0, look.thick])
    // 腕の長い者は、人の幅に手を置くと肘が張り、立って構えたように見える。地面へ投げ出す。
    const spare = look.build.bones.upper + look.build.bones.fore - 0.56
    if (spare > 0)
      down.hands = [
        add(down.hands[0], [0, -spare * 2.6, 0]),
        add(down.hands[1], [0, spare * 2.6, 0]),
      ]
    const drop = look.drop ?? fallTime
    if (!m.from || s.dead >= drop) return (m.last = down)
    return (m.last = between(m.from, down, (s.dead / drop) ** 2))
  }
  if (s.rise !== undefined) {
    // 壁に当たった勢いで倒れるときは、短く混ぜて叩きつける。
    change(m, 'prone', 0.18)
    return ease(m, risingUp(d, s.rise, walk(still)))
  }
  if (act?.name === 'rouse' || mind === 'notice') {
    if (m.mode !== 'rouse') m.heading = m.angle
    change(m, 'rouse', 0.08)
    const near = clamp(act?.name === 'rouse' ? act.t / act.wind : (m.time - m.since) / rousing)
    const want = s.look ? Math.atan2(s.look.y - s.y, s.look.x - s.x) : s.facing
    const diff = wrap(want - m.heading)
    // 体は止めたまま首だけを回し、溜めに入ってから体の向きを合わせる。
    const swing = clamp((near - 0.62) / 0.2)
    if (s.quell === undefined) m.angle = m.heading + diff * swing
    return ease(m, rouse(d, near, clamp(diff * (1 - swing), -2, 2) * clamp((near - 0.1) / 0.08)))
  }
  const deed = act && look.acts?.[act.name]
  if (deed) {
    change(m, act.name, 0.12)
    return aimed(m, deed(walk(d), d, act, s))
  }
  if (act?.name === 'leap') {
    const { wind, hit, rest } = act
    if (act.t < wind) {
      change(m, 'coil', 0.13)
      return ease(m, coil(d))
    }
    if (act.t < wind + hit) {
      change(m, 'leap', 0.08)
      return ease(m, pounce(d))
    }
    // 終わり際は、立ち上がりながら次の動きへ移る。
    const up = act.t > wind + hit + rest * 0.7
    change(m, up ? 'spent' : 'skid', up ? 0.25 : 0.12)
    return ease(m, up ? spent(d) : skid(d))
  }
  if (act?.name === 'hold') {
    change(m, 'maul', 0.15)
    return ease(m, mauling(walk(still), d))
  }
  if (sprinting && !act) {
    change(m, 'bolt', 0.09)
    return look.rush ? aimed(m, look.rush(d, s, m)) : ease(m, bolt(look.dash, d))
  }
  if (mind === 'rest' && !act) {
    const wall = !!s.form?.['nook']
    change(m, wall ? 'brow' : 'spent', wall ? 0.6 : 0.35)
    return ease(m, wall ? brow(d, s.form!['nook'] === 1) : spent(d))
  }
  const calm = walk(d)
  if (!act) scramble(calm, s, m, [false, !!calm.aim])
  if (mind === 'wary' && !act && m.go < 0.3) {
    change(m, 'hark', 0.5)
    return ease(m, hark(calm, d))
  }
  // 気づいた者は、手を途中で止めたまま首だけを向ける。
  if (mind === 'watch' && !act) {
    change(m, 'watch', 0.18)
    if (s.routine) toil(calm, d, s.routine, true)
    calm.neck = [Math.min(calm.neck[0], 0.05), 0.22 * (s.seed % 2 ? 1 : -1), d.turn]
    calm.lock = 1
    return aimed(m, calm)
  }
  const chore = mind === 'eat' ? 'eat' : (mind === 'work' || mind === 'idle') && s.routine
  if (chore && !act) {
    change(m, chore, 0.45)
    toil(calm, d, chore)
    return ease(m, calm)
  }
  change(m, 'walk', mind === 'stalk' ? 0.6 : 0.22)
  const [wind, fall] = lunging(act)
  return aimed(m, act ? seize(calm, d, wind, fall) : calm)
}
export const choose = <T>(list: readonly T[], seed: number, k: number): T =>
  list[Math.min(list.length - 1, Math.floor(trait(seed, k) * list.length))]!
