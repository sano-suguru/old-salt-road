import { kit } from '../game/catalog'
import type { Job, Land } from '../game/model'
import { start } from '../game/simulation'
import { figure } from './figures'
import { Occlusion } from './lighting'
import { Paint } from './paint'
import { mat } from './palette'
import { pipeline, type Frame } from './pipeline'
import { H, W } from './pixels'
import { projection } from './projection'
import { Vision } from './vision'

export const order: Job[] = ['従士', '弓兵', '工兵', '修道騎士']
const zoom = 118
const azimuth = 30
// 立つ向き。武器を見せる側と、顔を向ける側を一人ずつ変える。
const facing = [-0.5, 0.45, -0.25, 0.35]

// ゲーム内と同じ体と装備を、灯の前に並べて一度だけ描く。四人の切り抜きを返す。
export function lineup(again: boolean): HTMLCanvasElement[] {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true })
  if (!gl) return []
  const land: Land = {
    houses: [],
    props: [],
    actors: [],
    roads: [],
    spawn: { x: 0, y: 0, floor: 0 },
  }
  const g = start(land, 1, '従士')
  g.tick = 21
  const lens = projection(azimuth, zoom)
  const camera = { x: 0, y: 0, k: zoom, angle: azimuth, low: false, alpha: 0 }
  const back = new Paint(),
    p = new Paint(),
    empty = new Paint()
  for (const layer of [back, p, empty]) layer.start(camera, g.tick / 30)
  back.ground(0, 0, -0.02, 60, 60, 0x3a352e, mat.stone)
  const toward = lens.unproject(0, 1, 0)
  const front = Math.atan2(toward.y, toward.x)
  order.forEach((job, i) => {
    const at = lens.unproject((i - 1.5) * (W / 4), H * 0.3, 0)
    const items = kit(job, again)
    figure(p, g, { ...g.player, ...at, job, items, angle: front + facing[i]! }, false, at)
    const lamp = lens.unproject((i - 1.5) * (W / 4) - 46, H * 0.36, 0)
    p.lamp(lamp.x, lamp.y, 0.7, 0.95, false, [1, 0.62, 0.3], 2.6)
    // 顔の側へ、弱い光をもう一つ足す。
    const near = lens.unproject((i - 1.5) * (W / 4) + 30, H * 0.44, 0)
    p.lamp(near.x, near.y, 1.7, 0.5, false, [0.85, 0.66, 0.48], 2.4)
  })
  const mask = new Occlusion()
  mask.reach.fill(99)
  mask.dirty = true
  const vision = new Vision()
  vision.sight.arc = 360
  vision.sight.range = 200
  const frame: Frame = {
    camera,
    batch: p,
    traced: [0, 0],
    wet: [p.count, p.count],
    hero: [p.count, p.volumes.count, p.count],
    air: empty,
    background: { batch: back, casters: empty, anchor: camera },
    slant: [0.35, 0.2],
    sun: [0.2, 0.19, 0.19],
    sky: [0.15, 0.17, 0.2],
    fogColor: [0, 0, 0],
    fog: 0,
    night: [0, 0, 0, 1],
    lamps: p.lamps,
    hues: p.hues,
    lampCount: p.used,
    reach: mask.reach,
    lampsMoved: true,
    vision,
    indoors: false,
    wind: 0,
    bank: 0,
    mood: [1, 0.9, 0, 0],
    pulse: [0.75, 0, 1, 0],
    blend: 0,
    outline: false,
    time: p.seconds,
  }
  pipeline(gl)(frame)
  const cards = order.map((_, i) => {
    const card = document.createElement('canvas')
    card.width = W / 4
    card.height = 224
    card.getContext('2d')!.drawImage(canvas, (-i * W) / 4, -100)
    return card
  })
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return cards
}
