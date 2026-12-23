import type { Pos } from '../game/model'
import { aperture } from './pippin'
import { mat, noise } from './palette'
import { type Paint, tau, tone } from './paint'

const bark = 0x3a322b

// 葉を落として立ち枯れた木。幹の曲がり、折れた枝、樹皮の剥げを株ごとに変える。
// 判定のある根元と幹は動かさず、視線を遮る枝だけを抜く。
export function snag(
  p: Paint,
  x: number,
  y: number,
  size: number,
  cut: boolean,
  focus: Pos,
  threats: readonly Pos[] = [],
  weeping = false,
) {
  const seed = Math.round(x * 16 + y * 37)
  const gap = cut ? aperture(p, focus, threats) : undefined
  const far = !cut && p.simple && p.k <= 20
  const h = size * (3.6 + noise(seed, 39) * 2.6)
  const lean = noise(seed, 7) * tau,
    tilt = (0.1 + noise(seed, 8) * 0.34) * size
  const thick = (0.27 + noise(seed, 5) * 0.15) * size
  const color = tone(bark, 0.8 + noise(seed, 3) * 0.55)
  const limb = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    w: number,
    c: number,
  ) => {
    if (gap) gap.twig(ax, ay, az, bx, by, bz, w, c)
    else p.rod(ax, ay, az, bx - ax, by - ay, bz - az, w, c)
  }
  // 幹は三つに折れて上へ細る。
  const at = (t: number) => ({
    x: x + (Math.cos(lean) * t * t + Math.sin(t * 5 + seed) * 0.1) * tilt * 2.2,
    y: y + (Math.sin(lean) * t * t + Math.cos(t * 4 + seed) * 0.1) * tilt * 2.2,
    z: h * t,
  })
  const blocked = gap?.before(x, y) && gap.blocks(x, y, 0.95, thick, 0.75)
  const foot = at(0.24)
  if (blocked) p.rod(x, y, -0.07, 0, 0, 0.5, thick, color)
  else p.rod(x, y, -0.07, foot.x - x, foot.y - y, foot.z + 0.07, thick, color)
  if (!blocked) {
    let from = { x, y, z: foot.z }
    for (let i = 1; i <= 3; i++) {
      const to = at(0.24 + i * 0.22)
      limb(from.x, from.y, from.z, to.x, to.y, to.z, thick * (1 - i * 0.2), color)
      from = to
    }
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4 + lean
    p.rod(x, y, 0.24, 0.5 * Math.cos(a), 0.5 * Math.sin(a), -0.3, thick * 0.42, color)
  }
  p.ground(x, y, -0.05, 1.7 * size, 1.5 * size, 0x2f2822, mat.leaf, lean)
  const n = far ? 5 : 7
  for (let i = 0; i < n; i++) {
    const t = 0.34 + (i / n) * 0.54
    const start = at(t)
    const a = lean + i * 2.4 + noise(seed, i) * 0.8
    const snapped = noise(i, seed) < 0.22
    const reach = size * (snapped ? 0.45 : 1.05 + noise(seed + i, 12) * 1.15) * (1.15 - t * 0.5)
    const u = Math.cos(a),
      v = Math.sin(a)
    const mid = {
      x: start.x + u * reach * 0.55,
      y: start.y + v * reach * 0.55,
      z: start.z + reach * (0.22 + noise(seed, i + 20) * 0.3),
    }
    const w = thick * (0.52 - t * 0.28)
    limb(start.x, start.y, start.z, mid.x, mid.y, mid.z, w, color)
    if (snapped) continue
    const bend = a + (noise(i + 5, seed) - 0.5) * 1.5
    const tip = {
      x: mid.x + Math.cos(bend) * reach * 0.6,
      y: mid.y + Math.sin(bend) * reach * 0.6,
      z: mid.z + reach * (weeping ? -0.35 : 0.1 + noise(seed, i + 30) * 0.42),
    }
    limb(mid.x, mid.y, mid.z, tip.x, tip.y, tip.z, w * 0.62, color)
    // 先の細い枝。遠景では省く。
    for (let j = 0; j < (far ? 1 : 3); j++) {
      const s = 0.3 + j * 0.32,
        turn = bend + (j % 2 ? 1 : -1) * (0.6 + noise(i, seed + j) * 0.5),
        l = reach * (0.42 - j * 0.07)
      const bx = mid.x + (tip.x - mid.x) * s,
        by = mid.y + (tip.y - mid.y) * s,
        bz = mid.z + (tip.z - mid.z) * s
      limb(
        bx,
        by,
        bz,
        bx + Math.cos(turn) * l,
        by + Math.sin(turn) * l,
        bz + l * (weeping ? -1.5 : 0.35),
        0.034,
        tone(color, 1.12),
      )
    }
  }
}
