import { dist } from '../core/math.ts'
import type { Seat } from '../world/site.ts'
import { board, touchDoor } from './doors.ts'
import { foeOf } from './data/foes.ts'
import type { Game } from './game.ts'
import { dayOf, folkIds, rate, type FolkId, type State } from './state.ts'

const lives = (s: State, id: FolkId) => s.folk[id].alive && s.folk[id].place === 'home'
// 訪れた所と、楔を打った後の土地を、主人公が離れている間に変える。
export function drift(g: Game) {
  const { state } = g,
    { hero, region } = state
  if (state.tick % rate) return
  if (region) state.flags[`been/${region}`] ??= dayOf(state) + 1
  if (state.after) return
  for (const id of folkIds) if (lives(state, id)) state.flags[`lived/${id}`] ??= dayOf(state) + 1
  for (const v of g.site.shifts) {
    if (state.flags[v.id] || (v.when && !g.space.on(v.when))) continue
    if (v.stakes && state.stakes.length < v.stakes) continue
    if (v.who && !lives(state, v.who)) continue
    const been = g.flag(v.who ? `lived/${v.who}` : `been/${v.region}`)
    if (v.days && (!been || dayOf(state) + 1 - been < v.days)) continue
    if (v.layer === hero.layer && dist(v, hero) < v.r) continue
    g.set(v.id)
    for (const id of v.boards ?? []) {
      const d = g.doorOf.get(id)!,
        s = touchDoor(g, d)
      if (s.hp <= 0) continue
      s.open = false
      delete s.swing
      while (s.boards < 2) board(g, d)
    }
    for (const s of g.site.seats) if (s.same && s.when && g.space.on(s.when)) move(g, s)
  }
}
// 前に見た死者を、新しい席へ移す。焼くか釘で留めた者は動かない。
function move(g: Game, s: Seat) {
  const { state } = g
  if (state.spent[s.id]) return
  const f = state.foes.find((o) => o.seat === s.same)
  if (!f) {
    state.spent[s.same!] = 1
    return
  }
  state.spent[s.id] = 1
  if (f.still || f.hidden) return
  for (const k of ['dead', 'fell', 'act', 'path', 'goal', 'seen', 'target', 'rise'] as const)
    delete f[k]
  const { layer, x, y, z, turn } = s
  Object.assign(f, {
    layer,
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    facing: turn,
    home: { layer, x, y, z, turn },
    seat: s.id,
    hp: foeOf(f.kind).hp,
    mind: 'idle',
    since: g.tick,
    aware: 0,
    stagger: 0,
    form: {},
  })
  if (s.routine) f.routine = s.routine
  else delete f.routine
}
