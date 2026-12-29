import type { Placed } from '../core/figure.ts'
import { palm } from '../core/figure.ts'
import type { Puppet } from '../core/puppet.ts'
import {
  add,
  along,
  at,
  blend,
  chain,
  cross,
  frame,
  pointing,
  type Frame,
  type Vec,
} from '../core/rig.ts'
import { trail } from '../core/sway.ts'
import type { Dress, Volume, Volumes } from '../core/volume.ts'
import type { Held as Tool } from '../motion/wield.ts'
import type { Held } from '../subject.ts'
import { buckler, fork, hatchet, mace, maul, spear } from './arms.ts'
import { knife, limbs, nockAt, shaft, span } from './bow.ts'
import { crossbow, prod } from './crossbow.ts'
import { cord } from './goods.ts'
import { greataxe, ribbons } from './greataxe.ts'
import { candle, candleTip, lantern, lanternCore, torch, torchTip } from './lights.ts'
import { hook, pick, rope } from './pickaxe.ts'
import { scabbard, scabbardAt, shield, sword } from './sword.ts'
import { battered } from './wear.ts'

// 武器と灯りを、手や背や腰の部位に合わせて置く。
const models: Readonly<Record<string, (broken: boolean) => Volume>> = {
  sword: (b) => sword(true, b),
  greataxe,
  knife,
  pickaxe: pick,
  mace,
  hatchet,
  spear,
  fork,
  crossbow,
  maul,
  torch: () => torch('fresh'),
  hook: () => hook(),
}
export const isShield = (item?: string) => item === 'shield' || item === 'buckler'
export const isLamp = (item?: string) => item === 'torch' || item === 'lantern' || item === 'candle'
type State = Pick<Held, 'broken' | 'dull'>
const aged = (key: string, v: Volume, o: State) =>
  o.dull ? battered(o.broken ? `${key}-` : key, v) : v
const modelOf = (h: Held) => {
  const make = models[h.item]
  return make && aged(h.item, make(!!h.broken), h)
}
export const guardOf = (h: Held) =>
  aged(h.item, h.item === 'buckler' ? buckler(h.broken) : shield(h.broken), h)

// 引くほど上下の腕木を手前へ撓ませ、弦を腕木の先と指に掛ける。
function strung(out: Volumes, m: Frame, dress: Dress, o: State = {}, fingers?: Vec, draw = 0) {
  const { broken = false } = o
  const ends = [true, false].map((up) => {
    const limb = chain(m, frame(0, 0, 0, 0, (up ? -0.24 : 0.24) * draw))
    out.put(aged(`bow${up}`, limbs(up, broken), o), limb, dress)
    return at(limb, [nockAt, 0, up ? span : -span])
  })
  if (broken) return
  if (fingers && draw) for (const end of ends) cord(out, fingers, end, dress)
  else cord(out, ends[0]!, ends[1]!, dress)
}
const sheathed = ({ hips, size }: Placed) =>
  pointing(at(hips, scabbardAt.at), along(hips, scabbardAt.blade), along(hips, [0, 1, 0]), size)
