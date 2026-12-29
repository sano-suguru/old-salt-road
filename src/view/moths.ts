import { clamp } from '../core/math.ts'
import { rng } from '../core/rng.ts'
import type { Air } from '../render/air.ts'
import type { Game, Lamp } from '../sim/game.ts'
import { daylight } from '../sim/lamps.ts'
import { hourOf } from '../sim/state.ts'
import { heading, gale } from './breeze.ts'

// 夜の火に集まる蛾。神の血の灯りには、一匹も寄らない。
const drawn = (l: Lamp) => !l.layer && l.by !== 'hero' && (l.kind === 'fire' || l.kind === 'torch')
const most = 14
export function moths(g: Game, t: number, air: Air, sees: (x: number, y: number) => boolean) {
  const { weather, hero } = g.state,
    dark = 1 - daylight(hourOf(g.state)) * 2.5
  if (dark <= 0 || weather.kind === 'rain' || weather.kind === 'storm') return
  const far = (l: Lamp) => Math.hypot(l.x - hero.x, l.y - hero.y)
  let n = 0
  for (const l of g.lamps
    .filter((v) => drawn(v) && far(v) < 16)
    .toSorted((a, b) => far(a) - far(b))) {
    if (n >= most) return
    if (g.site.room(l) || !sees(l.x, l.y)) continue
    const r = rng(Math.round(l.x * 7) * 7919 + Math.round(l.y * 7), 'moths'),
      big = l.flame > 0.25,
      count = (big ? 3 : 1) + Math.floor(r() * 3),
      s = gale(t, weather.wind, l.x, l.y)
    for (let i = 0; i < count; i++, n++) {
      const [a, b, c, d] = [r() * 6.28, r() * 6.28, r(), r()],
        way = c < 0.5 ? 1 : -1,
        // 回りながら、時々炎のすぐ近くまで寄る。
        turn = a + way * t * (1.5 + d) + 0.9 * Math.sin(t * (2.1 + c) + b),
        near = 0.5 + 0.5 * Math.sin(t * (0.7 + 0.4 * d) + a),
        out = (big ? 0.35 : 0.16) + (big ? 0.75 : 0.5) * near + 0.07 * Math.sin(t * 11 + b),
        up = 0.3 + 0.35 * Math.sin(t * (1.3 + c) + b) + 0.09 * Math.sin(t * 13 + a)
      air.put(
        'moth',
        t * 17 + a * 3,
        l.x + Math.cos(turn) * out + heading[0] * s * 0.5,
        l.y + Math.sin(turn) * out + heading[1] * s * 0.5,
        l.z + up + (big ? 0.3 : 0),
        { tint: [0.74, 0.65, 0.5], alpha: 0.85 * clamp(dark) },
      )
    }
  }
}
