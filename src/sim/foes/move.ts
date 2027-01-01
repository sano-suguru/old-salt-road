import { clamp, dist, toward, turnTo, wrap } from '../../core/math.ts'
import { trait } from '../../core/rng.ts'
import { dry } from '../../world/land.ts'
import type { Pos } from '../../world/site.ts'
import { slowed, type Path } from '../../world/space.ts'
import type { Want } from '../../world/route.ts'
import { hoists, keepOn, reached, stepOf } from '../steps.ts'
import { foeOf, isDead, type FoeDef } from '../data/foes.ts'
import { barrier, batter, doorState, setDoor } from '../doors.ts'
import type { Game } from '../game.ts'
import { vigil } from './vigil.ts'
import { pounding } from './sense.ts'
import { rate, type Foe } from '../state.ts'

// 敵の足。経路をたどり、戸を破り、窓と梯子を越える。
const dt = 1 / rate
// 泳ぐ者は、追う時だけ水面へ浮かび上がる。昼に覗く者は、目の高さまで浮く。
export const eyes = 1.58
const buoy = (f: Foe, d: FoeDef) => {
  if (d.float === undefined || f.dead !== undefined) return undefined
  if (d.size === 'boss' || d.brain === 'wisp' || f.mind === 'chase') return d.float
  return f.form['peer'] ? eyes : undefined
}
export const wants = (d: FoeDef, float?: number): Want => ({
  r: d.r,
  tall: Math.min(d.tall, 2),
  climb: !!d.climb,
  vault: d.size === 'human' || d.size === 'beast',
  swim: !!d.swim,
  ...(float === undefined ? {} : { float }),
  drop: d.drop ?? 1.2,
  ...(d.break ? { break: 60 / d.break } : {}),
  most: 2600,
  within: 0.7,
})
// 1 tick に調べる升の数を限り、残りの敵は次の tick へ回す。
const quota = 700
export function route(g: Game, f: Foe, d: FoeDef, to: Pos) {
  if (f.layer !== to.layer) return false
  const moved = f.goal ? dist(f.goal, to) + Math.abs(f.goal.z - to.z) : 99
  if (f.path && moved < 1.2 && g.tick < f.plan) return true
  if (moved < 4 && g.tick < f.plan) return !!f.path
  if (g.router.spent >= quota) return !!f.path
  f.goal = { layer: to.layer, x: to.x, y: to.y, z: to.z }
  // 追っていない者の行き先は動かないので、引き直す間を空ける。
  f.plan = g.tick + (f.mind === 'wander' ? 200 : 40) + (f.seed % 17)
  const path = g.router.find(f, to, wants(d, buoy(f, d)))
  if (path) f.path = path
  else {
    delete f.path
    f.plan = g.tick + 90
  }
  return !!path
}
// 鼓動の瞬間は速く、直後は短い間止まる。
export function pulse(g: Game, f: Foe) {
  const t = g.tick - g.state.beat.last
  if (g.state.beat.last < 0 || t > 100 || !isDead(f.kind)) return 1
  return t < 40 ? 1.4 : t < 92 ? 0 : 1
}
// 溜めてから一気に進む。個体ごとに拍がずれ、同じ種類でも足並みが揃わない。
export function lurch(g: Game, f: Foe, speed: number) {
  if (!isDead(f.kind) || f.running) return speed * pulse(g, f)
  const beat = 0.9 + trait(f.seed, 5) * 0.9,
    t = (g.tick / rate) * beat * (0.6 + speed * 0.5) + trait(f.seed, 6) * 9
  const s = Math.max(0, Math.sin(t * 6.283)) ** 1.5
  // たまに立ち止まる。
  const halt = Math.sin(t * 0.37 + trait(f.seed, 7) * 6) > 0.955 ? 0 : 1
  return speed * (0.4 + 1.55 * s) * (0.82 + trait(f.seed, 8) * 0.4) * pulse(g, f) * halt
}
type Go = { speed: number; run?: boolean; face?: number; direct?: boolean; stop?: number }
// 主人公に手を出せるのは近い二人まで。後から着いた者は、空きが出るまで周りを囲んで待つ。
const ring = 1.65
function waiting(g: Game, f: Foe, d: FoeDef) {
  const h = g.state.hero
  if (f.mind !== 'chase' || f.target !== 'hero' || d.size !== 'human' || h.layer !== f.layer)
    return 0
  const s = dist(f, h)
  if (s > 3.2) return 0
  let ahead = 0
  for (const o of g.active)
    if (o !== f && o.dead === undefined && o.layer === f.layer && o.mind === 'chase') {
      const away = dist(o, h)
      if (away < s && foeOf(o.kind).size === 'human' && ++ahead > 1) return ring
    }
  return 0
}
// 床や天井を隔てた相手か。階段の途中や真下で、着いたと見なさないために使う。
export const apart = (g: Game, f: Foe, to: Pos) =>
  Math.abs(to.z - f.z) > 0.5 &&
  g.space.ray(
    f.layer,
    { x: f.x, y: f.y, z: f.z + 1.1 },
    { x: to.x, y: to.y, z: to.z + 0.9 },
    'fly',
  ) < 0.97
