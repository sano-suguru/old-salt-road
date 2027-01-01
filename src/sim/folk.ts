import { clamp, dist, toward, turnTo } from '../core/math.ts'
import { textOf, type Pos, type Post } from '../world/site.ts'
import { barrier, doorState, inDoorway, middle, setDoor } from './doors.ts'
import type { Game } from './game.ts'
import { folkIds, hourOf, isNight, rate, type Folk, type FolkId } from './state.ts'
import { hoists, keepOn, reached, stepOf } from './steps.ts'
import { save } from './story.ts'
import { people, residents, travellers } from './data/people.ts'
import { pitch } from './journey.ts'

// 住民の暮らし。昼は持ち場を回り、夜は家に入る。敵が近いと隠れる。
const want = {
  r: 0.26,
  tall: 1.6,
  climb: false,
  vault: false,
  swim: false,
  drop: 0.8,
  break: 3,
  most: 3000,
  within: 0.6,
}
// 管につながれた坑夫と、首だけの役人は、その場を動かない。
const still: ReadonlySet<FolkId> = new Set(['jost', 'clerk'])
const spots = new WeakMap<Game, Map<string, Post[]>>()
function spotsOf(g: Game, id: string, place: string) {
  let m = spots.get(g)
  if (!m) {
    spots.set(g, (m = new Map()))
    for (const p of g.site.posts)
      if (p.use === 'place') {
        const k = `${String(p.data?.['who'])}/${String(p.data?.['in'])}`
        m.set(k, [...(m.get(k) ?? []), p])
      }
  }
  return m.get(`${id}/${place}`) ?? []
}
// 始めに、住民をそれぞれの居場所へ置く。
export function settleFolk(g: Game) {
  for (const id of residents) {
    const f = g.state.folk[id]
    const [p] = spotsOf(g, id, f.place)
    if (p) Object.assign(f, { layer: p.layer, x: p.x, y: p.y, z: p.z, facing: p.turn ?? 0 })
    else f.place = 'away'
  }
  for (const id of travellers) if (!pitch(g, id, 0)) g.state.folk[id].place = 'away'
}
export function runFolk(g: Game) {
  const { state } = g,
    h = state.hero,
    hour = hourOf(state)
  for (const id of folkIds) {
    const f = state.folk[id]
    if (!f.alive || f.place === 'band') continue
    if (f.follow) {
      trail(g, f, id)
      continue
    }
    if (f.place === 'refuge') {
      const [p] = spotsOf(g, id, 'refuge')
      if (p && Math.hypot(f.x - p.x, f.y - p.y) > 20 && dist(f, h) > 30) arrive(g, f, 'refuge')
    }
    if (f.layer !== h.layer || dist(f, h) > 58) {
      // 見えない所では、その時刻の持ち場へ移しておく。
      if (state.tick % 90 === 0) arrive(g, f, f.place)
      continue
    }
    const threat = g.active.find(
      (o) =>
        o.dead === undefined && o.mind === 'chase' && dist(o, f) < 7 && Math.abs(o.z - f.z) < 2,
    )
    if (threat && !state.after) {
      f.scared = 5 * rate
      f.act = {
        name: 'cower',
        t: (f.act?.name === 'cower' ? f.act.t : 0) + 1,
        beat: [6, 9999, 6],
        struck: [],
      }
      f.facing = turnTo(f.facing, toward(threat, f), 0.1)
      f.vx = f.vy = 0
      continue
    }
    if (f.scared > 0) {
      f.scared--
      continue
    }
    if (f.act?.name === 'cower') delete f.act
    const p = post(g, f, hour)
    if (!p) continue
    const near = dist(f, h) < 2.4 && Math.abs(f.z - h.z) < 1
    if (still.has(id)) {
      // 動けない人は、向きも変えない。
      Object.assign(f, { x: p.x, y: p.y, z: p.z, facing: p.turn ?? 0, vx: 0, vy: 0 })
      continue
    }
    if (near) apart(g, f)
    // 近くに来た主人公には、しばらく足を止めて向き合う。
    if (dist(f, h) > 4) f.heed = 0
    else if (near && f.path && f.heed < 7 * rate) {
      f.heed++
      f.vx = f.vy = 0
      f.facing = turnTo(f.facing, toward(f, h), 0.12)
      continue
    }
    if (Math.hypot(f.x - p.x, f.y - p.y) < 0.45 && Math.abs(f.z - p.z) < 1) {
      f.vx = f.vy = 0
      // 持ち場には経路の終点より少し手前で着く。歩行中の印を残すと戸を閉められない。
      delete f.path
      delete f.goal
      const r = textOf(p, 'routine')
      if (r) f.routine = r
      else delete f.routine
      if (f.act?.name !== 'work')
        f.facing = turnTo(f.facing, near && !r ? toward(f, h) : (p.turn ?? 0), 0.09)
    } else {
      delete f.routine
      walk(g, f, p, 1.25)
    }
  }
}
// 主人公と重ならないように、住民の側が退く。
function apart(g: Game, f: Folk) {
  const h = g.state.hero,
    d = dist(f, h),
    gap = 0.85 - d
  if (gap <= 0) return
  const a = d > 0.01 ? toward(h, f) : f.facing
  f.x += Math.cos(a) * gap * 0.25
  f.y += Math.sin(a) * gap * 0.25
  g.space.push(f, 0.26, 1.6)
}
const evening = 18.4
const post = (g: Game, f: Folk, hour: number) => {
  if (f.spot) return g.site.posts.find((p) => p.id === f.spot)
  // 条件の付いた居場所は、満たす間だけ使う。
  const list = spotsOf(g, f.id, f.place).filter((p) => !p.when || g.space.on(p.when))
  if (!list.length) return undefined
  const night = hour >= evening || hour < 6.2
  const fit = list.filter((p) => !!p.data?.['night'] === night)
  const use = fit.length ? fit : list
  return use[Math.floor(hour / 2.3) % use.length]
}
function arrive(g: Game, f: Folk, place: string) {
  f.place = place
  const p = post(g, f, hourOf(g.state))
  if (!p) return
  Object.assign(f, { layer: p.layer, x: p.x, y: p.y, z: p.z, facing: p.turn ?? 0, vx: 0, vy: 0 })
  delete f.path
  delete f.goal
}
const stay = (_g: Game, f: Folk) => {
  f.vx = f.vy = 0
}
function trail(g: Game, f: Folk, id: FolkId) {
  const h = g.state.hero
  // 主人公が離れすぎると、最後に見た所で待つ。
  if (f.layer !== h.layer) {
    if (dist(f, h) < 14) Object.assign(f, { layer: h.layer, x: h.x, y: h.y, z: h.z })
    stay(g, f)
    return
  }
  const d = dist(f, h)
  if (d > 2.2 && d < 40) walk(g, f, h, d > 5 ? 4.1 : 2.3)
  else stay(g, f)
  // 五つの岩の外へ出れば助かる。
  if (g.flag('closing') && Math.hypot(f.x - 431, f.y - 233) > 72) {
    save(g, id)
    g.say(`${people[id].name}は都へ向かった`)
  }
}
export function walk(g: Game, f: Folk, to: Pos, speed: number) {
  const { space, router } = g
  if (!f.goal || dist(f.goal, to) > 1 || (!f.path && g.tick > f.plan)) {
    f.goal = { layer: to.layer, x: to.x, y: to.y, z: to.z }
    f.plan = g.tick + 60
    const path = router.find(f, to, want)
    if (path) f.path = path
    else delete f.path
  }
  const next = f.path?.[0]
  if (!next) {
    // 家具に寄せた持ち場へは、経路の終わりから最後の一歩で着く。
    const left = dist(f, to)
    if (left < 0.95 && Math.abs(f.z - to.z) < 0.5 && space.touch(f, to)) {
      const s = Math.min(1, 0.8 / rate / Math.max(left, 0.01))
      f.x += (to.x - f.x) * s
      f.y += (to.y - f.y) * s
      f.facing = turnTo(f.facing, toward(f, to), 0.1)
    }
    stay(g, f)
    return
  }
  if (reached(f, 0.3, next, f.path![1])) {
    f.path!.shift()
    if (!f.path!.length) delete f.path
    return
  }
  const a = toward(f, next)
  f.facing = turnTo(f.facing, a, 0.16)
  f.vx = Math.cos(a) * speed
  f.vy = Math.sin(a) * speed
  const was = { x: f.x, y: f.y }
  f.x += f.vx / rate
  f.y += f.vy / rate
  keepOn(space, f, was, next)
  if (space.push(f, 0.26, 1.6))
    for (const b of space.touched) {
      const d = barrier(g, b)
      if (d && !doorState(g, d).open && !doorState(g, d).boards)
        setDoor(g, d, true, 0.6, `folk/${f.id}`)
    }
  // 戸口の柱や開いた戸板の端につかえた時は、横へずれて、今いる所から道を選び直す。
  if (dist(f, was) < (speed / rate) * 0.3) {
    const side = a + (Math.floor(g.tick / 20) % 2 ? 1 : -1) * (Math.PI / 2)
    f.x += (Math.cos(side) * speed) / rate
    f.y += (Math.sin(side) * speed) / rate
    space.push(f, 0.26, 1.6)
    if (g.tick > f.plan) delete f.goal
  }
  const floor = space.stand(f.layer, f.x, f.y, f.z, stepOf(hoists(f, next)))
  f.z += clamp(floor - f.z, -0.2, 0.26)
}
// 夕方、帰宅した人から戸を閉める。夜が明けたら閉め直さない。
export function closeUp(g: Game) {
  if (g.tick % 45) return
  const { hero } = g.state,
    hour = hourOf(g.state)
  if (hour < evening && !isNight(g.state)) return
  const inside = g.site.room({ ...hero, z: hero.z + 0.2 })?.house
  for (const id of folkIds) {
    const f = g.state.folk[id]
    if (!f.alive || f.path || f.goal || f.follow || f.layer !== hero.layer) continue
    const room = g.site.room({ ...f, z: f.z + 0.2 })
    if (!room || inside === room.house) continue
    for (const d of room.house.doors)
      if (d.kind === 'door' && doorState(g, d).open) {
        const m = middle(d)
        if (dist(m, hero) <= 3) continue
        // 次の人がくぐる途中なら待つ。持ち場に着いた本人は戸板に重なる間だけ待つ。
        if (
          folkIds.some((who) => {
            const other = g.state.folk[who]
            return (
              other.alive &&
              other.layer === d.layer &&
              Math.abs(other.z - d.z) < want.tall &&
              (other === f ? inDoorway(d, other, want.r) : dist(other, m) < 0.8)
            )
          })
        )
          continue
        setDoor(g, d, false, 0.6, `folk/${id}`)
      }
  }
}
