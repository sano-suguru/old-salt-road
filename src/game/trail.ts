import { houndTrail } from '../world/hunt'
import { nearby } from '../world/space'
import { at } from '../world/terrain'
import { distance, pos, sound, type Game, type Actor, type Pos, type Prop } from './model'

// 生成時に通行検査した獣道。魚止めには近づかず、川を越える時は丸木橋を選ぶ。
const back = houndTrail[0]!,
  fork = houndTrail[1]!,
  bank = houndTrail[2]!
const bridge = at(bank.x, 468),
  opposite = at(434, 468)
const pack = [back, fork, bank, bridge, opposite, bridge, bank, fork]
const den = at(fork.x, 454),
  front = at(back.x, 469.5),
  corner = at(fork.x, front.y)
const shortcut = [back, fork, den, fork, back]
const around = [front, corner, fork, den, fork, corner, front]

function head(a: Actor, p: Pos) {
  const c = a.combat!
  if (a.target && distance(a.target, p) < 0.001) return
  delete c.waypoint
  delete c.replan
  a.target = pos(p)
}
export function barred(b: Prop) {
  return b.hp > 0 && !b.open && (b.barred || b.keyId || b.reinforced)
}
// 横木・鍵は壊せない。裏が塞がれていたら、猟師宅の西から炭窯へ回る。
function rearBar(g: Game, a: Actor) {
  return nearby(g, a.home, 3).some((b) => b.kind === 'door' && b.name === '裏木戸' && barred(b))
}
export function forestPatrol(g: Game, a: Actor) {
  const c = a.combat!,
    wolf = a.name === '人狼'
  const route = wolf ? (c.warned ? around : shortcut) : pack
  let i = c.trail ?? 0
  if (distance(a, route[i] ?? a.home) < 0.16) i = (i + 1) % (route.length + (wolf ? 1 : 0))
  if (wolf && !i && !c.warned && rearBar(g, a)) {
    c.warned = true
    sound(g, a, '窓の外の息', 5)
    head(a, front)
  } else head(a, route[i] ?? a.home)
  c.trail = i
}

export function fleePack(g: Game, a: Actor) {
  const c = a.combat!
  delete c.quarry
  // 小屋の中から逃げる場合も、塞がれた背戸は通らない。
  if (a.y > back.y + 1.5 && a.x > fork.x + 1 && rearBar(g, a)) {
    c.warned = true
    c.trail = a.y < front.y - 0.2 ? 0 : 1
    head(a, around[c.trail]!)
  } else {
    c.trail = c.warned ? 3 : 2
    head(a, den)
  }
}
