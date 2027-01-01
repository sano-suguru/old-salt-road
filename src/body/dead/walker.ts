import { trait } from '../../core/rng.ts'
import { palm, type Placed } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import type { Dress, Volumes } from '../core/volume.ts'
import type { Drawn } from '../motion/human.ts'
import type { Subject } from '../subject.ts'
import { fleshed, severedAt } from './flesh.ts'
import type { Way } from './gait.ts'
import { choose, husk, type Husk } from './risen.ts'
import { shapes, type Frame, type Shape } from './shapes.ts'
import { trades, type Trade } from './trades.ts'
import { sway, type Garb } from './garb.ts'
import { keys } from './relics.ts'
import { bone, chain, frame as spot, type Vec } from '../core/rig.ts'
import { strip } from './strips.ts'
import { tint } from './rot.ts'

const linen = strip('buried', 31, {
  from: [0, 0, 0],
  to: [0, 0, -0.59],
  wide: 0.13,
  ink: (_, y) => tint(Math.abs(y - 0.05) < 0.02 ? 0x913720 : 0xe8d9b9, 1),
})

// 歩く死者と走る死者。体つき、仕事、色、歩き方を個体の番号で決める。
// 場所に合わせたいときは form.trade（仕事の番号）と form.way（歩き方の番号）で指定する。
const callings: readonly Trade[] = [
  'townsman',
  'washer',
  'cook',
  'shrouded',
  'farmer',
  'soldier',
  'monk',
  'miner',
  'fisher',
  'bride',
  'merchant',
  'digger',
]
const ways: Readonly<Record<Frame, readonly Way[]>> = {
  thin: ['lamed', 'toppling', 'stumbling', 'mimicking'],
  slight: ['arched', 'lamed', 'scurrying'],
  stout: ['waddling', 'waddling', 'hitching'],
  bowed: ['folded', 'toppling', 'quadruped'],
  broad: ['toppling', 'waddling', 'stumbling'],
  maimed: ['lamed', 'sidling', 'backward'],
  mailed: ['scurrying', 'hitching', 'stumbling'],
  flayed: ['toppling', 'folded', 'quadruped'],
}
const everyWay: readonly Way[] = [
  'lamed',
  'toppling',
  'arched',
  'waddling',
  'folded',
  'stumbling',
  'sidling',
  'backward',
  'quadruped',
  'scurrying',
  'hitching',
  'mimicking',
]
export function casting(s: Subject): { trade: Trade; frame: Frame; variant: number } {
  const forced = s.form?.['trade']
  const trade =
    forced === undefined ? choose(callings, s.seed, 20) : callings[forced % callings.length]!
  const garb: Garb = trades[trade]
  const frame = choose(garb.frames, s.seed, 21)
  return { trade, frame, variant: Math.floor(trait(s.seed, 23) * garb.hues.length) }
}
function wayOf(s: Subject, frame: Frame, own: readonly Way[] = []): Way {
  const forced = s.form?.['way']
  if (forced !== undefined) return everyWay[forced % everyWay.length]!
  // 物を引きずって四つん這いにはならない。
  return choose([...ways[frame], ...own], s.seed, 22)
}
export const stature = (s: Subject, shape: Shape) =>
  (s.size ?? 1) * shape.size * (0.98 + trait(s.seed, 17) * 0.09)
const dead = new Map<string, Husk>()
// 個体の見た目は変わらないので、番号ごとに一度だけ決める。
const remember = (s: Subject, make: () => Husk): Husk => {
  const key = `${s.kind}/${s.seed}/${s.form?.['trade'] ?? ''}/${s.form?.['way'] ?? ''}/${s.size ?? 1}`
  let own = dead.get(key)
  if (!own) {
    if (dead.size > 600) dead.clear()
    dead.set(key, (own = make()))
  }
  return own
}
export function walker(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const look = remember(s, () => {
    const { trade, frame, variant } = casting(s)
    const garb: Garb = trades[trade]
    const shape: Shape = shapes[frame]
    const build = fleshed(frame, trade, variant)
    const { grip } = garb
    return {
      build,
      size: stature(s, shape),
      dress: garb.hues[variant]!,
      pace: shape.pace,
      way: wayOf(s, frame, garb.ways),
      dash: Math.floor(trait(s.seed, 24) * 4),
      ...(shape.lost && { lost: shape.lost }),
      ...(grip && { grip }),
      extra: (o, p, dress, who, own) => {
        const tie = who.ties?.[0]
        if (tie && who.routine === 'dig' && !who.lost?.includes('armR') && who.dead === undefined) {
          const hand = palm(p.hands[1]),
            soil: Vec = [tie.x, tie.y, tie.z],
            length = Math.hypot(hand[0] - tie.x, hand[1] - tie.y, hand[2] - tie.z)
          if (hand[2] > tie.z && length < 0.8)
            o.put(
              linen.model(),
              bone(hand, soil, [Math.cos(who.facing), Math.sin(who.facing), 0], length / 0.5),
              dress,
            )
        }
        if (!who.form?.['keys']) return
        const [model, to] = sway(
          keys(),
          chain(p.hips, spot(-0.17, -0.09, 0.02)),
          'keys',
          [0, 0, -0.2],
          own.bobs,
          own.dt,
        )
        o.put(model, to, dress)
      },
    }
  })
  return husk(out, s, m, look, seconds)
}
const hide: Dress = { skin: 0xb3a18e, cloth: 0x4d4438, trim: 0x3a3230, hair: 0x2a2424 }
export function runner(out: Volumes, s: Subject, seconds: number, m: Puppet): Drawn {
  const look = remember(s, () => ({
    build: fleshed('flayed', undefined),
    size: stature(s, shapes.flayed),
    dress: hide,
    pace: shapes.flayed.pace,
    way: wayOf(s, 'flayed'),
    dash: s.form?.['dash'] ?? Math.floor(trait(s.seed, 21) * 4),
  }))
  return husk(out, s, m, look, seconds)
}
export const cutOff = (out: Volumes, p: Placed, dress: Dress) => {
  const [model, at] = severedAt(p.hips)
  out.put(model, at, dress)
}
