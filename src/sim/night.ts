import { dist } from '../core/math.ts'
import { dry } from '../world/land.ts'
import type { Pos } from '../world/site.ts'
import { stakesOf, waveKinds } from './clock.ts'
import { foeOf, type FoeDef } from './data/foes.ts'
import { doorState, middle } from './doors.ts'
import { at, beset, houseAt, leak, porch } from './foes/doorstep.ts'
import { firstNight, vigil } from './foes/vigil.ts'
import { spawn } from './foes/spawn.ts'
import type { Game } from './game.ts'
import { folkIds, hourOf, isNight, nightOf, rate, type FolkId } from './state.ts'

// 血の泉は、最初の鼓動とともに湧き、夜が明けると底まで引く。
function wells(g: Game) {
  const up = vigil(g) ? 1 : 0
  if (g.flag('wellsUp') === up) return
  g.set('wellsUp', up)
  for (const p of g.site.posts)
    if (p.data?.['tide'] && dist(p, g.state.hero) < 30) g.sound('gurgle', p, 0, { far: 30 })
}
// 夜に土地を通り抜ける者。主人公の居場所は知らず、家の前や灯りのそばを通る道を歩く。
export function waves(g: Game) {
  const { state } = g,
    { hero, night } = state
  wells(g)
  // 遠くへ行った者は動かないので、道の途中に残さない。
  if (g.tick % 60 === 0)
    for (const f of state.foes)
      if (f.band === `night${night.day}` && f.dead === undefined && dist(f, hero) > 64)
        f.hidden = true
  while (night.waves.length && night.waves[0]!.at <= state.time) {
    const w = night.waves.shift()!
    if (firstNight(g)) continue
    // 花の咲いている丘と、別の大きな出来事の中は通らない。
    const blooming = state.region === 'flower' && !g.flag('flowerSpoilt')
    if (hero.layer || blooming || g.flag('calm') > state.time || state.after) continue
    // 途中でこの土地へ来た者には、過ぎた分をまとめて来させない。
    if (state.time > w.at + 0.7 && !hero.asleep) continue
    const kinds = waveKinds(state.region, w.kind),
      r = g.random('wave'),
      door = hero.asleep && leak(g)
    // 灯りも匂いも漏れない家で眠っていれば、前を通る者は気づかない。
    if (hero.asleep && houseAt(g, hero) && !door) continue
    const way = course(g, w.kind === 'horde' ? 'walker' : kinds[night.day % kinds.length]!, w.from)
    if (!way) continue
    for (let i = 0; i < w.n; i++) {
      const kind =
        w.kind === 'horde' ? kinds[r.int(kinds.length)]! : kinds[(night.day + i) % kinds.length]!
      const p = beside(g, kind, way[0]!, w.n > 1 ? 1 + w.n * 0.22 : 0)
      if (!p) continue
      const air = foeOf(kind).size === 'air',
        rounds = way.slice(1).map(({ x, y }) => ({ x, y }))
      const f = spawn(g, kind, p, {
        passing: true,
        mind: 'wander',
        band: `night${night.day}`,
        rounds,
        ...(air ? { aloft: 9 } : {}),
      })
      // 空を飛ぶ者は、通り道の上を回る。
      if (air) Object.assign(f.home, rounds[0])
      if (!hero.asleep) continue
      if (door && foeOf(kind).size === 'human' && !air) beset(g, f, door)
      else {
        // 野宿は、通りかかった者に見つかる。
        const near = beside(g, kind, hero, 9)
        if (near)
          Object.assign(f, near, { mind: 'wary', aware: 0.6, seen: { ...at(g), t: g.tick } })
      }
      break
    }
    if (w.kind === 'horde') g.sound('moan', way[0]!, 0, { who: 'horde', far: 70 })
  }
}
type Spot = { layer: number; x: number; y: number; z: number }
const open = (g: Game, d: FoeDef, x: number, y: number): Spot | undefined => {
  if (x < 8 || y < 8 || x > 1528 || y > 1016) return undefined
  const z = g.space.ground(0, x, y),
    wet = g.space.water(0, x, y)
  if (wet !== dry && wet - z > (d.swim ? 9 : 0.5)) return undefined
  if (d.size !== 'air' && !g.space.free(0, x, y, z, d.r)) return undefined
  return { layer: 0, x, y, z }
}
const beside = (g: Game, kind: string, p: Pos, wide: number) => {
  const r = g.random('outskirts')
  for (let i = 0; i < 8; i++) {
    const a = r() * 6.28,
      s = wide * (0.4 + r() * 0.6),
      q = open(g, foeOf(kind), p.x + Math.cos(a) * s, p.y + Math.sin(a) * s)
    if (q) return q
  }
  return undefined
}
// 見えない所から入り、家の戸口や灯りのそばを通って、反対側へ抜ける道。
function course(g: Game, kind: string, from: number): Spot[] | undefined {
  const start = outskirts(g, kind, from)
  if (!start) return undefined
  const { hero } = g.state,
    r = g.random('outskirts'),
    end = outskirts(g, kind, start.from + Math.PI) ?? start,
    d = foeOf(kind),
    along = (p: { x: number; y: number }) =>
      (p.x - start.x) * (end.x - start.x) + (p.y - start.y) * (end.y - start.y)
  const spots = [
    ...g.site.doors.flatMap((o) => (!o.layer && dist(o, hero) < 30 ? (porch(g, o) ?? []) : [])),
    ...g.lamps.filter((l) => !l.layer && !l.by && l.kind !== 'window' && dist(l, hero) < 26),
  ].filter((p) => dist(p, start) > 8)
  const via: Spot[] = []
  for (let i = 0; i < 5 && via.length < 2 && spots.length; i++) {
    const p = spots.splice(r.int(spots.length), 1)[0]!,
      a = r() * 6.28,
      q = open(g, d, p.x + Math.cos(a) * 1.2, p.y + Math.sin(a) * 1.2)
    if (q && (d.size === 'air' || path(g, d, start, q))) via.push(q)
  }
  // 家も灯りもない所では、少し離れた所を通り過ぎる。
  if (!via.length) {
    const side = start.from + (r() < 0.5 ? 1 : -1) * (Math.PI / 2),
      s = 6 + r() * 9,
      q = open(g, d, hero.x + Math.cos(side) * s, hero.y + Math.sin(side) * s)
    if (q) via.push(q)
  }
  return [start, ...via.toSorted((a, b) => along(a) - along(b)), end]
}
const path = (g: Game, d: FoeDef, a: Spot, b: Spot) => {
  const end = g.router
    .find(a, b, {
      r: d.r,
      tall: 1.8,
      climb: !!d.climb,
      vault: true,
      swim: !!d.swim,
      drop: 3,
      break: 1,
      most: 9000,
      within: 2,
    })
    ?.at(-1)
  return !!end && dist(end, b) < 3
}
// 主人公から見えない、歩いて来られる場所。
function outskirts(g: Game, kind: string, from: number) {
  const { hero } = g.state,
    d = foeOf(kind),
    r = g.random('outskirts')
  for (let i = 0; i < 14; i++) {
    const a = from + (i > 6 ? (r() - 0.5) * 5 : (r() - 0.5) * 0.9),
      s = 34 + r() * 8,
      p = open(g, d, hero.x + Math.cos(a) * s, hero.y + Math.sin(a) * s)
    if (!p) continue
    if (d.size !== 'air' && d.size !== 'small') {
      const way = g.router.find(p, hero, {
        r: d.r,
        tall: 1.8,
        climb: !!d.climb,
        vault: true,
        swim: !!d.swim,
        drop: 3,
        break: 9,
        most: 9000,
        within: 6,
      })
      if (!way) continue
    }
    return { ...p, from: a }
  }
  return undefined
}
export const guardMost = 1
// 朝になった時に、夜の結果をまとめて決める。
export function dawn(g: Game) {
  const { state } = g,
    night = nightOf(state)
  if (hourOf(state) < 5.6 || hourOf(state) >= 11 || g.flag('dawn') === night + 1) return
  g.set('dawn', night + 1)
  if (night < 1 || state.after) {
    state.night.guard = []
    return
  }
  const r = g.random('folk'),
    risk = { quiet: 0.02, few: 0.12, horde: 0.3 }[state.night.kind] + stakesOf(g) * 0.04
  let lost = 0
  for (const id of folkIds) {
    const f = state.folk[id]
    if (!f.alive || f.place !== 'home') continue
    let v = risk
    if (state.night.guard.includes(id)) v *= 0.08
    v *= 1 - Math.min(0.6, boardsOf(g, id) * 0.12)
    if (id === 'till') v *= 0.5
    if (r() >= v || lost) continue
    lost++
    lose(g, id)
  }
  state.night.guard = []
}
export function boardsOf(g: Game, id: FolkId) {
  const p = homeOf(g, id)
  if (!p) return 0
  const room = g.site.room({ ...p, z: p.z + 0.3 })
  return room
    ? room.house.doors.reduce(
        (n, d) =>
          n + (d.kind === 'window' || d.kind === 'door' ? Math.min(2, doorState(g, d).boards) : 0),
        0,
      )
    : 0
}
// 住んでいる家。夜に寝る所で決める。
export const homeOf = (g: Game, id: FolkId) => {
  const list = g.site.posts.filter(
    (p) => p.use === 'place' && p.data?.['who'] === id && p.data['in'] === 'home',
  )
  return list.find((p) => p.data?.['night']) ?? list[0]
}
export function lose(g: Game, id: FolkId) {
  const f = g.state.folk[id]
  f.alive = false
  f.died = g.state.time
  g.set(`lost/${id}`, 1)
  // 子どもの姿の敵は作らない。ティルは朝に姿がなく、戻らない。血に根を張った者と、首だけの者も起き上がらない。
  if (id === 'till' || id === 'buyer' || id === 'clerk') return
  // 本人と分かる姿で、住んでいた所に起き上がる。
  const p = homeOf(g, id) ?? f
  spawn(
    g,
    'walker',
    { layer: p.layer, x: p.x, y: p.y, z: p.z },
    { who: id, risen: 1, hp: 80, band: 'folk' },
  )
}
// 夜の間に鳴る、来訪の気配。静かな夜だけに起こす。
export function omens(g: Game) {
  const { state } = g,
    { hero } = state
  if (!isNight(state) || state.night.kind !== 'quiet' || state.tick % (6 * rate)) return
  const r = g.random('omen')
  if (r() > 0.05) return
  const room = g.site.room({ ...hero, z: hero.z + 0.2 })
  if (room) {
    const doors = room.house.doors.filter((d) => dist(d, hero) < 9 && !doorState(g, d).open)
    if (doors.length) {
      const m = middle(r.pick(doors))
      g.sound(r() < 0.5 ? 'pound' : 'creak', m, 0, { far: 14, stuff: 'wood', vary: 0.1 })
      return
    }
  }
  const a = r() * 6.28
  g.sound(
    r.pick(['whisper', 'step', 'sob', 'creak'] as const),
    { ...hero, x: hero.x + Math.cos(a) * 11, y: hero.y + Math.sin(a) * 11 },
    0,
    { far: 15, who: 'walker', stuff: 'earth' },
  )
}