// 目的地へ向かう。着いたら true。
export function go(g: Game, f: Foe, d: FoeDef, to: Pos, o: Go): boolean {
  const float = buoy(f, d),
    swims = float !== undefined && g.space.depth(f) > 0.8,
    // 桟橋の上の相手には、板の下へ潜らず縁から手を伸ばす。
    stop = Math.max(o.stop ?? 0.4, swims && to.z - f.z > 1.2 ? 1.15 : 0, waiting(g, f, d))
  const level = f.layer === to.layer && Math.abs(f.z - to.z) < (swims ? 2.6 : 0.9),
    away = level ? dist(f, to) : Infinity
  if (away < stop && (swims || !apart(g, f, to))) {
    halt(f)
    // 追いついた相手が背後にいても、振り向く。
    if (f.mind === 'chase') face(f, d, to)
    return true
  }
  let next: { x: number; y: number; z: number } = to
  const straight =
    away < 22 &&
    (o.direct ||
      ((g.tick + f.seed) % 6 !== 0 && f.form['clear'] === 1) ||
      g.router.clear(f.layer, f, to, wants(d, float)))
  if (straight) f.form['clear'] = 1
  else delete f.form['clear']
  if (!straight) {
    if (!route(g, f, d, to) || !f.path?.length) {
      halt(f)
      return false
    }
    // 大きな敵と泳ぐ敵は、段に足を合わせない。
    const strides = d.r > 0.5 || d.float !== undefined
    const past = (at: Path, after: Path) =>
      strides
        ? reached(f, 0.38 + d.r * 0.3, at, undefined)
        : reached(f, 0.38 + d.r * 0.3, at, after) &&
          // 角の手前で次の点へ向くと壁に当たり続けるので、見通せるまで角へ寄る。
          (dist(f, at) < 0.2 || g.router.clear(f.layer, f, after, wants(d, float)))
    while (f.path.length > 1 && past(f.path[0]!, f.path[1]!)) f.path.shift()
    next = f.path[0]!
    if (f.path.length === 1 && dist(f, next) < 0.4) {
      f.path.length = 0
      f.plan = g.tick
      return false
    }
    if (leapGap(g, f, d, next)) return false
    if (!swims && d.r < 0.5 && hoists(f, next)) f.form['hoist'] = 1
    // 体が大きくて近づけない点は、しばらく押してから飛ばす。
    const left = dist(f, next)
    const was = f.form['left'] ?? 0,
      idle = Math.hypot(f.vx, f.vy) < 0.4
    if (idle || left < was - 0.01 || left > was + 0.5) f.form['balk'] = 0
    else if ((f.form['balk'] = (f.form['balk'] ?? 0) + 1) > 14) {
      f.form['balk'] = 0
      if (f.path.length > 1) f.path.shift()
      else f.plan = g.tick
    }
    f.form['left'] = left
  }
  push(g, f, d, toward(f, next), o)
  return false
}
// 向きと速さを決める。全速の間は急に曲がれない。
export function push(g: Game, f: Foe, d: FoeDef, way: number, o: Go) {
  f.running = !!o.run
  if (o.run && d.sharp) {
    const turn = Math.hypot(f.vx, f.vy) > d.fast * 0.45 ? d.sharp : d.turn
    f.facing = turnTo(f.facing, way, turn * dt)
    const off = Math.abs(wrap(way - f.facing)),
      v = o.speed * clamp(1.25 - off * 0.55, 0.25, 1)
    f.vx += (Math.cos(f.facing) * v - f.vx) * 0.12
    f.vy += (Math.sin(f.facing) * v - f.vy) * 0.12
    return
  }
  f.facing = turnTo(f.facing, o.face ?? way, d.turn * dt)
  const off = o.face === undefined ? Math.abs(wrap(way - f.facing)) : 0,
    foot = d.size === 'human' && !f.aloft ? slowed(g.space.pitch(f, way)) : 1,
    v = o.speed * clamp(1.4 - off, 0.15, 1) * foot
  f.vx += (Math.cos(way) * v - f.vx) * 0.25
  f.vy += (Math.sin(way) * v - f.vy) * 0.25
}
// 転ばせる。起き上がるまで何もできない。
export function tumble(g: Game, f: Foe, ticks: number) {
  f.form['fallen'] = 1
  f.stagger = Math.max(f.stagger, ticks)
  f.running = false
  delete f.act
  g.sound('fall', f, 11, {
    by: f.id,
    stuff: foeOf(f.kind).size === 'beast' ? 'wood' : 'flesh',
  })
}
export const halt = (f: Foe) => {
  f.vx *= 0.7
  f.vy *= 0.7
  f.running = false
}
export const face = (f: Foe, d: Pick<FoeDef, 'turn'>, p: { x: number; y: number }, k = 1) => {
  f.facing = turnTo(f.facing, toward(f, p), d.turn * dt * k)
  return Math.abs(wrap(toward(f, p) - f.facing))
}
// 梯子と窓。経路の次の点が離れていれば、そこを越える動作にする。
function leapGap(g: Game, f: Foe, d: FoeDef, next: Path) {
  const far = dist(f, next),
    rise = next.z - f.z
  if (f.act) return f.act.name === 'climb'
  if (Math.abs(rise) > 1.3 && far < 2.2 && d.climb) {
    const ladder = g.site.climbs.find(
      (c) => c.layer === f.layer && Math.hypot(c.x - f.x, c.y - f.y) < 1.5,
    )
    if (ladder) {
      f.act = {
        name: 'climb',
        t: 0,
        beat: [2, Math.round(Math.abs(rise) * 22), 6],
        struck: [],
        form: { x: next.x, y: next.y, z: next.z },
      }
      return true
    }
  }
  if (far < 2.1 && far > 0.6) {
    const v = g.space.vaults.find(
      (w) =>
        w.layer === f.layer &&
        // 成り立つ時、aは必ず3 m以内にある。島中の窓の距離を測らない。
        Math.abs(w.a.x - f.x) < 3 &&
        ((Math.hypot(w.a.x - f.x, w.a.y - f.y) < 0.85 &&
          Math.hypot(w.b.x - next.x, w.b.y - next.y) < 0.75) ||
          (Math.hypot(w.b.x - f.x, w.b.y - f.y) < 0.85 &&
            Math.hypot(w.a.x - next.x, w.a.y - next.y) < 0.75)),
    )
    if (!v) return false
    const door = g.doorOf.get(v.id)!,
      s = doorState(g, door)
    face(f, d, next)
    if ((s.hp > 0 && !s.open) || s.boards > 0) {
      halt(f)
      pound(g, f, d, door)
      return true
    }
    f.act = {
      name: 'climb',
      t: 0,
      beat: [6, 34, 8],
      struck: [],
      form: { x: next.x, y: next.y, z: next.z },
    }
    return true
  }
  return false
}
export function pound(g: Game, f: Foe, d: FoeDef, door: Parameters<typeof batter>[1]) {
  if (!d.break || g.tick < (f.cool['pound'] ?? 0)) return
  f.cool['pound'] = g.tick + 22 + (f.seed % 13)
  f.act = { name: d.size === 'human' ? 'grab' : 'push', t: 0, beat: [8, 3, 8], struck: ['#door'] }
  batter(g, door, d.break * 0.85, vigil(g) ? pounding + f.id : f.id, f.id)
}
// 壁に当たる幅。経路は半径0.22 mの通り道で引くので、体の幅のままでは柱の間で止まる。
const slim = (d: FoeDef) => (d.r < 0.5 ? Math.min(d.r, 0.24) : d.r)
// 位置を進める。壁、足場、水、ほかの敵とのぶつかりをまとめて解く。
export function settle(g: Game, f: Foe, d: FoeDef) {
  const { space } = g
  // 椅子に座っている者は、椅子から押し出さない。
  if (f.form['sits']) return false
  const a = f.act
  if (a?.name === 'climb' && a.form) {
    const k = clamp((a.t - a.beat[0]) / a.beat[1])
    if (k > 0) {
      const s = 1 / Math.max(1, a.beat[1] - (a.t - a.beat[0]) + 1)
      f.x += (a.form['x']! - f.x) * s
      f.y += (a.form['y']! - f.y) * s
      f.z += (a.form['z']! - f.z) * s
    }
    f.vx = f.vy = 0
    return false
  }
  const v = Math.hypot(f.vx, f.vy)
  if (v < 0.02 && f.vz === 0 && (g.tick + f.seed) % 8) return false
  const parts = Math.max(1, Math.ceil((v * dt) / 0.22))
  let bumped = false
  for (let k = 0; k < parts; k++) {
    const ox = f.x,
      oy = f.y
    f.x += (f.vx * dt) / parts
    f.y += (f.vy * dt) / parts
    if (
      v > 0 &&
      !f.aloft &&
      f.vz === 0 &&
      space.pitch(f, Math.atan2(f.y - oy, f.x - ox)) > 0.25 &&
      space.sheer(f)
    ) {
      f.x = ox
      f.y = oy
      break
    }
    const goal = f.form['clear'] ? undefined : f.path?.[0]
    if (goal && d.r < 0.5 && d.float === undefined && f.vz === 0)
      keepOn(space, f, { x: ox, y: oy }, goal)
    if (!f.aloft) {
      const hit = space.push(f, slim(d), Math.min(d.tall, 2))
      if (hit) {
        bumped = true
        for (const b of space.touched) {
          const door = barrier(g, b)
          if (!door || f.dead !== undefined) continue
          const s = doorState(g, door)
          // 知恵の残る者は、鍵のない戸を開ける。走る死者は、開けずに体で叩く。
          if (
            d.climb &&
            d.brain !== 'runner' &&
            !s.locked &&
            !s.boards &&
            !s.open &&
            s.hp > 0 &&
            d.size === 'human'
          )
            setDoor(g, door, true, 1, f.id)
          // 戸の中に見失った者は、中で音がするまで叩かない。
          else if (f.mind === 'chase' || (f.mind === 'wary' && !f.form['shut']))
            pound(g, f, d, door)
        }
      }
      const water = space.water(f.layer, f.x, f.y)
      if (water !== dry && !d.swim && water - space.stand(f.layer, f.x, f.y, f.z) > 1.15) {
        f.x = ox
        f.y = oy
        f.vx = f.vy = 0
        break
      }
    }
  }
  let floor = space.stand(f.layer, f.x, f.y, f.z, stepOf(!!f.form['hoist']))
  delete f.form['hoist']
  const water = d.float === undefined ? dry : space.water(f.layer, f.x, f.y)
  if (water !== dry && water - floor > 0.8 && f.vz === 0) {
    // 水の中では、ゆっくり浮き沈みする。
    const float = buoy(f, d)
    if (float !== undefined) floor = Math.max(floor, water - float)
    f.z += clamp(floor - f.z, -0.04, 0.05)
    return bumped
  }
  if (f.vz === 0 && floor > f.z - 0.62) f.z += clamp(floor - f.z, -0.2, 0.26)
  else {
    f.vz -= 9.8 * dt
    f.z += f.vz * dt
    const land = space.stand(f.layer, f.x, f.y, f.z - f.vz * dt, 0.1)
    if (f.z <= land) {
      const fall = (f.vz * f.vz) / 19.6
      f.z = land
      f.vz = 0
      if (fall > 1.2) {
        g.sound('fall', f, 12, { by: f.id, stuff: 'flesh' })
        if (d.size !== 'air') {
          f.hp -= fall * (d.heavy ? 14 : 8)
          f.stagger = Math.max(f.stagger, 30)
        }
      }
    }
  }
  return bumped
}
// 掴むか打つ間のほかは、主人公の体に重ならない所まで下がる。列を組んで道を塞ぐ者は退かない。
function roomy(g: Game, f: Foe, def: FoeDef) {
  const h = g.state.hero
  if (f.act || h.held?.by === f.id || h.dead !== undefined || h.layer !== f.layer) return
  if (Math.abs(h.z - f.z) > 1 || def.size !== 'human' || def.brain === 'rank' || f.form['sits'])
    return
  const dx = f.x - h.x,
    dy = f.y - h.y,
    d = Math.hypot(dx, dy),
    room = def.r + 0.42
  if (d >= room || d < 1e-6) return
  const k = ((room - d) * 0.2) / d
  f.x += dx * k
  f.y += dy * k
  g.space.push(f, def.r, 1.2)
}
// 足を止めている間も仲間には押される。次に歩くまで待つと、戸の反対側へ押し出される。
// 一度に体の半径より遠くへ動かさない。押し合いだけでは戸を叩いたり開けたりしない。
function separate(g: Game, f: Foe, d: FoeDef, x: number, y: number) {
  if (!d.fast || f.form['sits'] || f.act?.name === 'climb') return
  const r = slim(d),
    parts = Math.max(1, Math.ceil(Math.hypot(x, y) / r))
  for (let i = 0; i < parts; i++) {
    f.x += x / parts
    f.y += y / parts
    g.space.push(f, r, Math.min(d.tall, 2))
  }
}
// 重なった敵どうしを離す。触れる手前からも緩く間を空け、群れの中の一人ずつを見分けられるようにする。
export function part(g: Game) {
  const list = g.active.filter((f) => f.dead === undefined && !f.aloft && !f.hidden),
    defs = list.map((f) => foeOf(f.kind))
  for (let i = 0; i < list.length; i++) {
    const a = list[i]!,
      defA = defs[i]!,
      ra = defA.r
    roomy(g, a, defA)
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j]!,
        dx = b.x - a.x,
        defB = defs[j]!,
        rb = defB.r,
        r = (ra + rb) * 0.92,
        chase = r * 2.3
      // 遠い組は追跡状態を調べる前に除く。押し出されるたびに現在位置で比べる。
      if (Math.abs(dx) > chase) continue
      const dy = b.y - a.y
      if (Math.abs(dy) > chase || b.layer !== a.layer || Math.abs(a.z - b.z) > 1) continue
      const wide = a.mind === 'chase' && b.mind === 'chase' && !a.act && !b.act ? chase : r * 1.7
      const d = Math.hypot(dx, dy)
      if (d >= wide) continue
      const k = (Math.max(0, r - d) * 0.3 + (wide - d) * 0.06) / (d || 1),
        light = rb / (ra + rb)
      separate(g, a, defA, -dx * k * light, -dy * k * light)
      separate(g, b, defB, dx * k * (1 - light), dy * k * (1 - light))
    }
  }
}
