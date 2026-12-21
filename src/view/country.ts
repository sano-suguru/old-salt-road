import { type Game, type House } from '../game/model'
import { water } from '../world/terrain'
import { mat, noise } from './palette'
import { type Camera, type Paint, white, oak, dark, beam, tau, rock, tone, iron } from './paint'

export function land(p: Paint, g: Game, c: Camera, homes: House[], waves: Paint) {
  const x0 = Math.floor(c.x),
    y0 = Math.floor(c.y)
  const radius = c.k === 12 ? 51 : c.k === 16 ? 39 : 26
  const under = g.player.floor < 0
  p.ground(
    x0,
    y0,
    -0.08,
    96,
    96,
    under ? 0x1d2827 : c.x > 2048 ? 0xbab882 : c.y < 1024 ? 0x9db39e : white,
    under ? mat.stone : mat.meadow,
  )
  if (under) return
  const roads = []
  for (const road of g.roads) {
    const points = road.points
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!,
        b = points[i]!
      if (
        a.floor ||
        Math.max(a.x, b.x) < x0 - radius ||
        Math.min(a.x, b.x) > x0 + radius ||
        Math.max(a.y, b.y) < y0 - radius ||
        Math.min(a.y, b.y) > y0 + radius
      )
        continue
      const l = Math.hypot(a.x - b.x, a.y - b.y)
      if (l === 0) continue
      const angle = Math.atan2(b.y - a.y, b.x - a.x),
        cs = (b.x - a.x) / l,
        sn = (b.y - a.y) / l
      const start = Math.max(0, Math.floor(((x0 - a.x) * cs + (y0 - a.y) * sn - radius) / 8) * 8),
        end = Math.min(l, start + radius * 2 + 8)
      const mid = (start + end) * 0.5
      p.ground(
        a.x + mid * cs,
        a.y + mid * sn,
        -0.05,
        end - start + 1,
        5.8,
        road.cart ? white : 0xb5b9a3,
        mat.road,
        angle,
      )
      roads.push({ x: a.x, y: a.y, cs, sn, l })
    }
  }
  const nearStream =
    (x0 >= 500 && x0 < 621 && y0 > 1232) ||
    (x0 >= 1500 && Math.abs(y0 - 1618) < 51) ||
    (Math.abs(x0 - 440) < 52 && Math.abs(y0 - 470) < 149)
  for (let x = x0 - radius; x <= x0 + radius; x++)
    for (let y = y0 - radius; y <= y0 + radius; y++) {
      const dx = x - x0,
        dy = y - y0
      if (
        Math.abs(dx * p.cos - dy * p.sin) * p.k > 420 ||
        Math.abs(dx * p.sin + dy * p.cos) * p.k > 485
      )
        continue
      if (nearStream) {
        const stream = water(x + 0.5, y + 0.5, g.template)
        if (stream) {
          const bridge = stream === 'bridge',
            ford = stream === 'ford'
          const ground = bridge ? p : waves
          ground.ground(
            x + 0.5,
            y + 0.5,
            -0.02,
            1,
            1,
            bridge ? rock : ford ? 0xf9d5af : white,
            bridge ? mat.stone : mat.water,
          )
          if (bridge)
            for (const s of [-1, 1]) {
              if (water(x + 0.5, y + 0.5 + s, g.template) === 'bridge') continue
              p.box(x + 0.5, y + 0.5 + s * 0.4, 0, 1, 0.25, 0.42, rock, mat.stone)
              p.box(x + 0.5, y + 0.5 + s * 0.4, 0.42, 0.98, 0.32, 0.1, 0xb0a28a)
            }
          continue
        }
      }
      const r = noise(x + g.seed, y),
        s = noise(y, x + g.seed)
      let roadDistance = 10
      for (const road of roads) {
        const u = x + r - road.x,
          v = y + s - road.y
        const along = u * road.cs + v * road.sn
        if (along >= -0.4 && along <= road.l + 0.4)
          roadDistance = Math.min(roadDistance, Math.abs(u * road.sn - v * road.cs))
      }
      if (roadDistance < 1.52) {
        if (r < 0.18)
          p.ground(x + r, y + s, 0, 0.08 + s * 0.15, 0.08, s > 0.4 ? 0xdcb67b : 0x79573c)
        continue
      }
      const patch = noise(x >> 2, y >> 2)
      if (r > patch * 0.63 + 0.16) continue
      if (
        homes.some(
          (h) => Math.abs(x + r - h.x) < h.w / 2 + 0.15 && Math.abs(y + s - h.y) < h.h / 2 + 0.15,
        )
      )
        continue
      const grass = s > 0.8 ? 0xe9bf6b : s > 0.54 ? 0xb9bb6e : 0x657238
      p.sprite(x + r, y + s, -0.05, 0.35 + s * 0.5, 0.2 + s * 0.35, grass, mat.grass, 0.125)
      if (r < 0.056 && s > 0.4) {
        const flower = patch > 0.59 ? 0xf6edb7 : patch < 0.28 ? 0xcf6a36 : 0x9f9cba
        for (let n = 0; n < 3; n++)
          p.sprite(
            x + r + 0.18 * Math.cos(n * 2),
            y + s + 0.16 * Math.sin(n * 2),
            0.2 + r * n,
            0.09,
            0.09,
            flower,
          )
      }
      if (roadDistance > 3 && patch > 0.78 && r < 0.18) {
        p.sprite(x + r, y + s, -0.09, 0.75 + s, 0.8 + r, 0x425d38, mat.leaf)
        p.sprite(x + r + 0.28, y + s - 0.15, 0.1, 0.72, 0.85, 0x718340, mat.leaf)
      }
    }
}
export function tree(p: Paint, x: number, y: number, fruit: boolean, cut: boolean) {
  const seed = Math.floor(x * 16 + y * 8),
    h = 2.9 + noise(seed, 98) * 1.7
  p.box(x, y, 0, 0.32, 0.3, h * 0.72, beam, mat.wood)
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8,
      dx = Math.cos(a),
      dy = Math.sin(a)
    p.rod(x, y, h * 0.32, dx * 0.98, dy * 0.98, h * 0.39, 0.13, dark)
    p.rod(x, y, 0.3, 0.5 * dx, 0.5 * dy, -0.29, 0.11, beam)
  }
  if (cut) return
  for (let i = 0; i < 23; i++) {
    const a = i * 2.4,
      r = 1.55 * Math.sqrt(i / 23),
      dx = r * Math.cos(a),
      dy = r * Math.sin(a),
      z = h - r * 0.77 + noise(seed, i) * 0.84
    const leaf = fruit ? 0x6a842d : 0x50753c
    p.sprite(
      x + dx,
      y + dy,
      z - 0.8,
      1.55 + noise(i, seed),
      1.46 + noise(seed, i),
      tone(leaf, 1.28 - dx * 0.25 + dy * 0.1 - r * 0.15),
      mat.leaf,
    )
    if (fruit && i > 12) p.box(x + dx, y + dy, z - 0.47, 0.16, 0.16, 0.19, 0xd04528)
  }
}

