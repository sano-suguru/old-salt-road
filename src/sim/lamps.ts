import { clamp } from '../core/math.ts'
import type { Pos } from '../world/site.ts'
import { itemOf } from './data/items.ts'
import { carrier } from './elsa.ts'
import type { Game, Lamp } from './game.ts'
import { hourOf, type Stack } from './state.ts'

// 灯っている灯り。視界、見つかりやすさ、敵の好き嫌い、画面の光が同じ並びを使う。
const far = 34
// 置いてある灯りに火があるか。fires は手で点けたか消した結果で、消える時刻を持つ。
export function burns(g: Game, item: number, kind: string) {
  if (kind === 'blood' && g.state.ending === 'stop') return false
  const until = g.state.fires[item]
  if (until !== undefined) return until > g.state.time
  return kind === 'blood' || kind === 'sky' || !!g.item(item)?.lit
}
export const daylight = (hour: number) => {
  const h = ((hour % 24) + 24) % 24,
    t = clamp(Math.min(h - 5, 20 - h) / 2)
  return t * t * (3 - 2 * t)
}
// 手に持つ灯りの、火の種類と強さ。燃え尽きる前は小さくなる。
export function shine(s: Stack | undefined) {
  if (!s) return undefined
  const l = itemOf(s.id).light
  if (!l || (s.wear ?? 1) <= 0) return undefined
  const low = clamp((s.wear ?? 1) * 8, 0.45)
  return { ...l, power: l.power * low, blood: !!s.blood }
}
// 壁や床の縁に寄った時、灯りを持つ手だけが外へ出ると部屋中の光が遮られるので、体の内側へ寄せる。
function reachOf(g: Game, side: number) {
  const { hero: h } = g.state,
    most = 0.35
  if (!h.layer) return most
  const cave = g.site.cave(h.layer)!
  for (let r = most; r > 0; r -= 0.05)
    if (cave.open(h.x + Math.cos(side) * r, h.y + Math.sin(side) * r) < -0.08) return r
  return 0
}
// 血を汲む塔の光。夜が明けると血の引く上から順に消え、日が暮れると下から満ちる。
export function ebb(hour: number, height: number) {
  const up = clamp(height / 17),
    out = clamp(((hour - 5) / 0.6) * 1.8 - (1 - up) * 0.8),
    back = clamp((hour - 18) * 1.8 - up * 0.8)
  return hour < 5 ? 1 : 1 - 0.85 * (hour < 12 ? out : 1 - back)
}
const risesAtNight = new Set(['bloodTower', 'tapFull', 'tapTaut', 'bloodSpring'])
export function gather(g: Game) {
  const { hero } = g.state,
    out: Lamp[] = []
  for (const i of g.glowsNear(hero, far)) {
    const s = g.site.glows[i]!
    if (!s.power && !s.flame) continue
    const dx = s.x - hero.x,
      dy = s.y - hero.y
    if (Math.abs(dx) > far || Math.abs(dy) > far) continue
    if (!g.space.alive(s) || !burns(g, s.item, s.kind)) continue
    if (Math.hypot(dx, dy) > far) continue
    const item = g.item(s.item),
      tide =
        item && !s.layer && risesAtNight.has(item.part) ? ebb(hourOf(g.state), s.z - item.z) : 1
    out.push({
      layer: s.layer,
      x: s.x,
      y: s.y,
      z: s.z,
      kind: s.kind,
      power: s.power * tide,
      reach: s.reach,
      flame: s.flame ?? 0,
      item: s.item,
    })
  }
  const mine = shine(hero.left)
  if (mine && hero.left?.loaded !== false && hero.dead === undefined) {
    const side = hero.facing - 1.2,
      arm = reachOf(g, side)
    out.unshift({
      layer: hero.layer,
      x: hero.x + Math.cos(side) * arm,
      y: hero.y + Math.sin(side) * arm,
      z: hero.z + (hero.crouch ? 0.95 : 1.45),
      kind: mine.blood ? 'blood' : mine.held,
      power: mine.power,
      reach: mine.reach,
      flame: 0,
      by: 'hero',
    })
  }
  // 神の血を塗った刃も、弱く光る。
  if (hero.right?.coat && hero.dead === undefined)
    out.push({
      layer: hero.layer,
      x: hero.x + Math.cos(hero.facing + 0.9) * 0.45,
      y: hero.y + Math.sin(hero.facing + 0.9) * 0.45,
      z: hero.z + 0.9,
      kind: 'blood',
      power: 0.42,
      reach: 3.2,
      flame: 0,
      by: 'coat',
    })
  for (const d of g.state.drops) {
    if (!d.lit || d.layer !== hero.layer) continue
    const l = shine(d.stack)
    if (l)
      out.push({
        layer: d.layer,
        x: d.x,
        y: d.y,
        z: d.z + 0.35,
        kind: l.blood ? 'blood' : l.held,
        power: l.power,
        reach: l.reach,
        flame: 0.3,
        by: `drop${d.id}`,
      })
  }
  const elsa = carrier(g)
  if (elsa && elsa.layer === hero.layer)
    out.push({
      layer: elsa.layer,
      x: elsa.x - Math.cos(elsa.facing) * 0.3,
      y: elsa.y - Math.sin(elsa.facing) * 0.3,
      z: elsa.z + 0.8,
      kind: 'lantern',
      power: 1.1,
      reach: 5.5,
      flame: 0,
      by: 'elsa',
    })
  for (const b of g.state.blazes)
    if (b.layer === hero.layer)
      out.push({
        layer: b.layer,
        x: b.x,
        y: b.y,
        z: b.z + 0.4,
        kind: 'blaze',
        power: 1.7,
        reach: 5 + b.r * 3,
        flame: b.r,
      })
  for (const b of g.state.built)
    if (
      b.kind === 'fire' &&
      b.layer === hero.layer &&
      (g.state.fires[`b${b.id}`] ?? 0) > g.state.time
    )
      out.push({
        layer: b.layer,
        x: b.x,
        y: b.y,
        z: b.z + 0.7,
        kind: 'fire',
        power: 1.9,
        reach: 7,
        flame: 0.5,
        by: `built${b.id}`,
      })
  // 鬼火は、音に寄るほど明るくなり、集まった所にいる者を照らし出す。
  for (const f of g.active) {
    const lit = f.kind === 'wisp' && f.dead === undefined ? (f.form['lit'] ?? 0.4) : 0
    if (lit > 0.03)
      out.push({
        layer: f.layer,
        x: f.x,
        y: f.y,
        z: f.z + 1.2,
        kind: 'wisp',
        power: lit * 0.55,
        reach: 3 + lit * 3,
        flame: 0,
        by: f.id,
      })
  }
  for (const f of g.active)
    if (f.burning)
      out.push({
        layer: f.layer,
        x: f.x,
        y: f.y,
        z: f.z + 1,
        kind: 'blaze',
        power: 1.3,
        reach: 6,
        flame: 0.5,
        by: f.id,
      })
  g.lamps = out
}
// その場所の明るさ（0〜1）。壁を隔てた灯りは数えない。
export function lightAt(g: Game, p: Pos) {
  const room = g.site.room({ layer: p.layer, x: p.x, y: p.y, z: p.z + 0.2 })
  let v = p.layer ? 0.02 : 0.1 + 0.9 * daylight(hourOf(g.state)) * (room ? 0.35 : 1)
  for (const l of g.lamps) {
    if (l.layer !== p.layer || Math.abs(l.z - p.z) > 4) continue
    const dx = l.x - p.x,
      dy = l.y - p.y
    if (Math.abs(dx) > l.reach || Math.abs(dy) > l.reach) continue
    const d = Math.hypot(dx, dy)
    if (d > l.reach) continue
    const s = l.power * (1 - d / l.reach) ** 1.4
    if (s < 0.04) continue
    if (
      l.by !== 'hero' &&
      d > 0.6 &&
      g.space.ray(p.layer, l, { x: p.x, y: p.y, z: p.z + 1.2 }) < 0.93
    )
      continue
    v += s * 0.6
  }
  return Math.min(1, v)
}
