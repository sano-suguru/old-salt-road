import { detour } from '../world/detour'
import { dashMetres, precedence } from './ecology'
import { standing } from './roofline'
import { Patrol } from './limits'
import { between, contact, entry, covered, obstruction, openGround, touchdown } from './airspace'
import { angle, forward, carrion, living, wound } from './strikes'
import {
  distance,
  pos,
  sound,
  type Actor,
  type Game,
  type Player,
  type Pos,
  type Prop,
} from './model'
import { barrier, blocked, gap, nearby, solid } from '../world/space'

export type Flight = {
  phase: 'perch' | 'cruise' | 'warn' | 'dive' | 'land' | 'glide' | 'climb' | 'rise'
  route: number
  turn?: number
  progress: number
  attack?: number
  hits?: string[]
  roof?: string
  awakeUntil?: number
}

// 北塔から厩の裏、中庭、門外、尾根の順で巡回し、各区間の終点で次の進行方向を選ぶ。
// 地形の再抽選をせず、既存の止まり場を基準に同じ航路を使う。
const tower = [
  [0, 0],
  [0, 8],
  [-12, 8],
  [-14, 14],
  [-14, 39],
  [-14, 52],
  [-7, 49],
  [-7, 12],
] as const
// 角の手前1.6mから先1.6mまでを二次曲線で結ぶ。制御点は塔からの相対位置。
// 各折れ目の標本は出発前に一度だけ作り、巡航では残りの距離だけ進める。
function smooth(route: readonly (readonly [number, number])[]) {
  return route.map(([x, y], i) => {
    if (!i) return [[0, 0] as const]
    const cut = ([u, v]: readonly [number, number]) => {
      const k = 1.6 / Math.hypot(u - x, v - y)
      return [(u - x) * k, (v - y) * k] as const
    }
    const [ax, ay] = cut(route[i - 1]!)
    const [bx, by] = cut(route[(i + 1) % route.length]!)
    return Array.from({ length: 7 }, (_, n) => {
      const t = n / 6
      return [x + ax * (1 - t) ** 2 + bx * t * t, y + ay * (1 - t) ** 2 + by * t * t] as const
    })
  })
}
// 生成4の厩は踏み石の24m南。旧版にはこの空き地の予約がない。
const oldBends = smooth(tower)
const stable = tower.map((p, i) => (i === 5 ? ([-14, 65] as const) : p))
const bends = smooth(stable)
const ledge = [
  [0, 0],
  [-1.4, 0],
  [0, 0],
] as const
const eaves = [
  [0, 0],
  [-0.9, 0.45],
  [0.9, 0.45],
] as const
const height = (a: Actor) => (a.name === 'ワイバーン' ? 6 : 3.5)
const radius = (a: Actor) => (a.name === 'ワイバーン' ? 1 : 0.5)
function point(g: Game, a: Actor, index: number, turn: number) {
  const modern = g.generatorVersion >= 4
  const [x, y] =
    a.name === 'ワイバーン'
      ? (modern ? bends : oldBends)[index]![turn]!
      : (modern ? ledge : eaves)[index]!
  return { x: a.home.x + x, y: a.home.y + y, floor: a.floor }
}
// 踏み石は城門の4m北。門の外は開門中も騎士の縄張りから外れる。
export function inGate(guard: Pos, p: Pos) {
  return p.y < guard.y + 4 && distance(guard, p) <= 8
}
// 門外への攻撃予告中や屋根を回避する滑空中も、退避対象の門内には着地しない。
function avoidsGate(g: Game, a: Actor, p: Pos) {
  return (
    a.name === 'ワイバーン' &&
    (a.combat?.retreat ?? 0) > g.tick &&
    inGate({ x: a.home.x - 14, y: a.home.y + 41, floor: a.floor }, p)
  )
}
function canLand(g: Game, a: Actor, p: Pos) {
  return !avoidsGate(g, a, p) && openGround(g, p, radius(a))
}
function patrol(g: Game, a: Actor) {
  const h = (g.time % 86400) / 3600
  if (a.name === 'ガーゴイル') return h < 6 || h >= 19
  return g.weather === '晴れ' && ((h >= 6 && h < 10) || (h >= 15 && h < 18))
}
function cruise(g: Game, a: Actor, f: Flight, active: boolean) {
  const wyvern = a.name === 'ワイバーン'
  if (wyvern && g.tick % 40 === 0) sound(g, a, '大きな羽音', 22)
  let budget = (wyvern ? 8 : 1.3) / 30
  while (budget > 0) {
    const turn = f.turn ?? 0
    const dest = point(g, a, f.route, turn)
    const d = distance(a, dest)
    if (d > 1e-8) {
      const moved = Math.min(budget, d)
      a.angle = angle(a, dest)
      Object.assign(a, between(a, dest, moved / d))
      a.moving = true
      f.progress += moved
      budget -= moved
      if (moved < d) return
    }
    if (!active && !f.route) {
      f.phase = 'perch'
      f.progress = 0
      return
    }
    if (!active && wyvern && g.weather !== '晴れ' && !turn && canLand(g, a, a)) {
      a.z = Math.max(0, a.z! - 0.15)
      if (a.z <= 1e-8) {
        a.z = 0
        f.phase = 'perch'
        f.progress = 0
        sound(g, a, '重い着地', 18)
      }
      return
    }
    if (a.z! < height(a)) {
      f.phase = 'rise'
      return
    }
    if (wyvern && turn + 1 < bends[f.route]!.length) {
      f.turn = turn + 1
      continue
    }
    f.progress = 0
    delete f.turn
    f.route = wyvern ? (f.route + 1) % tower.length : active ? (f.route === 1 ? 2 : 1) : 0
  }
}
function release(a: Actor, f: Flight) {
  const c = a.combat!
  delete c.special
  delete c.mount
  delete c.dash
  delete c.snack
  delete c.quarry
  delete a.target
  delete a.search
  a.windup = 0
  f.progress = 0
}
function land(g: Game, a: Actor, f: Flight) {
  const c = a.combat!
  const wyvern = a.name === 'ワイバーン'
  const snack = c.snack && g.actors.find((b) => b.id === c.snack)
  release(a, f)
  a.z = 0
  a.cooldown = wyvern ? 90 : 54
  f.phase = 'land'
  delete f.roof
  sound(g, a, wyvern ? '重い着地' : '石畳に着地', wyvern ? 18 : 12)
  // 予告した降下と着地の隙は変えず、食事を始められるかだけを着地時に確かめ直す。
  if (snack && carrion(snack, g.time) && distance(a, snack) < 1) {
    c.snack = snack.id
    c.feast = 90
    sound(g, a, '骨を噛む', 6)
  }
}

