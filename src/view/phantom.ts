import { blocked } from '../world/space'
import type { Actor, Game } from '../game/model'
import { noise } from './palette'
import type { Vision } from './vision'

// 疲れと暗闇が見せる姿。世界の状態を変えず、傷も攻撃の前触れも持たない。
const guises: Pick<Actor, 'name' | 'was'>[] = [
  { name: '歩く死者' },
  { name: '歩く死者', was: '従士' },
  { name: '歩く死者', was: '修道騎士' },
  { name: '元衛兵' },
]
type Shape = { body: Actor; born: number; stared: number; fade: number; leaving: boolean }

export class Phantoms {
  private world: Game | undefined
  private shape: Shape | undefined
  private due = 0
  private count = 0
  private last = 0

  // 立っている姿と、その濃さ。見つめるか近づくと、輪郭から消える。
  update(g: Game, vision: Vision, now: number): { body: Actor; fade: number } | undefined {
    const p = g.player
    const dt = Math.max(0, Math.min(0.1, now - this.last))
    this.last = now
    if (this.world !== g) {
      this.world = g
      this.shape = undefined
      this.due = now + 4
    }
    const dread = p.hp > 0 && !p.rest ? (p.dread ?? 0) : 0
    const s = this.shape
    if (!s) {
      if (dread < 50 || now < this.due) return undefined
      this.due = now + 1.5
      this.shape = this.appear(g, vision, now)
      return undefined
    }
    const dx = s.body.x - p.x,
      dy = s.body.y - p.y
    const r = Math.hypot(dx, dy)
    const facing = (dx * Math.cos(p.angle) + dy * Math.sin(p.angle)) / Math.max(r, 0.01)
    const visible = vision.sees(g, s.body)
    if (visible && facing > 0.94) s.stared += dt
    if (r < 3.4 || s.stared > 1.6 || now - s.born > 14 || dread < 30 || p.floor !== s.body.floor)
      s.leaving = true
    s.fade = Math.max(0, Math.min(1, s.fade + (s.leaving || !visible ? -dt * 5 : dt * 2)))
    if (s.leaving && !s.fade) {
      this.shape = undefined
      this.due = now + 9 + (100 - dread) * 0.4 + noise(this.count, 31) * 14
    }
    return s.fade > 0 ? s : undefined
  }
  private appear(g: Game, vision: Vision, now: number): Shape | undefined {
    const p = g.player
    for (let i = 0; i < 8; i++) {
      const n = ++this.count
      const way = p.angle + (noise(n, 3) - 0.5) * 1.7
      const far = 4.4 + noise(n, 7) * 7
      const at = { x: p.x + Math.cos(way) * far, y: p.y + Math.sin(way) * far, floor: p.floor }
      if (!vision.sees(g, at) || blocked(g, at, 0.4)) continue
      const guise = guises[Math.floor(noise(n, 11) * guises.length)]!
      const body: Actor = {
        id: 'phantom-' + n,
        ...guise,
        ...at,
        home: at,
        hp: 60,
        angle: way + Math.PI,
        items: [],
      }
      return { body, born: now, stared: 0, fade: 0, leaving: false }
    }
    return undefined
  }
}
