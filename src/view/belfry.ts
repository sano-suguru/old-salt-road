import type { Game, Prop } from '../game/model'
import { cordVersion } from '../world/version'
import { linkedBell, weightHeight } from '../game/bell'
import { type Paint, beam, iron, dark, wood, oak, cream, tau, tone } from './paint'
import { mat } from './palette'

const brass = 0xd59842
function gears(p: Paint, x: number, y: number, z: number, angle: number, r: number) {
  const teeth = 14
  for (let i = 0; i < teeth; i++) {
    const a = angle + (tau * i) / teeth,
      u = r * Math.cos(a),
      v = r * Math.sin(a)
    p.rod(
      x + u,
      y,
      z + v,
      Math.cos(a + tau / teeth) * r - u,
      0,
      Math.sin(a + tau / teeth) * r - v,
      0.19,
      wood,
    )
    if (i % 2 === 0) p.rod(x, y, z, u, 0, v, 0.094, oak)
    p.rod(x + u, y, z + v, 0.18 * u, 0, 0.18 * v, 0.113, brass)
  }
  p.box(x, y, z - 0.12, 0.24, 0.41, 0.24, iron)
}

function hanging(p: Paint, x: number, y: number, z: number, k: number, phase: number) {
  const s = Math.sin(phase),
    c = Math.cos(phase)
  const profile = [0.34, 0.47, 0.51, 0.56, 0.6, 0.64, 0.7, 0.82, 1]
  for (const [i, d] of profile.entries()) {
    const down = (i * 0.103 + 0.15) * k,
      r = d * k
    p.box(
      x + s * down,
      y,
      z - down * c - 0.12 * k,
      r,
      r,
      0.15 * k,
      i === 2 || i === 7 ? 0x805531 : i === 8 && k > 1 ? 0xffbd58 : tone(brass, 1 - i * 0.033),
    )
  }
  p.rod(x, y, z, s * k, 0, -c * k, 0.09 * k, iron)
  p.box(x + s * 1.15 * k, y, z - 1.29 * c * k, 0.19 * k, 0.19 * k, 0.22 * k, dark)
}

function counterweight(p: Paint, x: number, y: number, z: number, top: number, rope = 0.091) {
  p.rod(x, y, z, 0, 0, top - z, rope, cream)
  p.box(x, y, z, 0.44, 0.44, 0.69, iron, mat.wood)
  for (const h of [0.08, 0.54]) p.box(x, y, z + h, 0.48, 0.48, 0.079, brass)
}

function swinging(g: Game, b: Prop) {
  const time = 20 - Math.max(0, (b.ready ?? 0) - g.time) / 24
  return 0.55 * Math.sin(6 * time) * Math.exp(-time * 0.26)
}

// 軒の外で綱を受ける滑車と、手の届く高さの結び目。屋根を退けた時も下の輪を残す。
export function pullCord(p: Paint, g: Game, b: Prop, hidden?: ReadonlySet<string>) {
  const { x, y } = b
  const bell = linkedBell(g, b)
  const angle = bell?.hp ? swinging(g, bell) : 0
  const cut = bell?.house && hidden?.has(bell.house) && p.cos > 0
  const z = bell?.hp ? 1.08 - 0.64 * angle : 0.33
  const linen = 0xffe6ac
  p.box(x, y - 0.36, 0.04, 0.32, 0.21, cut ? 1.38 : 2.94, beam, mat.wood)
  p.box(x, y - 0.36, 0.04, 0.31, 0.32, 0.32, iron)
  const top = cut ? 1.39 : 2.8
  p.box(x, y - 0.21, top - 0.06, 0.27, 0.66, 0.14, wood)
  if (!cut) {
    p.rod(x, y - 0.36, 2.21, 0, 0.42, 0.55, 0.1, iron)
    p.rod(x, y - 0.9, 3.11, 0, 0.87, -0.13, 0.12, linen)
    p.box(x, y, 2.62, 0.62, 0.3, 0.42, iron)
    p.box(x, y, 2.96, 0.79, 0.43, 0.09, 0x518784)
    p.sprite(x, y + 0.21, 2.62, 0.45, 0.44, brass, mat.ring)
    p.box(x, y, 2.73, 0.13, 0.48, 0.14, oak)
    p.box(x, y - 0.36, 1.65, 0.38, 0.25, 0.12, brass)
  }
  if (bell?.hp) p.rod(x, y, top, 0, 0, z - top, 0.145, linen)
  else {
    // 吊り木を失った綱は輪の横まで落ち、地面で折り返す。
    p.rod(x, y, top, -0.32, 0, 0.4 - top, 0.145, linen)
    p.rod(x - 0.32, y, 0.4, -0.14, 0.12, -0.29, 0.145, linen)
    p.rod(x - 0.46, y + 0.12, 0.11, 0.46, -0.12, z - 0.11, 0.145, linen)
  }
  p.box(x, y, z - 0.06, 0.25, 0.21, 0.23, 0xc3562f)
  p.box(x, y, z + 0.1, 0.27, 0.22, 0.07, brass)
  for (const side of [-1, 1]) {
    p.rod(x, y, z, side * 0.24, 0, -0.24, 0.086, linen)
    p.box(x + side * 0.29, y, z - 0.29, 0.12, 0.15, 0.15, brass)
  }
  p.box(x, y, z - 0.29, 0.51, 0.15, 0.14, oak)
}

