import { clamp } from '../core/math.ts'
import { ringLimit } from '../render/shaders/common.ts'
import { rush, surge, thud } from '../render/sky.ts'
import type { Flow, Throb } from '../render/stage.ts'
import type { Game } from '../sim/game.ts'
import { rate } from '../sim/state.ts'
import { core } from '../world/regions/heart/mains.ts'

// 心臓の地域で、鼓動のたびに床と壁がうねる。見た目だけで、当たり判定は動かさない。
const { speed } = rush,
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
// 鼓動の光は、主人公の所へ、音と同じ時に届く。心臓の地域では、床のうねりとそろえて心臓から出す。
export function flow(
  g: Game,
  k: number,
  at: { x: number; y: number },
  seconds: number,
  flash: number,
): Flow {
  const { hero, beat, ending } = g.state,
    since = beat.last < 0 ? -1 : (g.tick - beat.last + k) / rate,
    inside = hero.layer > 0 && g.site.cave(hero.layer)?.plan.region === 'heart',
    lag = inside ? 0 : Math.hypot(at.x - core.x, at.y - core.y) / speed
  return {
    x: core.x,
    y: core.y,
    clock: (seconds + lag) % rush.long,
    force: ending === 'stop' ? -1 : 0.45 + 0.55 * flash,
    since: since + lag,
    gate: since < 0 ? 0 : Math.min(1, since / 0.1),
  }
}
// 地面のある所での、光の強さ。
export function coursing(f: Flow, x: number, y: number) {
  if (f.force < 0) return -0.5
  const lag = Math.hypot(x - f.x, y - f.y) / speed
  return Math.min(1, surge(f.clock - lag) * f.force + thud(f.since - lag) * f.gate)
}
