import { foundations } from './curtain'
import { riverEnds } from './riverEnds'
import { marshVersion, roadsideVersion } from '../world/version'
import { planking } from './marsh'
import { logBridge } from './hunt'
import { shore, quay, span } from './bank'
import { meadow, undergrowth } from './woodland'
import { track } from './track'
import { roads as localRoads } from '../world/district'
import { nearby } from '../world/space'
import { type Game, type House } from '../game/model'
import { water, crossings } from '../world/terrain'
import { mat, noise } from './palette'
import { type Camera, type Paint, white, rock, sparse } from './paint'

export function land(p: Paint, g: Game, c: Camera, homes: House[], waves: Paint) {
  const x0 = Math.floor(c.x),
    y0 = Math.floor(c.y)
  const radius = c.k === 12 ? 51 : c.k === 16 ? 39 : 26
  const under = g.player.floor < 0
  if (under) {
    p.ground(x0, y0, -0.08, 96, 96, 0x1d2827, mat.stone)
    return
  }
  const low = sparse(c)
  meadow(p, x0, y0, radius)
  for (const b of crossings)
    if (Math.abs(x0 - b.x) < radius + 6 && Math.abs(y0 - b.y) < radius + 3) {
      if (g.generatorVersion >= 4 && b.name === '林の小橋') logBridge(p)
      else span(p, b)
    }
  const piers = nearby(g, { x: x0, y: y0, floor: 0 }, radius + 3).filter(
    (b) => b.kind === 'sign' && b.name === '桟橋',
  )
  for (const b of piers) quay(p, b.x, b.y)
  const roads = []
  for (const { points, i, cart } of localRoads(g, x0, y0, radius)) {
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
    const cs = (b.x - a.x) / l,
      sn = (b.y - a.y) / l
    const start = Math.max(0, Math.floor(((x0 - a.x) * cs + (y0 - a.y) * sn - radius) / 8) * 8),
      end = Math.min(l, start + radius * 2 + 8)
    track(p, points, i, cart, start, end, l, cs, sn)
    roads.push({ x: a.x, y: a.y, cs, sn, l, cart })
  }
  if (
    g.generatorVersion >= marshVersion &&
    Math.abs(x0 - 2524) < radius + 37 &&
    Math.abs(y0 - 1590) < radius + 18
  )
    planking(p, x0, radius)
  if (
    g.generatorVersion >= roadsideVersion &&
    Math.abs(x0 - 1459) < radius + 9 &&
    Math.abs(y0 - 1530) < radius + 66
  )
    foundations(p, y0, radius, low)
  const nearStream =
    (x0 >= 496 && x0 < 625 && y0 > 1225 && y0 < 1848) ||
    (x0 >= 1498 && Math.abs(y0 - 1618) < 60) ||
    (Math.abs(x0 - 440) < 60 && Math.abs(y0 - 470) < 149) ||
    (Math.abs(x0 - 2380) < 60 && y0 >= 795 && y0 <= 1155)
  if (nearStream) riverEnds(p, g, x0, y0, radius, low)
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
        const stream = water(x + 0.5, y + 0.5, g.template, g.generatorVersion)
        if (stream) {
          const bridge = stream === 'bridge',
            ford = stream === 'ford',
            rust = ford && x > 2300 && y < 1200
          const ground = bridge ? p : waves
          ground.ground(
            x + 0.5,
            y + 0.5,
            -0.02,
            1,
            1,
            bridge ? rock : rust ? 0xffb87c : ford ? 0xf9d5af : white,
            bridge ? mat.stone : mat.water,
          )
          if (!bridge && !ford) shore(p, x + 0.5, y + 0.5, g.template, low)
          if (rust) {
            const r = noise(x, y)
            if (r < 0.37)
              p.ground(x + 0.35 + r, y + 0.45, -0.01, 0.13 + r, 0.78, 0xb56639, mat.plaster)
            if (r < 0.16) p.box(x + 0.39, y + 0.51, -0.06, 0.19 + r, 0.34, 0.11, 0x85412c, 0, r * 4)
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
          roadDistance = Math.min(
            roadDistance,
            Math.abs(u * road.sn - v * road.cs) * (road.cart ? 1 : 1.48),
          )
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
      // 生える場所と、株の形や密度を別々に選ぶ。花を毎mの同じ側に寄せない。
      const patch =
        noise((x + y) >> 2, (y - x) >> 3) * 0.74 + noise((x + 3 * y) >> 4, (y - 3 * x) >> 5) * 0.26
      const chance = noise(x + g.seed, y + 117)
      if (chance > patch * (low ? 0.34 : 0.63) + 0.13) continue
      if (
        homes.some((h) => {
          const edge = h.name === '教会' || h.name === '施療棟' ? 3 : 0.15
          return Math.abs(x + r - h.x) < h.w / 2 + edge && Math.abs(y + s - h.y) < h.h / 2 + edge
        })
      )
        continue
      undergrowth(
        p,
        x + r,
        y + s,
        r + s >= 1 ? r + s - 1 : r + s,
        chance,
        roadDistance > 3 ? patch : Math.min(patch, 0.77),
        low,
      )
    }
}
