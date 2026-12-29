import { chase, clamp, turns } from '../core/math.ts'
import type { Camera } from '../render/screen.ts'

// 1 mの画素数。絵の段を保つため、この段の間だけを移り、間の大きさでは描かない。
export const ladder = [14, 18, 24, 32, 43, 57] as const
export const steps = { open: 2, indoors: 3 } as const
// 廊下の幅を測る向き。
export const dir8 = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 8)
// 主人公を追う中心。向いた方へ少しずらし、部屋の出入りと拡大で大きさを切り替える。
export class Eye {
  dir = 0
  zoom = 1
  x = 0
  y = 0
  z = 0
  private leanX = 0
  private leanY = 0
  private shakes: { force: number; t: number; long: number }[] = []
  private phase = 0
  get angle() {
    return turns + (this.dir * Math.PI) / 2
  }
  jump(p: { x: number; y: number; z: number }) {
    this.x = p.x
    this.y = p.y
    this.z = p.z
    this.leanX = this.leanY = 0
  }
  shake(force: number, long: number) {
    if (this.shakes.length < 6) this.shakes.push({ force, t: 0, long })
  }
  follow(p: { x: number; y: number; z: number }, lean: { x: number; y: number }, dt: number) {
    if (Math.hypot(p.x - this.x, p.y - this.y) > 9 || Math.abs(p.z - this.z) > 5) this.jump(p)
    // 位置は遅れずに追い、向きのずれだけをゆっくり動かす。
    this.leanX = chase(this.leanX, lean.x, 2.6, dt)
    this.leanY = chase(this.leanY, lean.y, 2.6, dt)
    this.x = p.x
    this.y = p.y
    this.z = chase(this.z, p.z, 9, dt)
  }
  scale(step: number) {
    return ladder[clamp(step + this.zoom - 1, 0, ladder.length - 1)]!
  }
  camera(k: number, dt: number, still: number): Camera {
    this.phase += dt
    let sx = 0,
      sy = 0
    for (let i = this.shakes.length - 1; i >= 0; i--) {
      const s = this.shakes[i]!
      s.t += dt * 30
      if (s.t >= s.long) {
        this.shakes.splice(i, 1)
        continue
      }
      const f = s.force * (1 - s.t / s.long) * still
      sx += Math.sin(this.phase * 71 + i) * f
      sy += Math.cos(this.phase * 83 + i * 2) * f
    }
    // 近くで複数の衝撃が重なっても、着地点や足元を見失わないようにする。
    const shake = 2.4 / Math.sqrt(1 + 0.34 * (sx * sx + sy * sy))
    const lift = 0.62
    return {
      x: this.x + this.leanX + (sx * shake) / k,
      y: this.y + this.leanY + (sy * shake) / k,
      z: this.z + lift,
      k,
      angle: this.angle,
    }
  }
}
export const leanOf = (facing: number, far: number, k: number) => {
  const d = clamp(far, 0, 1) * (56 / k)
  return { x: Math.cos(facing) * d, y: Math.sin(facing) * d }
}
