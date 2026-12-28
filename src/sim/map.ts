import { size } from '../world/chart.ts'
import { regions } from '../world/regions/index.ts'
import { places } from '../world/chart.ts'
import type { Game } from './game.ts'

// 歩いた所の記録と、今いる地域。
export const cell = 12
export const cols = Math.ceil(size.w / cell)
export const rows = Math.ceil(size.h / cell)
export const seen = (map: readonly number[], i: number, j: number, layer = 0) => {
  const k = (layer * rows + j) * cols + i
  return ((map[k >> 5] ?? 0) >>> (k & 31)) & 1
}
export function remember(g: Game) {
  const { state } = g,
    h = state.hero
  if (state.tick % 10) return
  // 高い所からは、遠くまで描き込める。地下は、歩いた所だけを描く。
  const r = h.layer
    ? 0.8
    : 3 +
      Math.min(5, Math.max(0, (h.z - g.space.ground(0, h.x, h.y)) / 2)) +
      Math.min(3, g.space.ground(0, h.x, h.y) / 12)
  const ci = h.x / cell,
    cj = h.y / cell
  for (let i = Math.max(0, Math.floor(ci - r)); i <= Math.min(cols - 1, ci + r); i++)
    for (let j = Math.max(0, Math.floor(cj - r)); j <= Math.min(rows - 1, cj + r); j++) {
      if (Math.hypot(i + 0.5 - ci, j + 0.5 - cj) > r) continue
      const k = (h.layer * rows + j) * cols + i
      while (state.map.length <= k >> 5) state.map.push(0)
      state.map[k >> 5] = (state.map[k >> 5]! | (1 << (k & 31))) >>> 0
    }
  for (const z of g.site.zones) {
    if (!z.name || z.layer !== h.layer || (z.when && !g.space.on(z.when))) continue
    if (Math.hypot(z.x - h.x, z.y - h.y) < z.r && !state.places.includes(z.id))
      state.places.push(z.id)
  }
  const now = regionAt(g)
  if (now === state.region) return
  const old = state.region
  state.region = now
  const place = regions.find((v) => v.id === now)
  if (place && now !== 'road' && (old || state.tick > 20))
    g.news.push({ kind: 'place', name: place.name })
}
export function regionAt(g: Game) {
  const h = g.state.hero
  if (h.layer) return g.site.cave(h.layer)?.plan.region ?? 'road'
  let best = 'road',
    near = Infinity
  for (const r of regions) {
    if (r.id === 'road' || r.id === 'heart') continue
    const p = places[r.id],
      d = Math.hypot(p.x - h.x, p.y - h.y)
    // 出入りの境で、何度も切り替わらないようにする。
    const edge = r.reach + (g.state.region === r.id ? 12 : 0)
    if (d < edge && d - r.reach < near) {
      near = d - r.reach
      best = r.id
    }
  }
  return best
}
