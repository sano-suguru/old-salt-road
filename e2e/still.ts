import type { Batch } from '../src/view/batch'
import { Occlusion } from '../src/view/lighting'
import { Paint, type Camera } from '../src/view/paint'
import type { Frame } from '../src/view/pipeline'
import { Vision } from '../src/view/vision'

const empty = new Paint()
const mask = new Occlusion()
mask.reach.fill(99)
const vision = new Vision()
vision.sight.arc = 360
vision.sight.range = 200

// 見本だけを同じ明るさで並べる。視界、霧、影の変化は加えない。
export function still(
  p: Paint,
  camera: Camera,
  background?: Batch,
  hero: Frame['hero'] = [p.count, p.volumes.count, p.count],
): Frame {
  vision.x = camera.x
  vision.y = camera.y
  mask.dirty = true
  return {
    camera,
    batch: p,
    veiled: hero[1],
    traced: [0, 0],
    wet: [p.count, p.count],
    hero,
    air: empty,
    background: background && { batch: background, casters: empty, anchor: camera },
    slant: [0.35, 0.2],
    sun: [0.7, 0.68, 0.64],
    sky: [0.62, 0.62, 0.62],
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
}
