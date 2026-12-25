// oxlint-disable no-unsafe-type-assertion -- 使う機能だけを持つ代役を、地図の型として渡す。
import type { Part } from '../src/art/part.ts'
import { Site, partOf } from '../src/world/site.ts'
import { Space, climbStep } from '../src/world/space.ts'
import type { Survey } from '../src/world/survey.ts'

// 平らな地面に部品を一つだけ置き、主人公と同じ体の太さと段差で歩ける所を広げる。
const flat = {
  land: { height: () => 0, water: () => -1e9, soil: () => 0, levels: {} },
  caves: [],
  lookAt: () => 0,
} as unknown as Survey
export type Spot = { x: number; y: number; z: number }
const unit = 0.15,
  r = 0.28,
  tall = 1.7

export function stage(name: string, turn = 0) {
  const site = new Site(1, flat),
    x = 100.3,
    y = 100.1
  site.put(name, x, y, { turn })
  const space = new Space(site),
    part: Part = partOf(name),
    c = Math.cos(turn),
    s = Math.sin(turn)
  const at = (p: Spot) => ({ x: x + p.x * c - p.y * s, y: y + p.x * s + p.y * c, z: p.z })
  return { site, space, part, at }
}
// from から歩いて行ける所。梯子は climbs でつなぐ。
export function reach(name: string, from: readonly Spot[], turn = 0) {
  const { site, space, part, at } = stage(name, turn)
  const seen = new Set<string>(),
    all: Spot[] = [],
    todo: Spot[] = []
  const add = (p: Spot) => {
    const i = Math.round(p.x / unit),
      j = Math.round(p.y / unit),
      q = { x: i * unit, y: j * unit, z: p.z }
    if (Math.hypot(q.x - 100.3, q.y - 100.1) > 16) return
    q.z = space.stand(0, q.x, q.y, p.z)
    if (p.z - q.z > climbStep || !space.free(0, q.x, q.y, q.z, r, tall)) return
    const k = `${i},${j},${Math.round(q.z / 0.6)}`
    if (seen.has(k)) return
    seen.add(k)
    all.push(q)
    todo.push(q)
  }
  for (const p of from) add(at(p))
  while (todo.length) {
    const p = todo.pop()!
    add({ ...p, x: p.x + unit })
    add({ ...p, x: p.x - unit })
    add({ ...p, y: p.y + unit })
    add({ ...p, y: p.y - unit })
    for (const v of site.climbs) {
      if (Math.hypot(v.x - p.x, v.y - p.y) > 0.9) continue
      const up = Math.abs(p.z - v.z0) < 0.6,
        to = up ? 0.75 : -0.7
      if (up || Math.abs(p.z - v.z1) < 0.6)
        for (const e of [0, 0.15, -0.15])
          add({
            x: v.x + Math.cos(v.turn) * (to + e),
            y: v.y + Math.sin(v.turn) * (to + e),
            z: (up ? v.z1 : v.z0) + 0.15,
          })
    }
  }
  // 目的の点から wide 以内で、同じ高さの足場に届いたか。
  const got = (p: Spot, wide = 0.25) => {
    const q = at(p)
    return all.some((v) => Math.hypot(v.x - q.x, v.y - q.y) < wide && Math.abs(v.z - q.z) < 0.45)
  }
  return { got, all, space, part, at }
}
// 外へ出る戸口の、外側の立ち位置。
export const doorways = (part: Part): Spot[] =>
  (part.gaps ?? [])
    .filter((g) => (g.kind === 'door' || g.kind === 'gate') && g.fit !== 'inner' && g.z < 0.6)
    .map((g) => ({
      x: g.x + Math.cos(g.turn) * 1.1,
      y: g.y + Math.sin(g.turn) * 1.1,
      z: 0.05,
    }))
// どの戸口からも、すべての部屋へ入れるかを調べ、困った所を文で返す。
export function tour(name: string, turn = 0, from?: readonly Spot[]): string[] {
  const part = partOf(name),
    bad: string[] = [],
    starts = from ?? doorways(part)
  if (!starts.length) return ['入口がない']
  for (const g of part.gaps ?? [])
    if ((g.kind === 'door' || g.kind === 'gate') && (g.w < 0.95 || g.h < 2))
      bad.push(`狭い戸口 ${g.w}×${g.h}`)
  const { got, space, at } = reach(name, [starts[0]!], turn)
  starts.forEach((s, i) => got(s) || bad.push(`入口${i}へ回れない`))
  for (const v of part.rooms ?? []) {
    if (v.tall < 2.5) bad.push(`${v.name}: 天井が低い ${v.tall}`)
    if (!got(v, 0.6)) bad.push(`${v.name}: 入れない`)
  }
  for (const n of part.nooks ?? []) {
    const q = at(n)
    if (n.use !== 'hearth' && !space.free(0, q.x, q.y, n.z + 0.05, 0.15))
      bad.push(`${n.room}: 置き場が壁の中 (${n.x.toFixed(1)}, ${n.y.toFixed(1)})`)
    else if (n.use !== 'hearth' && !got(n, 0.6))
      bad.push(`${n.room}: 置き場へ届かない (${n.x.toFixed(1)}, ${n.y.toFixed(1)})`)
  }
  return bad
}
