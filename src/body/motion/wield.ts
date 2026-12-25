import { clamp } from '../../core/math.ts'
import { blend, norm, type Vec } from '../core/rig.ts'
import type { Puppet } from '../core/puppet.ts'
import type { Act, Subject } from '../subject.ts'
import { clubbed, crush, cuff, rob, smash } from './blunt.ts'
import { dagger, fence, slice, sliceBack, stab } from './blades.ts'
import { barred, cleave, drive, heave, shouldered, swingBack } from './heavy.ts'
import { levelled, lunge, pin, sweep, upright } from './poles.ts'
import { archery, crossbow } from './shots.ts'
import { play, stage, whole, type Motion, type Stance, type Stroke } from './stroke.ts'
import { beat } from '../core/puppet.ts'

// 右手の武器ごとの持ち方と、攻撃の名前ごとの動き。
type Grip = {
  rest: Stance
  ward: Stance
  // 左手が柄を握る所までの長さ。正なら穂先の側、負なら石突の側。
  span?: number
  moves: Readonly<Record<string, readonly Motion[]>>
}
const club: Grip = {
  ...clubbed,
  moves: {
    slash: [smash, cuff],
    blunt: [smash, cuff],
    heavy: [crush],
    thrust: [stab],
    stab: [stab],
  },
}
const pole: Grip = {
  rest: upright,
  ward: levelled,
  span: 0.5,
  moves: { thrust: [lunge], stab: [lunge], slash: [sweep], blunt: [sweep], heavy: [pin] },
}
const grips: Readonly<Record<string, Grip>> = {
  knife: {
    ...dagger,
    moves: {
      slash: [slice, sliceBack],
      stab: [stab],
      thrust: [stab],
      heavy: [stab],
      blunt: [slice],
    },
  },
  greataxe: {
    rest: shouldered,
    ward: barred,
    span: -0.36,
    moves: {
      slash: [heave, swingBack],
      blunt: [heave, swingBack],
      heavy: [cleave],
      thrust: [cleave],
      stab: [cleave],
    },
  },
  mace: club,
  hatchet: club,
  torch: club,
  maul: { rest: shouldered, ward: barred, span: -0.3, moves: { drive: [drive] } },
  spear: pole,
  fork: pole,
}
const fists: Grip = {
  ...dagger,
  moves: { slash: [slice, sliceBack], stab: [stab], thrust: [stab], heavy: [stab], blunt: [stab] },
}
const strikes = new Set(['slash', 'heavy', 'thrust', 'stab', 'blunt'])
export type Held = Stroke & {
  // 柄を握る位置を、穂先の側へずらす長さ。
  slide?: number
  loaded?: boolean
  cocked?: number
}
export type Arms = {
  s: Subject
  m: Puppet
  item: string | undefined
  act: Act | undefined
  // 下ろした右手と左手の位置。
  free: Vec
  left: Vec
  // 左手に物があり、柄を握れない。
  busy: boolean
}
// 剣は、抜くのに0.3秒、納めるのに0.6秒かける。使わなくなって5秒で納める。
function draw(m: Puppet, s: Subject, act: Act | undefined) {
  if (s.guard || (act && strikes.has(act.name))) m.used = m.time
  if (act && strikes.has(act.name) && act.t >= act.wind * 0.5) m.bare = 1
  else if (!act || !strikes.has(act.name))
    m.bare = clamp(m.bare + (m.time - m.used < 5 ? m.dt / 0.3 : -m.dt / 0.6))
}
export function wield({ s, m, item, act, free, left, busy }: Arms): Held | undefined {
  const deep = m.ward
  if (item === 'sword') {
    draw(m, s, act)
    return fence(act, free, m.bare, m.act.from, deep)
  }
  if (item === 'pickaxe')
    return rob(act && strikes.has(act.name) ? act : undefined, busy ? undefined : left, deep)
  if (item === 'bow')
    return archery(act, [left[0], -left[1] + 0.03, left[2]], deep, !!s.right?.nocked)
  if (item === 'crossbow') return crossbow(act, deep, !!s.right?.nocked)
  const grip = item ? grips[item] : fists
  if (!grip) return undefined
  const list = act && grip.moves[act.name]
  if (!item && !list) return undefined
  const from: Stance = {
    hand: blend(grip.rest.hand, grip.ward.hand, deep),
    blade: norm(blend(grip.rest.blade, grip.ward.blade, deep)),
    ...(grip.rest.edge && { edge: blend(grip.rest.edge, grip.ward.edge!, deep) }),
  }
  let out: Held = from,
    both = deep,
    slide = 0.45 * deep
  if (act && list) {
    const move = list[stage(act, list.length)]!
    const t = beat(act, move.beat)
    out = play(move, from, act)
    both = Math.max(deep, clamp(Math.min(t / 4, (whole(move) - 1 - t) / 5)))
    if (act.name === 'drive') both = 1
    slide = 0.45 * both
  }
  if (!grip.span) return out
  if (grip === pole) out.slide = slide
  if (busy) return out
  // 担いでいる間は左手を腰へ当て、構えると柄を握る。
  const loose: Vec =
    grip === pole ? left : blend([0.03, -0.27, 1], [left[0], left[1] - 0.05, left[2]], m.go)
  const far = grip.span
  out.left = blend(
    loose,
    [
      out.hand[0] + out.blade[0] * far,
      out.hand[1] + out.blade[1] * far,
      out.hand[2] + out.blade[2] * far,
    ],
    both,
  )
  out.both = both
  return out
}
