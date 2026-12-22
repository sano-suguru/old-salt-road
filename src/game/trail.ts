import { houndTrail } from '../world/hunt'
import { nearby, blocked, barrier } from '../world/space'
import { at, water } from '../world/terrain'
import { distance, pos, sound, type Game, type Actor, type Pos, type Prop } from './model'

// 通常は浅瀬から入り、対岸を北上して丸木橋で戻る。堰にトロールが見えた時だけ橋へ迂回する。
const back = houndTrail[0]!,
  fork = houndTrail[1]!,
  bank = houndTrail[2]!
const bridge = at(bank.x, 468),
  opposite = at(434, 468)
const pack = [...houndTrail, opposite, bridge, bank]
const den = at(fork.x, 454),
  front = at(back.x, 469.5),
  corner = at(fork.x, front.y)
const shortcut = [back, fork, den, fork, back]
const around = [front, corner, fork, den, fork, corner, front]

export function nearPatrol(a: Actor, p: Pos) {
  const route = a.name === '死んだ猟犬' ? pack : a.combat?.warned ? around : shortcut
  return route.some((point) => distance(point, p) <= 32)
}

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

// 橋から南の浅瀬でトロールを見た犬は、いったん足を止める。
// 戻る途中で岸の獲物を見直しても、渡りきるまではまた浅瀬へ向かわない。
export function flankBank(g: Game, a: Actor, troll?: Actor) {
  const c = a.combat!
  if (troll) {
    if (distance(troll.home, bridge) > 12 || distance(troll, troll.home) > 6 || a.x < 439)
      return false
    delete c.quarry
    delete a.search
    c.trail = 3
    c.retreat = g.tick + 270
    a.cooldown = 9
  }
  if ((c.retreat ?? 0) <= g.tick || distance(a, opposite) < 0.16) {
    if (distance(a, opposite) < 0.16) c.trail = 5
    delete c.retreat
    return false
  }
  if (distance(a, bridge) < 0.16) c.trail = 4
  head(a, c.trail === 4 ? opposite : bridge)
  return true
}

// 人狼は犬との間に壁がなく、その犬から離れる半歩も残っていないときだけ反撃。
export function cornered(g: Game, a: Actor, dog: Actor) {
  if (distance(a, dog) > 1.2 || barrier(g, a, dog)) return false
  const away = Math.atan2(a.y - dog.y, a.x - dog.x)
  for (let i = -3; i <= 3; i++) {
    const dir = away + (i * Math.PI) / 8
    const next = at(a.x + 0.48 * Math.cos(dir), a.y + 0.48 * Math.sin(dir), a.floor)
    if (!blocked(g, next) && !barrier(g, a, next)) return false
  }
  return true
}

// 朝は追撃を終え、足元から通れる半歩とその先を検査。行き止まりでも
// 壁を抜けない。物陰に入るか距離が開いたら、そこで人の姿へ戻れる。
export function daylight(g: Game, a: Actor) {
  const c = a.combat!
  delete c.quarry
  delete c.aggressor
  delete a.search
  const p = g.player
  const seen = distance(p, a) < 8 && !barrier(g, a, p, 'sight')
  if (seen && distance(a, p) < 4) {
    const away = Math.atan2(a.y - p.y, a.x - p.x)
    for (const step of [1.6, 0.55])
      for (const turn of [0, -1, 1, -2, 2]) {
        const dir = away + (turn * Math.PI) / 4
        const next = at(a.x + Math.cos(dir) * step, a.y + Math.sin(dir) * step, a.floor)
        if (distance(a.home, next) > 32 || blocked(g, next) || barrier(g, a, next)) continue
        head(a, next)
        return false
      }
    head(a, a)
    return false
  }
  if (c.beast) return true
  // 入口で待ち構えている間は、隠れた場所から寝床に往復しない。
  head(a, seen && distance(a.home, p) < 4 ? a : a.home)
  return false
}

const refuge = at(441, 477)
export function shallowRefuge(g: Game, a: Actor) {
  return distance(a.home, refuge) <= 6 &&
    water(refuge.x, refuge.y, g.template, g.generatorVersion) === 'ford' &&
    !blocked(g, refuge)
    ? refuge
    : a.home
}
