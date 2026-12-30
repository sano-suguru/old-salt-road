import { look } from '../art/tones.ts'
import { cloud } from '../art/grain.ts'
import { has } from '../core/keys.ts'
import { places } from './chart.ts'
import { Cave } from './cave.ts'
import { Land, type Box, type Op } from './land.ts'
import { regions } from './regions/index.ts'

// 地形、地下、色の区分。描画用の別スレッドでも、同じ種から同じ物を作る。
export type Survey = { land: Land; caves: Cave[]; lookAt: (x: number, y: number) => number }
export function survey(seed: number, closed: readonly string[] = []): Survey {
  const ops: Op[] = [],
    caves: Cave[] = []
  for (const r of regions) {
    ops.push(...r.ground(seed))
    for (const plan of r.caves?.(seed) ?? []) caves.push(new Cave(plan, caves.length + 1))
  }
  return { land: new Land(ops, closed), caves, lookAt }
}
// 水位が変わると、水面が動く範囲か。
export function washes(s: Survey, names: readonly string[], layer: number, b: Box) {
  if (layer) return !!s.caves[layer - 1]!.plan.water?.some((w) => w.name && names.includes(w.name))
  return s.land.washed(names).some((o) => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])
}
const seats = regions.flatMap((r) => {
  if (!r.look || !has(places, r.id)) return []
  const { x, y } = places[r.id]
  return [{ x, y, look: look[r.look], reach: r.reach }]
})
// いちばん近い地域の色。地域から離れた道は、色違いのない色にする。
export function lookAt(x: number, y: number) {
  const reach = 1.12,
    spread = 0.2
  let best = reach + spread,
    pick = 0
  for (const s of seats) {
    const dx = x - s.x,
      dy = y - s.y
    // 今の候補より片方の軸だけでも遠い地域は比べない。
    if (Math.abs(dx) > best * s.reach || Math.abs(dy) > best * s.reach) continue
    const d = Math.hypot(dx, dy) / s.reach
    if (d < best) {
      best = d
      pick = s.look
    }
  }
  // 地域の縁だけ、むらを使って色の境を決める。
  if (!pick || best < reach - spread) return pick
  return best < reach + (cloud(x * 0.05, y * 0.05, 71) - 0.5) * 0.4 ? pick : 0
}
