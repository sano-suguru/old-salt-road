import { clamp } from '../core/math.ts'
import { ringLimit } from '../render/shaders/common.ts'
import type { Throb } from '../render/stage.ts'
import type { Game } from '../sim/game.ts'
import { rate } from '../sim/state.ts'
import { core } from '../world/regions/heart/index.ts'

// 心臓の地域で、鼓動のたびに床と壁がうねる。見た目だけで、当たり判定は動かさない。
const speed = 34,
  most = 3
const bump = (t: number, long: number) => (t > 0 && t < long ? Math.sin((t / long) * Math.PI) : 0)
// 鼓動から since 秒後に、心臓から far mの所が持ち上がる量（0〜1）。
export const swell = (far: number, since: number) => {
  const t = since - far / speed
  return Math.max(bump(t, 0.34), 0.6 * bump(t - 0.4, 0.42)) * (1 - 0.5 * clamp(far / ringLimit))
}
const long = ringLimit / speed + 0.82
const rings = new Float32Array(ringLimit)
// shake は「画面の揺れ」の設定。0なら動かさない。
export function throb(g: Game, k: number, shake: number): Throb | undefined {
  const { hero, beat } = g.state,
    since = (g.tick - beat.last + k) / rate
  if (!shake || beat.last < 0 || since < 0 || since > long) return undefined
  if (!hero.layer || g.site.cave(hero.layer)?.plan.region !== 'heart') return undefined
  for (let i = 0; i < ringLimit; i++) rings[i] = swell(i, since) * most * shake
  return { x: core.x, y: core.y, z: hero.z, rings }
}
