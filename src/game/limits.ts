import ecology from '../../data/ecology.json' with { type: 'json' }
import { distance, type Game, type Actor } from './model'

// 描画フレームに依存せず、tick ごとに処理量を制限する。計測値はゲーム状態やセーブに含めない。
export const nodeLimit = 1500
const sightLimit = ecology.timing.extraSightChecksPerTick
type Load = {
  tick: number
  nodes: number
  sight: number
  pathsDeferred: number
  sightDeferred: number
}
const meters = new WeakMap<Game, Load>()
export function load(g: Game) {
  let count = meters.get(g)
  if (!count || count.tick !== g.tick) {
    count = { tick: g.tick, nodes: 0, sight: 0, pathsDeferred: 0, sightDeferred: 0 }
    meters.set(g, count)
  }
  return count
}

// 非戦闘の候補だけに通し番号を振る。前回すでに遮られた分は読み飛ばす。
// 間合い内、被弾、音の反応や交戦相手の確認は予算切れでも必ず行う。
export class Patrol {
  private cursor = 0
  private readonly g: Game
  private readonly a: Actor
  private readonly urgent: boolean
  paused = false
  constructor(g: Game, a: Actor, urgent = false) {
    this.g = g
    this.a = a
    this.urgent = urgent
  }
  check(immediate = false) {
    if (immediate || this.urgent) return true
    const c = this.a.combat!
    const index = this.cursor++
    if (this.paused || index < (c.lookAfter ?? 0)) return false
    const traffic = load(this.g)
    if (traffic.sight < sightLimit) {
      traffic.sight++
      return true
    }
    traffic.sightDeferred++
    c.lookAfter = index
    c.lookSince ??= this.g.tick
    this.paused = true
    return false
  }
  finish(found = false) {
    if (this.paused && !found) return false
    const c = this.a.combat!
    if (c.lookSince !== undefined) {
      delete c.lookSince
      delete c.lookAfter
    }
    return true
  }
}

// 途中再開を優先するが、思考の位相や標的の順は元の添字で保つ。
export function lookOrder(actors: Actor[]) {
  return actors
    .map((_, i) => i)
    .toSorted(
      (i, j) =>
        (actors[i]!.combat?.lookSince ?? Number.MAX_SAFE_INTEGER) -
        (actors[j]!.combat?.lookSince ?? Number.MAX_SAFE_INTEGER),
    )
}

// 直進できない個体だけを並べる。同時の要求は近い順。待っている要求を
// 翌tickに優先し、同じ個体が何度も先頭を占めるのを防ぐ。
export type Route = { actor: Actor; run: () => boolean }
export function resolveRoutes(g: Game, requests: Route[]) {
  if (!requests.length) return
  const traffic = load(g)
  if (requests.length > 1)
    requests.sort(
      ({ actor: a }, { actor: b }) =>
        (a.combat!.routeSince ?? g.tick) - (b.combat!.routeSince ?? g.tick) ||
        distance(a, g.player) - distance(b, g.player),
    )
  for (const { actor: a, run } of requests) {
    const c = a.combat!
    if (traffic.nodes >= nodeLimit || !run()) {
      c.routeSince ??= g.tick
      traffic.pathsDeferred++
      continue
    }
    if (c.routeSince !== undefined) delete c.routeSince
  }
}