type Target = Actor | Player
type Strike = (target: Target, power: number, heavy: boolean) => void
// 予告中の影は同じ相手の最後に見えた位置まで。降下開始後は更新しない。
// 途中で屋根ができても、影を避けて別の相手へ飛び移らない。
function track(g: Game, a: Actor, targets: Target[]) {
  const c = a.combat!
  if (!c.quarry || !a.target) return
  // 予告した帯に庇や壁が割り込んだら、その場で急降下の方向を固定する。
  // 降下中の接触位置で初めて滑空に移る。読込時にも追尾を再開させない。
  if (Number.isFinite(obstruction(g, a, a.target, a.z!, 0, radius(a)))) {
    delete c.quarry
    return
  }
  const b = targets.find((v) => v.id === c.quarry)
  if (!b?.hp || b.floor !== a.floor || covered(g, b) || distance(a.target, b) < 1e-8) return
  const direction = angle(a, b)
  const length = Math.min(dashMetres['ワイバーン'], distance(a, b))
  const end = forward(a, direction, length)
  if (!canLand(g, a, end) || Number.isFinite(obstruction(g, a, end, a.z!, 0, 1))) return
  a.angle = direction
  c.dash = length
  a.target = end
}

// 急降下の直前に左右の候補から障害物のない滑空先を選ぶ。
// 攻撃IDは元のまま、回避区間では接触による損傷や摂食は一切生じない。
const alternatives = [2, -2, 3, -3, 1, -1, 4]
function divert(g: Game, a: Actor, f: Flight) {
  const c = a.combat!
  const heading = a.angle
  const length = Math.max(2.5, a.z! * 0.9)
  for (const turn of alternatives) {
    const dir = heading + (turn * Math.PI) / 4
    const end = forward(a, dir, length)
    if (!canLand(g, a, end) || Number.isFinite(obstruction(g, a, end, a.z!, 0, 1))) continue
    delete c.snack
    f.progress = 0
    f.phase = 'glide'
    a.angle = dir
    a.target = end
    c.dash = length
    return true
  }
  return false
}
function dive(g: Game, a: Actor, f: Flight, targets: Target[], hit: Strike) {
  const c = a.combat!,
    wyvern = a.name === 'ワイバーン'
  const remaining = c.dash!,
    r = radius(a)
  const move = Math.min(remaining, (wyvern ? 10 : 6) / 30)
  const end = forward(a, a.angle, move)
  const z = a.z!,
    z1 = remaining <= move + 1e-8 ? 0 : z * (1 - move / remaining)
  const wall = obstruction(g, a, end, z, z1, r)
  let first = wall
  let victim: Target | undefined
  if (f.phase === 'dive' && z1 <= standing && !f.hits?.length) {
    const t = z <= standing ? 0 : (z - standing) / (z - z1)
    const start = between(a, end, t)
    for (const b of targets) {
      if (b === a || !b.hp || ('name' in b && (b.z || b.name === '鬼火' || b.name === '渡守の馬')))
        continue
      const enter = contact(start, end, b, r + 0.3)
      if (enter > 1) continue
      const u = t + enter * (1 - t)
      if (
        (u < first || (u === first && victim && b.id < victim.id)) &&
        !avoidsGate(g, a, b) &&
        !covered(g, b) &&
        !barrier(g, start, b)
      ) {
        victim = b
        first = u
      }
    }
  }
  if (victim) {
    f.hits = [victim.id]
    hit(victim, wyvern ? 34 : 18, wyvern)
  }
  if (Number.isFinite(wall) || (z1 === 0 && !openGround(g, end, r))) {
    // 回避先まで新たに塞がれた場合のみ上空の安全な区間へ離脱。
    if (wyvern && f.phase === 'dive' && divert(g, a, f)) return
    release(a, f)
    f.phase = 'rise'
    return
  }
  Object.assign(a, end)
  a.z = z1
  a.moving = true
  c.dash = remaining - move
  f.progress += move
  if (!z1) land(g, a, f)
}

