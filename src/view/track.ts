import type { Pos } from '../game/model'
import type { Paint } from './paint'
import { mat, noise } from './palette'

// 分岐の前後4mで轍が緩く曲がる。通行判定の折れ線を中心に、車輪が外へはみ出さない範囲に収める。
function turn(a: Pos, b: Pos | undefined, dx: number, dy: number, s: number, sign: number) {
  const length = b ? Math.hypot(b.x - a.x, b.y - a.y) : 0
  if (!b || length < 10) return undefined
  const t = (4 + Math.abs(s)) / 8,
    u = (b.x - a.x) / length,
    v = (b.y - a.y) / length,
    x = a.x + dx * 4 * t * t + u * 4 * (1 - t) * (1 - t),
    y = a.y + dy * 4 * t * t + v * 4 * (1 - t) * (1 - t),
    tx = dx * t - u * (1 - t),
    ty = dy * t - v * (1 - t)
  const l = Math.max(0.1, Math.hypot(tx, ty))
  return { x, y, nx: (-sign * ty) / l, ny: (sign * tx) / l }
}

export function track(
  p: Paint,
  points: Pos[],
  i: number,
  cart: boolean,
  start: number,
  end: number,
  length: number,
  cs: number,
  sn: number,
) {
  const a = points[i - 1]!,
    b = points[i]!
  function sample(s: number) {
    if (length >= 10) {
      const curve =
        s < 4
          ? turn(a, points[i - 2], cs, sn, s, 1)
          : length - s < 4
            ? turn(b, points[i + 1], -cs, -sn, length - s, -1)
            : undefined
      if (curve) return curve
    }
    const u = a.x + s * cs,
      v = a.y + s * sn
    // 道幅と左右への片寄りは世界座標に固定する。
    const shift =
      p.hills && v === 1510 && u >= 578 && u <= 584
        ? 0
        : (noise(Math.floor(u / 4), Math.floor(v / 4)) - 0.5) * (cart ? 0.39 : 0.65)
    return { x: u - sn * shift, y: v + cs * shift, nx: -sn, ny: cs }
  }
  let prev = sample(start)
  for (let s = start; s < end; s += 2) {
    const next = sample(Math.min(end, s + 2)),
      dx = next.x - prev.x,
      dy = next.y - prev.y,
      span = Math.hypot(dx, dy)
    if (span < 0.01) continue
    const u = dx / span,
      v = dy / span,
      r = noise(prev.x, prev.y),
      w = (cart ? 2.9 : 1.86) * (0.96 + 0.42 * r)
    // 教会下の坂は2 mで勾配が折れる。前後の区間をまたぐと車輪跡が土に潜る。
    const overlap =
      p.hills && Math.abs(prev.x - 581) < 5 && Math.abs(prev.y - 1510) < 2 ? 0.018 : 0.51
    p.quad(
      prev.x + v * w - u * overlap,
      prev.y - u * w - v * overlap,
      cart ? -0.05 : -0.06,
      dx + u * overlap * 2,
      dy + v * overlap * 2,
      0,
      -2 * v * w,
      2 * u * w,
      0,
      cart ? 0xe6dccf : 0xb5a998,
      mat.road,
      (span + overlap * 2) / 8,
      5.8 / 8,
    )
    if (cart) {
      for (const side of [-1, 1]) {
        const ox = prev.x + prev.nx * side * 0.72,
          oy = prev.y + prev.ny * side * 0.72,
          ax = next.x + next.nx * side * 0.72 - ox,
          ay = next.y + next.ny * side * 0.72 - oy,
          shade = noise(ox * 7, oy * 3),
          stretch = shade < 0.16 ? 0.77 : 1.02,
          width = 0.09 + shade * 0.17
        if (noise(oy * 5, ox * 2) < 0.24) continue
        p.quad(
          ox + (v * width) / 2,
          oy - (u * width) / 2,
          -0.034,
          ax * stretch,
          ay * stretch,
          0,
          -v * width,
          u * width,
          0,
          shade < 0.16 ? 0x5a4c3d : shade < 0.74 ? 0x332c26 : 0x2a2521,
          mat.plaster,
        )
        if (shade < 0.39)
          p.ground(
            ox + ax * 0.72 + side * v * 0.14,
            oy + ay * 0.72 - side * u * 0.14,
            -0.036,
            0.27 + shade,
            0.074,
            0x2c3133,
            0,
            Math.atan2(ay, ax),
          )
      }
    }
    prev = next
  }
}
