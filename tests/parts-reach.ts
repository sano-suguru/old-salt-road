// oxlint-disable no-unsafe-type-assertion -- 使う機能だけを持つ代役を、地図の型として渡す。
import type { Part } from '../src/art/part.ts'
import { partOf, Site } from '../src/world/site.ts'
import { Space } from '../src/world/space.ts'
import { Router } from '../src/world/route.ts'
import type { Survey } from '../src/world/survey.ts'

// 部品を平らな地面に一つだけ置き、体を動かして届く所を調べる。
export type Spot = { x: number; y: number; z: number }
const unit = 0.12,
  radius = 0.28,
  rise = 0.5,
  tall = 1.7

export function stage(name: string, ground = 0, turn = 0) {
  const site = new Site(1, {
    land: { height: () => ground, water: () => -99, levels: {} },
    caves: [],
    lookAt: () => 0,
  } as unknown as Survey)
  site.house(name, name, 0, 0, { z: 0, turn })
  return new Space(site)
}
const key = (i: number, j: number, z: number) => `${i},${j},${Math.round(z * 4)}`
// from から歩いて届く点をすべて返す。段差は 0.5 m まで、落ちるのは drop まで。
export function reach(space: Space, from: Spot, wide = 12, drop = 0.5) {
  const seen = new Map<string, Spot>()
  const list: { i: number; j: number; z: number }[] = []
  const add = (i: number, j: number, z: number, jump = false) => {
    const x = i * unit,
      y = j * unit
    if (Math.abs(x) > wide || Math.abs(y) > wide) return
    const h = space.stand(0, x, y, z, rise)
    if (!jump && (h > z + rise + 1e-6 || h < z - drop - 1e-6)) return
    const k = key(i, j, h)
    if (seen.has(k) || !space.free(0, x, y, h, radius * 0.75, tall)) return
    // 四隅だけでなく、円として壁に触れないこと。
    const p = { layer: 0, x, y, z: h }
    if (space.push(p, radius, tall) && Math.hypot(p.x - x, p.y - y) > 0.06) return
    seen.set(k, { x, y, z: h })
    list.push({ i, j, z: h })
  }
  add(Math.round(from.x / unit), Math.round(from.y / unit), from.z)
  while (list.length) {
    const n = list.pop()!
    add(n.i + 1, n.j, n.z)
    add(n.i - 1, n.j, n.z)
    add(n.i, n.j + 1, n.z)
    add(n.i, n.j - 1, n.z)
    for (const c of space.site.climbs) {
      if (Math.hypot(c.x - n.i * unit, c.y - n.j * unit) > 0.9) continue
      const up = Math.abs(n.z - c.z0) < 0.5
      if (!up && Math.abs(n.z - c.z1) > 0.5) continue
      const to = up ? 0.75 : -0.7
      for (const side of [0, -0.25, 0.25])
        add(
          Math.round((c.x + Math.cos(c.turn) * to - Math.sin(c.turn) * side) / unit),
          Math.round((c.y + Math.sin(c.turn) * to + Math.cos(c.turn) * side) / unit),
          (up ? c.z1 : c.z0) + 0.1,
          true,
        )
    }
  }
  return [...seen.values()]
}
export const near = (spots: readonly Spot[], p: Spot, within: number) =>
  spots.some((s) => Math.hypot(s.x - p.x, s.y - p.y) < within && Math.abs(s.z - p.z) < 0.6)

// 地面の一点から、すべての部屋の中央と戸口の内外へ届くかを調べ、届かない所を名前で返す。
export function lost(name: string, from: Spot, skip: readonly string[] = [], ground = 0) {
  const p: Part = partOf(name),
    space = stage(name, ground),
    spots = reach(space, from)
  const out: string[] = []
  for (const r of p.rooms ?? []) if (r.tall < 2.45) out.push(`${r.name} の天井が低い`)
  for (const r of p.rooms ?? [])
    if (!skip.includes(r.name) && !near(spots, r, 0.9)) out.push(`部屋 ${r.name}`)
  ;(p.gaps ?? []).forEach((g, i) => {
    if (g.kind === 'window' || skip.includes(`${i}`)) return
    if (g.w < 0.95 || g.h < 2) out.push(`戸 ${i} が狭い`)
    for (const s of [1, -1]) {
      const at = {
        x: g.x + Math.cos(g.turn) * 0.55 * s,
        y: g.y + Math.sin(g.turn) * 0.55 * s,
        z: g.z,
      }
      if (!near(spots, at, 0.3)) out.push(`戸 ${i} の${s > 0 ? '外' : '内'}`)
    }
  })
  for (const n of p.nooks ?? [])
    if (!n.use && !near(spots, n, 1))
      out.push(`置き場 ${n.room} ${n.x.toFixed(1)},${n.y.toFixed(1)}`)
  return out
}
// 台や橋の端から端まで歩けるか。
export const across = (name: string, a: Spot, b: Spot, ground = -4) =>
  near(reach(stage(name, ground), a), b, 0.4)
// ゲーム中の経路探しでも、向きを変えて置いた家の各部屋へ行けるか。
export function unrouted(name: string, from: Spot, turn = 0.35, ground = 0) {
  const space = stage(name, ground, turn),
    router = new Router(space),
    c = Math.cos(turn),
    s = Math.sin(turn)
  const at = (p: Spot) => ({ layer: 0, x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z })
  const out: string[] = []
  for (const r of partOf(name).rooms ?? []) {
    const to = at(r),
      path = router.find(at(from), to, { r: 0.28, tall: 1.7, climb: true, most: 20000 }),
      end = path?.at(-1)
    if (!end || Math.hypot(end.x - to.x, end.y - to.y) > 1.3 || Math.abs(end.z - to.z) > 0.8)
      out.push(r.name)
  }
  return out
}
