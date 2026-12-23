import type { Game } from '../src/game/model'
import type { Camera } from '../src/view/paint'
import { compose } from '../src/view/scene'
import { pipeline } from '../src/view/pipeline'
import { readPixels } from './frames'

// 足場とカメラを保ったまま最後の主人公の描画だけを取り除く。
export function surveyor(gl: WebGL2RenderingContext) {
  const paint = pipeline(gl)
  let omit = false
  const draw = compose((frame) => {
    const { batch, hero } = frame
    if (omit) {
      batch.count = hero[0]
      batch.volumes.count = hero[1]
    }
    paint(omit ? { ...frame, hero: [hero[0], hero[1], hero[0]], outline: false } : frame)
  })
  return (game: Game, camera: Camera, empty = false) => {
    omit = empty
    draw(game, camera)
    return readPixels(gl, 640, 360)
  }
}

// 左下が原点。物を除くと影が変わるため、物のある・なし別に本人の有無の差分を取る。
export function overlap(
  k: number,
  near: Uint32Array,
  alone: Uint32Array,
  free: Uint32Array,
  ground: Uint32Array,
) {
  let body = 0,
    hidden = 0,
    face = 0,
    covered = 0
  for (let v = 180; v < 180 + 2 * k; v++)
    for (let u = 320 - k; u < 320 + k; u++) {
      const i = v * 640 + u,
        dy = v - 179.5
      if (Math.abs(u - 319.5) > k * 0.43 || dy < k * 0.38 || dy > k * 1.8 || free[i] === ground[i])
        continue
      const masked = near[i] === alone[i]
      body++
      if (masked) hidden++
      if (dy < k * 1.11) continue
      face++
      if (masked) covered++
    }
  return { body, hidden, face, covered }
}
