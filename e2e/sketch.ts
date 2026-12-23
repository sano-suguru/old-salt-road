// 指定した場所の場面だけを見比べるための開発用入口。配布版と検収には使わない。
import { generate } from '../src/world/land'
import { blocked } from '../src/world/space'
import { createScene } from '../src/view/scene'
import { start } from '../tests/journey'
import { Framing } from '../src/view/framing'
import { W, H } from '../src/view/pixels'
import type { Visit } from './visit'
import type { Slot } from '../src/game/model'

const slots: Slot[] = ['hand', 'off', 'body', 'head', 'armor', 'bag', 'back', 'feet']
export function shoot(visit: Visit) {
  const { seed, job, hour, weather, low, reveal } = visit
  const g = start(generate(seed), seed, job)
  g.weather = weather
  g.time = hour * 3600
  // 傷の姿勢を見比べる。
  for (const wound of visit.hurt) {
    if (wound === 'leg' || wound === 'arm') g.player[wound] = 9000
    if (wound === 'fester') g.player.fester = true
  }
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
  if (!gl) throw Error('WebGL 2 が使えない')
  const draw = createScene(gl)
  const photos = []
  for (const { id, dx, dy } of visit.targets) {
    const origin =
      id === 'field'
        ? { x: 1319, y: 1391, floor: 0 }
        : id === 'start'
          ? g.spawn
          : id === 'at'
            ? { x: 0, y: 0, floor: 0 }
            : (g.props.find((b) => b.id === id) ??
              g.actors.find((a) => a.id === id) ??
              g.houses.find((h) => h.id === id))
    if (!origin) throw Error('対象がない ' + id)
    const x = origin.x + dx,
      y = origin.y + dy,
      floor = visit.floor ?? origin.floor
    if (blocked(g, { x, y, floor }))
      throw Error('指定位置に立てない ' + id + '　@東,南で位置を変えてください')
    Object.assign(g.player, { x, y, floor, angle: (visit.face * Math.PI) / 180 })
    // 持たせる品は「置き場所=品目」。松明は火を付けておく。
    for (const [i, one] of visit.wear.entries()) {
      const [name, item = ''] = one.split('=')
      const slot = slots.find((s) => s === name)
      if (!slot) throw Error('装備の場所がない ' + one)
      g.player.items = g.player.items.filter((s) => s.slot !== slot)
      g.player.items.push({
        id: 'sketch-' + i,
        item,
        count: 1,
        wear: 100,
        slot,
        ...(item === 'torch' ? { litUntil: g.time + 9999 } : {}),
      })
    }
    g.actors = g.actors.filter((a) => !a.id.startsWith('sketch-'))
    for (const [i, a] of visit.company.entries())
      g.actors.push({
        id: 'sketch-' + a.name + i,
        name: a.name,
        x: x + a.dx,
        y: y + a.dy,
        floor,
        hp: a.fallen === undefined ? 50 : 0,
        ...(a.fallen === undefined ? {} : { diedAt: g.time - a.fallen * 0.8 }),
        ...(a.beast ? { combat: { beast: true } } : {}),
        ...(a.cooldown ? { cooldown: a.cooldown } : {}),
        ...(a.z ? { z: a.z } : {}),
        ...(a.windup ? { windup: a.windup } : {}),
        angle: (a.face * Math.PI) / 180,
        home: { x, y, floor },
        items: [],
        moving: a.moving,
      })
    for (const angle of visit.angles) {
      for (const k of visit.scales) {
        // 視界の濃さと歩幅が落ち着くまで、同じ場面を続けて描く。
        const framing = new Framing()
        if (visit.frame) for (let i = 0; i < 120; i++, g.tick++) framing.update(g)
        const distant = framing.far
        for (let i = 0; i < 12; i++) {
          g.tick += 3
          for (const a of g.actors)
            if (a.moving && a.id.startsWith('sketch-')) {
              a.x += Math.cos(a.angle) * 0.09
              a.y += Math.sin(a.angle) * 0.09
            }
          draw(g, { x: x + framing.x, y: y + framing.y, angle, k, alpha: 0, low, reveal, distant })
        }
        const png = canvas.toDataURL().split(',')[1]!
        if (!png || gl.isContextLost() || gl.getError()) throw Error('描画失敗 ' + id)
        photos.push({ id, x, y, floor, k, angle, png })
      }
    }
  }
  return photos
}
