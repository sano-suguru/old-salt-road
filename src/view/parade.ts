import { Cast, Volumes, type Subject } from '../body/index.ts'
import { clamp } from '../core/math.ts'
import { Air } from '../render/air.ts'
import { Sight, type Lamp } from '../render/sight.ts'
import { heartbeat, skyOf } from '../render/sky.ts'
import type { Shot } from '../render/stage.ts'
import { itemOf } from '../sim/data/items.ts'
import { armOf } from '../sim/strike.ts'
import { classes, newHero, rate, type ClassId } from '../sim/state.ts'
import type { Pos, Site } from '../world/site.ts'
import type { Space } from '../world/space.ts'
import type { Carver } from './carver.ts'

// クラスを選ぶ場面。渡し場の灯りのそばに4人が立ち、選ばれた人が武器を振る。
const turn = Math.PI / 6
export class Parade {
  private cast = new Cast()
  private bodies = new Volumes()
  private air = new Air()
  private sight = new Sight()
  private carver: Carver
  private chosen: ClassId = 'knight'
  private since = 0
  private shift = 0
  constructor(carver: Carver) {
    this.carver = carver
  }
  choose(c: ClassId, seconds: number) {
    if (c === this.chosen) return
    this.chosen = c
    this.since = seconds + 0.35
  }
  frame(
    site: Site,
    space: Space,
    at: Pos,
    seconds: number,
    dt: number,
    bright: number,
    flash: number,
  ): Shot {
    this.bodies.count = 0
    this.bodies.models.length = 0
    this.air.clear()
    const beat = heartbeat(seconds) * (0.4 + 0.6 * flash)
    // 画面の左から右へ並べる。手前（画面の下）を向く。
    const ca = Math.cos(turn),
      sa = Math.sin(turn)
    const where = (u: number, v: number) => ({
      x: at.x + u * ca + v * sa,
      y: at.y - u * sa + v * ca,
    })
    const facing = Math.atan2(ca, sa)
    const n = classes.indexOf(this.chosen)
    this.shift += ((n - 1.5) * 0.55 - this.shift) * Math.min(1, dt * 3)
    const figures: { x: number; y: number; z: number; tall: number }[] = []
    const lamps: Lamp[] = []
    const base = { layer: at.layer, hue: [1.32, 0.73, 0.28] as const, reach: 7.5 }
    classes.forEach((c, i) => {
      const on = c === this.chosen,
        p = where((i - 1.5) * 2.05, on ? 0.55 : 0),
        z = space.stand(at.layer, p.x, p.y, at.z)
      const h = newHero(c, { ...at, turn: 0 }, 1, 17)
      const blow = armOf(h).slash,
        heavy = armOf(h).heavy
      const s: Subject = {
        id: `parade/${c}`,
        kind: c,
        seed: 20,
        x: p.x,
        y: p.y,
        z,
        facing: facing + (i - 1.5) * -0.16,
        beat,
      }
      if (h.right) s.right = { item: itemOf(h.right.id).weapon!.held }
      if (h.left) s.left = { item: itemOf(h.left.id).shield?.held ?? h.left.id }
      if (on) {
        // 軽い一撃と重い一撃を、間を置いて繰り返す。
        const t = (seconds - this.since) % 5.4,
          second = t > 2.5
        const m = second ? heavy : blow,
          u = second ? t - 2.5 : t
        const long = (m.beat[0] + m.beat[1] + m.beat[2]) / rate
        if (c === 'hunter') {
          if (u >= 0 && u < 1.7)
            s.act = {
              name: 'draw',
              t: Math.min(u, 1.3),
              wind: 1.1,
              hit: 0.1,
              rest: 0.4,
              power: clamp(u / 1.1),
            }
        } else if (u >= 0 && u < long)
          s.act = {
            name: second ? 'heavy' : 'slash',
            t: u,
            wind: m.beat[0] / rate,
            hit: m.beat[1] / rate,
            rest: m.beat[2] / rate,
          }
      }
      if (this.carver.ready(s)) this.cast.draw(this.bodies, s, seconds)
      figures.push({ x: p.x, y: p.y, z, tall: 1.8 })
      if (on) {
        const l = where((i - 1.5) * 2.05 - 0.7, 2.1)
        lamps.push({
          ...base,
          x: l.x,
          y: l.y,
          z: z + 1.9,
          power: 1.25 - 0.08 * flash * Math.sin(seconds * 11) * Math.sin(seconds * 7.3),
        })
      }
    })
    const side = where(-4.4, 1)
    lamps.push({ ...base, x: side.x, y: side.y, z: at.z + 1.4, power: 0.7 })
    const eye = where(0, 0.6)
    this.sight.illuminate(space, lamps, { ...at, ...eye })
    this.sight.look(
      space,
      { layer: at.layer, ...eye, z: at.z, facing, crouch: false, storey: 'parade' },
      seconds,
      15,
    )
    const c = where(this.shift, 0.2)
    return {
      camera: { x: c.x, y: c.y, z: at.z + 1.1, k: 62, angle: turn },
      layer: at.layer,
      cut: undefined,
      lit: true,
      sky: skyOf({ hour: 19.1, weather: 'cloud', strength: 0.6, layer: at.layer, seconds }),
      // 高さ0は、手前の物を抜いて見せる相手がいない印。
      hero: { ...eye, z: at.z, tall: 0 },
      indoors: false,
      things: site.doors
        .filter((d) => d.layer === at.layer && Math.hypot(d.x - at.x, d.y - at.y) < 24)
        .map((d) => ({ part: d.part, x: d.x, y: d.y, z: d.z, turn: d.turn })),
      bodies: this.bodies,
      figures,
      pressed: 0,
      sight: this.sight,
      air: this.air,
      beat,
      gore: 1,
      mood: [bright * 1.12, 1, 0, 0],
      pulse: [0.4, 0, 1, seconds],
      seconds,
    }
  }
}
