import { dist } from '../core/math.ts'
import { dry } from '../world/land.ts'
import { stakesOf, waveKinds } from './clock.ts'
import { foeOf } from './data/foes.ts'
import { doorState, middle } from './doors.ts'
import { vigil } from './foes/vigil.ts'
import { spawn } from './foes/spawn.ts'
import type { Game } from './game.ts'
import { folkIds, hourOf, isNight, nightOf, rate, type FolkId } from './state.ts'

// 夜に別の土地から流れてくる者と、住民の夜の結果。
export function waves(g: Game) {
  const { state } = g,
    { hero, night } = state
  while (night.waves.length && night.waves[0]!.at <= state.time) {
    const w = night.waves.shift()!
    // 花の咲いている丘と、別の大きな出来事の中には流れ込まない。
    if (vigil(g)) continue
    const blooming = state.region === 'flower' && !g.flag('flowerSpoilt')
    if (hero.layer || blooming || g.flag('calm') > state.time || state.after) continue
    const kinds = waveKinds(state.region, w.kind),
      r = g.random('wave')
    let from = w.from
    for (let i = 0; i < w.n; i++) {
      const kind =
        w.kind === 'horde' ? kinds[r.int(kinds.length)]! : kinds[(night.day + i) % kinds.length]!
      const p = outskirts(g, kind, from + (r() - 0.5) * 0.7)
      if (!p) continue
      ;({ from } = p)
      const f = spawn(g, kind, p, {
        passing: true,
        mind: 'wander',
        aware: 0.3,
        band: `night${night.day}`,
        ...(foeOf(kind).size === 'air' ? { aloft: 9 } : {}),
      })
      f.seen = { layer: hero.layer, x: hero.x, y: hero.y, z: hero.z, t: g.tick }
      if (w.kind === 'few') f.mind = 'wary'
      f.since = g.tick
    }
    if (w.kind === 'horde')
      g.sound(
        'moan',
        { ...hero, x: hero.x + Math.cos(from) * 38, y: hero.y + Math.sin(from) * 38 },
        0,
        { who: 'horde', far: 60 },
      )
  }
}
// 主人公から見えない、歩いて来られる場所。
function outskirts(g: Game, kind: string, from: number) {
  const { hero } = g.state,
    d = foeOf(kind),
    r = g.random('outskirts')
  for (let i = 0; i < 14; i++) {
    const a = from + (i > 6 ? (r() - 0.5) * 5 : (r() - 0.5) * 0.9),
      s = 40 + r() * 12,
      x = hero.x + Math.cos(a) * s,
      y = hero.y + Math.sin(a) * s
    if (x < 8 || y < 8 || x > 1528 || y > 1016) continue
    const z = g.space.ground(0, x, y),
      wet = g.space.water(0, x, y)
    if (wet !== dry && wet - z > (d.swim ? 9 : 0.5)) continue
    if (d.size !== 'air' && !g.space.free(0, x, y, z, d.r)) continue
    if (d.size !== 'air' && d.size !== 'small') {
      const path = g.router.find({ layer: 0, x, y, z }, hero, {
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
      if (!path) continue
    }
    return { layer: 0, x, y, z, turn: a + Math.PI, from: a }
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
