import { clamp } from '../core/math.ts'
import { itemOf, type ItemDef } from './data/items.ts'
import type { Game } from './game.ts'
import type { Pos } from '../world/site.ts'
import type { Hero, Stack } from './state.ts'

// 持ち物。数は必ずここを通して動かし、同じ物が二か所に現れないようにする。
const same = (a: Stack, b: Stack) =>
  a.id === b.id &&
  !!itemOf(a.id).stack &&
  (a.wear ?? 1) === (b.wear ?? 1) &&
  // 傷む物だけ、作った時の近い物を同じ束にする。
  (!itemOf(a.id).food?.keep || Math.abs((a.made ?? 0) - (b.made ?? 0)) < 6)
export function give(list: Stack[], s: Stack) {
  let { n } = s
  const most = itemOf(s.id).stack ?? 1
  for (const o of list) {
    if (n <= 0) break
    if (!same(o, s)) continue
    const k = Math.min(n, most - o.n)
    if (k <= 0) continue
    // 新しい物と混ぜると、古い方の日付に揃える。
    if (o.made !== undefined && s.made !== undefined) o.made = Math.min(o.made, s.made)
    o.n += k
    n -= k
  }
  while (n > 0) {
    const k = Math.min(n, most)
    list.push({ ...s, n: k })
    n -= k
  }
}
export const count = (list: readonly Stack[], id: string) =>
  list.reduce((n, s) => (s.id === id ? n + s.n : n), 0)
export const has = (h: Hero, id: string, n = 1) => count(h.bag, id) + (holds(h, id) ? 1 : 0) >= n
export const holds = (h: Hero, id: string) =>
  h.right?.id === id || h.left?.id === id || h.back?.id === id
// 並べた順に探し、最初に見つかった道具。
export function toolOf(h: Hero, ids: readonly string[]): Stack | undefined {
  const all = [h.right, h.left, h.back, ...h.bag]
  for (const id of ids) {
    const s = all.find((v) => v?.id === id)
    if (s) return s
  }
  return undefined
}
// 古い物から使う。
export function take(list: Stack[], id: string, n = 1): Stack | undefined {
  if (count(list, id) < n) return undefined
  let left = n
  let out: Stack | undefined
  const order = list.filter((s) => s.id === id)
  order.sort((a, b) => (a.made ?? 0) - (b.made ?? 0))
  for (const s of order) {
    const k = Math.min(left, s.n)
    s.n -= k
    left -= k
    out ??= { ...s, n }
    if (!s.n) list.splice(list.indexOf(s), 1)
    if (!left) break
  }
  return out
}
export function takeAt(list: Stack[], i: number, n = 1): Stack | undefined {
  const s = list[i]
  if (!s || n < 1 || s.n < n) return undefined
  s.n -= n
  if (!s.n) list.splice(i, 1)
  return { ...s, n }
}
export const weigh = (list: readonly (Stack | undefined)[]) =>
  list.reduce((w, s) => (s ? w + itemOf(s.id).weight * s.n : w), 0)
const capacity = (h: Hero) => 26 + (h.cls === 'headsman' ? 7 : h.cls === 'robber' ? 4 : 0)
// 荷の重さの割合。0.8 を超えると遅く、1 を超えると走れない。
export const load = (h: Hero) => {
  const own = weigh([...h.bag, h.right, h.left, h.back]) + weigh(Object.values(h.wear)) * 0.55
  const arm = h.wounds.some((w) => w.kind === 'break' && w.part === 'arm') ? 0.75 : 1
  return own / (capacity(h) * arm)
}
export const defOf = (s: Stack | undefined): ItemDef | undefined => (s ? itemOf(s.id) : undefined)
export const twoHands = (s: Stack | undefined) => defOf(s)?.weapon?.hands === 2
export function drop(g: Game, s: Stack, p: Pos, lit = false) {
  const r = g.random('drop')
  const a = r() * 6.28,
    d = 0.25 + r() * 0.3
  let x = p.x + Math.cos(a) * d,
    y = p.y + Math.sin(a) * d
  if (!g.space.free(p.layer, x, y, p.z, 0.1, 0.4)) ({ x, y } = p)
  const z = g.space.stand(p.layer, x, y, p.z)
  const it = {
    id: g.nextId(),
    layer: p.layer,
    x,
    y,
    z,
    stack: s,
    since: g.state.time,
    ...(lit ? { lit: true } : {}),
  }
  g.state.drops.push(it)
  return it
}
export const stackOf = (id: string, n = 1, hours = 0, wear?: number): Stack => {
  const d = itemOf(id)
  return {
    id,
    n,
    ...(d.food?.keep ? { made: hours } : {}),
    ...(wear !== undefined
      ? { wear }
      : d.weapon || d.shield || d.wear || d.light
        ? { wear: 1 }
        : {}),
  }
}
export const wornBy = (s: Stack, by: number) => {
  s.wear = clamp((s.wear ?? 1) - by)
  return s.wear <= 0
}