export function belfry(p: Paint, g: Game, b: Prop, tower: boolean) {
  const { x, y } = b
  const swing = swinging(g, b)
  const lift = weightHeight(g, b)
  if (tower) {
    hanging(p, x, y, 10, 1.58, swing)
    p.box(x, y, 9.94, 3.25, 0.24, 0.24, beam)
    for (const s of [-1, 1]) p.box(x + s * 1.47, y, 9.89, 0.18, 0.33, 0.91, iron)
    // 軒の外へ張り出した滑車。地上からも屋根の補修跡の横に錘が見える。
    p.box(x - 2.06, y + 1.56, 9.92, 1.49, 0.19, 0.24, wood)
    p.rod(x - 1.57, y + 1.56, 9.03, -0.75, 0, 0.9, 0.16, beam)
    gears(p, x - 2.5, y + 1.56, 9.94, lift * tau * 2.4, 0.31)
    counterweight(p, x - 2.5, y + 1.56, 5.18 + lift * 3.13, 9.95)
    return
  }
  const base = b.floor ? 1.87 : 2.25
  for (const s of [-1, 1]) p.box(x + 0.63 * s, y, 0.05, 0.155, 0.19, base, beam, mat.wood)
  p.box(x, y, base, 1.68, 0.29, 0.18, wood)
  hanging(p, x, y, base, b.floor ? 0.8 : 0.92, swing)
  if (!b.floor) {
    gears(p, x - 0.67, y + 0.13, 1.73, lift * tau * 1.7, 0.51)
    const crank = g.generatorVersion >= cordVersion
    counterweight(p, x + 0.66, y + 0.29, 0.11 + lift * 1.26, base + 0.09, crank ? 0.14 : 0.091)
    p.rod(x - 0.67, y + 0.29, 2.29, 1.33, 0, 0, crank ? 0.14 : 0.077, cream)
    if (!b.barred) p.box(x - 0.68, y + 0.37, 1.31, 0.135, 0.24, 0.123, brass)
    if (crank) {
      // 歯車から滑車を介して錘まで太い綱を渡す。綱の端は前庭だけ。
      p.box(x + 0.49, y + 0.21, 1.96, 0.34, 0.26, 0.32, iron)
      p.sprite(x + 0.49, y + 0.36, 1.92, 0.4, 0.4, brass, mat.ring)
      p.rod(x + 0.49, y + 0.29, 2.12, 0, 0.19, 0, 0.13, oak)
      const dx = 0.43 * Math.cos(swing),
        dz = -0.43 * Math.sin(swing)
      p.rod(x - 0.67, y + 0.32, 1.73, dx, 0, dz, 0.13, iron)
      p.rod(x - 0.67 + dx, y + 0.32, 1.73 + dz, 0, 0.31, 0, 0.14, brass)
      return
    }
  }
  p.rod(x - 0.37, y + 0.37, base, 0, 0, -base + 0.49 + 0.16 * swing, 0.086, cream)
  p.box(x - 0.37, y + 0.37, 0.44 + 0.16 * swing, 0.22, 0.14, 0.14, oak)
}
