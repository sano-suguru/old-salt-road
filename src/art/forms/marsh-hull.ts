import { type Shape } from '../bits.ts'
import { chance, cloud, fract } from '../grain.ts'
import { put, stuff } from '../shapes.ts'

// 舟の殻。flip は伏せた姿、gone は船腹の破れの多さ。
export type Hull = {
  x: number
  y: number
  z: number
  long: number
  half: number
  deep: number
  turn?: number
  flip?: boolean
  roll?: number
  gone?: number
  seed: number
}
export function hull(o: Hull): Shape {
  const c = Math.cos(o.turn ?? 0),
    s = Math.sin(o.turn ?? 0),
    cr = Math.cos(o.roll ?? 0),
    sr = Math.sin(o.roll ?? 0)
  return (wx, wy, wz) => {
    const dx = wx - o.x,
      dy = wy - o.y,
      x = dx * c + dy * s,
      y0 = dy * c - dx * s,
      z0 = o.flip ? o.z - wz : wz - o.z
    const far = Math.max(Math.abs(x) - o.long, Math.hypot(y0, z0) - o.half * 1.3)
    if (far > 0.6) {
      put(far - 0.2, stuff.plank)
      return
    }
    const y = y0 * cr + z0 * sr,
      z = z0 * cr - y0 * sr
    // z=0 が舷。下へ深さ deep の船底がある。
    const t = x / o.long,
      wide = o.half * Math.sqrt(Math.max(0.0001, 1 - t * t * t * t)) * (1 - 0.16 * t * t),
      low = o.deep * Math.sqrt(Math.max(0.0001, 1 - Math.abs(t) ** 3.2)),
      rim = 0.26 * t * t
    const a = Math.atan2(Math.max(0, rim - z) / low, Math.abs(y) / wide)
    const l = Math.hypot(y / wide, Math.min(0, z - rim) / low),
      d = (l - 1) * Math.min(wide, low) * 0.9
    const row = Math.floor(a / 0.26),
      f = fract(a / 0.26)
    let open = 1e9
    if (o.gone) {
      const m = cloud(x * 0.9 + o.seed, a * 1.1 * Math.sign(y || 1) + 3, o.seed)
      open = (o.gone - m) * 1.4 + 0.1 * (chance(row, y > 0 ? 1 : 2, o.seed) - 0.5)
    }
    const shell = Math.max(d - 0.03 * (1 - f), -d - 0.075, z - rim, Math.abs(t) - 0.995)
    put(
      o.gone ? Math.max(shell, -(-open + 0.05) - 0.05 > 0 ? -1 : 0.08) : shell,
      stuff.plank,
      x,
      a,
      f < 0.16 ? 0 : 0.35 + 0.5 * chance(row, y > 0 ? 1 : 2, o.seed),
    )
    // 肋材と舷の縁、竜骨。
    const rib = Math.abs(fract(x / 0.52 + 0.5) - 0.5) * 0.52 - 0.05
    put(
      Math.max(
        rib,
        d + 0.06,
        -d - 0.16,
        z - rim + 0.02 - 0.12 * chance(Math.floor(x / 0.52 + 0.5), 1, o.seed),
      ),
      stuff.timber,
      a,
      x,
      0.6,
    )
    put(
      Math.max(Math.abs(d) - 0.055, Math.abs(z - rim) - 0.05, Math.abs(t) - 0.99),
      stuff.timber,
      x,
      y,
      1,
    )
    put(
      Math.max(Math.abs(y) - 0.05, d - 0.09, -d - 0.02, z - rim, Math.abs(t) - 1.02),
      stuff.timber,
      x,
      z,
      0.8,
    )
  }
}
