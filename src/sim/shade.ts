import { dist, toward, wrap } from '../core/math.ts'
import { rng } from '../core/rng.ts'
import type { Door, Pos } from '../world/site.ts'
import { doorState, middle } from './doors.ts'
import type { Game } from './game.ts'
import { folkIds, hourOf, rate } from './state.ts'
import { homeOf } from './night.ts'

// 誰もいない家の窓を横切る影と、墓地に立つ人影。見えるだけで、触れることも襲うこともない。
// 起きるかどうかは所ごとに決めておき、起きなかった所も一度きりで使い終える。
export type Shade = { id: string; kind: 'cross' | 'stop' | 'stand'; since: number }
export const crossing = 2.6 * rate
export const lasts = { cross: crossing, stop: crossing * 2.4, stand: 14 * rate } as const
// 続けて起きると慣れるので、次まで間を空ける（時間）。
const apart = 5
// 初めのカメラが見下ろしてくる向き。回した時は、見えない窓が選ばれる事もある。
const viewed = 1.05
export function outcome(seed: number, id: string, window: boolean): Shade['kind'] | undefined {
  const r = rng(seed, `shade/${id}`)()
  if (r < 0.4) return undefined
  return window ? (r < 0.82 ? 'cross' : 'stop') : 'stand'
}
// 画面に正面が映る窓。軒の低い側は屋根で隠れるので、妻の側か、屋根裏でない階が上にある窓だけを使う。
export function gazes(d: Door) {
  const { house } = d
  if (d.kind !== 'window' || !house) return false
  const nx = -Math.sin(d.turn),
    ny = Math.cos(d.turn),
    side = nx * Math.cos(house.item.turn) + ny * Math.sin(house.item.turn)
  return (
    nx * Math.cos(viewed) + ny * Math.sin(viewed) > 0.35 &&
    (Math.abs(side) > 0.9 || house.rooms.some((r) => r.z > d.z + 1.4 && r.tall < 4))
  )
}
// 窓の外の側から見えているか。
function faces(d: Door, h: Pos) {
  const m = middle(d)
  return -Math.sin(d.turn) * (h.x - m.x) + Math.cos(d.turn) * (h.y - m.y) > dist(m, h) * 0.55
}
export function shade(g: Game) {
  const { state } = g,
    h = state.hero,
    now = state.shade
  if (now) {
    const p = where(g, now),
      left = g.tick - now.since > lasts[now.kind],
      close = !p || h.layer !== p.layer || dist(p, h) < (now.kind === 'stand' ? 7.5 : 2.6)
    // 人影は、目を離した間にいなくなる。
    const away = now.kind === 'stand' && !!p && Math.abs(wrap(toward(h, p) - h.facing)) > 1.4
    if (left || close || away) delete state.shade
    return
  }
  if (
    g.tick % 10 ||
    h.layer ||
    h.dead !== undefined ||
    h.asleep ||
    state.after ||
    state.time < g.flag('shadeNext') ||
    g.active.some((f) => f.dead === undefined && f.mind === 'chase' && dist(f, h) < 30) ||
    g.site.room({ ...h, z: h.z + 0.2 })
  )
    return
  const seen = (p: Pos, lo: number, hi: number) => {
    const d = dist(p, h)
    return d > lo && d < hi && Math.abs(wrap(toward(h, p) - h.facing)) < 0.6
  }
  const begin = (id: string, window: boolean) => {
    const kind = outcome(state.seed, id, window)
    state.flags[`shade/${id}`] = 1
    if (!kind) return
    state.flags['shadeNext'] = state.time + apart
    state.shade = { id, kind, since: g.tick }
    const p = where(g, state.shade)!
    if (window) g.sound('step', p, 0, { far: 13, stuff: 'wood', vary: 0.2 })
  }
  for (const p of g.site.posts)
    if (
      p.use === 'shade' &&
      !g.flag(`shade/${p.id}`) &&
      (!p.when || g.space.on(p.when)) &&
      seen(p, 10, 17) &&
      // 画面の上下は左右より狭いので、映る所まで近づいてから立たせる。
      Math.abs((p.x - h.x) * Math.cos(viewed) + (p.y - h.y) * Math.sin(viewed)) < 10.5 &&
      g.space.ray(0, { ...h, z: h.z + 1.5 }, { ...p, z: p.z + 1.2 }) >= 1
    ) {
      begin(p.id, false)
      return
    }
  // 窓の灯りは、暗い時でなければ影が読めない。
  const hour = hourOf(state)
  if (hour > 6 && hour < 18) return
  for (const house of g.site.houses) {
    if (house.item.layer || Math.hypot(house.item.x - h.x, house.item.y - h.y) > 24) continue
    if (g.flag(`shade/h${house.id}`) || lived(g, house.id)) continue
    const d = house.doors.find(
      (w) =>
        gazes(w) &&
        g.site.shown(w) &&
        !doorState(g, w).boards &&
        doorState(g, w).hp > 0 &&
        seen(middle(w), 4, 10) &&
        faces(w, h),
    )
    if (!d) continue
    begin(`h${house.id}`, true)
    if (state.shade) state.flags['shadeDoor'] = g.site.doors.indexOf(d)
    return
  }
}
const lived = (g: Game, id: number) =>
  folkIds.some((who) => {
    const f = g.state.folk[who],
      p = f.alive && f.place === 'home' ? homeOf(g, who) : undefined
    return p && g.site.room({ ...p, z: p.z + 0.3 })?.house.id === id
  })
export const shadeDoor = (g: Game) => g.site.doors[g.flag('shadeDoor')]
export function where(g: Game, s: Shade): Pos | undefined {
  if (s.kind === 'stand') return g.site.posts.find((p) => p.id === s.id)
  const d = shadeDoor(g)
  return d && middle(d)
}
// 影が窓のどこにいるか。-1 から 1 で、窓枠の外にいる間は1を超える。
export function across(s: Shade, tick: number) {
  const t = (tick - s.since) / crossing
  if (s.kind === 'cross') return -1.3 + 2.6 * t
  // 真ん中で止まり、しばらく外を向いてから、灯りごと消える。
  return Math.min(0, -1.3 + 2.6 * t)
}