// 曲線で角を丸める前の巡回点から追跡の限界を測る。
function inPatrol(g: Game, a: Actor, b: Target) {
  if (b.floor !== a.floor) return false
  const modern = g.generatorVersion >= 4
  const route = a.name === 'ワイバーン' ? (modern ? stable : tower) : modern ? ledge : eaves
  const x = b.x - a.home.x,
    y = b.y - a.home.y
  return route.some(([u, v]) => (x - u) ** 2 + (y - v) ** 2 <= 32 ** 2)
}

// 攻撃を受けた場合も、反撃対象は実際にダメージを与えた相手に限定する。
// 加害者に降りられない間は地上と同じ捜索時間を使い、確定した降下の目標には触れない。
function pursueAttacker(g: Game, a: Actor, targets: Target[]) {
  const c = a.combat!
  if (!c.aggressor) return
  const attacker =
    c.aggressor === g.player.id ? g.player : targets.find((v) => v.id === c.aggressor)
  if (!attacker?.hp || ('name' in attacker && !living(attacker)) || !inPatrol(g, a, attacker)) {
    delete c.aggressor
    delete a.search
  } else if (!a.search || a.hit === 5) a.search = 180
}

function pick(g: Game, a: Actor, actors: Actor[], f: Flight, active: boolean) {
  const c = a.combat!,
    wyvern = a.name === 'ワイバーン',
    limit = wyvern ? dashMetres['ワイバーン'] : dashMetres['ガーゴイル']
  const scan = new Patrol(g, a)
  const targets: { target: Target; id: string; priority: number; distance2: number }[] = []
  function offer(target: Target, priority: number) {
    const d = distance(a, target)
    if (d <= limit + 1e-8) targets.push({ target, id: target.id, priority, distance2: d * d })
  }
  function person(b: Target) {
    if (!b.hp) return
    if (b.id === c.aggressor) offer(b, 0)
    else if (wyvern && distance(a.home, b) <= 6) offer(b, 1)
    else if (active) offer(b, 3)
  }
  person(g.player)
  for (const b of actors) {
    if (living(b)) person(b)
    else if (wyvern && active && carrion(b, g.time)) offer(b, 2)
  }
  for (const { target: b, priority } of targets.toSorted((x, y) => precedence(x, y, c.quarry))) {
    if (!canLand(g, a, b)) continue
    const d = distance(a, b)
    // 平時の餌・巡航先の照会だけを分割。予告後の降下では毎tick遮蔽を確認する。
    if (!scan.check(priority === 0 || d <= radius(a) + 0.3)) continue
    if (Number.isFinite(obstruction(g, a, b, a.z!, 0, radius(a)))) continue
    scan.finish(true)
    a.angle = angle(a, b)
    delete a.search
    a.target = pos(b)
    a.windup = wyvern ? 48 : 27
    f.attack = g.tick
    f.hits = []
    f.progress = 0
    f.phase = 'warn'
    c.dash = Math.min(d, limit)
    c.special = 'dive'
    if (!b.hp) c.snack = b.id
    else if (wyvern) c.quarry = b.id
    delete c.aggressor
    sound(g, a, wyvern ? '翼をたたむ' : '翼を広げる', wyvern ? 18 : 12)
    return true
  }
  scan.finish()
  return false
}

