import { barrier, blocked, nearby } from '../world/space'
import { chapel } from '../world/church'
import { inside, mapVersion } from '../world/district'
import { worldRoll } from '../world/random'
import { exposure, hallowed } from './going'
import { hourOf, nightOf } from './hours'
import { lures } from './lures'
import { distance, type Actor, type Game, type Player, type Pos } from './model'
import { angle, forward, human, living, within } from './strikes'

export type Habit = 'queue' | 'till' | 'pray' | 'sweep' | 'watch' | 'haul' | 'weave' | 'tend'
const chores = new WeakMap<Actor, { habit: Habit; at: Pos }>()

// 持ち場の近くにある物から、生前の仕事を一つ決める。地図が決めた仕事を優先する。
export function chore(g: Game, a: Actor) {
  const known = chores.get(a)
  if (known && known.at.x === a.home.x && known.at.y === a.home.y) return known.habit
  const habit = a.habit ?? work(g, a)
  chores.set(a, { habit, at: { ...a.home } })
  return habit
}
function work(g: Game, a: Actor): Habit {
  if (a.name === '元衛兵') return 'watch'
  let best = Infinity,
    habit: Habit | undefined
  for (const b of nearby(g, a.home, 7)) {
    const kind: Habit | undefined =
      b.kind === 'well'
        ? 'queue'
        : b.kind === 'field' || b.kind === 'grain'
          ? 'till'
          : b.kind === 'grave' || b.kind === 'bell'
            ? 'pray'
            : b.kind === 'loom'
              ? 'weave'
              : b.kind === 'hearth'
                ? 'tend'
                : undefined
    const d = distance(a.home, b)
    if (!kind || d >= best) continue
    best = d
    habit = kind
  }
  if (habit) return habit
  const rest: Habit[] = inside(g, a.home) ? ['sweep', 'pray', 'tend'] : ['sweep', 'till', 'haul']
  return rest[Math.floor(chance(g, a.id, 'habit') * rest.length)]!
}
function chance(g: Game, placeId: string, purpose: string, index = 0) {
  return worldRoll(g.seed, { version: 8, regionId: 'valley', placeId, purpose, index })
}

// 気づいた死者は、昼でも見失うまで追う。
export function roused(a: Actor) {
  const c = a.combat
  return !!(a.search || c?.quarry || c?.aggressor)
}
// 昼の死者が振り向く間合い。背後からと、死者の歩き方を真似た時は近くを通れる。
export function tolerance(g: Game, a: Actor, b: Player | Actor) {
  let reach = within(a, b, a.angle, 120) ? 2.7 : 1.7
  if ('job' in b) {
    if (b.mimic && b.crouch && !b.guard && !b.windup) return reach * 0.45
    if (b.crouch) reach *= 0.8
    reach *= exposure(g)
    if (b.running) reach += 1.6
    if (b.guard || b.windup) reach += 0.8
  }
  return reach
}
export function disturbed(g: Game, a: Actor, actors: Actor[]) {
  const near = (b: Player | Actor) =>
    b.hp > 0 && distance(a, b) <= tolerance(g, a, b) && !barrier(g, a, b, 'sight')
  if (near(g.player)) return g.player
  // ティルの歩き方は、死者には見分けられない。
  return actors.find((b) => living(b) && b.name !== 'ティル' && near(b))
}
// 忍び足と普通の足音では、昼の仕事をやめない。
export const ignores = (name: string, radius: number) =>
  radius <= 6 && (name === '足音' || name === '戸が軋む')

// 鐘を聞いた死者は、谷のどこにいても教会の方を向く。
export function heed(a: Actor) {
  const to = angle(a, { ...chapel, floor: a.floor })
  const turn = Math.atan2(Math.sin(to - a.angle), Math.cos(to - a.angle))
  a.angle += Math.max(-0.05, Math.min(0.05, turn))
  a.moving = false
}
export function calm(a: Actor) {
  a.windup = 0
  a.search = 0
  delete a.target
  const c = a.combat
  if (!c) return
  delete c.quarry
  delete c.aggressor
  delete c.victim
  delete c.waypoint
  delete c.replan
  delete c.special
  delete c.dash
  delete c.returnUntil
}
// 夕べの鐘。谷中の死者が、していたことをやめる。
export function toll(g: Game) {
  g.tolled = g.time
  for (const a of g.actors) if (human(a) && a.hp > 0) calm(a)
}

const herd = 24
const slot = 960
const spots = new WeakMap<Game, Map<string, Pos | undefined>>()
// 同じ区画から出た死者は、同じ時間に同じ場所へ向かう。
function gathering(g: Game, a: Actor) {
  const x = Math.floor(a.home.x / herd),
    y = Math.floor(a.home.y / herd)
  const turn = Math.floor((g.time + ((x * 7 + y * 13) % 8) * 120) / slot)
  let memory = spots.get(g)
  if (!memory) spots.set(g, (memory = new Map()))
  const id = [x, y, a.floor].join('_')
  const key = [id, turn, mapVersion(g)].join(':')
  if (memory.has(key)) return memory.get(key)
  if (memory.size > 400) memory.clear()
  let found: Pos | undefined
  for (let i = 0; i < 8 && !found; i++) {
    const dir = chance(g, id, 'herd-way', turn * 8 + i) * Math.PI * 2
    const far = 6 + chance(g, id, 'herd-far', turn * 8 + i) * 18
    const point = {
      x: (x + 0.5) * herd + Math.cos(dir) * far,
      y: (y + 0.5) * herd + Math.sin(dir) * far,
      floor: a.floor,
    }
    if (!hallowed(point) && !blocked(g, point, 0.6) && !inside(g, point)) found = point
  }
  memory.set(key, found)
  return found
}

// 夜の死者は持ち場を離れる。灯りがあれば灯りへ、なければ群れの行き先へ歩く。
export function prowl(g: Game, a: Actor) {
  if (a.bound) return
  const c = (a.combat ??= {})
  const light = lures(g)
    .filter((l) => distance(a, l) <= l.reach)
    .toSorted((l, r) => distance(a, l) - distance(a, r))[0]
  const goal = light ?? gathering(g, a)
  if (!goal) return
  // 同じ一点へ重ならないよう、個体ごとに立つ場所をずらす。
  const place = chance(g, a.id, 'stand') * Math.PI * 2
  let to = light ? pin(goal) : forward(goal, place, 0.6 + chance(g, a.id, 'spread') * 2.4)
  if (!light && blocked(g, to, 0.35)) to = pin(goal)
  if (a.target && distance(a.target, to) < 0.05) return
  a.target = to
  c.prowl = true
  delete c.waypoint
  delete c.replan
}
const pin = (p: Pos): Pos => ({ x: p.x, y: p.y, floor: p.floor })

export function settle(a: Actor) {
  const c = a.combat
  if (!c?.prowl) return
  delete c.prowl
  delete c.breach
  delete a.target
  delete c.waypoint
  delete c.replan
}
export { hourOf, nightOf }