export function sheath(out: Volumes, p: Placed, dress: Dress, full: boolean, o: State = {}) {
  const m = sheathed(p)
  out.put(scabbard(), m, dress)
  if (full) out.put(aged('hilt', sword(false, o.broken), o), m, dress)
}
// 右手に持つ物。返す位置は武器の先。
export function present(
  out: Volumes,
  p: Placed,
  tool: Tool,
  held: Held,
  dress: Dress,
  m: Puppet,
): Vec | undefined {
  const { root, size } = p
  const grip = palm(p.hands[1])
  const broken = !!held.broken
  if (tool.bow) {
    const bow = pointing(palm(p.hands[0]), along(root, tool.blade), along(root, tool.bow.up), size)
    const { draw, arrow } = tool.bow
    strung(out, bow, dress, held, draw || arrow ? grip : undefined, draw)
    const far = at(bow, [0, 0.02, 0.03])
    if (arrow)
      out.put(
        shaft(),
        pointing(grip, [far[0] - grip[0], far[1] - grip[1], far[2] - grip[2]], [0, 0, 1], size),
        dress,
      )
    return far
  }
  if (tool.sheathed) {
    sheath(out, p, dress, true, held)
    return undefined
  }
  if (held.item === 'sword') sheath(out, p, dress, false)
  // 刃の向きがある武器は、柄と刃に直交する面の向きから姿勢を決める。
  const up: Vec = tool.edge
    ? cross(tool.blade, tool.edge)
    : held.item === 'knife'
      ? [0.1, 0.1, 1]
      : [0.1, 1, 0.1]
  if (held.item === 'crossbow') {
    const hand = tool.cocked !== undefined && tool.blade[2] < -0.5 ? palm(p.hands[0]) : grip
    const bow = pointing(hand, along(root, tool.blade), along(root, up), size)
    out.put(modelOf(held)!, bow, dress)
    const nut = at(bow, [prod.tip[0] - 0.29 * (tool.cocked ?? 0), 0, 0.035])
    if (!broken)
      for (const s of [-1, 1]) cord(out, nut, at(bow, [prod.tip[0], prod.tip[1] * s, 0.012]), dress)
    if (tool.loaded) out.put(shaft(), chain(bow, frame(0, 0, 0.055, 0, 0, 0, 0.55)), dress)
    return at(bow, [prod.x, 0, 0])
  }
  const slide = tool.slide ?? 0
  const model = modelOf(held)
  if (!model) return undefined
  const m1 = pointing(
    slide ? blend(grip, add(grip, along(root, tool.blade)), slide) : grip,
    along(root, tool.blade),
    along(root, up),
    size,
  )
  out.put(model, m1, dress)
  if (held.item === 'greataxe')
    for (const [strip, at1] of ribbons(root, at(m1, [0.6, 0, 0]), m.bobs, m.dt))
      out.put(strip, at1, dress)
  return at(m1, [held.item === 'knife' ? 0.34 : 0.9, 0, 0])
}
// 左手の鉤と、腰へ戻る縄。far を渡すと、放った鉤をその距離に置く。
export function clawed(out: Volumes, p: Placed, dress: Dress, high: number, far?: number) {
  const hand = palm(p.hands[0])
  const ahead = Math.min(1, high)
  const line = rope(hand, p.hips)
  for (let i = 1; i < line.length; i++) cord(out, line[i - 1]!, line[i]!, dress, true)
  if (far === undefined) {
    const way = along(p.root, [0.6 + ahead, 0.05, -0.5 + ahead])
    out.put(hook(), pointing(hand, way, along(p.root, [0, 0, 1]), p.size), dress)
    return hand
  }
  const end = at(p.root, [far, 0, 1.1])
  out.put(hook(), pointing(end, along(p.root, [1, 0, 0.05]), [0, 0, 1], p.size), dress)
  // 張った縄も、わずかに弛ませる。
  let last = hand
  for (let i = 1; i <= 6; i++) {
    const t = i / 6
    const next: Vec = [
      hand[0] + (end[0] - hand[0]) * t,
      hand[1] + (end[1] - hand[1]) * t,
      hand[2] + (end[2] - hand[2]) * t - 0.12 * Math.sin(Math.PI * t),
    ]
    cord(out, last, next, dress, true)
    last = next
  }
  return end
}
// 手に持つ灯り。返す位置は炎の根元。
export function lamp(
  out: Volumes,
  p: Placed,
  hand: Vec,
  held: Held,
  dress: Dress,
  m: Puppet,
  key: string,
  leaning = 0,
): Vec | undefined {
  const lit = !!held.lit
  const upright = pointing(hand, along(p.root, [1, 0, 0]), [0, 0, 1], p.size)
  if (held.item === 'torch') {
    const t = chain(upright, frame(0, 0, 0, 0, 0.1 + leaning, -0.06))
    out.put(torch(lit ? 'lit' : held.broken ? 'spent' : 'fresh'), t, dress)
    return lit ? at(t, [0, 0, torchTip]) : undefined
  }
  if (held.item === 'candle') {
    out.put(candle(lit), chain(upright, frame(0.02, 0, 0.03)), dress)
    return lit ? at(upright, [0.02, 0, candleTip + 0.03]) : undefined
  }
  // 提灯は握りから下がり、歩みに遅れて振れる。
  const hung = trail(m.bobs, key, upright, [0, 0, 0], [0, 0, -0.3], m.dt, 70, 3.2, 1.1)
  out.put(lantern(lit), hung, dress)
  return lit ? at(hung, [0, 0, lanternCore]) : undefined
}
// 使わない武器を背に負う。柄は腰の左へ、刃は右肩の上へ出す。
export function sling(out: Volumes, p: Placed, held: Held, dress: Dress, deep = 0) {
  if (isShield(held.item)) {
    out.put(guardOf(held), chain(p.torso, frame(-0.15 - deep, 0, 0.18, Math.PI)), dress)
    return
  }
  if (held.item === 'bow') {
    strung(out, chain(p.torso, frame(-0.17 - deep, 0.02, 0.14, Math.PI, 0, 0.75)), dress, held)
    return
  }
  if (held.item === 'sword') {
    sheath(out, p, dress, true, held)
    return
  }
  const model = modelOf(held)
  if (!model) return
  const long = held.item === 'spear' || held.item === 'fork',
    short = held.item === 'knife' || held.item === 'hook' || held.item === 'torch'
  if (short) {
    // 短い物は腰の後ろへ差す。
    out.put(model, chain(p.hips, frame(-0.13, 0.05, 0.03, Math.PI / 2, 0.35)), dress)
    return
  }
  out.put(
    model,
    chain(
      p.torso,
      chain(
        frame(-0.15 - deep, long ? -0.02 : -0.1, long ? 0.2 : 0.02, 0, -Math.PI / 2 + 0.02, 0),
        frame(0, 0, 0, long ? 0.3 : 0.5),
      ),
    ),
    dress,
  )
}
// 体の右の地面へ横たえる。
export function lay(out: Volumes, p: Pick<Placed, 'root' | 'size'>, held: Held, dress: Dress) {
  const spot = at(p.root, [-0.15, 0.5, 0.05])
  if (held.item === 'bow') {
    const m = pointing(spot, along(p.root, [0, 1, 0]), along(p.root, [1, 0.1, 0]), p.size)
    strung(out, m, dress, held)
    return
  }
  if (isShield(held.item)) {
    out.put(guardOf(held), chain(p.root, frame(-0.1, -0.55, 0.05, 0.3, -Math.PI / 2)), dress)
    return
  }
  const model = modelOf(held)
  if (!model) return
  out.put(model, pointing(spot, along(p.root, [1, 0.12, 0.02]), [0, 0, 1], p.size), dress)
}