function fall(g: Game, a: Actor, f: Flight) {
  release(a, f)
  delete f.roof
  Object.assign(a, touchdown(g, a))
  f.phase = 'land'
  a.z = 0
  a.cooldown = 30
  f.awakeUntil = g.tick + 180
  sound(g, a, '石が落ちる', 8)
}
// 直上にいた飛行個体が巻き込まれないよう、落ちた足場に止まっていた場合だけ処理。
export function roofFall(g: Game, a: Actor, roof: string) {
  if (a.name !== 'ガーゴイル' && a.name !== 'ワイバーン') return
  const c = (a.combat ??= {})
  const f = (c.flight ??= restore(g, a))
  if (f.phase !== 'perch' || (f.roof && f.roof !== roof)) return
  wound(g, a, 20)
  if (a.hp) fall(g, a, f)
}
function climb(g: Game, a: Actor, f: Flight) {
  const c = a.combat!
  const post = nearby(g, a, 1).find((b) => b.id === c.mount && b.hp > 0)
  if (!post) {
    fall(g, a, f)
    return
  }
  a.windup = (a.windup ?? 1) - 1
  a.z = height(a) * (1 - a.windup / 60)
  if (!a.windup) {
    release(a, f)
    f.phase = 'cruise'
    f.route = 0
  }
}

function returnToPost(g: Game, a: Actor, f: Flight, reserve = false) {
  const c = a.combat!
  const posts = nearby(g, a, 12)
    .filter((b) => b.kind === 'post' && b.hp > 0 && distance(a.home, b) < 6)
    .toSorted((x, y) => distance(a, x) - distance(a, y) || x.id.localeCompare(y.id))
  function walk(post: Prop, end: Pos) {
    if (c.mount !== post.id || !a.target || distance(a.target, end) > 0.3) {
      c.mount = post.id
      a.target = end
      delete c.waypoint
      delete c.replan
      delete c.quarry
      delete a.search
    }
    return 'walk' as const
  }
  const reaches = (at: Pos, post: Prop) => gap(at, post) < 0.6 && barrier(g, at, post) === post
  function clear(end: Pos) {
    if (blocked(g, end)) return false
    const obstacles = nearby(g, between(a, end, 0.5), distance(a, end) / 2 + 0.3)
    return !obstacles.some((b) => solid(b, 'walk') && entry(a, end, b, 0.3) <= 1)
  }
  // 歩くたびに探索格子をずらすと、壁の両端を交互に選んで立ち往生する。
  // 柱と足場が残っている間は一歩分を歩ききる。次の一歩は改めて選ぶ。
  const dest = a.target
  if (c.mount && dest && distance(a, dest) >= 0.12 && clear(dest)) {
    const post = posts.find((b) => b.id === c.mount)
    if (post && !reaches(a, post)) return 'walk'
  }
  // 近い柱に壁を隔てて張り付かない。まず胴がまっすぐ通る柱を選ぶ。
  for (const post of posts) {
    if (!reserve && reaches(a, post)) {
      c.mount = post.id
      a.windup = 60
      c.special = 'climb'
      f.phase = 'climb'
      sound(g, a, '爪が石を掻く', 8)
      return 'stop'
    }
    const end = forward(post, angle(post, a), Math.max(post.w, post.h) / 2 + 0.45)
    if (!reaches(end, post) || !clear(end)) continue
    return walk(post, end)
  }
  if (posts.length) {
    // 回り込める柱は全て一度の探索で調べる。長い壁などで
    // どの根元にも届かない時は爪を使う。探索枠を使い切った時は次の tick へ。
    let goal: Prop | undefined
    const next = detour(g, a, posts[0]!, 0.3, false, (at) => {
      goal = posts.find((post) => reaches(at, post))
      return !!goal
    })
    if (next === null) return 'stop'
    if (next && goal) return walk(goal, next)
  }
  if (c.mount) {
    delete c.mount
    delete a.target
    delete c.waypoint
    delete c.replan
  }
  return 'ground'
}

