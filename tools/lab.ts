import { oneOf } from '../src/core/keys.ts'
import { cutaway } from '../src/render/cut.ts'
import { Volumes } from '../src/body/core/volume.ts'
import { Air } from '../src/render/air.ts'
import { fireOf, frames } from '../src/render/sprites.ts'
import { Sight, type Lamp } from '../src/render/sight.ts'
import { heartbeat, skyOf } from '../src/render/sky.ts'
import { Stage, type Shot } from '../src/render/stage.ts'
import { packs } from '../src/art/parts/index.ts'
import { build } from '../src/world/build.ts'
import { Space } from '../src/world/space.ts'

// 描画だけを確かめる画面。ゲームの本体には含めない。
const q = new URLSearchParams(location.search),
  num = (k: string, d: number) => Number(q.get(k) ?? d)
const weathers = ['clear', 'cloud', 'rain', 'fog', 'ash'] as const,
  sky = q.get('weather')
const canvas = document.querySelector('canvas')!
const stage = new Stage(canvas, '/')
const site = build(1)
const space = new Space(site)
stage.quarry.world(1, [])
for (const p of Object.keys(packs)) stage.quarry.pack(p)
stage.world(site, space)
const sight = new Sight(),
  air = new Air(),
  bodies = new Volumes()
const hero = { layer: num('layer', 0), x: num('x', 433), y: num('y', 234), z: 0 }
const log: number[] = []
let still = 0
const state = { ready: false, log, stage, frames: 0 }
Object.assign(window, { lab: state, hero, num })
const frame = (now: number) => {
  const t = now / 1000,
    hour = num('hour', 14),
    k = num('k', 0) || (site.room({ ...hero, z: hero.z + 0.1 }) ? 32 : 24)
  if (q.has('walk') && state.ready) hero.x += Math.sin(t * 0.3) * 0.08
  hero.z = space.stand(
    hero.layer,
    hero.x,
    hero.y,
    hero.z || space.ground(hero.layer, hero.x, hero.y) + num('up', 0),
  )
  const lamps: Lamp[] = site.glows
    .filter((g) => g.layer === hero.layer && Math.hypot(g.x - hero.x, g.y - hero.y) < 30)
    .map((g) => {
      const r = site.room(g)
      const lamp: Lamp = {
        layer: g.layer,
        x: g.x,
        y: g.y,
        z: g.z,
        hue: [1.32, 0.73, 0.28],
        power:
          g.power *
          (hour > 6 && hour < 19 ? 0.5 : 1) *
          (0.92 + 0.08 * Math.sin(t * 11) * Math.sin(t * 7.3)),
        reach: g.reach,
        key: `${g.item}`,
      }
      if (r) {
        lamp.low = r.z - 0.3
        lamp.high = r.z + r.tall
      }
      return lamp
    })
  sight.illuminate(space, lamps, hero)
  sight.look(space, { ...hero, facing: 0, storey: `${hero.layer}`, crouch: false }, t, 14.5)
  air.clear()
  for (const g of site.glows)
    if (g.flame)
      air.flame(
        g.kind === 'candle' ? frames.candle : g.flame > 0.25 ? fireOf(g.flame * 84) : frames.flame,
        t * 12,
        g.x,
        g.y,
        g.z - (g.flame > 0.25 ? 0.4 : 0),
      )
  const angle = ((30 + 90 * num('dir', 0)) * Math.PI) / 180,
    room = site.room({ ...hero, z: hero.z + 0.1 })
  Object.assign(state, { room: room?.name, z: hero.z })
  const shot: Shot = {
    camera: { x: hero.x, y: hero.y, z: hero.z, k, angle },
    layer: hero.layer,
    cut: room && cutaway(room, angle),
    lit: hour > 19 || hour < 6,
    sky: skyOf({
      hour,
      weather: oneOf(weathers, sky) ? sky : 'clear',
      strength: 1,
      layer: hero.layer,
      seconds: t,
    }),
    hero: { ...hero, tall: 1.75 },
    indoors: !!room,
    things: site.doors.map((d) => ({
      part: d.part,
      x: d.x,
      y: d.y,
      z: d.z,
      turn: d.turn - num('open', 0),
    })),
    bodies,
    figures: [{ ...hero, tall: 1.75 }],
    pressed: 0,
    loomed: 0,
    sight,
    air,
    beat: heartbeat(t),
    gore: 1,
    mood: [1, 1, 0, 0],
    pulse: [0, 0, 0, t],
    seconds: t,
  }
  const a = performance.now()
  stage.draw(shot)
  log.push(performance.now() - a)
  state.frames++
  still = stage.ready(hero.x, hero.y) ? still + 1 : 0
  state.ready = still > 4
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
