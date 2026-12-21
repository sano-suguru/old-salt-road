import { type Game, distance } from '../game/model'
import { nearby, inside, barrier } from '../world/space'
import { pipeline } from './batch'
import { Paint, type Camera, cream } from './paint'
import { building, land } from './country'
import { figure } from './figures'
import { prop } from './props'
import { smoke, weather } from './weather'
import { mat } from './palette'

export function createScene(gl: WebGL2RenderingContext) {
  const p = new Paint(),
    draw = pipeline(gl)
  return (g: Game, c: Camera) => {
    const t = (g.tick + c.alpha) / 30
    p.start(c, t)
    const player = g.player,
      eye = { x: c.x, y: c.y, floor: player.floor }
    const radius = c.k === 12 ? 46 : c.k === 16 ? 36 : 27
    const homes = g.houses.filter((h) => distance(h, eye) < radius + 8)
    const visible = nearby(g, eye, radius)
    const current = inside(g, player)
    const cut = new Set<string>()
    land(p, g, c, homes)
    for (const h of homes) {
      // 視線を遮る家だけ、屋根を退けて手前の腰壁を残す。
      const open =
        h === current ||
        (!h.floor &&
          [0, 1, 2, 3, 4, 5, 6].some(
            (i) =>
              Math.abs(player.x + p.sin * i - h.x) < h.w / 2 + 0.18 &&
              Math.abs(player.y + p.cos * i - h.y) < h.h / 2 + 0.18,
          ))
      if (open) cut.add(h.id)
      building(p, h, open)
    }
    for (const b of visible) {
      const home = b.house ? homes.find((h) => b.house === h.id) : undefined
      prop(p, g, b, home, !!home && cut.has(home.id))
    }
    for (const a of g.actors) {
      if (distance(a, eye) > radius) continue
      const home = inside(g, a)
      if (home && home !== current && barrier(g, player, a, 'sight')) continue
      figure(p, g, a, c.blood !== false)
    }
    figure(p, g, player, c.blood !== false)
    for (const s of g.shots) {
      if (distance(eye, s) > radius) continue
      const length = (s.item === 'javelin' ? 1.47 : 0.72) / Math.max(0.01, Math.hypot(s.dx, s.dy))
      p.rod(s.x, s.y, s.z ?? 1, -s.dx * length, -s.dy * length, 0, 0.091, cream)
    }
    if (
      c.aim &&
      player.guard &&
      player.items.some(
        (i) =>
          i.slot === 'hand' && ['bow', 'longbow', 'crossbow', 'sling', 'javelin'].includes(i.item),
      )
    ) {
      const end = barrier(g, player, c.aim, 'shot') ?? c.aim
      for (let d = 0.5; d < distance(player, end) && d < 36; d += 0.53) {
        p.ground(
          player.x + Math.cos(player.angle) * d,
          player.y + Math.sin(player.angle) * d,
          0.19,
          0.124,
          0.124,
          cream,
        )
      }
    }
    if (c.focus) {
      const b = c.focus
      p.ground(b.x, b.y, 0.121, b.w + 0.68, b.h + 0.68, 0xffdf8d, mat.ring)
    }
    if (c.preview) {
      const b = c.preview,
        color = b.open ? 0x8dfdd3 : 0xec6539
      p.ground(b.x, b.y, 0.148, b.w, b.h, color)
      for (const s of [-1, 1])
        for (const d of [-1, 1])
          p.box(b.x + (s * b.w) / 2, b.y + (d * b.h) / 2, 0, 0.071, 0.071, 0.48, color)
    }
    const opaque = p.count
    for (const b of visible) {
      if (b.kind === 'torch' || (b.kind === 'hearth' && (b.fuel ?? 0) > 0))
        smoke(p, b.x, b.y, b.kind === 'torch' ? 1.59 : 0.69)
    }
    weather(p, g, c, homes)
    const hour = (g.time / 3600) % 24,
      day = player.floor ? 0 : Math.max(0, Math.min(1, hour - 5.5, 19.5 - hour)),
      sunset = 4 * day * (1 - day),
      gray = g.weather === '雨' ? 0.75 : g.weather === '霧' ? 0.84 : 1
    const ambient = [
      0.28 + day * gray * 0.77 + sunset * 0.24,
      0.35 + day * gray * 0.64,
      0.48 + day * gray * 0.41 - sunset * 0.14,
    ]
    draw(p, opaque, c, ambient, g.weather === '霧' && !player.floor ? 0.038 : 0.002, p.lamps, t)
  }
}
