import { clamp, dist, TAU, toward } from '../core/math.ts'
import { trait } from '../core/rng.ts'
import type { Game } from './game.ts'
import { rate, type Drop, type Hero } from './state.ts'
import { itemOf } from './data/items.ts'
import { twoHands } from './bag.ts'

// 落ちている物へ寄り、かがんで手を伸ばし、届いた時に手へ移す。
// 手が届く距離（m）、寄る速さ（m/s）、かがむのにかかる最短と最長（tick）。
const arm = 0.56
const pace = 2.6
const least = 8
const most = 14

// 長い物は、部品の中心ではなく柄を握る。中心から柄までの距離と、部品の中で長さの方向が傾いている角度。
const grips: Readonly<Record<string, readonly [back: number, turn: number]>> = {
  sword: [0.31, 0.4],
  greataxe: [0.4, 0.4],
  pickaxe: [0.3, 0.4],
  mace: [0.24, 0.4],
  hatchet: [0.18, 0.4],
  hook: [0.22, 0.4],
  torchItem: [0.24, 0.4],
  spear: [0.3, 0.12],
  fork: [0.3, 0.12],
  knife: [0.11, 0],
}
export const turnOf = (d: Pick<Drop, 'id' | 'turn'>) => d.turn ?? trait(d.id, 3) * TAU
// 刃や穂先の向き。
export const pointOf = (d: Drop) => turnOf(d) + (grips[itemOf(d.stack.id).part]?.[1] ?? 0)
export function gripOf(d: Drop) {
  const [back] = grips[itemOf(d.stack.id).part] ?? [0],
    a = pointOf(d)
  return { x: d.x - Math.cos(a) * back, y: d.y - Math.sin(a) * back }
}
// 刃先を a へ向けて置く時の、部品の角度。
export const laid = (id: string, a: number) => a - (grips[itemOf(id).part]?.[1] ?? 0)

const gap = (h: Hero, d: Drop) => Math.max(0, dist(h, gripOf(d)) - arm)
export const stoopTicks = (h: Hero, d: Drop) =>
  Math.round(clamp((gap(h, d) / pace) * rate, least, most))
export const picked = (g: Game) => {
  const { task } = g.state.hero
  return task?.act === 'pick' ? g.state.drops.find((d) => String(d.id) === task.target) : undefined
}
// 拾う物の方を向き、手が届く所まで寄る速さを返す。段の上や下の物へは、踏み外さないよう寄らない。
export function approach(g: Game, h: Hero, d: Drop): { vx: number; vy: number; facing: number } {
  const at = gripOf(d),
    far = gap(h, d),
    facing = dist(h, at) > 0.15 ? toward(h, at) : h.facing,
    x = h.x + Math.cos(facing) * far,
    y = h.y + Math.sin(facing) * far
  if (!far || h.cart || Math.abs(g.space.stand(h.layer, x, y, h.z) - h.z) > 0.4)
    return { vx: 0, vy: 0, facing }
  const left = Math.max(1, h.task!.need - h.task!.t - 1),
    v = Math.min((far * rate) / left, pace * 1.1)
  return { vx: Math.cos(facing) * v, vy: Math.sin(facing) * v, facing }
}
// 拾った物を持つ手。空いた手には、武器や盾、火の点いた灯りをそのまま持ち、ほかは荷に入れる。
export function handOf(h: Pick<Hero, 'right' | 'left'>, d: Pick<Drop, 'stack' | 'lit'>) {
  const def = itemOf(d.stack.id)
  if (d.lit && !h.left && def.light && itemOf(h.right?.id ?? 'knife').weapon?.hands !== 2)
    return 'left'
  if (!h.right && def.weapon && !(h.left && twoHands(d.stack))) return 'right'
  return !h.left && def.shield && !twoHands(h.right) ? 'left' : undefined
}
// 伸ばす手。0が左、1が右。弓は左手で持つ。荷に入れる物は、空いている手で拾う。
export function sideOf(h: Hero, d: Drop): 0 | 1 {
  const hand = handOf(h, d)
  if (hand) return hand === 'left' || itemOf(d.stack.id).weapon?.held === 'bow' ? 0 : 1
  return h.right && !h.left ? 0 : 1
}