export function roof(
  p: Paint,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  rise: number,
  color: number,
) {
  const w = width + 0.8,
    h = height * 0.5 + 0.4
  for (const s of [-1, 1]) {
    p.quad(
      x - w / 2,
      y,
      z + rise,
      w,
      0,
      0,
      0,
      h * s,
      -rise,
      tone(color, s > 0 ? 1.06 : 0.79),
      mat.tile,
      w / 8,
      Math.hypot(h, rise) / 8,
    )
    p.box(x, y + h * s, z - 0.17, w + 0.08, 0.18, 0.19, beam, mat.wood)
    for (const side of [-1, 1]) p.rod(x + w * 0.5 * side, y, z + rise, 0, s * h, -rise, 0.19, oak)
  }
  p.box(x, y, z + rise - 0.06, w + 0.2, 0.27, 0.19, tone(color, 0.87), mat.wood)
}
export function building(p: Paint, h: House, cut: boolean) {
  const { x, y, w, h: height } = h,
    church = h.name === '教会',
    barn = h.name === '納屋'
  p.box(
    x,
    y,
    -0.06,
    w + 0.19,
    height + 0.19,
    0.135,
    h.floor ? 0x737f74 : church ? 0xb9b497 : 0xb48e60,
    h.floor || church ? mat.stone : mat.wood,
  )
  if (h.floor || cut) return
  const rise = Math.min(height * 0.38, 3.9)
  // 妻壁。釘打ちした切妻の上端は勾配の内側に収める。
  for (const sign of [-1, 1]) {
    const u = x + w * 0.5 * sign
    for (let i = 0; i < 10; i++) {
      p.box(
        u,
        y,
        2.53 + (rise * i) / 10,
        0.18,
        ((9.25 - i) * height) / 10,
        rise / 10 + 0.02,
        barn ? oak : 0xe9cf9f,
        mat.wood,
      )
    }
    p.box(u, y, 2.53, 0.25, 0.24, rise, beam)
    p.box(u, y, 2.46, 0.35, height + 0.39, 0.18, beam)
    for (const s of [-1, 1]) {
      p.rod(u + sign * 0.1, y, 2.7, 0, s * height * 0.28, rise * 0.4, 0.17, beam)
      p.box(u - sign * 0.07, y + (s * height) / 2, 0, 0.36, 0.38, 2.56, beam)
    }
  }
  const color = church
    ? 0x796d61
    : barn
      ? 0xc29652
      : noise(x | 0, y | 0) > 0.38
        ? 0xb35c39
        : 0x8d5441
  roof(p, x, y, 2.58, w, height, rise, color)
  if (church || h.name === '塔' || h.name === '門楼') {
    p.box(x, y, 2.5, 3.1, 3.1, 5.7, church ? 0xe9dac2 : rock, mat.stone)
    p.box(x, y, 8.2, 3.36, 3.36, 0.3, beam)
    for (const s of [-1, 1]) {
      p.box(x + s * 1.56, y, 6.05, 0.05, 0.66, 1.53, iron)
      p.box(x, y + s * 1.56, 6.05, 0.66, 0.05, 1.53, iron)
    }
    for (let i = 0; i < 15; i++)
      p.box(x, y, 8.47 + i * 0.34, 3.8 - i * 0.25, 3.8 - i * 0.25, 0.35, 0x526369, mat.tile)
    p.box(x, y, 13.5, 0.1, 0.1, 1.45, iron)
    p.box(x, y, 14.5, 0.8, 0.13, 0.12, iron)
  } else if (!barn) {
    const u = x - w * 0.24,
      v = y + 0.8
    p.box(u, v, 2.63, 0.67, 0.65, rise + 0.63, rock, mat.stone)
    p.box(u, v, 3.26 + rise, 0.81, 0.77, 0.16, 0x6b5640)
    p.ground(u, v, 3.43 + rise, 0.46, 0.47, iron)
  }
}
