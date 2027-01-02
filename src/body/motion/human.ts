import { clamp, mix } from '../../core/math.ts'
import { assemble, palm, settle, type Build, type Placed, type Pose } from '../core/figure.ts'
import {
  advance,
  approach,
  change,
  ease,
  enter,
  settled,
  type Aim,
  type Puppet,
} from '../core/puppet.ts'
import { add, along, at, blend, chain, frame, norm, pointing, type Vec } from '../core/rig.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import { bread, flask, oars, stone } from '../gear/goods.ts'
import {
  clawed,
  guardOf,
  isLamp,
  isShield,
  lamp,
  lay,
  present,
  sheath,
  sling,
} from '../gear/present.ts'
import type { Held, Subject } from '../subject.ts'
import { deeds, twist, type Manner } from './deeds.ts'
import { collapse, corpse, lying } from './fall.ts'
import {
  breathing,
  cycleOf,
  glance,
  lean,
  living,
  reel,
  shiver,
  running,
  vigour,
  waistline,
} from './live.ts'
import { wield, type Held as Tool } from './wield.ts'
import { scramble } from './slope.ts'

// 主人公と住民の一体を描く。姿勢を決め、体を組み立て、持ち物を手や腰に合わせる。
export type Look = {
  build: Build
  size: number
  dress: Dress
  // 人ごとの立ち方と歩き方の癖。
  habit?: (pose: Pose, s: Subject, m: Puppet) => void
  // 腰や背に常に身に着けている物。
  extra?: (out: Volumes, p: Placed, dress: Dress, s: Subject, m: Puppet) => void
}
// 描いた体の要所。炎、光、音、当たりの表示を、描く側が体に合わせて置くために使う。
export type Drawn = {
  head: Vec
  chest: Vec
  hands: [Vec, Vec]
  feet: [Vec, Vec]
  // 火の点いた灯りの、炎の根元。
  flame?: Vec | undefined
  // 右手の武器の先。
  tip?: Vec | undefined
  // 闇の中で光を返す、獣の目。
  eyes?: readonly Vec[]
}
export const drawn = (p: Placed): Drawn => ({
  head: at(p.head, [0.02, 0, 0.18]),
  chest: at(p.torso, [0, 0, 0.25]),
  hands: [palm(p.hands[0]), palm(p.hands[1])],
  feet: [p.legs[0][1], p.legs[1][1]],
})
const lift = (pose: Pose, by: number) => {
  pose.hips = add(pose.hips, [0, 0, by])
  pose.hands = [add(pose.hands[0], [0, 0, by]), add(pose.hands[1], [0, 0, by])]
}
// 左手の持ち物に合わせて手を置く。
function offhand(pose: Pose, s: Subject, m: Puppet) {
  const item = s.left?.item
  if (!item) return
  pose.grip[0] = true
  const low = s.crouch ? 0.78 : 1
  if (item === 'candle') {
    pose.hands[0] = [0.3, -0.2, 1.06 * low]
    pose.elbows[0] = [-0.5, -1, -0.6]
  } else if (item === 'torch') {
    pose.hands[0] = [0.27, -0.46, 1.26 * low - 0.34]
    pose.elbows[0] = [-0.6, -0.8, -0.8]
  } else if (item === 'lantern') {
    pose.hands[0] = blend([0.24, -0.36, 1.02 * low], [0.36, -0.34, 1.2 * low], m.ward)
    pose.elbows[0] = [-0.6, -0.9, -0.7]
  } else if (isShield(item)) {
    // しゃがむときは盾も下げ、顔を隠さない。
    const up: Vec =
      item === 'buckler'
        ? [0.44, -0.08, s.crouch ? 0.96 : 1.2]
        : [0.36, -0.1, s.crouch ? 0.92 : 1.16]
    pose.hands[0] = blend([0.14, -0.33, 0.98 - (s.crouch ? 0.2 : 0)], up, m.ward)
    pose.elbows[0] = [-0.4, -1, -0.5]
  }
}
export function human(out: Volumes, s: Subject, m: Puppet, look: Look, seconds: number): Drawn {
  const { build, size } = look
  const { bones } = build
  const rise = bones.hip - waistline
  const dress: Dress = {
    ...look.dress,
    fade: s.fade ?? 1,
    wet: Math.max(look.dress.wet ?? 0, clamp(s.wet ?? 0)),
    // 血を浴びても、服の色で誰か見分けられる濃さまでにする。
    gore: clamp(s.gore ?? 0) * 0.3,
    flash: (s.hurt ?? 9) < 0.14 ? 0.9 : 0,
    seed: s.seed % 61,
  }
  m.size = size
  const cycle = cycleOf(s)
  advance(m, s, seconds, (v) => cycle(v / size) * size, { signed: true })
  if (s.dead !== undefined) return fallen(out, s, m, look, dress)
  const act = s.act
  const now = enter(m, act)
  const shooting = act && (act.name === 'draw' || act.name === 'loose' || act.name === 'reload')
  vigour(s, m, !!s.guard || !!shooting)
  const lit = isLamp(s.left?.item)
  let pose = living(s, m)
  look.habit?.(pose, s, m)
  const [idle, free] = pose.hands
  offhand(pose, s, m)
  const total = act ? act.wind + act.hit + act.rest : 0
  const deed = act && deeds[act.name]
  let manner: Manner | undefined
  let tool: Tool | undefined
  const held: Held | undefined = act?.name === 'drive' ? { item: 'maul' } : s.right
  const moving = m.go > 0.35
  if (deed) {
    const [left, right] = pose.hands
    manner = deed(pose, { s, m, act, u: total > 0 ? clamp(act.t / total) : 0, lamp: lit })
    if (manner.tool === 'hand' && held) {
      tool = wield({ s, m, item: held.item, act: undefined, free, left, busy: true })
      // 動作が右手を置き直していなければ、武器を構えた手のままにする。
      if (tool && pose.hands[1] === right) pose.hands[1] = tool.hand
      if (tool?.bow && tool.left && pose.hands[0] === left) pose.hands[0] = tool.left
      if (tool) pose.grip[1] = !tool.sheathed || m.bare > 0.3
    } else if (held?.item === 'sword') m.bare = Math.max(0, m.bare - m.dt / 0.4)
    if (manner.tall) lift(pose, rise)
  } else {
    lift(pose, rise)
    const busy = !!s.left && act?.name !== 'drive'
    tool = wield({ s, m, item: held?.item, act, free, left: lit ? pose.hands[0] : idle, busy })
    if (tool) grasp(pose, s, tool, rise, lit || (!!s.left && !isShield(s.left.item)), moving)
    // 左の肘を外と後ろへ引き、腕と胴の間を空ける。
    if (!tool?.left) pose.hands[0] = add(pose.hands[0], [0, -0.05, 0.03])
    pose.elbows[0] = [-0.9, -1.2, -0.1]
    const still = 1 - (tool?.body?.weight ?? 0) * (tool?.bow ? 0.5 : 1)
    if (!s.crouch) lean(pose, still * (1 - m.go))
    if (!act) scramble(pose, s, m, [lit, !!tool])
  }
  const calm = manner ? (manner.calm ?? 1) : 1 - (tool?.body?.weight ?? 0)
  glanceUnless(manner, s, m, pose)
  reel(s, m, pose)
  breathing(s, m, pose, tool && !tool.sheathed ? tool : undefined, calm, lit)
  if (s.chill && !s.seat && !s.act) shiver(s, m, pose, lit)
  if (!manner || manner.tall) settle(pose, bones)
  const strike = act && !deed
  change(
    m,
    act ? `${act.name}${now.count}` : s.crouch ? 'low' : 'live',
    deed
      ? (manner?.time ?? 0.3)
      : strike
        ? 0.07
        : m.act.name
          ? 0.1
          : Math.max(m.mode.startsWith('pick') ? 0.32 : 0.16, m.span * 0.8),
  )
  if (s.seat) {
    const breath = 0.018 * Math.sin(seconds * 1.5 + s.seed)
    Object.assign(pose, { skirt: 0, lock: 0, hipTurn: [0, 0, 0] }, s.seat)
    pose.spine = add(pose.spine, [breath, 0, 0])
    pose.neck = add(pose.neck, [-breath, 0, 0])
  }
  pose = ease(m, pose)
  if (tool) turnOver(m, tool)
  const root = frame(s.x, s.y, s.z, m.angle, 0, 0, size)
  const p = assemble(out, build, dress, root, pose, m.bobs, m.dt, s.lost)
  const spots = drawn(p)
  if (tool && held && !s.lost?.includes('armR')) {
    spots.tip = present(out, p, tool, held, dress, m)
    m.tool.shown = !tool.sheathed
  } else if (held && manner && manner.tool !== 'hand') {
    // 手が床や背へ届くまでは、武器を握ったまま描く。
    m.tool.shown &&= settled(m) < 0.6
    const { last, shown } = m.tool
    if (shown && last) present(out, p, keeping(p, held, last), held, dress, m)
    else (manner.tool === 'floor' && held.item !== 'sword' ? lay : sling)(out, p, held, dress)
  }
  spots.flame = carried(out, s, m, p, dress, manner, tool)
  if (manner?.prop) small(out, p, manner, spots, dress)
  if (s.back) sling(out, p, s.back, dress, s.right?.item === s.back.item ? 0.04 : 0)
  look.extra?.(out, p, dress, s, m)
  return spots
}
const keeping = (p: Placed, held: Held, { blade, edge }: Aim): Tool => ({
  hand: palm(p.hands[1]),
  blade,
  ...(edge && { edge }),
  ...(held.item === 'bow' && { bow: { draw: 0, arrow: false, up: [0.2, 0, 1] as Vec } }),
})
// 盾を腕に着けたままする動作。
const shielded = new Set(['shove', 'caught', 'dodge', 'pick'])
const inward = new Set(['pick', 'rise', 'caught', 'sleep', 'cower', 'climb', 'work', 'drink'])
const glanceUnless = (manner: Manner | undefined, s: Subject, m: Puppet, pose: Pose) => {
  if (manner && s.act && inward.has(s.act.name)) return
  glance(s, m, pose)
}
// 攻撃と構えの手足を姿勢へ重ねる。腰、背の順にひねり、後ろの脚から前の脚へ体重を移す。
function grasp(pose: Pose, s: Subject, tool: Tool, rise: number, fixed: boolean, moving: boolean) {
  const drop = s.crouch ? 0.22 : 0
  pose.hands[1] = add(tool.hand, [0, 0, rise - drop])
  if (tool.left && !fixed) {
    pose.hands[0] = add(tool.left, [0, 0, rise - drop])
    pose.grip[0] = tool.both! > 0.5
  }
  pose.grip[1] = !tool.sheathed || !!tool.body
  pose.elbows[1] = tool.pinch
    ? blend([-0.5, 0.9, -0.7], [-0.7, 0.8, 0.3], tool.pinch)
    : [-0.5, 0.9, -0.7]
  const { body } = tool
  if (!body) return
  const { weight } = body
  twist(
    pose,
    body.turn,
    body.lean * (s.crouch ? 0.5 : 1),
    body.side,
    body.ahead,
    body.dip * (s.crouch ? 0.35 : moving ? 0.6 : 1),
  )
  if (!fixed && !tool.left) pose.hands[0] = add(pose.hands[0], body.off)
  if (moving || s.crouch) return
  const [z, w] = [pose.feet[0][2], pose.feet[1][2]]
  pose.feet = [
    blend([0.13, -0.13, z], [body.left[0], -0.14, z + body.left[1]], weight),
    blend([-0.05, 0.09, w], [body.right[0], 0.13, w + body.right[1]], weight),
  ]
  pose.toes = [
    [body.left[2] * weight, 0, -0.1],
    [body.right[2] * weight, 0, 0.1],
  ]
}
// 武器の向きも、姿勢と同じ時刻で前の向きから混ぜる。
function turnOver(m: Puppet, tool: Tool) {
  const e = settled(m),
    { from } = m.tool
  tool.blade = norm(tool.blade)
  if (from && e < 1) {
    // 正反対の向きを混ぜると刃が裏返るため、上を回って移す。
    const over: Vec = add(blend(from.blade, tool.blade, e), [0, 0, 0.6 * e * (1 - e)])
    tool.blade = norm(over)
    if (tool.edge && from.edge) tool.edge = norm(blend(from.edge, tool.edge, e))
  }
  m.tool.last = { blade: tool.blade, edge: tool.edge }
}
// 左手の物。返すのは炎の位置。
function carried(
  out: Volumes,
  s: Subject,
  m: Puppet,
  p: Placed,
  dress: Dress,
  manner: Manner | undefined,
  tool: Tool | undefined,
): Vec | undefined {
  const { left } = s
  const claws = s.right?.item === 'pickaxe' && tool?.left
  if (!left) {
    if (claws) clawed(out, p, dress, tool.left![2] - 0.85)
    return undefined
  }
  if (s.lost?.includes('armL')) return undefined
  const hand = palm(p.hands[0])
  if (isLamp(left.item)) {
    if (manner?.hang && left.item !== 'torch')
      return lamp(out, p, at(p.hips, [0.06, -0.2, 0.02]), left, dress, m, 'hung')
    return lamp(out, p, hand, left, dress, m, 'lamp', running(s, m) ? 0.12 : 0)
  }
  if (isShield(left.item)) {
    if (manner?.tool === 'floor' && s.act?.name === 'rise') {
      // 倒れた時に手を離れた盾は、立ち上がる時に拾い直すまで脇に伏せておく。
      out.put(guardOf(left), chain(p.root, frame(0.15, -0.78, 0.05, 0.4, -Math.PI / 2)), dress)
      return undefined
    }
    if (manner && !shielded.has(s.act?.name ?? '')) {
      sling(out, p, left, dress)
      return undefined
    }
    const ward = s.act?.name === 'shove' ? 1 : m.ward
    const turned = chain(
      pointing(hand, along(p.root, [1, 0, 0]), [0, 0, 1], p.size),
      frame(0, 0, 0, mix(-1, -0.1, ward)),
    )
    out.put(guardOf(left), turned, dress)
    return undefined
  }
  if (left.item === 'hook') {
    if (manner && s.act?.name !== 'cast') {
      sling(out, p, left, dress)
      return undefined
    }
    const { act } = s
    // form.line は、放った鉤が手から離れている距離（m）。
    const far = act?.name === 'cast' && act.t > act.wind ? s.form?.['line'] : undefined
    clawed(out, p, dress, act?.name === 'cast' ? 0.5 : m.ward * 0.4, far)
  }
  return undefined
}
function small(out: Volumes, p: Placed, manner: Manner, spots: Drawn, dress: Dress) {
  if (manner.prop === 'oars') {
    oars(out, p, spots.hands, dress)
    return
  }
  const i = manner.side ?? 1
  const hand = spots.hands[i]
  if (manner.prop === 'flask') {
    // 口を顔へ向け、傾けるほど底を上げる。
    const mouth = at(p.head, [0.1, 0, 0.115])
    const d: Vec = [mouth[0] - hand[0], mouth[1] - hand[1], mouth[2] - hand[2]]
    const near = clamp(1.4 - Math.hypot(...d) * 4)
    const up = along(p.root, [0.1, 0, 1])
    const way: Vec = blend(up, along(p.root, [-0.9, 0, -0.35]), near)
    out.put(flask(), pointing(hand, way, along(p.root, [0, 1, 0]), p.size), dress)
    return
  }
  out.put(
    manner.prop === 'bread' ? bread() : stone(),
    pointing(at(p.hands[i], [0.05, 0, -0.06]), along(p.root, [0.4, 0, 1]), [0, 1, 0], p.size),
    dress,
  )
}
// 倒れる姿。手から離れた得物は体の横へ落ち、盾は裏を下にする。
function fallen(out: Volumes, s: Subject, m: Puppet, look: Look, dress: Dress): Drawn {
  const { build, size } = look
  const since = s.dead!
  const { lie, turn } = lying(s)
  const down = corpse(s.seed, lie)
  const from = m.last ?? living(s, m)
  // 倒れ始めた姿勢を覚えておき、そこから崩す。
  if (m.mode !== 'dead') {
    m.mode = 'dead'
    m.from = from
  }
  const pose = collapse(m.from ?? from, down, since, lie)
  m.look = approach(m.look, 0, 4, m.dt)
  const fall = clamp((since - 0.24) / 0.46)
  const yaw = s.facing + turn * fall
  const root = frame(s.x, s.y, s.z, yaw, 0, 0, size)
  // 傷口の血は倒れてから広がる。
  const spill = (0.05 + 0.17 * clamp((since - 0.6) / 4)) * (s.gore === 0 ? 0 : 1)
  const wear = { ...dress, gore: Math.max(dress.gore ?? 0, spill) }
  const p = assemble(out, build, wear, root, pose, m.bobs, m.dt, s.lost)
  const drop = clamp(since / 0.6) ** 2
  const land = (a: Vec, b: Vec) => at(root, blend(a, b, drop))
  if (s.right) dropped(out, s, p, s.right, drop, land, wear, m)
  if (s.left && isShield(s.left.item))
    out.put(
      guardOf(s.left),
      frame(
        ...land([0.14, -0.38, 1], [0.15, -0.78, 0.05]),
        yaw - 1 + 1.4 * drop,
        (-Math.PI / 2) * drop,
        0,
        size,
      ),
      wear,
    )
  const spots = drawn(p)
  if (s.left && isLamp(s.left.item)) {
    // 落ちた灯りは転がって止まる。火が残るかどうかは持ち物の状態に従う。
    const spot = land([0.27, -0.46, 1], [0.35, -0.8, 0.07])
    const m1 = chain(root, frame(0, 0, 0, -0.7, 1.5 * drop))
    spots.flame = lamp(out, { ...p, root: m1 }, spot, s.left, wear, m, 'dropped', 1.45 * drop)
  }
  if (s.back) sling(out, p, s.back, wear)
  look.extra?.(out, p, wear, s, m)
  return spots
}
function dropped(
  out: Volumes,
  s: Subject,
  p: Placed,
  held: Held,
  drop: number,
  land: (a: Vec, b: Vec) => Vec,
  dress: Dress,
  m: Puppet,
) {
  if (held.item === 'sword' && m.bare < 0.45) {
    sheath(out, p, dress, true, held)
    return
  }
  const way = norm(blend([0.66, 0.1, -0.62], [0.94, 0.34, 0], drop))
  const spot = land([0.2, 0.3, 0.93], [-0.45, 0.72, 0.045])
  const root = [...p.root.slice(0, 9), ...spot]
  if (drop >= 1) {
    lay(out, { ...p, root: chain(root, frame(0.15, -0.5, -0.05)) }, held, dress)
    if (held.item === 'sword') sheath(out, p, dress, false)
    return
  }
  const hand = [...pointing(spot, along(p.root, way), [0, 0, 1], p.size).slice(0, 9), ...spot]
  const back = at(hand, [-0.012, 0, 0.05])
  present(
    out,
    { ...p, hands: [p.hands[0], [...hand.slice(0, 9), ...back]] },
    {
      hand: spot,
      blade: way,
      ...(held.item === 'bow' && { bow: { draw: 0, arrow: false, up: [0, 1, 0] as Vec } }),
    },
    held,
    dress,
    m,
  )
}
