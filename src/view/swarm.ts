import { chase, clamp } from '../core/math.ts'
import type { Game } from '../sim/game.ts'

// 肉蝿にまとわりつかれている度合い（0〜1）。画面を狭め、ほかの音をこもらせるのに使う。
const near = 0.8,
  far = 1.8
export function swarmed(g: Game) {
  const h = g.state.hero
  if (h.dead !== undefined) return 0
  let left = 1
  for (const f of g.active) {
    if (f.kind !== 'flies' || f.dead !== undefined || f.form['settled'] || f.layer !== h.layer)
      continue
    if (Math.abs(f.z - h.z) > 2) continue
    left *= 1 - clamp((far - Math.hypot(f.x - h.x, f.y - h.y)) / (far - near))
  }
  return 1 - left
}
// 群がる時は速く、離れた後はゆっくり晴れる。
export const settle = (now: number, to: number, dt: number) =>
  chase(now, to, to > now ? 5 : 2.2, dt)
// 群れの中から見える距離。
export const veiled = (range: number, swarm: number) =>
  range + (Math.min(range, 3.6) - range) * swarm
