import { inside, mapVersion } from '../world/district'
import { nearby } from '../world/space'
import type { Game, House, Pos, Prop } from './model'

export type Lure = Pos & { reach: number }
const range = 100
const openings = new WeakMap<Game, { revision: number; size: number; doors: Map<string, Prop[]> }>()

// 家の外周にある戸と窓。内室の戸は数えない。
export function entries(g: Game, h: House) {
  const revision = mapVersion(g)
  let known = openings.get(g)
  if (!known || known.revision !== revision || known.size !== g.props.length) {
    known = { revision, size: g.props.length, doors: new Map() }
    openings.set(g, known)
  }
  const cached = known.doors.get(h.id)
  if (cached) return cached
  const list = nearby(g, h, Math.max(h.w, h.h)).filter(
    (b) =>
      (b.kind === 'door' || b.kind === 'window') &&
      (Math.abs(Math.abs(b.x - h.x) - h.w / 2) < 0.2 ||
        Math.abs(Math.abs(b.y - h.y) - h.h / 2) < 0.2) &&
      Math.abs(b.x - h.x) <= h.w / 2 + 0.2 &&
      Math.abs(b.y - h.y) <= h.h / 2 + 0.2,
  )
  known.doors.set(h.id, list)
  return list
}
// 板を打っていない窓、開いた戸、壊れた戸から灯りが漏れる。
export function leaks(g: Game, h: House) {
  return entries(g, h).some(
    (b) => b.hp <= 0 || (b.kind === 'door' ? !!b.open : !b.barred && !b.reinforced),
  )
}
// 弔いの灯がともる家には、その夜だけ死者が踏み込まない。
export function warded(g: Game, h: House) {
  // 部屋の隅に置いた灯も数える。
  return nearby(g, h, Math.hypot(h.w, h.h) / 2).some(
    (b) => b.kind === 'candle' && !!b.stage && (b.fuel ?? 0) > g.time && inside(g, b)?.id === h.id,
  )
}

const fires = new WeakMap<Game, { props: Prop[]; size: number; revision: number; list: Prop[] }>()
function burners(g: Game) {
  const revision = mapVersion(g)
  const last = fires.get(g)
  if (last && last.props === g.props && last.size === g.props.length && last.revision === revision)
    return last.list
  const list = g.props.filter((b) => b.kind === 'hearth' || b.kind === 'candle')
  fires.set(g, { props: g.props, size: g.props.length, revision, list })
  return list
}
const known = new WeakMap<Game, { tick: number; list: Lure[] }>()
// 灯っている物の一覧。途中から読み直しても同じ動きになるよう、時刻ごとに数える。
export function lures(g: Game) {
  const last = known.get(g)
  if (last?.tick === g.tick) return last.list
  const p = g.player
  const list: Lure[] = []
  function add(at: Pos, bright: number) {
    const home = inside(g, at)
    const reach = home && !leaks(g, home) ? bright * 0.3 : bright
    list.push({ x: at.x, y: at.y, floor: at.floor, reach })
  }
  if (p.hp > 0 && p.items.some((s) => s.litUntil && s.litUntil > g.time)) add(p, 24)
  for (const b of burners(g)) {
    if (b.hp <= 0 || (b.fuel ?? 0) <= g.time || b.floor !== p.floor) continue
    if (Math.abs(b.x - p.x) < range && Math.abs(b.y - p.y) < range)
      add(b, b.kind === 'hearth' ? 18 : 12)
  }
  for (const a of g.actors)
    if (a.floor === p.floor && ((a.pyre ?? 0) > g.time || (a.vigil ?? 0) > g.time))
      add(a, (a.pyre ?? 0) > g.time ? 34 : 12)
  known.set(g, { tick: g.tick, list })
  return list
}
