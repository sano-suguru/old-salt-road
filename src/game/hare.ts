import { barrier, blocked, move, nearby } from '../world/space'
import { distance, pos, type Actor, type Game, type Land, type Pos, type Prop } from './model'

// 林縁では幹の風下に低い葉が茂る。根元の陰と歩ける地点を同じ座標で扱う。
export function thicket(b: Prop): Pos {
  const angle =
    b.id.startsWith('D-copse-') && b.angle !== undefined
      ? b.angle
      : Math.floor(4 * b.x + 7 * b.y) * 2.4
  return { floor: b.floor, x: b.x + Math.cos(angle) * 0.94, y: b.y + Math.sin(angle) * 0.94 }
}

// 巣の周りに木を置くときも、逃げるときの腹の幅と同じ間隔で確かめる。
export function canReachBrush(g: Land, a: Pos, to: Pos, step = distance(a, to)) {
  if (barrier(g, a, to)) return false
  for (let i = 1, n = Math.ceil(step / 0.28); i <= n; i++) {
    const p = { x: a.x + ((to.x - a.x) * i) / n, y: a.y + ((to.y - a.y) * i) / n, floor: a.floor }
    if (blocked(g, p, 0.17)) return false
  }
  return true
}

function shelter(g: Game, a: Actor, d: number) {
  let best = Infinity,
    target: Pos | undefined
  for (const tree of nearby(g, a, 12)) {
    if (tree.hp <= 0 || tree.kind !== 'tree') continue
    const to = thicket(tree)
    const range = distance(g.player, to)
    const step = distance(a, to)
    const facing = (a.x - g.player.x) * (to.x - a.x) + (a.y - g.player.y) * (to.y - a.y)
    if (range < 8.2 || facing < 0 || step < 0.2) continue
    const cost = step + 0.6 * (step + d - range)
    if (cost < best && canReachBrush(g, a, to, step)) {
      best = cost
      target = to
    }
  }
  return target
}

export function fleeHare(g: Game, a: Actor, d: number) {
  if (
    d <= 8 &&
    (!a.moving || g.tick % 12 === 0 || (a.target && distance(g.player, a.target) < d))
  ) {
    const to = shelter(g, a, d)
    if (to) a.target = to
    else delete a.target
  }
  if (a.target && distance(a, a.target) < 0.125) delete a.target
  a.moving = d <= 8 || !!a.target
  if (!a.moving) return
  const from = pos(a)
  a.angle = a.target
    ? Math.atan2(a.target.y - a.y, a.target.x - a.x)
    : Math.atan2(a.y - g.player.y, a.x - g.player.x)
  move(g, a, Math.cos(a.angle) * 0.12, Math.sin(a.angle) * 0.12, 0.16)
  if (distance(a, from) < 0.01) {
    delete a.target
    for (const turn of [1.24, -1.24]) {
      move(g, a, Math.cos(a.angle + turn) * 0.12, Math.sin(a.angle + turn) * 0.12, 0.16)
      if (distance(a, from) > 0.01) {
        a.angle += turn
        break
      }
    }
  }
}
