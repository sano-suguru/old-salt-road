import { crops, exposure, hallowed, stooped, upright } from './going'
import { Ranks, separate } from './ranks'
import { fleeHare } from './hare'
import { usable, remove } from './inventory'
import { eligible, radius, collision, swingContact } from './impact'
import { between } from './airspace'
import { changed, inside } from '../world/district'
import { Patrol, lookOrder, resolveRoutes, type Route } from './limits'
import {
  barred,
  forestPatrol,
  fleePack,
  nearPatrol,
  flankBank,
  cornered,
  daylight,
  shallowRefuge,
} from './trail'
import { phase, candidates, active, investigates, pursuing, hounds } from './activity'
import { aboardBoat, shallows, shoreTarget, wading, waterCall } from './shore'
import { warm } from './heat'
import { injure } from './wounds'
import { murmur } from './murmur'
import { dark as night, hourOf } from './hours'
import { calm, disturbed, heed, ignores, prowl, roused, settle } from './habits'
import { entries, warded } from './lures'
import { soundPath } from '../world/acoustics'
export { audibility } from '../world/acoustics'
import { detour } from '../world/detour'
import { water, inChurchyard } from '../world/terrain'
import ecology from '../../data/ecology.json' with { type: 'json' }
import { barrier, blocked, gap, intercept, move, nearby, clearBag } from '../world/space'
import {
  distance,
  notify,
  pos,
  sound,
  type Actor,
  type Game,
  type House,
  type Noise,
  type Player,
  type Pos,
  type Prop,
} from './model'
import {
  angle,
  breakPart,
  carrion,
  defend,
  displace,
  forward,
  human,
  living,
  leaveCorpse,
  projectiles,
  strike,
  ticks,
  within,
  wound,
  type CombatInput,
  type Resolution,
} from './strikes'
import { giantSweep, dashMetres, gaze, schedule, precedence, type specialMoves } from './ecology'
import { fly, inGate, type Flight } from './flight'

