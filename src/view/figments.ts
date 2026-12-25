import { rng } from '../core/rng.ts'
import type { Subject } from '../body/index.ts'
import type { Cue } from '../sound/cue.ts'
import type { Game } from '../sim/game.ts'
import { rate, stageOf } from '../sim/state.ts'

// 疲れと暗さ、神の血が見せる幻。画面と音だけに出し、触れることも傷つけることもない。
// 攻撃の予兆に使う音は鳴らさない。
export class Figments {
  private r = rng(77, 'figments')
  private next = 0
  private shape: { s: Subject; since: number; until: number } | undefined
  step(g: Game, sees: (x: number, y: number) => boolean): Cue[] {
    const h = g.state.hero,
      weight = Math.max(0, h.dread - 55) / 45 + (stageOf(h.vein) >= 3 ? 0.5 : 0)
    if (weight <= 0 || h.dead !== undefined || h.asleep) {
      this.shape = undefined
      return []
    }
    if (g.tick < this.next) return []
    this.next = g.tick + Math.round((14 + this.r() * 30) * rate * (1.4 - Math.min(1, weight)))
    const a = h.facing + (this.r() - 0.5) * 2.2,
      d = 8 + this.r() * 3,
      x = h.x + Math.cos(a) * d,
      y = h.y + Math.sin(a) * d,
      z = g.space.stand(h.layer, x, y, h.z)
    if (
      this.r() < 0.5 &&
      Math.abs(z - h.z) < 1 &&
      sees(x, y) &&
      g.space.free(h.layer, x, y, z, 0.4)
    ) {
      const known = ['liese', 'till', 'jost', 'berta', 'mathis'] as const
      // 子どもの姿は出さない。
      const who = known.filter((k) => k !== 'till' && g.state.folk[k].met && !g.state.folk[k].alive)
      this.shape = {
        s: {
          id: `figment${g.tick}`,
          kind: who.length ? who[Math.floor(this.r() * who.length)]! : 'walker',
          seed: Math.floor(this.r() * 40),
          x,
          y,
          z,
          facing: a + Math.PI,
          mind: 'idle',
        },
        since: g.tick,
        until: g.tick + rate * (2 + this.r() * 3),
      }
      return []
    }
    const names = ['whisper', 'step', 'creak', 'sob'] as const
    return [
      {
        name: names[Math.floor(this.r() * names.length)]!,
        x,
        y,
        z,
        loud: 9,
        who: 'walker',
        stuff: 'wood',
      },
    ]
  }
  draw(g: Game, k: number): Subject | undefined {
    const { shape } = this
    if (!shape) return undefined
    const h = g.state.hero,
      { s } = shape,
      d = Math.hypot(s.x - h.x, s.y - h.y),
      t = g.tick + k
    // 近づくか、灯りを向けると消える。
    if (d < 5.5 || t > shape.until) {
      this.shape = undefined
      return undefined
    }
    const fade = Math.min(1, (t - shape.since) / 20, (shape.until - t) / 14)
    return { ...s, fade: Math.max(0, fade) * 0.75 }
  }
}
