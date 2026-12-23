import type { Game, Pos } from '../game/model'
import { distance } from '../game/model'
import { inside } from '../world/district'
import { barrier } from '../world/space'
import { plotAt } from '../world/ruins'
import { centre } from '../world/terrain'

// 大きな建物の近くでは引き、長い廊下では奥を広く映す。角度と操作方向は変えない。
const near = 30,
  leave = 36,
  calm = 90
const rest = { x: 0, y: 0, wide: false }

export class Framing {
  private game: Game | undefined
  private tick = -1
  private alarm = -Infinity
  private wide = false
  private goal = { x: 0, y: 0 }
  x = 0
  y = 0

  // 戦闘中と狙いを付けている間は、すぐに通常の画面へ戻す。
  private fighting(g: Game) {
    const p = g.player
    if (p.guard || p.hit || p.windup) return true
    return g.actors.some(
      (a) =>
        a.hp > 0 &&
        a.floor === p.floor &&
        a.name !== '兎' &&
        (!!a.windup || !!a.combat?.quarry || (!!a.search && !!a.target)) &&
        distance(a, p) < 13,
    )
  }
  update(g: Game) {
    if (this.game !== g) {
      this.game = g
      this.tick = -1
      this.alarm = -Infinity
      this.x = this.y = 0
      this.wide = false
    }
    if (g.tick === this.tick) return this
    // 走査は一秒に数回で足りる。位置だけを毎tickなめらかに寄せる。
    if (this.tick < 0 || g.tick % 6 === 0) {
      if (this.fighting(g)) this.alarm = g.tick
      const { x, y, wide } = g.tick - this.alarm < calm ? rest : compose(g, this.wide)
      this.goal = { x, y }
      this.wide = wide
    }
    this.tick = g.tick
    this.x += (this.goal.x - this.x) * 0.045
    this.y += (this.goal.y - this.y) * 0.045
    return this
  }
  get far() {
    return this.wide
  }
}

type Shot = { x: number; y: number; wide: boolean }
function compose(g: Game, wide: boolean): Shot {
  const p = g.player
  const home = p.floor ? undefined : inside(g, p)
  if (p.floor < 0 || home?.name === '施療棟' || home?.name === '教会') return corridor(g)
  if (home) return rest
  let best: Pos | undefined,
    span = wide ? leave : near
  for (const spot of landmarksOf(g)) {
    const d = distance(p, spot)
    if (d >= span) continue
    span = d
    best = spot
  }
  if (!best) return rest
  const plot = plotAt(g, p)
  // 身廊と主塔の中では、奥へ続く列だけを見せる。
  if (plot && ['nave', 'keep'].includes(plot.use)) return { ...corridor(g), wide: true }
  const d = Math.max(1, distance(p, best)),
    pull = Math.min(4.2, d * 0.25)
  return { x: ((best.x - p.x) / d) * pull, y: ((best.y - p.y) / d) * pull, wide: true }
}

const spots = new WeakMap<Game, Pos[]>()
function landmarksOf(g: Game) {
  let list = spots.get(g)
  if (list) return list
  list = g.houses.filter((h) => !h.floor && ['教会', '施療棟'].includes(h.name))
  for (const plot of g.plots ?? []) if (['nave', 'keep'].includes(plot.use)) list.push(plot)
  const fort = centre('B')
  list.push({ x: fort.x, y: fort.y + 15, floor: 0 })
  spots.set(g, list)
  return list
}

// 前後に長く、左右の狭い場所だけを廊下とみなし、遠い方の端へ画面を寄せる。
function corridor(g: Game): Shot {
  const p = g.player
  const open = (dx: number, dy: number) => {
    let d = 0
    while (
      d < 14 &&
      !barrier(g, p, { x: p.x + dx * (d + 1), y: p.y + dy * (d + 1), floor: p.floor }, 'sight')
    )
      d++
    return d
  }
  const e = open(1, 0),
    w = open(-1, 0),
    s = open(0, 1),
    n = open(0, -1)
  const along = e + w >= s + n
  const length = along ? e + w : s + n,
    across = along ? s + n : e + w
  if (length < 9 || across > length * 0.55) return rest
  const pull = Math.min(3.6, Math.abs(along ? e - w : s - n) * 0.32)
  return {
    x: along ? Math.sign(e - w) * pull : 0,
    y: along ? 0 : Math.sign(s - n) * pull,
    wide: false,
  }
}
