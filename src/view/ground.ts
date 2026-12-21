import { shore, quay, span } from './bank'
import { nearby } from '../world/space'
import { type Game, type House } from '../game/model'
import { water, crossings } from '../world/terrain'
import { mat, noise } from './palette'
import { type Camera, type Paint, white, rock } from './paint'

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
  for (const b of crossings)
    if (Math.abs(x0 - b.x) < radius + 6 && Math.abs(y0 - b.y) < radius + 3) span(p, b)
  const piers = nearby(g, { x: x0, y: y0, floor: 0 }, radius + 3).filter(
    (b) => b.kind === 'sign' && b.name === '桟橋',
  )
  for (const b of piers) quay(p, b.x, b.y)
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
          if (!bridge && !ford) shore(p, x + 0.5, y + 0.5, g.template, c.low || (c.level ?? 0) > 1)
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
      if (
        nearStream &&
        (piers.some((b) => Math.abs(x + r - b.x) < 3.3 && Math.abs(y + s - b.y + 0.5) < 1.22) ||
          crossings.some((b) => Math.abs(x + r - b.x) < b.w / 2 && Math.abs(y + s - b.y) < b.h / 2))
      )
        continue
      const patch = noise(x >> 2, y >> 2)
      if (r > patch * 0.63 + 0.16) continue
      if (
        homes.some((h) => {
          const edge = h.name === '教会' || h.name === '施療棟' ? 3 : 0.15
          return Math.abs(x + r - h.x) < h.w / 2 + edge && Math.abs(y + s - h.y) < h.h / 2 + edge
        })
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
