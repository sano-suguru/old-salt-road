import { height } from '../world/elevation'
import { rigid } from './elevation'
import design from '../../data/design.json' with { type: 'json' }
import { distance, type Game, type Prop, type Shot } from '../game/model'
import { pinned } from '../game/pins'
import { cream, type Paint, type Camera } from './paint'

type Point = { x: number; y: number; z: number }
type Axis = { dx: number; dy: number; dz: number }
const sizes: Record<string, number> = { arrow: 0.79, bolt: 0.51, javelin: 1.47 }
const flight = new Map(design.weapons.filter((w) => w.kind === 'ranged').map((w) => [w.id, w]))

export function tip(s: Shot, alpha: number) {
  const spec = flight.get(s.item)
  const travel = spec ? Math.max(0, spec.rangeM - s.range) : 0
  const back = (1 - alpha) * Math.min(travel, (spec?.speedMps ?? 0) / 30)
  return {
    x: s.x - s.dx * back,
    y: s.y - s.dy * back,
    z: (s.z ?? 1) - (s.dz ?? 0) * back,
    travel: travel - back,
  }
}

// 全身を穂先から後方に測る。飛んでいる間も刺さった後も同じ長さと矢羽を使う。
function shaft(p: Paint, item: string, t: Point, a: Axis, travel = Infinity) {
  const spear = item === 'javelin'
  const len = sizes[item]!
  const { dx, dy, dz } = a
  const px = 1 / p.k
  const body = Math.max(px, spear ? 0.091 : 0.061)
  const rod = (from: number, to: number, width: number, color: number, flare = 0) => {
    const d = from - to
    p.rod(
      t.x - dx * from,
      t.y - dy * from,
      t.z - dz * from,
      dx * d - dy * flare,
      dy * d + dx * flare,
      dz * d + Math.abs(flare) * 0.43,
      width,
      color,
    )
  }
  const head = spear ? 0.29 : item === 'bolt' ? 0.14 : 0.18
  rod(0, head, body + 0.016, 0xe7edf1)
  rod(head * 0.42, head, body + 0.064, 0x9faab2)
  rod(head, len, body, spear ? 0xcd8945 : 0xffda90)
  if (spear) {
    rod(head, head + 0.12, body + 0.035, 0x512e26)
    rod(len * 0.48, len * 0.66, body + 0.017, 0x65392b)
    rod(len - 0.17, len, body + 0.046, 0xe34a26)
  } else {
    const vane = item === 'bolt' ? 0.15 : 0.22
    for (const side of [-1, 1])
      rod(len - vane, len, body + 0.012, side < 0 ? 0xc44424 : cream, side * 0.08)
  }
  if (travel !== Infinity && travel > len) rod(len, Math.min(travel, len + 0.26), px, 0xb7aa8d)
}

export function missiles(p: Paint, g: Game, c: Camera) {
  for (const s of g.shots) {
    if (distance({ ...c, floor: g.player.floor }, s) > 46) continue
    const start = p.count
    const t = tip(s, c.alpha)
    if (s.item === 'sling') {
      const d = Math.min(0.28, t.travel)
      if (d > 0) p.rod(t.x, t.y, t.z, -d * s.dx, -d * s.dy, -d * (s.dz ?? 0), 1 / p.k, 0xbaa791)
      p.box(t.x, t.y, t.z - 0.072, 0.158, 0.151, 0.15, 0xa89c91)
    } else {
      const item = flight.get(s.item)?.ammo ?? 'javelin'
      shaft(p, item, t, { dx: s.dx, dy: s.dy, dz: s.dz ?? 0 }, t.travel)
    }
    if (p.hills) rigid(p, start, height(s.x, s.y))
  }
}

export function recovered(p: Paint, g: Game, b: Prop) {
  if (b.shaft === undefined || b.angle === undefined) return false
  const piece = b.pin ? b.items.find((i) => i.id === b.pin!.item) : b.items[0]
  if (!piece || !sizes[piece.item]) return false
  const at = pinned(g, b)
  const heading = at?.angle ?? b.angle
  const pitch = at?.pitch ?? -0.04
  const cos = Math.cos(pitch)
  const z = b.pin && !at ? 0.13 : b.shaft
  shaft(
    p,
    piece.item,
    { x: at?.x ?? b.x, y: at?.y ?? b.y, z },
    { dx: cos * Math.cos(heading), dy: cos * Math.sin(heading), dz: Math.sin(pitch) },
  )
  return b.items.length === 1
}
