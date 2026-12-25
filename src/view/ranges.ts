import type { Air } from '../render/air.ts'
import { foeOf } from '../sim/data/foes.ts'
import type { Game } from '../sim/game.ts'

// 敵の攻撃が届く範囲を、足元の点で縁取る。予備動作の間に外から満ち、当たる瞬間に赤く光る。
export function ranges(air: Air, g: Game, shown: (id: string) => boolean) {
  for (const f of g.active) {
    const a = f.act
    if (!a || f.dead !== undefined || !shown(f.id)) continue
    const b = foeOf(f.kind).blows.find((o) => o.name === a.name)
    if (!b || a.struck[0] === '#door') continue
    const [wind, hit] = a.beat
    if (a.t >= wind + hit) continue
    const live = a.t >= wind,
      ready = live ? 1 : a.t / wind
    const aim = a.aim ?? f.facing,
      half = Math.min(Math.PI, b.arc / 2),
      far = b.reach + (live ? 0 : (b.dash ?? 0))
    const mark = (way: number, s: number, alpha: number) => {
      const x = f.x + Math.cos(way) * s,
        y = f.y + Math.sin(way) * s
      air.put('dot', 0, x, y, g.space.stand(f.layer, x, y, f.z, 0.6) + 0.04, {
        tint: live ? [1, 0.25, 0.15] : [1, 0.72, 0.35],
        alpha,
        glow: 2,
      })
    }
    const rim = Math.max(6, Math.ceil((half * 2 * far) / 0.16))
    for (let i = 0; i <= rim; i++) mark(aim - half + (half * 2 * i) / rim, far, 0.9)
    if (half < 3)
      for (let s = 0.4; s < far; s += 0.2) for (const e of [-half, half]) mark(aim + e, s, 0.6)
    const inner = Math.max(4, Math.ceil((half * 2 * far * ready) / 0.3))
    for (let i = 0; i <= inner; i++)
      mark(aim - half + (half * 2 * i) / inner, far * ready, live ? 0.9 : 0.5)
  }
}