function restore(g: Game, a: Actor): Flight {
  const c = a.combat!
  const oldDive = c.dash !== undefined
  const f: Flight = {
    phase:
      c.special === 'climb'
        ? 'climb'
        : oldDive
          ? a.windup
            ? 'warn'
            : 'dive'
          : a.z
            ? 'perch'
            : 'land',
    route: 0,
    progress: 0,
  }
  if (oldDive) {
    a.z ??= height(a)
    f.hits = []
    f.attack = g.tick
    a.target = forward(a, a.angle, c.dash!)
  }
  return f
}

// 飛行個体も通常の活動圏、思考間隔と被弾キューを共有する。
export function fly(
  g: Game,
  a: Actor,
  actors: () => Actor[],
  targets: Target[],
  think: boolean,
  local: boolean,
  heard: string | undefined,
  hit: Strike,
) {
  const c = a.combat!,
    f = (c.flight ??= restore(g, a))
  const wyvern = a.name === 'ワイバーン'
  if (f.phase === 'warn') {
    if (wyvern) track(g, a, targets)
    a.windup = (a.windup ?? 1) - 1
    if (!a.windup) {
      f.phase = 'dive'
      delete c.quarry
      delete c.special
    }
    return 'stop'
  }
  if (f.phase === 'dive' || f.phase === 'glide') {
    dive(g, a, f, targets, hit)
    return 'stop'
  }
  if (f.phase === 'climb') {
    climb(g, a, f)
    return 'stop'
  }
  if (f.phase === 'land') {
    if (wyvern && a.hit) c.retreat = g.tick + 900 + (a.cooldown ?? 0)
    if (c.feast && !--c.feast) {
      const corpse = g.actors.find((b) => b.id === c.snack)
      if (corpse && distance(a, corpse) < 1) (corpse.combat ??= {}).eaten = true
      delete c.snack
    }
    // 着地の硬直中にも蹄の音は聞く。柱への退路だけ先に決め、翼を
    // たたむ54tickは飛ばさない。先に馬が着けば衝突を受ける。
    if (!wyvern && local && heard === '蹄が地面を掻く') {
      f.awakeUntil = g.tick + 90
      if (a.cooldown) returnToPost(g, a, f, true)
    }
    if (a.cooldown) {
      a.cooldown--
      return 'stop'
    }
    if (!wyvern) {
      if (a.windup) return 'ground'
      // 柱を失って徒歩で追っていた場合だけ、最後の目撃地点から帰る。
      if (!local) return a.search || c.returnUntil !== undefined ? 'walk' : 'stop'
      if (think || g.tick < (f.awakeUntil ?? 0)) return returnToPost(g, a, f)
      return a.target ? 'walk' : 'ground'
    }
    f.phase = 'rise'
  }
  pursueAttacker(g, a, targets)
  if (f.phase === 'rise') {
    a.z = Math.min(height(a), (a.z ?? 0) + 0.15)
    if (a.z === height(a)) f.phase = 'cruise'
    return 'stop'
  }
  if (!local) return 'stop'
  const active = patrol(g, a)
  if (f.phase === 'perch') {
    const roof = nearby(g, a, 0).find((b) => b.kind === 'roof' && b.hp)
    if (f.roof && roof?.id !== f.roof) {
      fall(g, a, f)
      return 'stop'
    }
    if (roof) f.roof = roof.id
    if (!wyvern && g.tick % 120 === 0) sound(g, a, '石像の寝息', 4)
    if (!think) return 'stop'
    if (!active && !a.hit && !c.aggressor) {
      if (
        !wyvern ||
        !targets.some((b) => b.hp && (!('name' in b) || living(b)) && distance(a.home, b) <= 6)
      )
        return 'stop'
    }
    if (!a.z) {
      f.phase = 'rise'
      return 'stop'
    }
    f.phase = 'cruise'
    delete f.roof
    f.route = 1
  }
  if (think && a.z === height(a) && pick(g, a, actors(), f, active)) return 'stop'
  cruise(g, a, f, active)
  return 'stop'
}