export type CombatState = {
  prowl?: boolean
  breach?: string
  prone?: boolean
  rising?: number
  flight?: Flight
  draw?: string
  aim?: number
  swing?: { id: string; elapsed: number; duration: number; hits: string[] }
  aggressor?: string
  quarry?: string
  victim?: string
  entry?: string
  trail?: number
  lookAfter?: number
  lookSince?: number
  routeSince?: number
  mount?: string
  snack?: string
  special?: (typeof specialMoves)[number]
  countered?: boolean
  barked?: boolean
  warned?: boolean
  beast?: boolean
  eaten?: boolean
  death?: number
  pullUntil?: number
  runUntil?: number
  waitUntil?: number
  outside?: number
  dash?: number
  exposed?: number
  hidden?: number
  stare?: number
  gazeUntil?: number
  retreat?: number
  feast?: number
  ignoreFood?: number
  waypoint?: Pos
  replan?: number
  returnUntil?: number
}
type Target = Actor | Player
type Attack = {
  speed: number
  damage: number
  reach: number
  windup: number
  recovery: number
  voice: string
  arc: number
  wood: number
  heavy: boolean
}
function blow(
  speed: number,
  damage: number,
  reach: number,
  windup: number,
  recovery: number,
  voice: string,
  arc = 120,
  wood = 0,
  heavy = false,
): Attack {
  return {
    speed,
    damage,
    reach,
    windup: ticks(windup),
    recovery: ticks(recovery),
    voice,
    arc,
    wood,
    heavy,
  }
}
const species: Record<string, Attack> = {
  歩く死者: blow(1.65, 16, 1.1, 0.55, 1.05, '呻き声', 120, 8),
  這う死者: blow(0.9, 8, 1.1, 0.5, 1.1, '肘が鳴る'),
  走る死者: blow(3.6, 14, 1.1, 0.55, 1.05, '荒い息', 120, 8),
  元衛兵: blow(1.45, 24, 1.1, 0.8, 0.8, '鎖の音', 120, 8),
  食屍鬼: blow(2.1, 14, 1.2, 0.5, 0.8, '歯軋り'),
  首のない軍馬: blow(1.8, 30, dashMetres['首のない軍馬'], 1, 2, '蹄が地面を掻く', 120, 40, true),
  納骨堂の巨人: blow(
    1.2,
    32,
    giantSweep.reach,
    giantSweep.windup,
    giantSweep.recovery,
    '籠が軋む',
    giantSweep.arc,
    48,
    true,
  ),
  溺死者: blow(1.5, 10, 1.4, 0.8, 1.4, '縄が張る'),
  死んだ猟犬: blow(3.1, 12, 1.2, 0.45, 1.1, '鉄輪が鳴る'),
  黒騎士: blow(1.35, 30, 2.3, 1, 1.1, '甲冑が軋む', 100, 0, true),
  人狼: blow(3.3, 22, 1.45, 0.57, 0.83, '唸り声'),
  トロール: blow(1.6, 28, 2.1, 1.1, 1.4, '棒を振り上げる', 105, 24, true),
  ワイバーン: blow(8, 34, dashMetres['ワイバーン'], 1.6, 3, '翼をたたむ', 120, 0, true),
  ガーゴイル: blow(1.3, 10, 1, 0.6, 1, '石が擦れる'),
  バジリスク: blow(1.2, 14, 1.2, 0.5, 1, '牙を剥く'),
  水馬: blow(3.5, 16, 1.5, 1.1, 3, '水草が揺れる', 90),
}
const specialVoices: Partial<Record<NonNullable<CombatState['special']>, string>> = {
  shift: '鎖を引く',
  warn: '棒が地面を叩く',
  sprint: '息を吸う',
  leap: '背を縮める',
  gaze: '頭が持ち上がる',
  open: '掛け金が鳴る',
  climb: '爪が石を掻く',
}
// 振り上げと戻りの長さ。体の動きを攻撃判定の時刻に合わせる。
export const tempo = (name: string) => species[name]
export function attackVoice(name: string, special?: CombatState['special']) {
  return (special && specialVoices[special]) ?? species[name]?.voice
}
const state = (a: Player | Actor): CombatState => (a.combat ??= {})
const idSort = (a: Target, b: Target) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
type Heard = Noise & { via?: Pos }
// 塀のある墓地を住処にした食屍鬼だけは、塀の外へ出ない。
function guardsYard(g: Game, a: Actor) {
  return a.name === '食屍鬼' && inChurchyard(a.home)
}
function inRange(g: Game, a: Actor, b: Pos) {
  if (guardsYard(g, a)) return inChurchyard(b)
  if (a.name === '黒騎士') return inGate(a.home, b)
  if (a.name === 'トロール') return distance(a.home, b) <= 6
  if (a.name === '水馬') return distance(a.home, b) <= 5
  if (distance(a.home, b) <= (human(a) && night(g) ? 72 : 32)) return true
  return (a.name === '死んだ猟犬' || a.name === '人狼') && nearPatrol(a, b)
}
function listen(g: Game, a: Actor, sounds: Noise[]) {
  let best: Heard | undefined,
    left = 0
  const idle = human(a) && !night(g) && !roused(a)
  for (const n of sounds) {
    if (idle && ignores(n.name, n.radius)) continue
    if (a.name === '溺死者' && !waterCall(a, n)) continue
    if (a.combat?.prone && (a.x - n.x) ** 2 + (a.y - n.y) ** 2 > 9) continue
    if (a.name === '人狼' && n.name === '窓の外の息') continue
    // 上空で翼を広げた音に向かって、着地より先に路面を突進しない。
    if (a.name === '首のない軍馬' && ['翼を広げる', '翼をたたむ', '大きな羽音'].includes(n.name))
      continue
    if ((n.x === a.x && n.y === a.y && !a.combat?.prone && a.name !== '溺死者') || n.radius <= 0)
      continue
    if (
      n.floor !== a.floor ||
      n.radius < left ||
      (n.x - a.x) ** 2 + (n.y - a.y) ** 2 > (n.radius - left) ** 2
    )
      continue
    // 連続する物音で追跡範囲を延長しない。圏外の大音量が圏内の小音を消すこともない。
    if (!inRange(g, a, n)) continue
    const { margin: score, via } = soundPath(g, a, n)
    if (score >= left && (!via || inRange(g, a, via))) {
      left = score
      best = via ? { ...n, via } : n
    }
  }
  return best
}
const maxSight = 14
const farthest = maxSight * 1.5
function sees(g: Game, a: Actor, b: Target, scan: Patrol, reach: number) {
  const d = distance(a, b)
  if (d > farthest || b.hp <= 0 || a.name === '首のない軍馬') return false
  // 主人公だけは、立っている地形で見つかる距離が変わる。
  const clear = 'job' in b && !a.floor ? exposure(g) : 1
  const lit = b.items.some((s) => s.litUntil && s.litUntil > g.time)
  const sight = night(g) || a.floor < 0 ? (lit ? 12 : 6) : maxSight
  if (d > Math.min(sight, g.weather === '霧' ? 8 : maxSight) * (lit ? 1 : clear)) return false
  return (
    (within(a, b, a.angle, 120) ||
      a.combat?.aggressor === b.id ||
      a.name === '黒騎士' ||
      a.name === 'トロール') &&
    scan.check(d <= reach || a.combat?.quarry === b.id || a.combat?.aggressor === b.id) &&
    !barrier(g, a, b, 'look', a.name === '這う死者') &&
    !crops(g, a, b, 'job' in b && b.crouch ? stooped : upright)
  )
}
function freshFish(g: Game, p: Prop) {
  return p.items.find((s) => s.item === 'fish' && s.count > 0 && usable(s, g.time) >= 0)
}
function food(g: Game, a: Actor, actors: Actor[], scan: Patrol) {
  const c = state(a)
  if (a.name === 'トロール') {
    if ((c.ignoreFood ?? 0) > g.tick) return undefined
    // 収納・遺された荷・古い包みを除外し、同じ束の中でも期限の切れた分を残す。
    const bags = nearby(g, a.home, 6)
      .filter(
        (p) =>
          p.kind === 'bag' &&
          p.hp > 0 &&
          (p.name === '置いた荷' || p.name === '荷') &&
          inRange(g, a, p) &&
          freshFish(g, p),
      )
      .toSorted((b, d) =>
        precedence(
          { id: b.id, priority: 0, distance2: distance(a, b) ** 2 },
          { id: d.id, priority: 0, distance2: distance(a, d) ** 2 },
          c.snack,
        ),
      )
    const bag = bags.find((b) => scan.check(distance(a, b) < 1) && !barrier(g, a, b))
    if (!bag) return undefined
    c.snack = bag.id
    if (distance(a, bag) < 1) {
      const fish = freshFish(g, bag)!
      remove(bag.items, fish, 1, usable(fish, g.time))
      clearBag(g, bag)
      c.feast = 240
      c.ignoreFood = g.tick + 1140
      sound(g, a, '魚を噛む', 6)
    }
    return bag
  }
  if (a.name !== '食屍鬼') return undefined
  const dead = actors
    .filter((b) => carrion(b, g.time) && distance(a, b) <= 12)
    .toSorted((u, v) => v.combat!.death! - u.combat!.death! || idSort(u, v))
    .find((b) => scan.check(distance(a, b) < 1) && !barrier(g, a, b, 'sight'))
  if (!dead) return undefined
  c.snack = dead.id
  if (distance(a, dead) < 1 && !a.z) {
    c.feast = 120
    sound(g, a, '骨を噛む', 6)
  }
  return dead
}
function mark(a: Actor, b: Pos, search = 180) {
  const c = state(a)
  if (!a.target || distance(a.target, b) > 0.5) {
    delete c.waypoint
    delete c.replan
  }
  delete c.returnUntil
  a.target = pos(b)
  a.search = search
  a.angle = angle(a, b)
}
// 門幅の両端より一歩先、踏み石の左右2.7mを歩く。目標だけを保存して
// 追跡の時計は使わない。途中で着地点を塞がれたら歩ける側へ折り返す。
function patrolGate(g: Game, a: Actor) {
  const { home, target } = a
  const patrolling = !a.search && target && target.y === home.y
  if (patrolling && distance(a, target) >= 0.12 && !blocked(g, target, radius(a))) return
  const side = (patrolling ? target.x : a.x) > home.x ? -1 : 1
  for (let i = 6; i >= 0; i--) {
    const end = { ...home, x: home.x + side * 0.45 * i }
    if (i && blocked(g, end, radius(a))) continue
    mark(a, end)
    delete a.search
    return
  }
}
function leaveBank(g: Game, a: Actor) {
  const c = state(a)
  if (!c.ignoreFood || !a.target) return
  const bait = a.target
  // 餌場の中心が食事場所に近い場合も、元の袋から離れた岸へ歩いて移る。
  const dir = distance(a, bait) > 0.01 ? angle(bait, a) : a.angle + Math.PI
  for (const offset of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const away = forward(a, dir + (offset * Math.PI) / 4, 2.5)
    if (!inRange(g, a, away) || blocked(g, away) || barrier(g, a, away) || shallows(g, away))
      continue
    c.retreat = c.ignoreFood
    mark(a, away, 900)
    return
  }
  mark(a, a.home)
}
function prepare(
  g: Game,
  a: Actor,
  special: CombatState['special'],
  time: number,
  name: string,
  r = 9,
) {
  const c = state(a)
  if (special) c.special = special
  else delete c.special
  a.windup = time
  a.moving = false
  sound(g, a, name, r)
}
// 警告は棒を打った時の相手だけに有効。餌場で人が入れ替われば改めて鳴らす。
function needsWarning(c: CombatState, b: Target) {
  return ('job' in b || living(b)) && (!c.warned || c.quarry !== b.id)
}
// 家に入った住民が襲われる晩は、灯の有無で決める。窓越しに見えただけでは押し入らない。
// ティルの歩き方は、追っている最中の死者にも見分けられない。
function sheltered(g: Game, b: Actor) {
  if (b.doom !== undefined) return false
  return b.name === 'ティル' || (distance(b, b.home) < 1 && !!inside(g, b))
}
function chooseTarget(g: Game, a: Actor, actors: Actor[], scan: Patrol, reach: number) {
  const c = state(a)
  if (human(a) && !night(g) && !roused(a)) {
    const near = disturbed(g, a, actors)
    if (near && !c.prone) sound(g, a, '首が鳴る', 5)
    return near
  }
  if (human(a) && !actors.length) {
    // この階に住民がいなければ人型の候補はプレイヤー一人。順位付けは不要。
    const p = g.player
    return inRange(g, a, p) && sees(g, a, p, scan, reach) ? p : undefined
  }
  const options: Target[] = [g.player]
  for (const b of actors) {
    if (a === b || a.floor !== b.floor || (a.x - b.x) ** 2 + (a.y - b.y) ** 2 > 256 || !eligible(b))
      continue
    if (
      (living(b) && !(human(a) && sheltered(g, b))) ||
      (a.name === '死んだ猟犬' && (b.name === '兎' || (b.name === '人狼' && night(g)))) ||
      (a.name === '人狼' && b.name === '兎') ||
      (a.name === 'トロール' && (b.name === '死んだ猟犬' || human(b))) ||
      (a.name === '黒騎士' && (human(b) || (b.name === 'ワイバーン' && !b.z)))
    )
      options.push(b)
  }
  const nearest = a.name === '黒騎士'
  const ranked = options
    .filter((b) => inRange(g, a, b))
    .map((b) => ({
      target: b,
      id: b.id,
      priority:
        nearest || b.id === c.aggressor
          ? 0
          : (a.name === 'トロール' && needsWarning(c, b)) || ('name' in b && b.name === '兎')
            ? 2
            : 1,
      distance2: (a.x - b.x) ** 2 + (a.y - b.y) ** 2,
    }))
  for (const { target: b } of ranked.toSorted((u, v) =>
    precedence(u, v, nearest ? undefined : c.quarry),
  )) {
    if (
      (b === g.player && (a.name === '水馬' || a.name === '溺死者') && aboardBoat(g)) ||
      !sees(g, a, b, scan, reach)
    )
      continue
    return b
  }
  return undefined
}
// 音の届く側の格子前に身体の幅だけ間を取り、同じ位置に重ねない。
function atBars(g: Game, a: Actor, n: Noise) {
  const bars = nearby(g, n, Math.min(4, n.radius)).find(
    (b) => b.hp && b.kind === 'stone' && b.name.includes('格子') && intercept(a, n, b) !== Infinity,
  )
  if (!bars) return undefined
  const r = radius(a)
  const x = bars.x + Math.sign(a.x - bars.x) * (bars.w / 2 + r + 0.08)
  const room = bars.h / 2 - r
  const order = a.y <= bars.y ? [-1, 1] : [1, -1]
  for (let offset = 0; offset <= room; offset += 0.7) {
    for (const sign of order) {
      const goal = { x, y: bars.y + sign * offset, floor: a.floor }
      if (blocked(g, goal, r)) continue
      if (
        !g.actors.some(
          (b) => b !== a && b.hp && b.target && distance(b.target, goal) < r + radius(b) + 0.18,
        )
      )
        return goal
    }
  }
  return undefined
}
// 音で起きた死者は同じ階の最後の音源まで歩く。遠方では
// 目標の再取得や戸の破壊をせず、捜索後に来た道へ戻る。
function investigate(g: Game, a: Actor, heard: Heard) {
  const c = state(a)
  delete c.quarry
  delete c.prowl
  if (a.name === '食屍鬼' && !c.feast) delete c.snack
  const duration = heard.name.includes('鐘') ? 360 : 180
  const bars = heard.name.includes('鐘') && investigates(a) ? atBars(g, a, heard) : undefined
  mark(a, bars ?? heard, duration)
  if (heard.via) c.waypoint = pos(heard.via)
  if (investigates(a)) c.returnUntil = g.tick + 2 * duration + 120
}
// 犬の声は発見時に一度しか届かない。変身や攻撃を取り消さず、
// 最初に動ける tick から横道へ退く。退避期限は休止中にも進む絶対tick。
const shiftTicks = 90
const fleeTicks = 90
function hearPack(g: Game, a: Actor, s: Attack, heard: Heard | undefined) {
  const c = state(a)
  if (c.retreat !== undefined && (!night(g) || g.tick >= c.retreat)) {
    delete c.retreat
    delete c.countered
  }
  if (c.retreat === undefined && heard?.name === '吠え声' && night(g) && distance(a, heard) <= 10) {
    // 通常攻撃にだけ戻りがある。未変身なら、この tick に始める変身も待つ。
    const recovery = a.windup && !c.special ? s.recovery : (a.cooldown ?? 0)
    const shift = !c.beast && c.special !== 'shift' ? shiftTicks + 1 : 0
    c.retreat = g.tick + (a.windup ?? 0) + recovery + shift + fleeTicks
    delete c.countered
  }
  return c.retreat === g.tick + fleeTicks
}
function think(g: Game, a: Actor, s: Attack, heard: Heard | undefined, actors: Actor[]) {
  const c = state(a),
    name = a.name
  if (name === '首のない軍馬') {
    if (heard) {
      const d = distance(a, heard)
      a.angle = angle(a, heard)
      if (d >= 4 && d <= 12) {
        delete c.waypoint
        delete c.waitUntil
        c.dash = dashMetres[name]
        prepare(g, a, 'charge', 30, s.voice, 12)
      } else c.waitUntil = g.tick + 12
    } else if (!a.target || distance(a, a.target) < 0.14) {
      // 西門の逃げ場に沿う14m。突進後も直前に向かっていた道端へ戻る。
      const east = a.home.x + 3.5
      a.target = { ...a.home, x: a.target?.x === east ? east - 14 : east }
      delete c.waypoint
    }
    return
  }
  if (name === '人狼') {
    const dark = night(g)
    if (!dark && !daylight(g, a)) return
    if (!!c.beast !== dark) {
      delete c.quarry
      delete a.target
      delete a.search
      delete c.waypoint
      prepare(g, a, 'shift', shiftTicks, specialVoices.shift!, 12)
      return
    }
    if (c.beast && a.hp > 28 && (c.retreat ?? 0) > g.tick) {
      if (!c.countered) {
        const dog = actors
          .filter((b) => b.name === '死んだ猟犬' && b.hp && cornered(g, a, b))
          .toSorted(
            (u, v) =>
              Number(v.id === c.aggressor) - Number(u.id === c.aggressor) ||
              distance(a, u) - distance(a, v) ||
              idSort(u, v),
          )[0]
        if (dog) {
          c.countered = true
          c.victim = dog.id
          a.angle = angle(a, dog)
          prepare(g, a, undefined, s.windup, s.voice)
          return
        }
      }
      fleePack(g, a)
      return
    }
    if (a.hp <= 28 || (c.retreat ?? 0) > g.tick) {
      delete c.quarry
      mark(a, a.home)
      return
    }
  }
  if (name === '水馬' || name === '溺死者') {
    const target = shoreTarget(g, a, heard, actors, night(g))
    if (!target) return
    mark(a, target)
    c.quarry = target.id
    if (distance(a, target) <= s.reach && !barrier(g, a, target)) {
      c.victim = target.id
      prepare(g, a, undefined, s.windup, s.voice)
    }
    return
  }
  if (name === 'トロール' && a.hp <= 45) {
    delete c.quarry
    mark(a, shallowRefuge(g, a))
    return
  }
  const scan = new Patrol(g, a, !!heard || !!a.hit)
  // 短い見失いでは役割を保ち、捜索が終わってから次の発見で吠える。
  if (!a.search && c.barked !== undefined) delete c.barked
  if (name === '死んだ猟犬') {
    if (c.retreat !== undefined && flankBank(g, a)) return
    const troll = actors.find((b) => b.name === 'トロール' && b.hp && distance(a, b.home) <= 10)
    if (troll && sees(g, a, troll, scan, s.reach) && flankBank(g, a, troll)) {
      scan.finish(true)
      return
    }
  }
  const target = chooseTarget(g, a, actors, scan, s.reach)
  // 食事中も正面の人や反撃できる相手を優先する。背後の物音だけでは
  // 死体を離れず、見つからなければ食事の残り時間をそのまま進める。
  if (name === '食屍鬼' && c.feast) {
    if (!target) {
      scan.finish()
      return
    }
    delete c.feast
  }
  // まだ警告を受けていない通行者は、橋へ誘い餌を置ける。攻撃後は加害者が優先。
  const warn = name === 'トロール' && target && needsWarning(c, target)
  if (!target || (warn && target.id !== c.aggressor)) {
    const meal = food(g, a, actors, scan)
    if (meal) {
      scan.finish(true)
      delete c.quarry
      mark(a, meal, name === 'トロール' && c.feast ? 241 : 180)
      return
    }
  }
  if (!scan.finish(!!target)) return
  if (!target) {
    delete c.quarry
    if (name === 'トロール' || name === '黒騎士') {
      delete c.warned
      delete c.aggressor
      if (name === '黒騎士') patrolGate(g, a)
      else if ((c.retreat ?? 0) <= g.tick) mark(a, a.home)
      return
    }
    if (name === 'バジリスク') {
      const intake = nearby(g, a.home, 32).find((b) => b.name.includes('取水板'))
      // 夜も取水板が温かい間は、坑口の熱い床で眠る。
      const rest = intake && night(g) && warm(intake, g.time) ? (a.work ?? intake) : a.home
      if (!a.target || distance(a.target, rest) > 0.01) mark(a, rest)
      return
    }
    if (!a.search && !heard && (name === '死んだ猟犬' || name === '人狼')) {
      forestPatrol(g, a)
      return
    }
    if (heard) {
      if (name === '溺死者' && (distance(a, heard) > 8 || !/(水|石|舟)/.test(heard.name))) return
      investigate(g, a, heard)
    } else if (human(a) && !a.search) {
      if (night(g)) prowl(g, a)
      else settle(a)
    }
    return
  }
  delete c.prowl
  if (name === 'トロール') delete c.retreat
  if (name === '食屍鬼') delete c.snack
  const d = distance(a, target)
  mark(a, target)
  c.quarry = target.id
  if (warn) {
    prepare(g, a, 'warn', 60, specialVoices.warn!, 12)
    c.warned = true
    return
  }
  if (name === '走る死者' && (c.waitUntil ?? 0) <= g.tick) {
    c.runUntil = g.tick + 108
    c.waitUntil = g.tick + 228
    prepare(g, a, 'sprint', 18, specialVoices.sprint!)
    return
  }
  if (name === '食屍鬼' && d >= 2 && d <= dashMetres[name]) {
    c.dash = dashMetres[name]
    prepare(g, a, 'leap', 21, specialVoices.leap!)
    return
  }
  if (name === 'バジリスク' && d <= 7 && d > 1.2 && (c.gazeUntil ?? 0) <= g.tick) {
    prepare(g, a, 'gaze', 24, specialVoices.gaze!)
    return
  }
  if (name === '死んだ猟犬') {
    // 格子が離れても組を保つ。相方の視界や目標は共有しない。
    const dogs = hounds(g)
    const i = dogs.indexOf(a)
    const partner = dogs[i % 2 ? i - 1 : i + 1]
    const mate = partner?.hp && partner.floor === a.floor ? partner : undefined
    // barked は吠えた先頭が真、声を出さない相方が偽、未発見なら未設定。
    const answered = mate?.search ? mate.combat?.barked : undefined
    if (c.barked === undefined) {
      c.barked = !answered
      if (answered === undefined) sound(g, a, '吠え声', 18)
    }
    if (mate) {
      // 両方が吠えた印を持ったら、小さいIDの犬を先頭にする。
      if (answered && c.barked && mate.id < a.id) c.barked = false
      if (!c.barked && mate.combat?.quarry === target.id && d > 4) {
        for (const side of [1, -1]) {
          const point = forward(target, a.angle + (side * Math.PI) / 2, 3)
          if (!inRange(g, a, point) || blocked(g, point)) continue
          a.target = point
          break
        }
      }
      if (mate.windup || (mate.cooldown ?? 0) > s.recovery - 15) return
    }
  }
  if (d <= s.reach && !barrier(g, a, target, 'walk', name === '這う死者')) {
    c.victim = target.id
    prepare(g, a, undefined, s.windup, s.voice)
  }
}
function hurt(g: Game, a: Actor, v: Target, damage: number, heavy: boolean) {
  if ('name' in v) {
    wound(g, v, damage, a)
    if (v.hp) state(v).aggressor = a.id
    return
  }
  const waterAttack = a.name === '水馬' || a.name === '溺死者'
  if (waterAttack && aboardBoat(g)) return
  if (defend(g, a, damage, heavy)) return
  injure(g, a, damage, heavy)
  // 陸では歩く死者の一撃だけが入り、水中への引きは発生しない。
  if (a.name === '溺死者' && !wading(g, a)) return
  const c = state(v)
  if ((c.pullUntil ?? 0) > g.tick) return
  if (a.name === '溺死者') v.snare = 24
  if (a.name === '這う死者') {
    v.snare = 24
    c.pullUntil = g.tick + 84
  }
  if (waterAttack) {
    const { x, y } = v
    displace(g, v, angle(v, a.home), a.name === '水馬' ? 1.2 : 0.6)
    // 荷台と積荷は堤に残す。握ったままだと、次の移動で取っ手へ引き戻される。
    if (v.ride && (x !== v.x || y !== v.y)) {
      delete v.ride
      notify(g, '水際で引かれ、荷車を放した')
    }
    if (a.name === '水馬') v.wet = Math.min(v.wet + 40, 100)
    c.pullUntil = g.tick + 60
    sound(g, a, '水しぶき', 8)
  }
}
function finish(g: Game, a: Actor, s: Attack, targets: Target[], pending: Resolution[]) {
  const c = state(a)
  if (c.special === 'gaze') {
    c.stare = 60
    c.gazeUntil = g.tick + 180
  }
  if (c.special === 'shift') {
    c.beast = night(g)
    delete c.trail
    delete c.warned
  }
  if (c.special === 'open') {
    const door = nearby(g, a, s.reach).find((p) => p.id === c.entry && p.hp && !barred(p))
    if (door) {
      door.open = true
      changed(g, door)
      sound(g, door, '掛け金が外れる', 6)
    }
  }
  if (c.special) {
    delete c.special
    return
  }
  a.cooldown = s.recovery
  if (a.name === '水馬') {
    c.retreat = g.tick + s.recovery + 30
    delete c.quarry
    a.target = pos(a.home)
  }
  const sweep = a.name === 'トロール' || a.name === '納骨堂の巨人'
  const knight = a.name === '黒騎士'
  const hits: { id: string; distance2: number; priority: number; apply: () => void }[] = []
  if (s.wood || knight) {
    for (const part of nearby(g, a, s.reach)) {
      const post =
        knight && (part.kind === 'post' || (part.kind === 'stone' && part.name === '石柱'))
      if (
        !part.hp ||
        (!post &&
          !(part.kind === 'door' && !part.open && s.wood && (sweep || c.victim === part.id)) &&
          !(part.kind === 'window' && c.victim === part.id))
      )
        continue
      const d = swingContact(g, a, part, s.reach, s.arc)
      if (d === Infinity) continue
      if (post) a.cooldown = 60
      else
        hits.push({
          id: part.id,
          priority: 0,
          distance2: d * d,
          apply: () => breakPart(g, part, s.wood, a),
        })
    }
  }
  for (const b of targets) {
    if (!sweep && b.id !== c.victim) continue
    if (
      b === a ||
      b.hp <= 0 ||
      ('name' in b && (!eligible(b) || b.z)) ||
      distance(a, b) > s.reach ||
      !within(a, b, a.angle, s.arc)
    )
      continue
    if (a.name === '黒騎士' && !inGate(a.home, b)) continue
    if (barrier(g, a, b, 'walk', a.name === '這う死者')) continue
    hits.push({
      id: b.id,
      priority: 0,
      distance2: distance(a, b) ** 2,
      apply: () => hurt(g, a, b, s.damage, s.heavy),
    })
  }
  for (const hit of hits.toSorted((b, d) => precedence(b, d))) pending.push(hit.apply)
}
function dash(g: Game, a: Actor, s: Attack, targets: Target[], pending: Resolution[]) {
  const c = state(a),
    horse = a.name === '首のない軍馬',
    ghoul = a.name === '食屍鬼'
  const speed = horse ? 7 : 10,
    width = horse ? 0.6 : 0.3
  const step = Math.min(c.dash!, speed / 30),
    next = forward(a, a.angle, step)
  const { time, obstacle, body } = collision(g, a, next, targets)
  // 壁ぎわで丸めによって次の一歩が埋まらないよう、建材の直前に止める。
  const to = time === Infinity ? next : between(a, next, Math.max(0, time - (obstacle ? 1e-7 : 0)))
  const edge = blocked(g, to, width)
  const stop = edge || time !== Infinity
  if (!edge) {
    a.x = to.x
    a.y = to.y
    c.dash = Math.max(0, c.dash! - step)
  }
  if (!edge || time === 0) {
    if (body) pending.push(() => hurt(g, a, body, ghoul ? 18 : s.damage, s.heavy))
    else if (horse && obstacle?.kind === 'door') pending.push(() => breakPart(g, obstacle, 40, a))
    else if (horse && obstacle?.kind === 'cart')
      pending.push(() => {
        obstacle.hp = Math.max(0, obstacle.hp - 20)
      })
  }
  if (stop || (c.dash ?? 0) < 1e-8) {
    delete c.dash
    a.z = 0
    a.cooldown = ghoul ? 30 : s.recovery
  }
}
// 家の中の相手や灯りへは、一番近い戸か窓を選んで外から回り込む。
// 群れは同じ相手を追うので、最後に調べた行き先の部屋を覚えておく。
const sought = new WeakMap<Game, Pos & { houses: Game['houses']; room: House | undefined }>()
function roomOf(g: Game, at: Pos) {
  const last = sought.get(g)
  if (last?.x === at.x && last.y === at.y && last.floor === at.floor && last.houses === g.houses)
    return last.room
  const room = inside(g, at)
  sought.set(g, { x: at.x, y: at.y, floor: at.floor, houses: g.houses, room })
  return room
}
const queue = 1.4
function foremost(g: Game, a: Actor, gate: Prop) {
  const own = distance(a, gate)
  return !g.actors.some((o) => {
    if (o === a || o.hp <= 0 || o.combat?.breach !== gate.id || o.floor !== a.floor) return false
    const d = distance(o, gate)
    return d < own || (d === own && o.id < a.id)
  })
}
function approach(g: Game, a: Actor, goal: Pos): Pos {
  const c = state(a)
  const room = goal.floor === a.floor ? roomOf(g, goal) : undefined
  if (!room || inside(g, a)?.id === room.id) {
    delete c.breach
    return goal
  }
  const list = entries(g, room)
  let gate = list.find((b) => b.id === c.breach)
  if (!gate) {
    let best = Infinity
    for (const b of list) {
      const shut = b.hp > 0 && !(b.kind === 'door' && b.open)
      // 先に取り付いた者が多い入口を避け、別の窓へ回る。
      const crowd = g.actors.reduce((n, o) => n + Number(o.hp > 0 && o.combat?.breach === b.id), 0)
      const cost =
        distance(a, b) + (shut ? b.hp / 10 : 0) + (b.kind === 'window' ? 2 : 0) + crowd * 3
      if (cost >= best) continue
      best = cost
      gate = b
    }
    if (!gate) return goal
    c.breach = gate.id
  }
  const wide = gate.w > gate.h
  const out = wide ? Math.sign(gate.y - room.y) : Math.sign(gate.x - room.x)
  const stand = (d: number) => ({
    x: gate.x + (wide ? 0 : out * d),
    y: gate.y + (wide ? out * d : 0),
    floor: gate.floor,
  })
  // 弔いの灯がある家では、戸口の手前で立ち止まり、朝まで中を見ている。
  if (warded(g, room)) return stand(2.4)
  const front = stand(0.7)
  const off = wide ? Math.abs(a.x - gate.x) : Math.abs(a.y - gate.y)
  const free = gate.hp <= 0 || (gate.kind === 'door' && !!gate.open)
  // 狭い口の両脇で押し合うと誰も入れない。一番近い者を通し、ほかは一歩下がって待つ。
  if (free && distance(a, gate) < queue && !foremost(g, a, gate)) return stand(1.7)
  return (free ? off < 0.75 && distance(a, front) < 1.1 : off < 0.3 && distance(a, front) < 0.75)
    ? stand(-0.8)
    : front
}
// 押し合って正面に立てなくても、手の届く戸や窓は叩く。
function atGate(g: Game, a: Actor, s: Attack) {
  const id = a.combat?.breach
  if (!id) return undefined
  const gate = nearby(g, a, 2).find((b) => b.id === id)
  if (!gate || gate.hp <= 0 || (gate.kind === 'door' && gate.open)) return undefined
  if (gap(a, gate) > Math.min(0.9, s.reach)) return undefined
  // 脇の壁の陰からは届かない。
  const wide = gate.w > gate.h
  const off = wide ? Math.abs(a.x - gate.x) : Math.abs(a.y - gate.y)
  if (off > Math.max(gate.w, gate.h) / 2) return undefined
  return gate.house && inside(g, a)?.id === gate.house ? undefined : gate
}
function advance(g: Game, a: Actor, s: Attack, local: boolean, routes: Route[], ranks: Ranks) {
  const c = state(a),
    goal = a.target ?? a.home,
    target = s.wood && human(a) && (a.search || c.prowl) ? approach(g, a, goal) : goal
  if (
    a.z ||
    (a.x === target.x && a.y === target.y) ||
    target.floor !== a.floor ||
    distance(a, target) < 0.12
  )
    return
  if (c.waypoint && distance(a, c.waypoint) < 0.025) delete c.waypoint
  const crawl = a.name === '這う死者'
  const obstacle = atGate(g, a, s) ?? barrier(g, a, c.waypoint ?? target, 'walk', crawl)
  // 格子越しに鐘を調べる時は壁際まで。細い抜け道を使って鐘の裏へは回らない。
  const grille =
    obstacle?.kind === 'stone' && obstacle.name.includes('格子') && c.returnUntil !== undefined
  if (grille && gap(a, obstacle) <= radius(a) + 0.05) return
  if (obstacle?.kind === 'window' && c.breach === obstacle.id && gap(a, obstacle) < s.reach) {
    if (!local) return
    c.victim = obstacle.id
    a.angle = angle(a, obstacle)
    prepare(g, a, undefined, s.windup, s.voice)
    return
  }
  if (obstacle?.kind === 'door' && gap(a, obstacle) < s.reach) {
    if (!local) return
    if (a.name === '人狼' && !barred(obstacle)) {
      c.entry = obstacle.id
      prepare(g, a, 'open', 33, specialVoices.open!, 6)
      return
    }
    if (s.wood && a.name !== '首のない軍馬') {
      c.victim = obstacle.id
      a.angle = angle(a, obstacle)
      prepare(g, a, undefined, s.windup, s.voice)
      return
    }
  }
  if (
    local &&
    a.name === '人狼' &&
    !c.warned &&
    obstacle?.kind === 'door' &&
    obstacle.barred &&
    obstacle.house &&
    c.entry !== obstacle.id
  ) {
    const other = nearby(g, a, 16).find(
      (d) => d.house === obstacle.house && d.kind === 'door' && d.id !== obstacle.id,
    )
    if (other) {
      c.entry = obstacle.id
      mark(a, other)
      sound(g, a, '窓の外の息', 5)
      return
    }
  }
  const passDoor = obstacle?.kind === 'door' && (s.wood || (a.name === '人狼' && !barred(obstacle)))
  if (
    !c.waypoint &&
    !passDoor &&
    !grille &&
    (obstacle || blocked(g, forward(a, angle(a, target), 0.2), radius(a), crawl)) &&
    (c.replan ?? 0) <= g.tick
  ) {
    routes.push({
      actor: a,
      run: () => {
        const waypoint = detour(g, a, target, radius(a), crawl)
        if (waypoint === null) return false
        if (waypoint) c.waypoint = waypoint
        c.replan = g.tick + (waypoint ? 2 : 30)
        travel(g, a, s, c.waypoint ?? target, ranks)
        return true
      },
    })
    return
  }
  if (c.routeSince !== undefined) delete c.routeSince
  travel(g, a, s, c.waypoint ?? target, ranks)
}
// 帰路の期限は、浅瀬から陸へ上がったり、走り終えても戻れる速度で見積もる。
function pace(a: Actor, s: Attack, onBank = true, running = false) {
  if (onBank && a.name === '溺死者') return 0.65
  if (onBank && a.name === '水馬') return 2
  if (a.combat?.prowl) return a.name === '這う死者' ? 0.45 : 0.75
  if (a.name === '走る死者' && !running) return 1.4
  return s.speed
}
function travel(g: Game, a: Actor, s: Attack, dest: Pos, ranks: Ranks) {
  const c = state(a)
  const onBank = a.name === '溺死者' ? !wading(g, a) : water(a.x, a.y, g.template) !== 'ford'
  const speed = pace(a, s, onBank, (c.runUntil ?? 0) >= g.tick)
  const prev = pos(a),
    step = Math.min(speed / 30, distance(a, dest))
  a.angle = angle(a, dest)
  const point = forward(a, a.angle, step)
  if (human(a) && hallowed(point) && !hallowed(a)) {
    // 燭の丘の縁で立ち止まり、見ているだけで追って来ない。
    a.moving = false
    delete c.quarry
    delete c.waypoint
    delete a.search
    delete a.target
    return
  }
  const guard = a.name === '黒騎士'
  // 死体の探索範囲とプレイヤーの追跡範囲を個別に判定する。
  const scavenging = guardsYard(g, a) && c.snack && !c.quarry
  if ((guard || (a.search && !scavenging)) && !inRange(g, a, point) && inRange(g, a, a)) {
    delete c.quarry
    delete c.waypoint
    delete a.search
    delete a.target
    return
  }
  if (c.quarry === g.player.id && distance(a, g.player) < 0.62) return
  move(g, a, point.x - a.x, point.y - a.y, radius(a), a.name === '這う死者')
  // 鎖の長さより先へは行けない。
  if (a.bound && distance(a, a.home) > a.bound) Object.assign(a, prev)
  const waiting = separate(g, a, prev, step, ranks)
  if ((guard || (waiting && a.search)) && !inRange(g, a, a) && inRange(g, a, prev))
    Object.assign(a, prev)
  if (a.name === '水馬' && onBank && shallows(g, a)) sound(g, a, '着水音', 8)
  a.moving = distance(a, prev) > 0.001
  if (!a.moving) {
    // 同じ目印の前で向かい合ったら、着いたものとして次へ進む。
    if (!waiting || (c.waypoint && distance(a, c.waypoint) < 0.75)) delete c.waypoint
    // 前列と両脇が塞がったら、歩行の再試行だけを10Hzにする。
    // 思考・振りかぶり・接触は休ませない。走る死者は突進の歩幅を毎回調べる。
    else if (a.name !== '走る死者') c.waitUntil = g.tick + 3
  }
}
export function fight(g: Game, input: CombatInput, terrainDamage?: Resolution) {
  const p = g.player,
    routes: Route[] = [],
    pending: Resolution[] = []
  const still = hourOf(g) === 'hush',
    late = night(g)
  if (p.hit) p.hit--
  const sounds = g.noises.filter((n) => n.tick === g.tick - 1 && !n.faint)
  // 表示領域と独立。遠方の生物には位置以外の処理をかけず、確定済み動作だけ終える。
  const actors: Actor[] = [],
    residents: Actor[] = []
  let mixed = false,
    resume = false
  const area = candidates(g, sounds)
  // 全ての人型が自分の初期位置で止まっていたときだけ、同じ地点での待機を短縮。
  // 時刻で動く者は除かない。住民が圏内へ入る時には同tickに全候補へ戻す。
  const quiet =
    area.still &&
    p.x === area.still.x &&
    p.y === area.still.y &&
    !area.others.some((a) => living(a) && active(a, p, sounds))
  const pool = quiet ? area.others : area.pool
  for (let i = 0; i < pool.length; i++) {
    const a = pool[i]!
    if (!active(a, p, sounds)) continue
    actors.push(a)
    if (a.combat?.lookSince !== undefined) resume = true
    if (living(a)) residents.push(a)
    else if (!human(a) && a.name !== '兎' && eligible(a)) mixed = true
  }
  // 64 m以内の一撃は8 mの退出猶予に収まる。階を離れた後や圏外へ
  // 進んだ突進・降下だけ、休止した体も接触対象に戻す。索敵には加えない。
  let targets: Target[] | undefined, outside: Target[] | undefined
  function contactList(remote: boolean) {
    return remote ? (outside ??= [p, ...g.actors]) : (targets ??= [p, ...actors])
  }
  // 4 mの区画ごとに同じ候補を共用。人型が狙うのは異種がいても住民と主人公に
  // 限られる。16mの判定は個体の現在位置から行う。
  let cells: Map<number, Actor[]> | undefined
  function neighborhood(a: Actor) {
    if (!mixed || human(a)) return residents
    const x = Math.floor(a.x / 4),
      y = Math.floor(a.y / 4),
      key = x + y * 1024 + a.floor * 1048576
    cells ??= new Map()
    const cached = cells.get(key)
    if (cached) return cached
    const local = actors.filter(
      (b) =>
        b.floor === a.floor && Math.abs(b.x - (x * 4 + 2)) < 19 && Math.abs(b.y - (y * 4 + 2)) < 19,
    )
    cells.set(key, local)
    return local
  }
  const ranks = new Ranks(actors)
  const alone = !mixed && !residents.length && !sounds.length
  let stopped = alone
  let exposed = false
  const indices = resume ? lookOrder(actors) : undefined
  for (let i = 0; i < actors.length; i++) {
    const index = indices?.[i] ?? i
    const a = actors[index]!
    if (a.hit) a.hit--
    if (!eligible(a) || living(a)) {
      if (a.hit) stopped = false
      continue
    }
    const d = distance(p, a)
    if (a.name === '兎') {
      fleeHare(g, a, d)
      continue
    }
    const s = a.name === '溺死者' && !wading(g, a) ? species['歩く死者'] : species[a.name]
    if (!s) continue
    const c = state(a)
    const sleeping = (c.outside ?? 0) >= ecology.timing.settleTicks
    if (d > ecology.timing.sleepM) c.outside = (c.outside ?? 0) + 1
    else if (!sleeping || d <= ecology.timing.midM) c.outside = 0
    if (!still) murmur(g, a, d)
    // 鐘の後は、殴られた者を除く全員が同じ方を向いて止まる。
    if (still && human(a) && !c.prone && !c.aggressor) {
      if (a.windup || a.search || a.target) calm(a)
      a.cooldown = 0
      heed(a)
      stopped = false
      continue
    }
    // 伏せた個体は音が届くまで人影を追わない。起立は一度きりで、
    // 別階へ移ったり追加の音が鳴ったりしても残りの時間を保つ。
    if (c.prone) {
      a.moving = false
      if (c.rising) {
        stopped = false
        // 最初は指先と腕だけ。膝が伸びてから音のした方へ振り返る。
        if (a.target && c.rising <= 12) {
          const diff = angle(a, a.target) - a.angle
          a.angle += Math.atan2(Math.sin(diff), Math.cos(diff)) / c.rising
        }
        if (!--c.rising) {
          delete c.rising
          delete c.prone
        }
      } else if (sounds.length || a.hit) {
        const stimulus = listen(g, a, sounds)
        if (stimulus || a.hit) {
          stopped = false
          c.rising = 36
          if (stimulus) {
            const facing = a.angle
            investigate(g, a, stimulus)
            a.angle = facing
          }
        }
      }
      continue
    }
    // 休息位置から動いていない人型に、追跡先も音も届く対象もなければ
    // 思考と移動はどちらも変化を生まない。退出猶予の更新だけは先に済ませる。
    if (
      alone &&
      !late &&
      d > maxSight &&
      a.x === a.home.x &&
      a.y === a.home.y &&
      !a.target &&
      !a.search &&
      !a.stun &&
      !a.windup &&
      !a.cooldown &&
      !a.hit &&
      !c.quarry &&
      c.lookSince === undefined &&
      c.dash === undefined &&
      !c.stare &&
      !c.feast &&
      c.returnUntil === undefined
    ) {
      if (d > ecology.timing.sleepM) stopped = false
      a.moving = false
      continue
    }
    stopped = false
    // 押し返されて死体から離れた食屍鬼は、食事を中断する。
    if (c.feast) leaveCorpse(a)
    // 遠方や別階では食事だけを終える。近くの食屍鬼は通常の思考周期で周囲を見る。
    const watching = a.name === '食屍鬼' && c.feast && d <= ecology.timing.midM
    const committed = !!(
      a.windup ||
      a.cooldown ||
      c.dash !== undefined ||
      c.stare ||
      (c.feast && !watching)
    )
    // 人型は振りかぶりと戻りを終えるまで、音で目標を変えない。
    // 予告中でも犬の声や蹄を聞く人狼やガーゴイルの処理は維持する。
    const heard = sounds.length && !(committed && human(a)) ? listen(g, a, sounds) : undefined
    const behavior = schedule(
      ecology.timing,
      {
        id: phase(a, index),
        distance: d,
        asleep: sleeping,
        outsideTicks: c.outside ?? 0,
        committed,
        fighting: !!a.search,
        heard: !!heard,
      },
      g.tick,
    )
    a.moving = false
    if (
      c.returnUntil !== undefined &&
      (g.tick >= c.returnUntil || (!a.search && distance(a, a.home) < 0.12))
    )
      delete c.returnUntil
    // 階を移っても、既に見聞きした地点の捜索と帰路だけは済ませる。
    const remote = !behavior.newEncounter && pursuing(a)
    if (behavior.asleep && c.returnUntil === undefined && !remote) continue
    // 追いつく前に塀の外へ出たら、最後の姿を6秒追い続けない。跳躍は着地を待つ。
    const escaped =
      a.search &&
      !a.windup &&
      c.dash === undefined &&
      guardsYard(g, a) &&
      ((c.quarry === p.id && p.floor === a.floor && !inChurchyard(p)) ||
        (a.target && !c.snack && !inChurchyard(a.target)))
    if (a.search && (escaped || !--a.search)) {
      a.search = 0
      if (a.name === '食屍鬼' && !c.feast) delete c.snack
      if (investigates(a) || remote) {
        // 既に持ち場から離れていた巨人は、音を聞いたときの見込みだけでは戻り切れない。
        // 鐘の帰還期限は縮めず、捜索を終えた地点からの歩行時間＋4秒を確保する。
        const deadline = g.tick + Math.ceil((30 * distance(a, a.home)) / pace(a, s)) + 120
        c.returnUntil =
          a.name === '納骨堂の巨人' ? Math.max(c.returnUntil ?? 0, deadline) : deadline
      }
      if (remote && a.name === 'トロール') delete c.warned
      delete a.target
      delete c.quarry
      // 捜索の最終 tick に受けた新たな一撃は飛行側で判定し直す。
      if (!c.flight || a.hit !== 5) delete c.aggressor
      delete c.waypoint
      delete c.replan
    }
    if (a.stun) {
      a.stun--
      continue
    }
    const due =
      (a.name === '人狼' && hearPack(g, a, s, behavior.newEncounter ? heard : undefined)) ||
      behavior.think ||
      a.hit === 5 ||
      ((sleeping || c.lookSince !== undefined) && behavior.newEncounter)
    if (a.name === 'ワイバーン' || a.name === 'ガーゴイル') {
      const order = fly(
        g,
        a,
        () => neighborhood(a),
        contactList(!behavior.newEncounter && c.dash !== undefined),
        due,
        behavior.newEncounter,
        heard?.name,
        // 同一 tick で飛行中の敵が死亡しても、急降下で確定した接触判定は取り消さない。
        (b, damage, heavy) => pending.push(() => hurt(g, a, b, damage, heavy)),
      )
      if (order === 'stop') continue
      if (order === 'walk') {
        advance(g, a, s, behavior.newEncounter, routes, ranks)
        continue
      }
    }
    if (a.windup) {
      if (!--a.windup) finish(g, a, s, contactList(!behavior.newEncounter), pending)
      continue
    }
    if (c.dash !== undefined) {
      dash(g, a, s, contactList(!behavior.newEncounter), pending)
      continue
    }
    if (c.stare) {
      c.stare--
      // 目を合わせた時だけ体が固まる。顔を背ければ避けられる。
      exposed =
        d <= 7 &&
        within(a, p, a.angle, 50) &&
        within(p, a, p.angle, 120) &&
        !barrier(g, a, p, 'look')
      continue
    }
    if (c.feast && a.hit && a.name === 'トロール' && c.aggressor) {
      delete c.feast
      delete c.snack
    }
    if (c.feast) {
      if (!--c.feast) {
        // 食事中に階を移ると、地上の死体は活動個体の配列から外れる。
        if (a.name === 'トロール') leaveBank(g, a)
        else {
          const corpse = g.actors.find((b) => b.id === c.snack)
          if (corpse && distance(a, corpse) < 1) state(corpse).eaten = true
        }
        delete c.snack
      }
    }
    if (a.cooldown) {
      a.cooldown--
      continue
    }
    if (c.feast && !watching) continue
    if (due && behavior.newEncounter) think(g, a, s, heard, neighborhood(a))
    else if (!behavior.newEncounter && heard && investigates(a)) investigate(g, a, heard)
    // 突進にならない物音には足を止めて体を向ける。新しい音はすぐ聞く。
    if (c.waitUntil !== undefined && a.name !== '走る死者') {
      if (g.tick < c.waitUntil) continue
      delete c.waitUntil
    }
    if (!a.windup && !a.cooldown && !c.feast) advance(g, a, s, behavior.newEncounter, routes, ranks)
  }
  resolveRoutes(g, routes)
  area.still = stopped ? (quiet ? area.still : pos(p)) : undefined
  const pc = state(p)
  pc.exposed = exposed ? (pc.exposed ?? 0) + 1 : 0
  pc.hidden = exposed ? 0 : (pc.hidden ?? 0) + 1
  p.slow = gaze(pc.exposed, pc.hidden, !!p.slow, true)
  if (terrainDamage) pending.push(terrainDamage)
  strike(g, input, pending)
  projectiles(g)
  for (const apply of pending) apply(g)
  if (p.slow && !actors.some((a) => a.name === 'バジリスク' && a.hp)) p.slow = false
}
