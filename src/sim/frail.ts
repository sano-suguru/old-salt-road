import type { Frail, Pos } from '../world/site.ts'
import { foeOf } from './data/foes.ts'
import { near as close, type Game } from './game.ts'
import { scatter } from './smash.ts'
import { harmBuilt } from './works.ts'

// 傷んだ床と細い橋。乗った重さが積もり、軋み、ひび、抜け落ちの順に進む。傷みは戻らない。
const most = 45
const key = (f: Frail) => `strain/${f.id}`
const fallen = (g: Game, f: Frail) => (f.split ? g.space.gone.has(f.split.id) : g.flag(f.id) > 0)
const over = (f: Frail, p: Pos) => {
  if (p.layer !== f.layer || Math.abs(p.z - f.z) > 0.7) return false
  const dx = p.x - f.x,
    dy = p.y - f.y,
    c = Math.cos(f.turn),
    s = Math.sin(f.turn)
  return Math.abs(dx * c + dy * s) < f.r && Math.abs(dy * c - dx * s) < (f.split ? f.r : 1.3)
}
// 1 tick に掛かる重さ。人は橋を傷めず、しゃがむか止まれば床も傷めない。
const heroWeight = (g: Game) => {
  const h = g.state.hero
  return h.crouch || h.speed < 0.3 ? 0 : h.running ? 4 : 1
}
const weightOf = (kind: string, moving: boolean) => {
  const { size } = foeOf(kind)
  if (size === 'large' || size === 'boss') return moving ? 1.4 : 0.4
  return size === 'human' && moving ? 0.5 : 0
}
export function strain(g: Game, f: Frail, by: number) {
  if (by <= 0 || fallen(g, f)) return
  const was = g.flag(key(f)),
    now = was + by,
    p = { layer: f.layer, x: f.x, y: f.y, z: f.z },
    near = close(g.state.hero, p, 9, 5)
  g.state.flags[key(f)] = now
  if (was === 0) {
    g.sound('creak', p, 8, { stuff: 'wood' })
    if (near) g.say(f.split ? '床板が沈む。重みを掛け続けると抜ける' : '橋の桁が、重さで軋んだ')
  }
  if (was < most / 2 && now >= most / 2) {
    if (f.split) g.remove(f.whole.id)
    g.sound('crack', p, 12, { stuff: 'wood' })
    if (near) g.say(f.split ? '床板にひびが走った' : '橋の桁にひびが走った')
  } else if (Math.floor(was / 9) !== Math.floor(now / 9)) g.sound('creak', p, 7, { stuff: 'wood' })
  if (now < most) return
  if (f.split) {
    // 踏み抜くと身構えられない。同じ高さから飛び降りるより強く打つ。
    if (over(f, g.state.hero)) g.state.hero.vz = -4.5
    g.remove(f.whole.id)
    g.remove(f.split.id)
  } else g.set(f.id)
  g.sound('collapse', p, 30, { stuff: 'wood' })
  if (near) {
    g.news.push({ kind: 'shake', force: 0.7, long: 14 })
    g.say(f.split ? '床が抜けた' : '橋が落ちた')
  }
}
export function runFrail(g: Game) {
  const h = g.state.hero
  for (const f of g.site.frail) {
    if (f.layer !== h.layer || Math.abs(f.x - h.x) > 60 || Math.abs(f.y - h.y) > 60) continue
    if (fallen(g, f)) continue
    let sum = f.split && h.dead === undefined && over(f, h) ? heroWeight(g) : 0
    for (const o of g.active)
      if (o.dead === undefined && !o.aloft && !o.form['hidden'] && over(f, o)) {
        const w = weightOf(o.kind, Math.hypot(o.vx, o.vy) > 0.4)
        // 細い橋は、人の重さでは傷まない。
        if (f.split || w > 0.5 || foeOf(o.kind).size === 'large') sum += w
      }
    strain(g, f, sum)
  }
}
// 大きな一撃や、地の下から突き上げる力。床、橋、家具、建てた物をまとめて壊す。
export function wreck(g: Game, p: Pos, r: number, force: number) {
  scatter(g, p, r, force * 2)
  for (const f of g.site.frail)
    if (
      f.layer === p.layer &&
      Math.abs(f.z - p.z) < 1.6 &&
      Math.hypot(f.x - p.x, f.y - p.y) < f.r + r
    )
      strain(g, f, force)
  for (const b of g.state.built.slice())
    if (
      b.layer === p.layer &&
      Math.abs(b.z - p.z) < 1.6 &&
      Math.hypot(b.x - p.x, b.y - p.y) < r + 0.6
    )
      harmBuilt(g, b, force)
}
