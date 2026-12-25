import { clamp, mix } from '../../../core/math.ts'
import type { Puppet } from '../../core/puppet.ts'
import {
  add,
  along,
  at,
  blend,
  bone,
  chain,
  cross,
  frame,
  norm,
  pointing,
  reach,
  scaleOf,
  sub,
  type Frame,
  type Vec,
} from '../../core/rig.ts'
import { trail } from '../../core/sway.ts'
import type { Dress, Volume, Volumes } from '../../core/volume.ts'
import type { Drawn } from '../../motion/human.ts'
import type { Subject } from '../../subject.ts'
import type { Tread } from './gait.ts'
import { plant, release } from './gait.ts'
import { lag, legs, sideOf, type Four, type Memo, type Stance } from './pose.ts'

// 四つ足、鳥、翼のある獣に共通の骨組み。脚は四節で、最後の一節が蹄か指。
export type Limb = {
  // 付け根（胸か腰の座標、右側）。
  root: Vec
  upper: number
  lower: number
  // 手首や踵から指の付け根まで。
  cannon: number
  // 指の付け根の高さと、そこから爪先までの長さ。
  pad: number
  toe: number
  // 立ったときの cannon の倒れと、足が後ろへ残るほど前へ倒れる割合。
  lean: number
  sweep: number
  // 肘や膝を張り出す向き。y は外側が正。
  bend: Vec
  // 足の動きに合わせて肩が滑る割合。
  glide?: number
}
type Make = () => Volume
type Both = readonly [Make, Make]
export type LimbParts = { upper: Both; lower: Both; cannon: Both; foot: Both }
export type Rig = {
  // 背の真ん中の高さ。
  tall: number
  loin: number
  // 倒れたときに地面へ着く、胴の半分の幅。
  half: number
  fore?: Limb
  hind: Limb
  // 首の付け根（胸の座標）と、各節の長さ。
  neck: Vec
  necks: readonly number[]
  // 頭の倍率。
  skull?: number
  tail: Vec
  tails: readonly number[]
  tread: Tread
}
export type Parts = {
  chest: Make
  loin?: Make
  pelvis: Make
  necks: readonly Make[]
  head: Make
  // 顎と、その付け根（頭の座標）。
  jaw?: readonly [Make, Vec]
  fore?: LimbParts
  hind: LimbParts
  tails: readonly Make[]
}
export type LimbSpot = { top: Vec; knee: Vec; hock: Vec; fetlock: Vec; toe: Vec; foot: Frame }
export type Built = {
  root: Frame
  size: number
  chest: Frame
  loin: Frame
  pelvis: Frame
  necks: Frame[]
  head: Frame
  legs: (LimbSpot | undefined)[]
  tails: Frame[]
}
const lerp = (a: Vec, b: Vec, t: number) => blend(a, b, t)
const headingOf = (m: Frame): Frame => {
  const l = Math.hypot(m[0]!, m[1]!) || 1
  return frame(0, 0, 0, Math.atan2(m[1]! / l, m[0]! / l))
}
// 姿勢を関節の行列へ直す。
export function build(rig: Rig, m: Puppet, s: Subject, k: Memo, p: Stance): Built {
  const size = m.size
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const [tp, tr, ty] = p.turn
  const chest = chain(root, frame(...p.at, ty, tp, tr))
  const [wp, wr, wy] = p.waist
  const loin = chain(chest, frame(0, 0, 0, wy / 2, wp / 2, wr / 2))
  const pelvis = chain(loin, frame(-rig.loin, 0, 0, wy / 2, wp / 2, wr / 2))
  const grounded = plant(k, m, s, rig.tread)
  const limbs = legs.map((i) => {
    const l = i < 2 ? rig.fore : rig.hind
    return l && limb(rig, l, i, m, s, k, p, { root, chest, pelvis }, grounded[i]!)
  })
  // 首は胴の揺れを打ち消し、遅れて向く。
  const own = 1 - p.limp
  const last = Math.max(1, rig.necks.length - 1)
  const bent = lag(k, 'neck', [...p.neck, ...p.crest], 190, 17, m.dt)
  const looks = lag(k, 'head', p.head, 260, 20, m.dt)
  const facing = (a: readonly number[]) =>
    frame(0, 0, 0, a[2]! - ty * 0.5 * own, a[0]! - tp * own, a[1]! - tr * own * 0.85)
  let joint = at(chest, rig.neck)
  const necks = rig.necks.map((long, i) => {
    const q = i / last
    const turn = facing([0, 1, 2].map((j) => mix(bent[j]!, bent[j + 3]!, q)))
    const f: Frame = [...chain(chest, turn).slice(0, 9), ...joint]
    joint = at(f, [long, 0, 0])
    return f
  })
  const big = rig.skull ?? 1
  const head: Frame = [
    ...chain(chest, facing(looks))
      .slice(0, 9)
      .map((v) => v * big),
    ...joint,
  ]
  let end = at(pelvis, rig.tail)
  const base = headingOf(pelvis)
  const tails = rig.tails.map((long, i) => {
    const [down, side, curl] = p.tail
    const limp = mix(0, -Math.asin(clamp(pelvis[2]! / size, -1, 1)), own)
    // 倒れると、尾は節ごとに地面へ落ちて寝る。
    const lie = Math.asin(clamp((end[2] - s.z - 0.02 * size) / (long * size), -0.3, 0.92))
    const f = chain(
      base,
      frame(
        0,
        0,
        0,
        Math.PI + side + side * i * 0.4,
        p.limp > 0.5 ? lie : down + curl * i + limp * 0.3 * own,
        0,
        size,
      ),
    )
    const set: Frame = [...f.slice(0, 9), ...end]
    const out = trail(k.bobs, `tail${i}`, set, [0, 0, 0], [long, 0, 0], m.dt, 120 - i * 16, 9, 0.8)
    end = at(out, [long, 0, 0])
    return out
  })
  return { root, size, chest, loin, pelvis, necks, head, legs: limbs, tails }
}
function limb(
  rig: Rig,
  l: Limb,
  i: 0 | 1 | 2 | 3,
  m: Puppet,
  s: Subject,
  k: Memo,
  p: Stance,
  f: { root: Frame; chest: Frame; pelvis: Frame },
  g: { at: Vec; toe: number; fold: number },
): LimbSpot {
  const side = sideOf(i),
    size = m.size,
    fore = i < 2
  const holder = fore ? f.chest : f.pelvis
  const home = rig.tread.home[i]
  const loose = p.loose[i]
  const rest = l.root
  // 胴に付いて回る脚の先は、背の真ん中を原点とする胸の座標で置く。
  const free = p.feet[i]
  const wild = p.limp > 0.01 ? blend(at(f.root, free), at(f.chest, free), p.limp) : at(f.root, free)
  let toe = blend(at(f.root, g.at), wild, loose)
  if (toe[2] < s.z) toe = [toe[0], toe[1], s.z]
  if (loose > 0.6 && !p.limp) release(k, m, s, i, p.feet[i])
  // 肩は肋の上を滑り、足の届く幅を広げる。
  const ax = norm(blend(along(f.root, [1, 0, 0]), along(f.chest, [1, 0, 0]), p.limp)),
    az = norm(blend(along(f.root, [0, 0, 1]), along(f.chest, [0, 0, 1]), p.limp)),
    ay = cross(az, ax)
  const local = sub(toe, at(f.root, [home[0], home[1], 0]))
  const ahead = clamp((local[0] * ax[0] + local[1] * ax[1] + local[2] * ax[2]) / size, -0.6, 0.6)
  const glide = (l.glide ?? 0) * ahead * (1 - p.limp)
  const top = at(holder, [rest[0] + glide, rest[1] * side, rest[2] + Math.abs(glide) * 0.2])
  const world = (v: Vec): Vec => [
    ax[0] * v[0] + ay[0] * v[1] + az[0] * v[2],
    ax[1] * v[0] + ay[1] * v[1] + az[1] * v[2],
    ax[2] * v[0] + ay[2] * v[1] + az[2] * v[2],
  ]
  const tilt = mix(g.toe, 0, loose) + p.toes[i]
  const sole = add(
    toe,
    world([
      l.toe * (1 - Math.cos(tilt)) * size,
      0,
      (l.pad + (tilt > 0 ? l.toe * Math.sin(tilt) : -0.3 * l.toe * Math.sin(tilt))) * size,
    ]),
  )
  const d = sub(top, sole)
  const past = (d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2]) / size,
    high = Math.max(0.12, (d[0] * az[0] + d[1] * az[1] + d[2] * az[2]) / size)
  const lean = clamp(
    l.lean + l.sweep * Math.atan2(past, high) + g.fold * (1 - loose) * (fore ? 1.25 : 0.85),
    -1.3,
    2.1,
  )
  const hockAt = add(
    sole,
    world([Math.sin(lean) * l.cannon * size, 0, Math.cos(lean) * l.cannon * size]),
  )
  const bend = world([l.bend[0], l.bend[1] * side, l.bend[2]])
  const [knee, hock] = reach(top, hockAt, l.upper * size, l.lower * size, bend)
  // 届かないときは、足先まで一緒に引き寄せる。
  const fetlock = add(sole, sub(hock, hockAt))
  const dir = world([Math.cos(tilt), 0, -Math.sin(tilt)])
  const foot = pointing(fetlock, dir, world([Math.sin(tilt), 0, Math.cos(tilt)]), size)
  return { top, knee, hock, fetlock, toe: at(foot, [l.toe, 0, -l.pad * 0.6]), foot }
}
// 部品を並べる。skip に入れた部位は描かない。
export function show(
  out: Volumes,
  b: Built,
  parts: Parts,
  dress: Dress,
  p: Stance,
  skip: readonly string[] = [],
) {
  const { size } = b
  out.put(parts.chest(), b.chest, dress)
  if (parts.loin) out.put(parts.loin(), b.loin, dress)
  out.put(parts.pelvis(), b.pelvis, dress)
  if (!skip.includes('neck')) parts.necks.forEach((n, i) => out.put(n(), b.necks[i]!, dress))
  if (!skip.includes('head')) {
    out.put(parts.head(), b.head, dress)
    if (parts.jaw) out.put(parts.jaw[0](), chain(b.head, frame(...parts.jaw[1], 0, p.jaw)), dress)
  }
  const fwd = along(b.root, [1, 0, 0])
  b.legs.forEach((q, i) => {
    const set = i < 2 ? parts.fore : parts.hind
    if (!q || !set || skip.includes(`leg${i}`)) return
    const j = i & 1 ? 1 : 0
    const holder = i < 2 ? b.chest : b.pelvis
    // 倒れたときは、胴の向きを脚の正面にする。
    const ahead = p.limp > 0.5 ? along(holder, [1, 0, 0]) : fwd
    out.put(set.upper[j](), bone(q.top, q.knee, ahead, size), dress)
    out.put(set.lower[j](), bone(q.knee, q.hock, ahead, size), dress)
    out.put(set.cannon[j](), bone(q.hock, q.fetlock, ahead, size), dress)
    out.put(set.foot[j](), q.foot, dress)
  })
  parts.tails.forEach((t, i) => out.put(t(), b.tails[i]!, dress))
}
// 髪、綱、裂けた皮のように、根元から真下へ垂れて遅れて揺れる物。
export function dangle(
  k: Memo,
  key: string,
  m: Puppet,
  holder: Frame,
  from: Vec,
  // 垂れる向き（持ち主の座標）と、真下へ向く割合。
  out: Vec,
  fall: number,
  long: number,
  pull = 60,
  most = 1.3,
): Frame {
  const size = scaleOf(holder)
  const start = at(holder, from),
    lean = norm(along(holder, out))
  const dir = norm(lerp(lean, [0, 0, -1], fall))
  const tip = add(start, [dir[0] * long * size, dir[1] * long * size, dir[2] * long * size])
  const rest = bone(start, tip, along(holder, [1, 0, 0]), size)
  return trail(k.bobs, key, rest, [0, 0, 0], [0, 0, -long], m.dt, pull, 6, most)
}
// 節に分けた綱や手綱。地面に着いた節は、back の向きへ引きずられて寝る。
export function cord(
  k: Memo,
  key: string,
  m: Puppet,
  holder: Frame,
  from: Vec,
  count: number,
  long: number,
  floor: number,
  back: Vec,
): Frame[] {
  const size = scaleOf(holder)
  let joint = at(holder, from)
  return Array.from({ length: count }, (_, i) => {
    const room = joint[2] - floor - 0.015 * size
    const drop = clamp(room / (long * size), 0, 1)
    const flat = Math.sqrt(1 - drop * drop)
    const tip: Vec = [
      joint[0] + back[0] * flat * long * size,
      joint[1] + back[1] * flat * long * size,
      joint[2] - drop * long * size,
    ]
    const rest = bone(joint, tip, [back[0], back[1], 0.3], size)
    const out = trail(
      k.bobs,
      `${key}${i}`,
      rest,
      [0, 0, 0],
      [0, 0, -long],
      m.dt,
      70 - i * 9,
      7,
      1.2,
    )
    const end = at(out, [0, 0, -long])
    // 揺れても地面へ潜らせない。
    if (end[2] < floor) {
      joint = [end[0], end[1], floor + 0.01]
      return bone(at(out, [0, 0, 0]), joint, [back[0], back[1], 0.3], size)
    }
    joint = end
    return out
  })
}
// 持ち主と同じ向きのまま、位置だけを決めて付ける。
export const pinned = (holder: Frame, v: Vec): Frame => [...holder.slice(0, 9), ...at(holder, v)]
export function spots(b: Built, muzzle: Vec, chest: Vec = [0.1, 0, 0]): Drawn {
  const foot = (i: number, or: Vec): Vec => b.legs[i]?.fetlock ?? or
  const body = at(b.chest, chest)
  return {
    head: at(b.head, muzzle),
    chest: body,
    hands: [foot(0, body), foot(1, body)],
    feet: [foot(2, body), foot(3, body)],
  }
}
export const homes = (
  fx: number,
  fy: number,
  hx: number,
  hy: number,
): Four<readonly [number, number]> => [
  [fx, -fy],
  [fx, fy],
  [hx, -hy],
  [hx, hy],
]
