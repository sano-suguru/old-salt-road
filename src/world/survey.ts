import { look } from '../art/tones.ts'
import { cloud } from '../art/grain.ts'
import { has } from '../core/keys.ts'
import { places } from './chart.ts'
import { Cave } from './cave.ts'
import { Land, type Op } from './land.ts'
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
const seats = regions.flatMap((r) => {
  if (!r.look || !has(places, r.id)) return []
  const { x, y } = places[r.id]
  return [{ x, y, look: look[r.look], reach: r.reach }]
})
// いちばん近い地域の色。地域から離れた道は、色違いのない色にする。
export function lookAt(x: number, y: number) {
  let best = 1.12 + (cloud(x * 0.05, y * 0.05, 71) - 0.5) * 0.4,
    pick = 0
  for (const s of seats) {
    const d = Math.hypot(x - s.x, y - s.y) / s.reach
    if (d < best) {
      best = d
      pick = s.look
    }
  }
  return pick
}
