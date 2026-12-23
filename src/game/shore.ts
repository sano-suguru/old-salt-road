import { barrier, nearby } from '../world/space'
import { biome } from '../world/biome'
import { water } from '../world/terrain'
import { distance, pos, type Actor, type Game, type Noise, type Pos } from './model'

export const shallows = (g: Game, p: Pos) => p.floor === 0 && water(p.x, p.y, g.template) === 'ford'
// 泥炭に沈んでいた者は、沼から出るまで水の中と同じように掴む。
export const sunkId = 'in-mire-'
export const wading = (g: Game, a: Actor) =>
  shallows(g, a) || (a.id.startsWith(sunkId) && !a.floor && biome(a.x, a.y) === 'bog')
// ride は舟の乗員と荷車の取っ手を握る歩行者で共用。水際の攻撃を免れるのは乗員だけ。
export function aboardBoat(g: Game) {
  const p = g.player
  return !!p.ride && nearby(g, p, 1.5).some((b) => b.id === p.ride && b.kind === 'boat')
}
export function waterCall(a: Actor, n: Noise) {
  return (
    ['水音', '石の着水音', '棒で水を打つ', '水しぶき', '櫂の音', '着水音'].includes(n.name) &&
    distance(a, n) <= 8
  )
}

// 陸に出た後や水へ帰るときに古い捜索の経路を引き継がない。
function headFor(a: Actor, p: Pos, search = 0) {
  const c = a.combat!
  delete c.quarry
  delete c.returnUntil
  if (!a.target || distance(a.target, p) > 0.5) {
    delete c.waypoint
    delete c.replan
  }
  a.target = pos(p)
  a.search = search
  if (distance(a, p) > 0.01) a.angle = Math.atan2(p.y - a.y, p.x - a.x)
}

// 水馬は通船口と葦の間を往復する。水音の調査中でも接触できる生者の方を優先。
export function shoreTarget(
  g: Game,
  a: Actor,
  heard: Noise | undefined,
  actors: Actor[],
  night: boolean,
) {
  const c = a.combat!,
    p = g.player
  const d = distance(a, p)
  // 接触・追跡・反撃の条件に入るまで視線確認は不要。
  const visible = () => p.hp > 0 && d <= 8 && !aboardBoat(g) && !barrier(g, a, p, 'sight')
  if (a.name === '水馬') {
    const hands = actors.some(
      (b) =>
        b.name === '溺死者' &&
        b.hp &&
        (b.search || b.windup || b.cooldown) &&
        distance(a, b) <= 8 &&
        !barrier(g, a, b, 'sight'),
    )
    if (
      !night ||
      hands ||
      (c.retreat !== undefined && (g.tick < c.retreat || distance(a, a.home) > 0.14))
    ) {
      headFor(a, a.home)
      return undefined
    }
    delete c.retreat
    if (distance(p, a.work ?? a.home) <= 5 && (d <= 1.5 || c.quarry === p.id) && visible()) return p
    headFor(a, a.work ?? a.home)
    return undefined
  }
  if (distance(a, a.home) > 32) {
    headFor(a, a.home)
    return undefined
  }
  if (
    distance(p, a.home) <= 32 &&
    (d <= 1.4 || (a.search && c.quarry === p.id) || c.aggressor === p.id) &&
    visible()
  )
    return p
  if (heard) {
    // 櫂を追って航路には入らない。手を伸ばせる浅瀬の端まで。
    const edge = pos(heard)
    if (water(edge.x, edge.y, g.template) === 'canal') edge.y = 1613.65
    headFor(a, edge, 180)
  } else if (!a.search) {
    headFor(a, a.home)
  }
  return undefined
}
